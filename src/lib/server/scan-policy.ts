import { error } from '@sveltejs/kit';
import { isHostedOpenQR } from '$lib/public-analytics';
import { getSetting, setSetting } from './settings';

const marker = 'HOSTED_SCAN_POLICY';
const policy = 'openqr.xyz/1';

function hostedUrl(url: string) {
  try {
    return isHostedOpenQR(new URL(url).hostname);
  } catch {
    return false;
  }
}

// Preserve the installation's policy across restarts and configuration loss.
// A request Host header must never opt an independent database into deletion.
export function initScanPolicy() {
  if (getSetting(marker) === policy) return;
  if (hostedUrl(process.env.ORIGIN || '') || hostedUrl(getSetting('PUBLIC_BASE_URL'))) {
    setSetting(marker, policy);
    return;
  }
  // Stop before housekeeping if the deployment advertises our hosts but
  // neither trusted canonical address has been configured on first boot.
  if ((process.env.COOLIFY_FQDN || '').split(',').some(name => isHostedOpenQR(name.trim())) ||
      (process.env.COOLIFY_URL || '').split(',').some(hostedUrl)) {
    throw new Error('Configure the hosted OpenQR origin before startup');
  }
}

export function hostedOrigin(hostname: string, publicBase: string): boolean {
  return isHostedOpenQR(hostname) || hostedUrl(process.env.ORIGIN || '') ||
    hostedUrl(publicBase) || getSetting(marker) === policy;
}

export function hostedScans(hostname = ''): boolean {
  const hosted = hostedOrigin('', getSetting('PUBLIC_BASE_URL'));
  if (!hosted && isHostedOpenQR(hostname)) {
    throw error(503, 'Hosted scan policy is not configured');
  }
  return hosted;
}

// The Node adapter can use a fixed ORIGIN for both public hostnames. Send
// the visitor to that origin before a native POST, retaining the normal
// same-origin form checks. Never derive a redirect destination from a header.
export function canonicalScanPage(url: URL, headers: Headers): string | null {
  if (url.protocol !== 'https:' || !isHostedOpenQR(url.hostname)) return null;
  const alias = (headers.get('host') || '').toLowerCase().replace(/:443$/, '');
  if (!isHostedOpenQR(alias) || alias === url.hostname) return null;
  return url.origin + url.pathname;
}

// Publish the hosted revision and the generator prompt in one release. A
// later explicit terms revision and independent installations keep their
// configured version. Never rewrite acceptances or the configured version on startup.
export const HOSTED_CREATOR_TERMS = '2027-01-01';

export function creatorTermsVersion(hostname = '') {
  const configured = getSetting('TERMS_VERSION', '2026-05-26');
  return hostedScans(hostname) && (!configured || configured === '2026-05-26')
    ? HOSTED_CREATOR_TERMS : configured;
}

export function scanSource(hosted: boolean) {
  return hosted ? 'consented_scans' : 'scan_logs';
}
