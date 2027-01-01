import { acceptedVersion } from '$lib/server/creator-terms';
import { creatorTermsVersion, hostedScans } from '$lib/server/scan-policy';
import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
  if (!locals.user) {
    throw redirect(302, '/login');
  }
  const needsTerms = hostedScans(url.hostname) && acceptedVersion(locals.user.id) !== creatorTermsVersion(url.hostname);
  return { user: locals.user, needsTerms };
};
