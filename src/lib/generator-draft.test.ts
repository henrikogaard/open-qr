import { describe, expect, it } from 'vitest';
import { draftContent } from './generator-draft';
import { EMPTY_UTM } from './utm';

const legacy = {
  targetUrl: 'https://example.test/',
  utm: { ...EMPTY_UTM, campaign: 'example' },
  expiresAt: '2030-01-02',
  password: 'redirect-example',
  payload: {
    wifi: { ssid: 'example-wifi', encryption: 'WPA', password: 'wifi-example' },
    text: { text: 'notes' },
    vcard: { email: 'contact@example.test' }
  }
};

describe('generator draft content', () => {
  it('keeps only the content type for Wi-Fi, including on legacy restore', () => {
    expect(draftContent({ ...legacy, kind: 'wifi' })).toEqual({ kind: 'wifi' });
  });

  it('omits all static payloads and the password for URL drafts', () => {
    const { targetUrl, utm, expiresAt } = legacy;
    expect(draftContent({ ...legacy, kind: 'url' })).toEqual({ kind: 'url', targetUrl, utm, expiresAt });
  });

  it.each(['text', 'vcard', 'event', 'email', 'sms', 'geo'])('only keeps the selected %s form', (kind) => {
    const payload = { ...legacy.payload, [kind]: { field: 'active' } };
    expect(draftContent({ ...legacy, payload, kind })).toEqual({ kind, payload: { [kind]: { field: 'active' } } });
  });

  it('discards content for unknown modes', () => {
    expect(draftContent({ ...legacy, kind: 'unknown' })).toEqual({ kind: 'url' });
  });
});
