import { error } from '@sveltejs/kit';
import { db } from '$lib/db';
import { extractApiKey } from './api-keys';
import { creatorTermsVersion, hostedScans } from './scan-policy';

export function acceptedVersion(userId: number): string | null {
  return db.prepare(`
    SELECT terms_accepted_version FROM users
    WHERE id = ? AND terms_accepted_at IS NOT NULL
  `).pluck().get(userId) as string | undefined ?? null;
}

// Check before reading the payload, and again after async validation before
// persisting each code. Creator acceptance is unrelated to a visitor's choice.
export function requireCreatorTerms(request: Request, userId: number | undefined, hostname: string) {
  if (!hostedScans(hostname)) return;
  const version = creatorTermsVersion(hostname);
  const guestVersion = request.headers.get('X-OpenQR-Accept-Terms');
  if (userId !== undefined) {
    // Keys inherit the account decision. A guest declaration cannot upgrade it.
    if (version && guestVersion === null && acceptedVersion(userId) === version) return;
  } else if (!extractApiKey(request.headers) && version && guestVersion === version) {
    return;
  }
  throw error(409, {
    code: 'TERMS_REQUIRED',
    message: 'Read the current terms at /terms. Reload the generator to accept before creating codes.'
  });
}
