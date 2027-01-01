import type { PageServerLoad } from './$types';
import { getTermsContext, getTermsSections, termsOperator } from '$lib/server/terms';

export const load: PageServerLoad = async ({ url }) => {
  const ctx = getTermsContext(url.hostname);
  return {
    terms: {
      ...ctx,
      operator: termsOperator(ctx, url.hostname),
      sections: getTermsSections(ctx, url.hostname)
    }
  };
};
