import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { withdrawScan } from '$lib/server/scan-choice';
import { hostedScans } from '$lib/server/scan-policy';

function checkHost(url: URL) {
  if (!hostedScans(url.hostname)) throw error(404, 'Scan choices unavailable');
}

export const load: PageServerLoad = ({ url }) => {
  checkHost(url);
  return {};
};

export const actions: Actions = {
  default: async ({ request, url }) => {
    checkHost(url);
    const receipt = (await request.formData()).get('receipt');
    if (typeof receipt !== 'string' || !withdrawScan(receipt.trim())) {
      return fail(400, { missing: true });
    }
    return { withdrawn: true };
  }
};
