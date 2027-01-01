import { describe, expect, it } from 'vitest';
import { getTermsSections, termsOperator, type TermsContext } from './terms';

function context(overrides: Partial<TermsContext> = {}): TermsContext {
  return {
    version: '2026-05-26',
    brandName: 'Open-QR',
    operator: 'Example AS',
    contactEmail: 'privacy@example.com',
    publicBaseUrl: 'https://qr.example.com',
    staleAccountDays: 30,
    mailProvider: 'smtp',
    threatChecks: false,
    plausibleEnabled: false,
    plausibleDomain: '',
    ...overrides
  };
}

describe('terms privacy text', () => {
  it('links the provider register only on the maintainer instance', () => {
    for (const hostname of ['openqr.xyz', 'www.openqr.xyz']) {
      const sections = getTermsSections(context(), hostname);
      const operator = 'Ogard Labs AS (Norwegian organisation number 938 990 948)';
      expect(termsOperator(context(), hostname)).toBe(operator);
      expect(sections[0].body.join(' ')).toContain(operator);
      const privacy = sections.find(s => s.id === 'privacy');
      expect(privacy?.body.join(' ')).toContain(operator);
      expect(privacy?.providerRegisterUrl).toBe('https://ogardlabs.no/legal/subprocessors/#openqr');
      expect(privacy?.body.join(' ')).toContain('EU/EEA');
      expect(privacy?.body.join(' ')).not.toContain('Resend');
      const email = getTermsSections(context({ mailProvider: 'resend' }), hostname);
      expect(email.find(s => s.id === 'privacy')?.providerRegisterUrl).toBe(privacy?.providerRegisterUrl);
      expect(email.flatMap(s => s.body).join(' ')).not.toContain('Resend');
      expect(email.flatMap(s => s.body).join(' ')).toContain('recipient address and login-code email');
      expect(email.flatMap(s => s.body).join(' ')).toContain('delivery logs in the US');
    }
    const other = getTermsSections(context(), 'qr.example.com');
    expect(termsOperator(context(), 'qr.example.com')).toBe('Example AS');
    expect(other.flatMap(s => s.body).join(' ')).not.toContain('Ogard Labs AS');
    expect(other.some(s => s.providerRegisterUrl)).toBe(false);
    expect(other.flatMap(s => s.body).join(' ')).not.toContain('EU/EEA');
  });

  it('describes the configured cleanup, email delivery and optional threat checks', () => {
    const notice = (overrides: Partial<TermsContext>) =>
      getTermsSections(context(overrides), 'qr.example.com').flatMap(section => section.body).join(' ');
    expect(notice({ staleAccountDays: 17 })).toContain('more than 17 days');
    expect(notice({ staleAccountDays: 0 })).toContain('cleanup of empty accounts is disabled');
    expect(notice({ mailProvider: 'resend', threatChecks: true })).toContain('Resend receives');
    expect(notice({ threatChecks: true })).toContain('External threat checks');
    expect(notice({})).not.toContain('External threat checks');
  });

  it('covers static content, claim cookies, and optional scan details without promising anonymous logs', () => {
    const notice = getTermsSections(context({ threatChecks: true }), 'openqr.xyz')
      .flatMap(section => section.body).join(' ');
    for (const detail of ['Drafts exclude Wi-Fi network details and redirect passwords',
      'sends network details only when you generate the code', 'Older drafts may contain Wi-Fi passwords',
      'openqr_claims', '90 days', 'withdrawal receipt',
      'Expiry stops redirects', 'PhishTank', 'within 30 days of copying', 'Datatilsynet']) {
      expect(notice).toContain(detail);
    }
    expect(notice).not.toContain('one functional cookie');
    expect(notice.match(/weekly digest/g)).toHaveLength(1);
  });

  it('distinguishes hosted website consent from the product terms and scan logs', () => {
    for (const hostname of ['openqr.xyz', 'www.openqr.xyz']) {
      const sections = getTermsSections(context({
        plausibleEnabled: true, plausibleDomain: hostname, contactEmail: 'henrik@ogard.no'
      }), hostname);
      const website = sections.find(section => section.id === 'website-analytics')?.body.join(' ');
      expect(website).toContain(`The choice is available on ${hostname} only.`);
      expect(website).toContain('Since 1 January 2027');
      expect(website).toContain('If “Site stats” is missing, this page sends no Plausible request.');
      expect(sections.flatMap(s => s.body).join(' ')).not.toContain('counts this view');
      for (const detail of [
        'Allow once', 'No thanks', 'Do Not Track', 'Global Privacy Control',
        'Ogard Labs AS', 'analytics.ogard.cloud in Germany', 'IP address and browser details',
        'daily visitors', 'approximate country', 'search, social, this site, other or direct/unknown',
        'no cookies or browser storage', 'withdraw consent', 'henrik@ogard.no',
        'previously counted visits automatically', 'Older records may include referring sites',
        'technical request counts to expire after 90 days', 'Backups expire separately',
        'browser gets no receipt', 'We never retry'
      ]) {
        expect(website).toContain(detail);
      }
      const basis = sections.find(section => section.heading.includes('Legal basis'))!.body;
      expect(basis).toContainEqual(expect.stringMatching(/consent for optional website statistics .*6\(1\)\(a\)/));
      expect(sections.flatMap(s => s.body).join(' ')).toContain('no extra browser request');
      expect(basis).toContainEqual(expect.stringMatching(/You can object.*response totals/));
      expect(basis).not.toContainEqual(expect.stringMatching(/public page counts.*legitimate interests/));
      expect(basis).toContainEqual(expect.stringMatching(/consent for optional scan details/));
      expect(basis).toContainEqual(expect.stringMatching(/legitimate interests.*simple running total/));
      const scan = sections.find(s => s.id === 'scan-privacy')!.body.join(' ');
      expect(scan).toMatch(/30 days from the original scan/);
      expect(scan).toMatch(/one code and UTC day/);
      expect(scan).toContain('do not offer individual scan feeds or send scan webhooks');
      expect(scan).toContain('Withdraw at any time without signing in');
      expect(sections.flatMap(s => s.body).join(' ')).not.toMatch(/When a code owner enables a scan webhook|recent scan times/);
    }
  });

  it('limits hosted redirect counting to ordinary codes without personalisation', () => {
    for (const hostname of ['openqr.xyz', 'www.openqr.xyz']) {
      const sections = getTermsSections(context(), hostname);
      const service = sections.find(s => s.heading === '2. The Service')!.body.join(' ');
      expect(service).toContain('Do not assign a code or destination to one recipient');
      expect(service).toContain('Both choices add one');
      expect(service).toContain('Only visitors who agree contribute to detailed reports');
      const scan = sections.find(s => s.id === 'scan-privacy')!.body.join(' ');
      expect(scan).toContain('open the destination without sharing details');
      expect(scan).toMatch(/Next to the code.*both choices count.*optional.*how to object/);
      const basis = sections.find(s => s.heading.includes('Legal basis'))!.body;
      expect(basis).toContainEqual(expect.stringMatching(/ordinary, non-personalised codes.*legitimate interests.*running total.*object without an account/));
    }
    const selfHosted = getTermsSections(context(), 'qr.example.com');
    expect(selfHosted.flatMap(s => s.body).join(' ')).not.toContain('non-personalised');
  });

  it('keeps self-hosted operator details separate and omits the choice for disabled or unmatched sites', () => {
    const options = context({ plausibleEnabled: true, plausibleDomain: 'qr.example.com' });
    const sections = getTermsSections(options, 'qr.example.com');
    expect(sections.find(s => s.id === 'privacy')?.body.join(' ')).toContain('qr.example.com');
    const website = sections.find(s => s.id === 'website-analytics')?.body.join(' ');
    expect(website).toContain('Plausible');
    expect(website).toContain('privacy@example.com');
    expect(sections.flatMap(s => s.body).join(' ')).not.toMatch(/response totals|host may total/);
    expect(website).not.toMatch(/Ogard Labs|ogard\.cloud|Germany|90 days|previously counted visits|1 January 2027/);
    for (const settings of [{ plausibleEnabled: false }, { plausibleDomain: 'openqr.xyz' }, { plausibleDomain: '' }]) {
      const inactive = getTermsSections({ ...options, ...settings }, 'qr.example.com');
      expect(inactive.some(s => s.id === 'website-analytics')).toBe(false);
      expect(inactive.flatMap(s => s.body).join(' ')).not.toMatch(/Plausible|optional website statistics/);
    }
  });
});
