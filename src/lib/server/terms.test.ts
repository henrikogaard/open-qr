import { describe, expect, it } from 'vitest';
import { getTermsSections, type TermsContext } from './terms';

function context(overrides: Partial<TermsContext> = {}): TermsContext {
  return {
    version: '2026-05-26',
    brandName: 'Open-QR',
    operator: 'Example AS',
    contactEmail: 'privacy@example.com',
    publicBaseUrl: 'https://qr.example.com',
    plausibleEnabled: false,
    plausibleDomain: '',
    ...overrides
  };
}

describe('terms privacy text', () => {
  it('names the infrastructure providers only on the maintainer instance', () => {
    for (const hostname of ['openqr.xyz', 'www.openqr.xyz']) {
      expect(getTermsSections(context(), hostname).flatMap(section => section.body).join(' ')).toContain('Hetzner');
    }
    expect(getTermsSections(context(), 'qr.example.com').flatMap(section => section.body).join(' ')).not.toContain('Hetzner');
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
