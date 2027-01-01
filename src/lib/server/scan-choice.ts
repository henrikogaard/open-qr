import { createHash, createHmac, randomBytes } from 'node:crypto';
import { isIP } from 'node:net';
import { db } from '$lib/db';
import { getSetting } from './settings';
import { detectCountry, detectDeviceClass } from './scan-meta';
import { resolveTarget, type ResolvedTarget } from './variants';
import { isAllowedScheme } from './blacklist';

// The revision identifies the actual choice copy, independent of creator terms.
export const SCAN_NOTICE = 'scan-choice-1';
const lifetimeMs = 10 * 60 * 1000;
const capacity = 4096;
type Code = { id: number; target_url: string; user_id: number | null };
type Offer = { expires: number; rolls: number[]; binding: string };
const pending = new Map<string, Offer>();

function digest(text: string) {
  return createHash('sha256').update(text).digest('hex');
}

function resolveOffer(qr: Code, rolls: number[]) {
  let next = 0;
  const target = resolveTarget(qr, { random: () => rolls[next++] });
  const binding = digest(JSON.stringify([SCAN_NOTICE, qr.id, qr.user_id, target.url, target.variantId]));
  return { target, binding };
}

export function destinationLabel(url: string) {
  const target = new URL(url);
  return target.host || ({ 'mailto:': 'Email app', 'tel:': 'Phone app', 'sms:': 'Messages app' }[target.protocol] ?? 'External app');
}

// Single-process service. The only pending state is a short-lived random ticket,
// a digest of the choice and the rolls for a stable A/B assignment. No visitor
// data, cookies or durable writes. Restart or eviction just refreshes the choice.
export function offerScan(qr: Code) {
  const now = Date.now();
  for (const [ticket, offer] of pending) {
    if (offer.expires > now && pending.size < capacity) break;
    pending.delete(ticket);
  }
  const rolls = [Math.random(), Math.random()];
  const { target, binding } = resolveOffer(qr, rolls);
  const ticket = randomBytes(24).toString('base64url');
  pending.set(ticket, { expires: now + lifetimeMs, rolls, binding });
  return { ticket, targetHost: destinationLabel(target.url) };
}

export function takeOffer(qr: Code, ticket: string): ResolvedTarget | null {
  const offer = pending.get(ticket);
  pending.delete(ticket);
  if (!offer || offer.expires <= Date.now()) return null;
  const { target, binding } = resolveOffer(qr, offer.rolls);
  if (binding !== offer.binding || !isAllowedScheme(target.url).allowed) return null;
  return target;
}

// This is reached only for an affirmative POST. The grouping key changes per
// code and UTC day. Missing address data must not group unrelated visitors.
export function recordChoice(qrId: number, variantId: number | null, headers: Headers) {
  const device = detectDeviceClass(headers.get('user-agent'));
  const pepper = getSetting('IP_HASH_PEPPER');
  if (device === 'bot' || !pepper) return null;
  const address = headers.get('x-forwarded-for')?.split(',')[0].trim() || '';
  const timestamp = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const key = isIP(address)
    ? createHmac('sha256', pepper).update(JSON.stringify(['scan', qrId, timestamp.slice(0, 10), address])).digest('hex')
    : randomBytes(32).toString('hex');
  const receipt = randomBytes(18).toString('base64url');
  db.prepare(`INSERT INTO scan_logs
      (qr_code_id, timestamp, ip_hash, country, device_class, variant_id, consent_version, withdrawal_hash)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(qrId, timestamp, key, detectCountry(headers), device, variantId, SCAN_NOTICE, digest(receipt));
  return receipt;
}

export function withdrawScan(receipt: string): boolean {
  if (!/^[A-Za-z0-9_-]{24}$/.test(receipt)) return false;
  return db.prepare('DELETE FROM scan_logs WHERE withdrawal_hash = ? AND consent_version IS NOT NULL')
    .run(digest(receipt)).changes === 1;
}
