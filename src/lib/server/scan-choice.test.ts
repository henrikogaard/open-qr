import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '$lib/db';
import { actions, load } from '../../routes/go/[short_code]/+page.server';
import { actions as withdrawal } from '../../routes/scan-privacy/+page.server';
import { POST as acceptTerms } from '../../routes/api/v1/auth/accept-terms/+server';
import { GET as exportCsv } from '../../routes/api/v1/export/+server';
import { GET as analytics } from '../../routes/api/v1/admin/analytics/+server';
import { GET as campaignStats } from '../../routes/api/v1/campaigns/stats/+server';
import { POST as addHook } from '../../routes/api/v1/webhooks/+server';
import { PATCH as enableHook } from '../../routes/api/v1/webhooks/[id]/+server';
import { SCAN_NOTICE } from './scan-choice';
import { canonicalScanPage, creatorTermsVersion, HOSTED_CREATOR_TERMS, initScanPolicy } from './scan-policy';
import { load as termsPage } from '../../routes/terms/+page.server';
import { load as generatorLayout } from '../../routes/+layout.server';
import { dashboardOverview } from './dashboard-stats';
import { digestStatsFor } from './digest';
import { defaultRange, parseRange, qrScanStats } from './qr-stats';
import { setSetting } from './settings';
import { runCleanup } from './cleanup';
import { issuePwGate } from './pw-gate';
import { replaceVariants } from './variants';
import { deliverScanEvent } from './webhooks';

const target = 'https://destination.example/demo';
const base = 'https://openqr.xyz';
const datetime = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const logs = () => db.prepare('SELECT * FROM scan_logs ORDER BY id').all() as any[];
const total = () => db.prepare('SELECT SUM(scan_count) FROM qr_codes').pluck().get();
let user: { id: number; isAdmin: boolean };
let id: number;
let hook: number;

function event(path = '/go/demo?continue=1', form?: Record<string, string>, origin = base) {
  const url = new URL(path, origin);
  const request = new Request(url, {
    method: form ? 'POST' : 'GET',
    body: form && new URLSearchParams(form),
    headers: { 'x-forwarded-for': '192.0.2.40', 'user-agent': 'Test Mobile', 'x-country-code': 'NO' }
  });
  return { url, request, params: { short_code: 'demo', id: String(hook) }, cookies: { get: () => undefined }, locals: { user } } as any;
}

const open = async (e = event()) => await load(e) as any;
const visit = async (ticket: string, choice = 'allow') => actions.visit(event('/go/demo?/visit', { ticket, choice })) as any;
const withdraw = async (receipt: string) => withdrawal.default(event('/scan-privacy', { receipt })) as any;

beforeEach(() => {
  vi.stubEnv('ORIGIN', '');
  vi.stubEnv('COOLIFY_URL', '');
  vi.stubEnv('COOLIFY_FQDN', '');
  db.exec('DELETE FROM scan_logs; DELETE FROM qr_codes; DELETE FROM users;');
  setSetting('PUBLIC_BASE_URL', base);
  setSetting('IP_HASH_PEPPER', 'synthetic-test');
  setSetting('CAPTCHA_SECRET', 'synthetic-test');
  setSetting('ENABLE_DESTINATION_INTERSTITIAL', 'false');
  user = { id: Number(db.prepare("INSERT INTO users (email) VALUES ('test@example.invalid')").run().lastInsertRowid), isAdmin: true };
  id = Number(db.prepare("INSERT INTO qr_codes (short_code, target_url, user_id) VALUES ('demo', ?, ?)").run(target, user.id).lastInsertRowid);
  hook = Number(db.prepare("INSERT INTO webhooks(user_id,url,secret) VALUES (?, 'https://example.invalid', 'fake')").run(user.id).lastInsertRowid);
});

afterEach(() => {
  db.prepare("DELETE FROM settings WHERE key = 'HOSTED_SCAN_POLICY'").run();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.useRealTimers();
  setSetting('PUBLIC_BASE_URL', '');
});

