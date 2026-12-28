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

  it('covers static content, claim cookies, and individual scan details without promising anonymous logs', () => {
    const notice = getTermsSections(context({ threatChecks: true }), 'openqr.xyz')
      .flatMap(section => section.body).join(' ');
    for (const detail of ['Drafts exclude Wi-Fi network details and redirect passwords',
      'sends network details only when you generate the code', 'Older drafts may contain Wi-Fi passwords',
      'openqr_claims', '90 days', 'recent scan times',
      'Expiry stops redirects', 'PhishTank', 'within 30 days of copying', 'Datatilsynet']) {
      expect(notice).toContain(detail);
    }
    expect(notice).not.toContain('one functional cookie');
    expect(notice.match(/weekly digest/g)).toHaveLength(1);
  });

  it('discloses Plausible when the integration is enabled', () => {
    const sections = getTermsSections(
      context({ plausibleEnabled: true, plausibleDomain: 'qr.example.com' }), 'qr.example.com'
    );

    const dataCollection = sections.find((section) => section.heading.includes('What is collected'));

    expect(dataCollection?.body.join('\n')).toContain('Plausible');
    expect(dataCollection?.body.join('\n')).toContain('qr.example.com');
  });
});
