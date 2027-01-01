type State = {
  enabled: boolean; domain: string; scriptSrc: string; url: URL;
  authenticated: boolean; dnt: string | null; gpc: boolean; topLevel: boolean;
};

type Panel = { matches(selector: string): boolean; hidePopover(): void };

export function isHostedOpenQR(hostname: string) {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  return host === 'openqr.xyz' || host === 'www.openqr.xyz';
}

function publicPage(state: State) {
  if (!state.enabled || state.authenticated || !state.topLevel || state.gpc || state.dnt === '1' || state.dnt === 'yes') return null;
  if (state.url.protocol !== 'https:' || state.url.hostname !== state.domain) return null;
  if (!['/', '/terms'].includes(state.url.pathname) || !state.scriptSrc?.trim()) return null;
  try {
    const collector = new URL(state.scriptSrc, state.url.origin);
    if (collector.protocol !== 'https:' || collector.username || collector.password) return null;
    return {
      endpoint: collector.origin + '/api/event',
      domain: state.domain,
      url: state.url.origin + state.url.pathname
    };
  } catch { return null; }
}

// Only called after agreement. The referring address stays in this browser.
function sourceGroup(domain: string) {
  try {
    const { protocol, hostname } = new URL(document.referrer);
    if (protocol !== 'https:' && protocol !== 'http:') return 'direct-or-unknown';
    const siteDomain = domain.replace(/^www\./, '');
    if (hostname === siteDomain || hostname === 'www.' + siteDomain) return 'same-site';
    const matches = (site: string) => hostname === site || hostname.endsWith('.' + site);
    if (['google.com', 'google.no', 'bing.com', 'duckduckgo.com', 'search.yahoo.com'].some(matches)) return 'search';
    if (['facebook.com', 'instagram.com', 'linkedin.com', 'reddit.com', 'x.com', 't.co', 'bsky.app', 'youtube.com'].some(matches)) return 'social';
    return 'other';
  } catch { return 'direct-or-unknown'; }
}

// A new public page mounts a fresh choice. A change of fragment cannot reset it.
export function offerPageCount(current: () => State) {
  const page = publicPage(current());
  if (!page) return null;
  let answered = false;

  return {
    hosted: isHostedOpenQR(page.domain),
    choose(event: Pick<MouseEvent, 'isTrusted'>, panel: Panel, allow: boolean) {
      if (answered || !event.isTrusted || !panel.matches(':popover-open')) return;
      answered = true;
      panel.hidePopover();
      const view = allow && publicPage(current());
      if (!view || view.url !== page.url || view.endpoint !== page.endpoint) {
        return { message: 'Skipped' };
      }

      const result = fetch(view.endpoint, {
        method: 'POST', credentials: 'omit', referrer: '', referrerPolicy: 'no-referrer',
        redirect: 'error', cache: 'no-store', keepalive: true,
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          name: 'pageview', domain: view.domain, url: view.url,
          props: { source_group: sourceGroup(view.domain) }
        })
      }).then(response => response.ok, () => false);
      return { message: 'Allowed once', result };
    }
  };
}
