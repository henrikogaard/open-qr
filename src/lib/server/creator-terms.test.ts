import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '$lib/db';
import { POST as acceptTerms } from '../../routes/api/v1/auth/accept-terms/+server';
import { POST as create, GET as list } from '../../routes/api/v1/qr/+server';
import { PATCH as edit } from '../../routes/api/v1/qr/[short_code]/+server';
import { GET as image } from '../../routes/api/v1/qr/[short_code]/image/+server';
import { POST as bulk } from '../../routes/api/v1/qr/bulk/+server';
import { load as dashboard } from '../../routes/dashboard/bulk/+page.server';
import { getUserByApiKey, issueApiKey } from './api-keys';
import { acceptedVersion } from './creator-terms';
import { HOSTED_CREATOR_TERMS as version } from './scan-policy';
import { setSetting } from './settings';
import { assertSafeTargetUrl } from './url-safety';

vi.mock('./url-safety', () => ({ assertSafeTargetUrl: vi.fn() }));

const hosted = 'https://openqr.xyz';
const guest = { 'X-OpenQR-Accept-Terms': version };
const required = { status: 409, body: { code: 'TERMS_REQUIRED' } };
const text = JSON.stringify({ kind: 'text', payload: { text: 'example' } });
const target = 'https://example.invalid/one';
const link = JSON.stringify({ targetUrl: target });
const csv = 'targetUrl\n' + target;
const count = () => db.prepare('SELECT COUNT(*) FROM qr_codes').pluck().get();
let user: App.Locals['user'];

function event(body: string, headers: Record<string, string> = {}, actor = user, path = '/api/v1/qr') {
  const url = new URL(path, hosted);
  const request = new Request(url, {
    method: 'POST', body,
    headers: { 'Content-Type': body.startsWith('{') ? 'application/json' : 'text/csv', ...headers }
  });
  return { url, request, locals: { user: actor }, cookies: { get: vi.fn(), set: vi.fn() } } as any;
}

const accept = () => acceptTerms(event(JSON.stringify({ version, userId: user!.id })));

beforeEach(() => {
  vi.stubEnv('ORIGIN', '');
  db.exec('DELETE FROM qr_codes; DELETE FROM users;');
  setSetting('PUBLIC_BASE_URL', hosted);
  setSetting('TERMS_VERSION', '2026-05-26');
  setSetting('ENABLE_ANONYMOUS_CREATION', 'true');
  const email = 'creator@example.invalid';
  const id = Number(db.prepare('INSERT INTO users (email) VALUES (?)').run(email).lastInsertRowid);
  user = { id, email, isAdmin: false };
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
  setSetting('PUBLIC_BASE_URL', '');
  setSetting('TERMS_VERSION', '2026-05-26');
});

