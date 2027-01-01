import { afterEach, describe, expect, it, vi } from 'vitest';
import { offerPageCount } from './public-analytics';

const state = {
  enabled: true, domain: 'openqr.xyz', scriptSrc: 'https://analytics.ogard.cloud/js/script.js',
  url: new URL('https://openqr.xyz/?secret=test#private'), authenticated: false,
  dnt: null as string | null, gpc: false, topLevel: true
};
const click = { isTrusted: true };
const panel = { matches: (s: string) => s === ':popover-open', hidePopover: vi.fn() };

function browser(referrer = 'https://www.google.no/private?q=secret') {
  const read = vi.fn(() => referrer);
  const request = vi.fn<typeof fetch>().mockResolvedValue(new Response());
  vi.stubGlobal('document', { get referrer() { return read(); } });
  vi.stubGlobal('fetch', request);
  return { read, request };
}

afterEach(() => vi.unstubAllGlobals());

describe('optional public page counts', () => {
  it('never reads the referrer or sends on load, a hidden or synthetic click, or a refusal', () => {
    const { read, request } = browser();
    const offer = offerPageCount(() => state)!;
    expect(offer.choose({ isTrusted: false }, panel, true)).toBeUndefined();
    expect(offer.choose(click, { ...panel, matches: () => false }, true)).toBeUndefined();
    expect(offer.choose(click, panel, false)?.message).toBe('No count sent');
    expect(offer.choose(click, panel, true)).toBeUndefined();
    expect(read).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
  });

  it('sends one canonical pageview after agreement with no credentials, referrer or redirects', async () => {
    const { read, request } = browser();
    const offer = offerPageCount(() => state)!;
    expect(offer.hosted).toBe(true);
    expect(read).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
    const answer = offer.choose(click, panel, true)!;
    expect(offer.choose(click, panel, true)).toBeUndefined();
    expect(await answer.result).toBe(true);
    expect(read).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith('https://analytics.ogard.cloud/api/event', {
      method: 'POST', credentials: 'omit', referrer: '', referrerPolicy: 'no-referrer',
      redirect: 'error', cache: 'no-store', keepalive: true,
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({
        name: 'pageview', domain: 'openqr.xyz', url: 'https://openqr.xyz/',
        props: { source_group: 'search' }
      })
    });
  });

  it.each([
    ['', 'direct-or-unknown'], ['bad address', 'direct-or-unknown'], ['file:///private', 'direct-or-unknown'],
    ['https://openqr.xyz/go/private', 'same-site'], ['https://www.openqr.xyz/', 'same-site'],
    ['https://google.com/', 'search'], ['http://images.search.yahoo.com/', 'search'],
    ['https://m.facebook.com/', 'social'], ['https://t.co/private', 'social'],
    ['https://notgoogle.com/', 'other'], ['https://x.com.example/', 'other'],
    ['https://private.example/path?q=a#b', 'other']
  ])('reduces %s to %s on the terms page', (referrer, group) => {
    const { request } = browser(referrer);
    const url = new URL('https://openqr.xyz/terms?email=private#privacy');
    offerPageCount(() => ({ ...state, url }))!.choose(click, panel, true);
    expect(JSON.parse(request.mock.calls[0]![1]!.body as string)).toEqual({
      name: 'pageview', domain: 'openqr.xyz', url: 'https://openqr.xyz/terms',
      props: { source_group: group }
    });
  });

  it('keeps relative collector configuration and identifies self-hosted sites', () => {
    for (const [scriptSrc, origin] of [['/js/script.js', 'https://qr.example'], ['//stats.example/js/script.js', 'https://stats.example']]) {
      const { request } = browser();
      const offer = offerPageCount(() => ({ ...state, domain: 'qr.example', url: new URL('https://qr.example'), scriptSrc }))!;
      expect(offer.hosted).toBe(false);
      offer.choose(click, panel, true);
      expect(request.mock.calls[0]![0]).toBe(origin + '/api/event');
    }
  });

  it('excludes signed-in visitors, private routes, frames, privacy signals and invalid settings, even at click time', () => {
    const { read, request } = browser();
    const routes = ['/login', '/verify-otp', '/dashboard', '/go/private', '/report/private', '/status', '/admin', '/terms/private'];
    for (const change of [
      ...routes.map(path => ({ url: new URL('https://openqr.xyz' + path) })),
      { authenticated: true }, { enabled: false }, { topLevel: false }, { dnt: '1' }, { dnt: 'yes' }, { gpc: true },
      { domain: '' }, { scriptSrc: '' }, { scriptSrc: 'https://[' }, { scriptSrc: 'http://analytics.example/js/script.js' },
      { scriptSrc: 'https://user:pass@stats.example/' }, { url: new URL('https://staging.openqr.xyz/') },
      { url: new URL('http://openqr.xyz/') }, { url: new URL('https://www.openqr.xyz/') }
    ]) {
      let active = state;
      const offer = offerPageCount(() => active)!;
      active = { ...state, ...change };
      expect(offerPageCount(() => active)).toBeNull();
      expect(offer.choose(click, panel, true)?.message).toBe('No count sent');
    }
    for (const change of [{ url: new URL('https://openqr.xyz/terms') }, { scriptSrc: 'https://other.example/' }]) {
      let active = state;
      const offer = offerPageCount(() => active)!;
      active = { ...state, ...change };
      expect(offer.choose(click, panel, true)?.message).toBe('No count sent');
    }
    expect(read).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
  });

  it('does not retry a failed request or remember a choice on a new page', async () => {
    const { request } = browser();
    request.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(new Response(null, { status: 400 }));
    for (let view = 0; view < 2; view++) {
      const offer = offerPageCount(() => state)!;
      expect(request).toHaveBeenCalledTimes(view);
      expect(await offer.choose(click, panel, true)?.result).toBe(false);
      expect(offer.choose(click, panel, true)).toBeUndefined();
      expect(request).toHaveBeenCalledTimes(view + 1);
    }
  });
});
