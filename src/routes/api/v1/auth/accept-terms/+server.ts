import { creatorTermsVersion, hostedScans } from '$lib/server/scan-policy';
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/db';

/**
 * Record that the current user has accepted the current Terms version.
 * Anonymous callers don't need this — their acceptance is captured by the
 * client-side checkbox on the generator form (no server-side identity to bind
 * to). Logged-in users persist acceptance so the checkbox stops appearing.
 */
export const POST: RequestHandler = async ({ locals, request, url }) => {
  if (!locals.user) {
    throw error(401, 'Authentication required');
  }
  const hosted = hostedScans(url?.hostname);
  const displayed = hosted ? (await request.json().catch(() => null))?.version : null;
  const version = creatorTermsVersion(url?.hostname);
  // Never upgrade an acceptance from an old tab to an unseen revision.
  if (hosted && (!version || displayed !== version)) {
    throw error(409, 'Reload to review the current terms');
  }
  db.prepare(
    'UPDATE users SET terms_accepted_at = CURRENT_TIMESTAMP, terms_accepted_version = ? WHERE id = ?'
  ).run(version, locals.user.id);
  return json({ success: true, data: { version } });
};