describe('hosted creator terms', () => {
  it('blocks every create path before reading content, including an older signed-in tab', async () => {
    db.prepare("UPDATE users SET terms_accepted_version = '2026-05-26', terms_accepted_at = CURRENT_TIMESTAMP").run();
    for (const [post, body] of [[create, link], [create, text], [bulk, csv]] as const) {
      const e = event(body);
      await expect(post(e)).rejects.toMatchObject(required);
      expect(e.request.bodyUsed).toBe(false);
      await expect(post(event(body, guest))).rejects.toMatchObject(required);
    }
    expect(await dashboard(event(''))).toMatchObject({ needsTerms: true });
    expect(assertSafeTargetUrl).not.toHaveBeenCalled();
    expect(count()).toBe(0);
    expect((await list(event(''))).ok).toBe(true);
    expect((await create(event(link, {}, user, '/api/v1/qr?preview=1'))).ok).toBe(true);
    expect(count()).toBe(0);
  });

  it('requires terms for usable new static previews, including for guests', async () => {
    const preview = '/api/v1/qr?preview=1';
    await expect(create(event(text, {}, user, preview))).rejects.toMatchObject(required);
    await expect(create(event(text, {}, null, preview))).rejects.toMatchObject(required);
    expect((await create(event(text, guest, null, preview))).ok).toBe(true);
    await accept();
    expect((await create(event(text, {}, user, preview))).ok).toBe(true);
    expect(count()).toBe(0);
  });

  it('keeps the original image and styling available without issuing new static content', async () => {
    db.prepare("INSERT INTO qr_codes (short_code, user_id, kind, target_url) VALUES ('demo', ?, 'text', 'example')").run(user!.id);
    const preview = (value: string) => event(JSON.stringify({
      kind: 'text', shortCode: 'demo', payload: { text: value }
    }), {}, user, '/api/v1/qr?preview=1');
    const existing = (data: object) => ({ ...event(JSON.stringify(data)), params: { short_code: 'demo' } });
    expect((await image(existing({}))).ok).toBe(true);
    expect((await create(preview('example'))).ok).toBe(true);
    await expect(create(preview('changed'))).rejects.toMatchObject(required);
    expect((await edit(existing({ template: 'minimal' }))).ok).toBe(true);
    await expect(edit(existing({ payload: { text: 'changed' } }))).rejects.toMatchObject(required);
    await expect(edit(existing({ target_url: 'changed' }))).rejects.toMatchObject(required);
    expect(db.prepare('SELECT target_url FROM qr_codes').pluck().get()).toBe('example');
    await accept();
    expect((await edit(existing({ payload: { text: 'changed' } }))).ok).toBe(true);
    expect(db.prepare('SELECT target_url FROM qr_codes').pluck().get()).toBe('changed');
  });

  it('requires both a current account version and an acceptance timestamp', async () => {
    db.prepare('UPDATE users SET terms_accepted_version = ?').run(version);
    await expect(create(event(text))).rejects.toMatchObject(required);
    await accept();
    expect(await dashboard(event(''))).toMatchObject({ needsTerms: false });
    expect((await create(event(text))).ok).toBe(true);
    setSetting('TERMS_VERSION', 'later');
    await expect(bulk(event(csv))).rejects.toMatchObject(required);
    expect(count()).toBe(1);
  });

  it('ties the acceptance to the account shown and requires a JSON request', async () => {
    const id = user!.id;
    for (const e of [
      event(JSON.stringify({ version, userId: id + 1 })),
      event(JSON.stringify({ version })),
      event(JSON.stringify({ version, userId: id }), { 'Content-Type': 'text/plain' })
    ]) await expect(acceptTerms(e)).rejects.toMatchObject({ status: 409 });
    expect(acceptedVersion(id)).toBeNull();
  });

  it.each(['Authorization', 'X-API-Key'])('checks the owner for %s without letting a key accept', async header => {
    const { token } = issueApiKey(user!.id, 'test');
    const owner = getUserByApiKey(token);
    const key = { [header]: header === 'Authorization' ? 'Bearer ' + token : token };
    await expect(acceptTerms(event(JSON.stringify({ version, userId: user!.id }), key, owner)))
      .rejects.toMatchObject({ status: 403 });
    await expect(create(event(link, key, owner))).rejects.toMatchObject(required);
    await expect(bulk(event(csv, { ...guest, ...key }, owner))).rejects.toMatchObject(required);
    await expect(bulk(event(csv, { ...guest, ...key }, null))).rejects.toMatchObject(required);
    await accept();
    expect((await create(event(link, key, owner))).ok).toBe(true);
    expect((await bulk(event(csv, key, owner))).ok).toBe(true);
    expect(count()).toBe(2);
  });

  it('requires a current guest declaration per request without creating an account', async () => {
    for (const [post, body] of [[create, link], [create, text], [bulk, csv]] as const) {
      const missing = event(body, {}, null);
      await expect(post(missing)).rejects.toMatchObject(required);
      expect(missing.cookies.set).not.toHaveBeenCalled();
      await expect(post(event(body, { 'X-OpenQR-Accept-Terms': '2026-05-26' }, null))).rejects.toMatchObject(required);
      expect((await post(event(body, guest, null))).ok).toBe(true);
    }
    expect(count()).toBe(3);
    expect(acceptedVersion(user!.id)).toBeNull();
    setSetting('ENABLE_ANONYMOUS_CREATION', 'false');
    await expect(bulk(event(csv, guest, null))).rejects.toMatchObject({ status: 401 });
  });

  it('rechecks after URL validation before saving a new code', async () => {
    await accept();
    vi.mocked(assertSafeTargetUrl).mockImplementationOnce(async () => { setSetting('TERMS_VERSION', 'later'); });
    await expect(create(event(link))).rejects.toMatchObject(required);
    expect(count()).toBe(0);
  });

  it('rechecks before persisting a changed kind or its variants', async () => {
    db.prepare("INSERT INTO qr_codes (short_code, user_id, kind, target_url) VALUES ('demo', ?, 'url', ?)").run(user!.id, target);
    await accept();
    vi.mocked(assertSafeTargetUrl).mockImplementationOnce(async () => { setSetting('TERMS_VERSION', 'later'); });
    const data = { kind: 'text', target_url: 'changed', variants: [{ targetUrl: target }] };
    await expect(edit({ ...event(JSON.stringify(data)), params: { short_code: 'demo' } })).rejects.toMatchObject(required);
    expect(db.prepare('SELECT kind, target_url FROM qr_codes').get()).toEqual({ kind: 'url', target_url: target });
    expect(db.prepare('SELECT COUNT(*) FROM qr_variants').pluck().get()).toBe(0);
  });

  it('stops on a mid-import change and reports only committed rows as created', async () => {
    await accept();
    vi.mocked(assertSafeTargetUrl).mockImplementationOnce(async () => {})
      .mockImplementationOnce(async () => { setSetting('TERMS_VERSION', 'later'); });
    const r = await bulk(event([csv, target, target].join('\n')));
    expect((await r.json()).data).toMatchObject({ created: 1, failed: 2, results: [
      { row: 2, success: true }, { row: 3, success: false, error: expect.stringContaining('/terms') },
      { row: 4, success: false }
    ] });
    expect(assertSafeTargetUrl).toHaveBeenCalledTimes(2);
    expect(count()).toBe(1);
  });

  it('leaves independent installations on their existing API contract', async () => {
    setSetting('PUBLIC_BASE_URL', '');
    const url = 'https://self.example.invalid/api/v1/qr';
    expect((await create(event(text, {}, null, url))).ok).toBe(true);
    expect((await bulk(event(csv, {}, user, url + '/bulk'))).ok).toBe(true);
    expect(count()).toBe(2);
  });
});