describe('hosted URL scans', () => {
  it('keeps a creator acceptance specific to the displayed version and independent of scan consent', async () => {
    const accept = (version: string) => {
      const e = event('/api/v1/auth/accept-terms');
      e.request = new Request(e.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ version, userId: user.id }) });
      return acceptTerms(e);
    };
    const stored = () => db.prepare('SELECT terms_accepted_version FROM users WHERE id = ?').pluck().get(user.id);
    const current = '2026-05-26';
    const proposed = HOSTED_CREATOR_TERMS;
    setSetting('TERMS_VERSION', current);
    try {
      db.prepare('UPDATE users SET terms_accepted_at = CURRENT_TIMESTAMP, terms_accepted_version = ? WHERE id = ?').run(current, user.id);
      expect(proposed).not.toBe(current);
      for (const origin of [base, 'https://www.openqr.xyz']) {
        const layout = await generatorLayout(event('/', undefined, origin)) as any;
        expect(layout.termsVersion).toBe(proposed);
        expect(layout.user.termsAcceptedVersion).toBe(current);
        expect(await termsPage(event('/terms', undefined, origin))).toMatchObject({ terms: { version: proposed } });
      }
      await expect(accept(current)).rejects.toMatchObject({ status: 409 });
      await expect(acceptTerms(event())).rejects.toMatchObject({ status: 409 });
      await visit((await open()).choice.ticket);
      expect(stored()).toBe(current);
      await accept(proposed);
      expect(stored()).toBe(proposed);
      expect(logs()).toHaveLength(1);
      setSetting('PUBLIC_BASE_URL', '');
      expect(creatorTermsVersion('independent.example')).toBe(current);
      vi.stubEnv('ORIGIN', base);
      expect(creatorTermsVersion('openqr.xyz.')).toBe(proposed);
      setSetting('TERMS_VERSION', 'next-version');
      expect(creatorTermsVersion('openqr.xyz')).toBe('next-version');
      await expect(accept(proposed)).rejects.toMatchObject({ status: 409 });
    } finally {
      setSetting('TERMS_VERSION', current);
    }
  });

  it('always offers a fresh choice, including on the old continue URL and aliases', async () => {
    for (const origin of [base, 'https://www.openqr.xyz', 'https://internal.example']) {
      const { choice } = await open(event('/go/demo?continue=1', undefined, origin));
      expect(choice.targetHost).toBe('destination.example');
      expect(choice.ticket.length).toBeGreaterThan(20);
    }
    initScanPolicy();
    setSetting('PUBLIC_BASE_URL', '');
    expect((await open()).choice).toBeTruthy();
    expect((await open(event('/go/demo', undefined, 'https://www.openqr.xyz'))).choice).toBeTruthy();
    expect(logs()).toEqual([]);
    expect(total()).toBe(0);
  });

  it('never assigns a hosted retention policy from a request alone', async () => {
    setSetting('PUBLIC_BASE_URL', '');
    initScanPolicy();
    await expect(open()).rejects.toMatchObject({ status: 503 });
    vi.stubEnv('COOLIFY_FQDN', 'openqr.xyz,www.openqr.xyz');
    expect(() => initScanPolicy()).toThrow('Configure the hosted OpenQR origin');
    db.prepare("INSERT INTO scan_logs (qr_code_id, ip_hash, timestamp) VALUES (?, 'legacy', '2000-01-01 00:00:00')").run(id);
    expect(runCleanup().expiredScans).toBe(0);
    vi.stubEnv('ORIGIN', base);
    initScanPolicy();
    vi.stubEnv('ORIGIN', '');
    initScanPolicy();
    await visit((await open()).choice.ticket);
    expect(digestStatsFor(user.id, '1999-01-01').totalScans).toBe(1);
    expect(runCleanup().expiredScans).toBe(1);
    expect(logs()[0].consent_version).toBe(SCAN_NOTICE);
  });

  it('keeps native forms on the actual adapter origin without forwarding query data', () => {
    const url = new URL('/go/demo?continue=1', base);
    expect(canonicalScanPage(url, new Headers({ host: 'www.openqr.xyz' }))).toBe(base + '/go/demo');
    expect(canonicalScanPage(url, new Headers({ host: 'openqr.xyz' }))).toBeNull();
    expect(canonicalScanPage(url, new Headers({ host: 'other.example' }))).toBeNull();
    expect(canonicalScanPage(new URL('/scan-privacy', base), new Headers({ host: 'www.openqr.xyz:443' })))
      .toBe(base + '/scan-privacy');
  });

  it('uses the same serialized international destination for both responses', async () => {
    const destination = 'https://destination.example/東京?q=å';
    db.prepare('UPDATE qr_codes SET target_url = ? WHERE id = ?').run(destination, id);
    const href = new URL(destination).href;
    await expect(visit((await open()).choice.ticket, 'skip')).rejects.toMatchObject({ status: 303, location: href });
    expect(await visit((await open()).choice.ticket)).toMatchObject({ destination: href });
    expect(logs()).toHaveLength(1);
    db.prepare("UPDATE qr_codes SET target_url = 'mailto:test@example.invalid' WHERE id = ?").run(id);
    expect(await visit((await open()).choice.ticket, 'skip')).toMatchObject({
      destination: 'mailto:test@example.invalid', receipt: null
    });
    expect(logs()).toHaveLength(1);
  });

  it('includes today exactly once in the hosted chart presets', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2028-03-02T14:15:00Z'));
    const range = (params: string) => parseRange(new URLSearchParams(params), 'openqr.xyz');
    expect(range('days=7').from.toISOString()).toBe('2028-02-25T00:00:00.000Z');
    expect(range('days=30').from.toISOString()).toBe('2028-02-02T00:00:00.000Z');
    expect(range('').from).toEqual(range('days=30').from);
  });

  it('refusal reaches the same destination with only an integer increment and no replay', async () => {
    const { choice } = await open();
    await expect(visit(choice.ticket, 'skip')).rejects.toMatchObject({ status: 303, location: target });
    expect(await visit(choice.ticket)).toMatchObject({ status: 409 });
    expect(await visit('', 'yes')).toMatchObject({ status: 400 });
    expect(total()).toBe(1);
    expect(logs()).toEqual([]);
  });

  it('records only explicit choices and removes only the row matching a private receipt', async () => {
    const { choice } = await open();
    const first = await visit(choice.ticket);
    const second = await visit((await open()).choice.ticket);
    expect(first).toMatchObject({ destination: target, targetHost: 'destination.example' });
    expect(first.receipt).not.toBe(second.receipt);
    expect(await visit(choice.ticket)).toMatchObject({ status: 409 });
    const [one, two] = logs();
    expect(one).toMatchObject({ consent_version: SCAN_NOTICE, country: 'NO', device_class: 'mobile', user_agent_hash: null });
    expect(one.ip_hash).toBe(two.ip_hash);
    expect(JSON.stringify(one)).not.toMatch(/192\.0\.2|Test Mobile/);
    expect(one.withdrawal_hash).not.toBe(first.receipt);
    expect(total()).toBe(2);
    expect(await withdraw('bad')).toMatchObject({ status: 400 });
    expect(await withdraw(first.receipt)).toEqual({ withdrawn: true });
    expect(await withdraw(first.receipt)).toMatchObject({ status: 400 });
    expect(logs()).toEqual([two]);
    expect(total()).toBe(2);
    db.prepare('DELETE FROM qr_codes WHERE id = ?').run(id);
    expect(logs()).toEqual([]);
  });

  it('changes the network estimate at UTC midnight and for each code', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-27T23:59:50Z'));
    await visit((await open()).choice.ticket);
    vi.setSystemTime(new Date('2026-12-28T00:00:10Z'));
    await visit((await open()).choice.ticket);
    db.prepare("UPDATE qr_codes SET short_code = 'old' WHERE id = ?").run(id);
    db.prepare("INSERT INTO qr_codes (short_code, target_url, user_id) VALUES ('demo', ?, ?)").run(target, user.id);
    await visit((await open()).choice.ticket);
    expect(new Set(logs().map(row => row.ip_hash)).size).toBe(3);
  });

  it('blocks hosted webhook delivery and configuration even with a stored endpoint', async () => {
    const fetcher = vi.fn();
    await deliverScanEvent(user.id, {} as any, { fetcher });
    expect(fetcher).not.toHaveBeenCalled();
    await expect(addHook(event())).rejects.toMatchObject({ status: 403 });
    await expect(enableHook(event())).rejects.toMatchObject({ status: 403 });
  });

  it('rechecks gates, expiry, destinations, A/B choices and static payloads', async () => {
    const { choice } = await open();
    db.prepare("UPDATE qr_codes SET password_hash = 'test' WHERE id = ?").run(id);
    expect((await open()).requiresPassword).toBe(true);
    await expect(visit(choice.ticket)).rejects.toMatchObject({ status: 303, location: '/go/demo' });
    const unlocked = event();
    unlocked.cookies.get = () => issuePwGate('demo').value;
    expect((await open(unlocked)).choice).toBeTruthy();
    db.prepare('UPDATE qr_codes SET password_hash = NULL, is_active = 0 WHERE id = ?').run(id);
    await expect(visit(choice.ticket)).rejects.toMatchObject({ status: 403 });
    db.prepare("UPDATE qr_codes SET is_active = 1, target_url = 'https://changed.example' WHERE id = ?").run(id);
    expect(await visit(choice.ticket)).toMatchObject({ status: 409 });
    replaceVariants(id, [{ weight: 100, targetUrl: 'https://variant.example/path' }]);
    const split = await open();
    expect(split.choice.targetHost).toBe('variant.example');
    expect((await visit(split.choice.ticket)).destination).toBe('https://variant.example/path');
    expect(logs()[0].variant_id).toBeTruthy();
    const old = await open();
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 600_001);
    expect(await visit(old.choice.ticket)).toMatchObject({ status: 409 });
    db.prepare("UPDATE qr_codes SET kind = 'text' WHERE id = ?").run(id);
    expect((await open()).staticKind).toBe('text');
    expect(logs()).toHaveLength(1);
  });

  it('computes a rolling week without letting owners select times within a day', async () => {
    await visit((await open()).choice.ticket);
    db.exec("UPDATE scan_logs SET timestamp = datetime('now', '-7 days', '-1 second')");
    await visit((await open()).choice.ticket);
    const week = db.prepare("SELECT datetime('now', '-7 days')").pluck().get() as string;
    expect(digestStatsFor(user.id, week).totalScans).toBe(1);
    expect(dashboardOverview(user.id)).toMatchObject({ scans7d: 1, scans30d: 2 });
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const data = qrScanStats(id, 2, { from: today, to: today, granularity: 'hour' });
    expect(data.series).toHaveLength(1);
    expect(data.series[0].bucket).toBe(today.toISOString().slice(0, 10));
  });

  it('excludes old rows and expired details from every report before the sweep', async () => {
    const older = db.prepare("INSERT INTO scan_logs (qr_code_id, ip_hash, country, timestamp) VALUES (?, 'legacy', 'FR', ?)");
    older.run(id, datetime());
    older.run(id, '2000-01-01 00:00:00');
    await visit((await open()).choice.ticket);
    db.exec("UPDATE scan_logs SET timestamp = datetime('now', '-30 days') WHERE consent_version IS NOT NULL");
    await visit((await open()).choice.ticket);
    const stats = qrScanStats(id, 2, { ...defaultRange(), granularity: 'hour' });
    expect(stats.recentScans).toEqual([]);
    expect(stats.series).toHaveLength(1);
    expect(stats.series[0].count).toBe(1);
    expect(stats.range.granularity).toBe('day');
    expect(stats.byCountry).toEqual([{ country: 'NO', count: 1 }]);
    expect(dashboardOverview(user.id)).toMatchObject({ recentScans: [], scans30d: 1, totalScans: 2 });
    expect(digestStatsFor(user.id, '2000-01-01')).toMatchObject({ totalScans: 1 });
    const csv = await (await exportCsv(event('/api/v1/export?type=scans'))).text();
    expect(csv).toContain('utc_day');
    expect(csv).not.toMatch(/legacy|mobile|FR|ip_hash|receipt|user_agent_hash/);
    const admin = await (await analytics(event('/api/v1/admin/analytics'))).json();
    expect(admin.data.totalScans).toBe(1);
    const campaign = db.prepare("INSERT INTO campaigns (user_id, name) VALUES (?, 'Synthetic')").run(user.id);
    db.prepare('UPDATE qr_codes SET campaign_id = ? WHERE id = ?').run(campaign.lastInsertRowid, id);
    const report = await (await campaignStats(event('/api/v1/campaigns/stats'))).json();
    expect(report.data.series[0].total).toBe(1);
    expect(logs()).toHaveLength(4);
    expect(runCleanup().expiredScans).toBe(2);
    expect(logs()).toHaveLength(2);
    expect(runCleanup().expiredScans).toBe(0);
  });

  it('preserves self-hosted redirect and retention behavior', async () => {
    setSetting('PUBLIC_BASE_URL', 'https://independent.example');
    db.exec('DELETE FROM webhooks');
    await expect(open(event('/go/demo', undefined, 'https://independent.example')))
      .rejects.toMatchObject({ status: 302, location: target });
    expect(logs()[0].consent_version).toBeNull();
    db.exec("UPDATE scan_logs SET timestamp = '2000-01-01 00:00:00'");
    expect(runCleanup().expiredScans).toBe(0);
    expect(logs()).toHaveLength(1);
  });
});
