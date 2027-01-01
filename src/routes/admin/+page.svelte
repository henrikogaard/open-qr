<script>
  // @ts-nocheck
  import { onMount } from 'svelte';
  import { confirmDialog } from '$lib/stores/confirm';
  import Navbar from '$lib/components/Navbar.svelte';
  
  export let data;
  
  let activeTab = 'qrs';
  let loading = true;
  let qrCodes = [];
  let blacklist = { enabled: true, suspiciousEnabled: true, patterns: [] };
  let settings = {};
  let analytics = {};
  let reports = [];
  let newPattern = '';
  let isRegex = false;

  /** @type {{ type: 'success' | 'danger'; text: string } | null} */
  let toast = null;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let toastTimer;

  /**
   * @param {'success' | 'danger'} type
   * @param {string} text
   */
  function notify(type, text) {
    toast = { type, text };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast = null), 2500);
  }

  const SETTING_LABELS = {
    BRAND_NAME: 'brand name',
    PUBLIC_BASE_URL: 'public base URL',
    ENABLE_OTP_AUTH: 'OTP auth',
    ENABLE_ANONYMOUS_CREATION: 'anonymous creation',
    ENABLE_CUSTOM_SLUGS: 'custom slugs',
    CUSTOM_SLUGS_ADMIN_ONLY: 'custom-slug admin limit',
    ENABLE_DESTINATION_INTERSTITIAL: 'destination interstitial',
    ENABLE_WEEKLY_DIGEST: 'weekly scan digests',
    ENABLE_SIGNUP_CAPTCHA: 'login verification',
    PURGE_STALE_USERS_DAYS: 'stale account purge',
    ENABLE_THREAT_INTEL: 'external URL checks',
    THREAT_INTEL_FAIL_CLOSED: 'fail-closed mode',
    ENABLE_WEB_RISK: 'Google Web Risk',
    WEB_RISK_API_KEY: 'Web Risk API key',
    ENABLE_URLHAUS: 'URLhaus',
    URLHAUS_AUTH_KEY: 'URLhaus key',
    ENABLE_PHISHTANK: 'PhishTank',
    PHISHTANK_APP_KEY: 'PhishTank key',
    ENABLE_SPAMHAUS_DBL: 'Spamhaus DBL',
    SPAMHAUS_DBL_ZONE: 'Spamhaus zone',
    ENABLE_PLAUSIBLE: 'Plausible',
    PLAUSIBLE_DOMAIN: 'Plausible domain',
    PLAUSIBLE_SCRIPT_SRC: 'Plausible script URL'
  };
  /** @param {string} key */
  const labelFor = (key) => SETTING_LABELS[key] || key;
  
  onMount(() => {
    loadData();
  });
  
  async function loadData() {
    try {
      await Promise.all([
        loadQRs(),
        loadBlacklist(),
        loadSettings(),
        loadAnalytics(),
        loadReports()
      ]);
    } finally {
      loading = false;
    }
  }
  
  async function loadQRs() {
    const response = await fetch('/api/v1/admin/qr');
    const result = await response.json();
    if (result.success) qrCodes = result.data;
  }
  
  async function loadBlacklist() {
    const response = await fetch('/api/v1/admin/blacklist');
    const result = await response.json();
    if (result.success) blacklist = result.data;
  }
  
  async function loadSettings() {
    const response = await fetch('/api/v1/admin/settings');
    const result = await response.json();
    if (result.success) settings = result.data;
  }
  
  async function loadAnalytics() {
    const response = await fetch('/api/v1/admin/analytics');
    const result = await response.json();
    if (result.success) analytics = result.data;
  }

  async function loadReports() {
    const response = await fetch('/api/v1/admin/reports');
    const result = await response.json();
    if (result.success) reports = result.data;
  }
  
  async function addPattern() {
    if (!newPattern.trim()) return;
    try {
      const response = await fetch('/api/v1/admin/blacklist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pattern: newPattern, isRegex })
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error?.message || result.message || 'Add failed');
      newPattern = '';
      isRegex = false;
      await loadBlacklist();
      notify('success', 'Pattern added');
    } catch (err) {
      notify('danger', `Could not add pattern — ${err instanceof Error ? err.message : 'request failed'}`);
    }
  }

  async function removePattern(id) {
    await fetch(`/api/v1/admin/blacklist?id=${id}`, { method: 'DELETE' });
    await loadBlacklist();
    notify('success', 'Pattern removed');
  }

  async function deleteQR(shortCode) {
    const ok = await confirmDialog({
      title: `Delete /go/${shortCode}?`,
      message: 'Removes the code for every scanner. The owner will not be notified.',
      confirmLabel: 'Delete',
      danger: true
    });
    if (!ok) return;
    await fetch(`/api/v1/qr/${shortCode}`, { method: 'DELETE' });
    await loadQRs();
    await loadAnalytics();
  }
  
  async function toggleBlacklist(enabled) {
    await fetch('/api/v1/admin/blacklist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled })
    });
    await loadBlacklist();
    notify('success', enabled ? 'Blacklist enabled' : 'Blacklist disabled');
  }

  async function toggleSuspicious(enabled) {
    await fetch('/api/v1/admin/blacklist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ suspiciousEnabled: enabled })
    });
    await loadBlacklist();
    notify('success', enabled ? 'Suspicious-URL blocking enabled' : 'Suspicious-URL blocking disabled');
  }
  
  /**
   * @param {string} key
   * @param {string} value
   */
  async function updateSetting(key, value) {
    try {
      const response = await fetch('/api/v1/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: value })
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error?.message || result.message || 'Save failed');
      }
      settings = { ...settings, [key]: value };
      notify('success', `Saved ${labelFor(key)}`);
    } catch (err) {
      notify('danger', `Could not save ${labelFor(key)} — ${err instanceof Error ? err.message : 'request failed'}`);
    }
  }

  async function toggleSetting(key, checked) {
    await updateSetting(key, checked ? 'true' : 'false');
  }

  async function updateReportStatus(id, status) {
    try {
      const response = await fetch('/api/v1/admin/reports', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status })
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error?.message || result.message || 'Update failed');
      await loadReports();
      notify('success', 'Report updated');
    } catch (err) {
      notify('danger', `Could not update report — ${err instanceof Error ? err.message : 'request failed'}`);
    }
  }
</script>

<svelte:head>
  <title>Admin — Open-QR</title>
</svelte:head>

<Navbar user={data.user} />

<main class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
  <header class="mb-8">
    <p class="eyebrow">Admin</p>
    <h1 class="mt-1 text-3xl font-semibold tracking-tight text-fg">Control panel</h1>
    <p class="mt-1 text-sm text-fg-muted">Global QR management, blacklist, settings and analytics.</p>
  </header>

  <div class="mb-8 flex gap-1 border-b border-border overflow-x-auto">
    {#each [{v:'qrs',l:'QR codes'},{v:'blacklist',l:'Blacklist'},{v:'reports',l:'Reports'},{v:'settings',l:'Settings'},{v:'privacy',l:'Privacy'},{v:'analytics',l:'Analytics'}] as t}
      <button
        type="button"
        on:click={() => (activeTab = t.v)}
        class="-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors {activeTab === t.v ? 'border-accent text-fg' : 'border-transparent text-fg-muted hover:text-fg'}"
      >
        {t.l}
      </button>
    {/each}
  </div>

  {#if loading}
    <div class="card grid place-items-center py-16 text-sm text-fg-dim" role="status">Loading…</div>
  {:else if activeTab === 'qrs'}
    <div class="card-flush overflow-hidden">
      <div class="overflow-x-auto">
        <table class="table">
          <thead>
            <tr>
              <th>Short code</th>
              <th>Target URL</th>
              <th>Scans</th>
              <th>Status</th>
              <th class="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {#each qrCodes as qr}
              <tr>
                <td class="font-mono text-xs text-fg">{qr.short_code}</td>
                <td class="max-w-xs truncate text-fg-muted">{qr.target_url}</td>
                <td class="font-mono tabular text-fg">{qr.scan_count}</td>
                <td>
                  {#if qr.is_active}
                    <span class="badge badge-success">Active</span>
                  {:else}
                    <span class="badge badge-neutral">Disabled</span>
                  {/if}
                </td>
                <td class="text-right">
                  <button on:click={() => deleteQR(qr.short_code)} class="text-xs text-danger hover:underline">Delete</button>
                </td>
              </tr>
            {/each}
            {#if qrCodes.length === 0}
              <tr><td colspan="5" class="py-12 text-center text-fg-dim">No QR codes yet.</td></tr>
            {/if}
          </tbody>
        </table>
      </div>
    </div>

  {:else if activeTab === 'blacklist'}
    <div class="space-y-6">
      <div class="card flex flex-wrap items-center gap-6">
        <label class="flex items-center gap-2 text-sm text-fg">
          <input type="checkbox" checked={blacklist.enabled} on:change={(e) => toggleBlacklist(e.target.checked)} class="checkbox" />
          <span>Enable blacklist</span>
        </label>
        <label class="flex items-center gap-2 text-sm text-fg">
          <input type="checkbox" checked={blacklist.suspiciousEnabled} on:change={(e) => toggleSuspicious(e.target.checked)} class="checkbox" />
          <span>Block suspicious URLs</span>
        </label>
      </div>

      <div class="card flex flex-col gap-3 sm:flex-row sm:items-end">
        <div class="flex-1">
          <label for="bl-pattern" class="field-label">New pattern</label>
          <input id="bl-pattern" type="text" bind:value={newPattern} placeholder="evil.com or *.bad.com" class="input" />
        </div>
        <label class="flex items-center gap-2 text-sm text-fg sm:pb-2.5">
          <input type="checkbox" bind:checked={isRegex} class="checkbox" />
          <span>Regex</span>
        </label>
        <button on:click={addPattern} class="btn-primary sm:mb-0">Add</button>
      </div>

      <div class="card-flush overflow-hidden">
        <table class="table">
          <thead>
            <tr><th>Pattern</th><th>Type</th><th class="text-right">Actions</th></tr>
          </thead>
          <tbody>
            {#each blacklist.patterns as pattern}
              <tr>
                <td class="font-mono text-xs text-fg">{pattern.pattern}</td>
                <td class="text-fg-muted">{pattern.is_regex ? 'Regex' : 'Exact'}</td>
                <td class="text-right">
                  <button on:click={() => removePattern(pattern.id)} class="text-xs text-danger hover:underline">Remove</button>
                </td>
              </tr>
            {/each}
            {#if blacklist.patterns.length === 0}
              <tr><td colspan="3" class="py-10 text-center text-fg-dim">No patterns configured.</td></tr>
            {/if}
          </tbody>
        </table>
      </div>
    </div>

  {:else if activeTab === 'settings'}
    <div class="grid gap-6 lg:grid-cols-2">
    <div class="card p-6 sm:p-8 space-y-5">
      <div>
        <p class="eyebrow mb-3">App</p>
      </div>
      <div>
        <label for="brand-name" class="field-label">Brand name</label>
        <input id="brand-name" type="text" value={settings.BRAND_NAME || ''} on:blur={(e) => updateSetting('BRAND_NAME', e.target.value)} class="input" />
      </div>
      <div>
        <label for="public-base-url" class="field-label">Public base URL</label>
        <input id="public-base-url" type="url" value={settings.PUBLIC_BASE_URL || ''} placeholder="Leave blank to use the request URL" on:blur={(e) => updateSetting('PUBLIC_BASE_URL', e.target.value)} class="input" />
        <p class="mt-1.5 text-xs text-fg-dim">Set this to the host where QR codes will be scanned (e.g. <span class="font-mono">https://qr.yourdomain.com</span>). Leave blank in development and short URLs use whatever origin the browser hit.</p>
      </div>
      <label class="flex items-center gap-2 text-sm text-fg">
        <input type="checkbox" checked={settings.ENABLE_OTP_AUTH !== 'false'} on:change={(e) => toggleSetting('ENABLE_OTP_AUTH', e.target.checked)} class="checkbox" />
        <span>Enable OTP auth</span>
      </label>
      <label class="flex items-center gap-2 text-sm text-fg">
        <input type="checkbox" checked={settings.ENABLE_ANONYMOUS_CREATION !== 'false'} on:change={(e) => toggleSetting('ENABLE_ANONYMOUS_CREATION', e.target.checked)} class="checkbox" />
        <span>Enable anonymous creation</span>
      </label>
      <label class="flex items-center gap-2 text-sm text-fg">
        <input type="checkbox" checked={settings.ENABLE_CUSTOM_SLUGS === 'true'} on:change={(e) => toggleSetting('ENABLE_CUSTOM_SLUGS', e.target.checked)} class="checkbox" />
        <span>Enable custom slugs</span>
      </label>
      <label class="flex items-center gap-2 text-sm text-fg">
        <input type="checkbox" checked={settings.CUSTOM_SLUGS_ADMIN_ONLY !== 'false'} on:change={(e) => toggleSetting('CUSTOM_SLUGS_ADMIN_ONLY', e.target.checked)} class="checkbox" />
        <span>Limit custom slugs to admins</span>
      </label>
      <label class="flex items-center gap-2 text-sm text-fg">
        <input type="checkbox" checked={settings.ENABLE_DESTINATION_INTERSTITIAL === 'true'} on:change={(e) => toggleSetting('ENABLE_DESTINATION_INTERSTITIAL', e.target.checked)} class="checkbox" />
        <span>Show destination interstitial before redirects</span>
      </label>
      <label class="flex items-start gap-2 text-sm text-fg">
        <input type="checkbox" checked={settings.ENABLE_WEEKLY_DIGEST === 'true'} on:change={(e) => toggleSetting('ENABLE_WEEKLY_DIGEST', e.target.checked)} class="checkbox mt-0.5" />
        <span>
          <span class="block font-medium">Allow weekly scan digests</span>
          <span class="mt-1 block text-xs text-fg-dim">Users can then opt into a weekly email summarizing their scans. Requires mail (Resend/SMTP) to be configured.</span>
        </span>
      </label>
      <label class="flex items-start gap-2 text-sm text-fg">
        <input type="checkbox" checked={settings.ENABLE_SIGNUP_CAPTCHA !== 'false'} on:change={(e) => toggleSetting('ENABLE_SIGNUP_CAPTCHA', e.target.checked)} class="checkbox mt-0.5" />
        <span>
          <span class="block font-medium">Require human verification at login</span>
          <span class="mt-1 block text-xs text-fg-dim">Proof-of-work check on the one-time-code form. Runs in the browser — no third-party widget, no cookies.</span>
        </span>
      </label>
      <div>
        <label for="purge-stale-users" class="field-label">Purge inactive accounts after (days)</label>
        <input id="purge-stale-users" type="number" min="0" value={settings.PURGE_STALE_USERS_DAYS ?? '30'} on:blur={(e) => updateSetting('PURGE_STALE_USERS_DAYS', e.target.value)} class="input" />
        <p class="mt-1.5 text-xs text-fg-dim">Accounts with no QR codes, API keys, or sessions are deleted after this many days. 0 disables purging. Admins are never purged.</p>
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label for="default-template" class="field-label">Default template</label>
          <select id="default-template" value={settings.DEFAULT_TEMPLATE || 'default'} on:change={(e) => updateSetting('DEFAULT_TEMPLATE', e.target.value)} class="select">
            <option value="default">Default</option>
            <option value="minimal">Minimal</option>
            <option value="colorful">Colorful</option>
            <option value="rounded">Rounded</option>
            <option value="dark">Dark</option>
          </select>
        </div>
        <div>
          <label for="default-error-correction" class="field-label">Default error correction</label>
          <select id="default-error-correction" value={settings.DEFAULT_ERROR_CORRECTION || 'M'} on:change={(e) => updateSetting('DEFAULT_ERROR_CORRECTION', e.target.value)} class="select">
            <option value="L">Low (7%)</option>
            <option value="M">Medium (15%)</option>
            <option value="Q">Quartile (25%)</option>
            <option value="H">High (30%)</option>
          </select>
        </div>
      </div>
      <p class="text-xs text-fg-dim">Applied to the public generator and the API when a request omits styling.</p>
    </div>

    <div class="card p-6 sm:p-8 space-y-5">
      <div>
        <p class="eyebrow mb-3">Threat intelligence</p>
      </div>
      <label class="flex items-start gap-3 text-sm text-fg">
        <input type="checkbox" checked={settings.ENABLE_THREAT_INTEL === 'true'} on:change={(e) => toggleSetting('ENABLE_THREAT_INTEL', e.target.checked)} class="checkbox mt-0.5" />
        <span>
          <span class="block font-medium">Enable external URL checks</span>
          <span class="mt-1 block text-xs text-fg-dim">Runs after local blacklist checks. Provider outages fail open unless fail closed is enabled.</span>
        </span>
      </label>
      <label class="flex items-center gap-2 text-sm text-fg">
        <input type="checkbox" checked={settings.THREAT_INTEL_FAIL_CLOSED === 'true'} on:change={(e) => toggleSetting('THREAT_INTEL_FAIL_CLOSED', e.target.checked)} class="checkbox" />
        <span>Fail closed when a provider errors</span>
      </label>

      <div class="border-t border-border pt-5 space-y-4">
        <label class="flex items-center gap-2 text-sm text-fg">
          <input type="checkbox" checked={settings.ENABLE_WEB_RISK === 'true'} on:change={(e) => toggleSetting('ENABLE_WEB_RISK', e.target.checked)} class="checkbox" />
          <span>Google Web Risk</span>
        </label>
        <input id="web-risk-key" type="password" value={settings.WEB_RISK_API_KEY || ''} placeholder="Google Web Risk API key" on:blur={(e) => updateSetting('WEB_RISK_API_KEY', e.target.value)} class="input" autocomplete="off" />
      </div>

      <div class="border-t border-border pt-5 space-y-4">
        <label class="flex items-center gap-2 text-sm text-fg">
          <input type="checkbox" checked={settings.ENABLE_URLHAUS === 'true'} on:change={(e) => toggleSetting('ENABLE_URLHAUS', e.target.checked)} class="checkbox" />
          <span>URLhaus</span>
        </label>
        <input id="urlhaus-key" type="password" value={settings.URLHAUS_AUTH_KEY || ''} placeholder="Optional URLhaus Auth-Key" on:blur={(e) => updateSetting('URLHAUS_AUTH_KEY', e.target.value)} class="input" autocomplete="off" />
      </div>

      <div class="border-t border-border pt-5 space-y-4">
        <label class="flex items-center gap-2 text-sm text-fg">
          <input type="checkbox" checked={settings.ENABLE_PHISHTANK === 'true'} on:change={(e) => toggleSetting('ENABLE_PHISHTANK', e.target.checked)} class="checkbox" />
          <span>PhishTank</span>
        </label>
        <input id="phishtank-key" type="password" value={settings.PHISHTANK_APP_KEY || ''} placeholder="Optional PhishTank app key" on:blur={(e) => updateSetting('PHISHTANK_APP_KEY', e.target.value)} class="input" autocomplete="off" />
      </div>

      <div class="border-t border-border pt-5 space-y-4">
        <label class="flex items-center gap-2 text-sm text-fg">
          <input type="checkbox" checked={settings.ENABLE_SPAMHAUS_DBL === 'true'} on:change={(e) => toggleSetting('ENABLE_SPAMHAUS_DBL', e.target.checked)} class="checkbox" />
          <span>Spamhaus DBL</span>
        </label>
        <input id="spamhaus-zone" type="text" value={settings.SPAMHAUS_DBL_ZONE || 'dbl.spamhaus.org'} placeholder="dbl.spamhaus.org" on:blur={(e) => updateSetting('SPAMHAUS_DBL_ZONE', e.target.value)} class="input" />
      </div>
    </div>

    <div class="card p-6 sm:p-8 space-y-5 lg:col-span-2">
      <div>
        <p class="eyebrow mb-3">Plausible analytics</p>
      </div>
      <label class="flex items-start gap-3 text-sm text-fg">
        <input type="checkbox" checked={settings.ENABLE_PLAUSIBLE === 'true'} on:change={(e) => toggleSetting('ENABLE_PLAUSIBLE', e.target.checked)} class="checkbox mt-0.5" />
        <span>
          <span class="block font-medium">Enable public-page analytics</span>
          <span class="mt-1 block text-xs text-fg-dim">Counts signed-out visits to home and terms only, without loading a tracking script. The script URL determines the collector origin. Update your privacy notice before enabling on production.</span>
        </span>
      </label>
      <div class="grid gap-4 md:grid-cols-2">
        <div>
          <label for="plausible-domain" class="field-label">Plausible domain</label>
          <input id="plausible-domain" type="text" value={settings.PLAUSIBLE_DOMAIN || ''} placeholder="qr.example.com" on:blur={(e) => updateSetting('PLAUSIBLE_DOMAIN', e.target.value)} class="input" />
        </div>
        <div>
          <label for="plausible-script" class="field-label">Script URL</label>
          <input id="plausible-script" type="url" value={settings.PLAUSIBLE_SCRIPT_SRC || 'https://plausible.io/js/script.js'} on:blur={(e) => updateSetting('PLAUSIBLE_SCRIPT_SRC', e.target.value)} class="input" />
        </div>
      </div>
    </div>
    </div>

  {:else if activeTab === 'reports'}
    <div class="card-flush overflow-hidden">
      <table class="table">
        <thead>
          <tr><th>QR</th><th>Reason</th><th>Status</th><th>Details</th><th class="text-right">Action</th></tr>
        </thead>
        <tbody>
          {#each reports as report}
            <tr>
              <td>
                <a href={`/go/${report.short_code}`} class="font-mono text-xs text-fg hover:underline">/go/{report.short_code}</a>
                {#if report.target_url}<p class="max-w-xs truncate text-xs text-fg-dim">{report.target_url}</p>{/if}
              </td>
              <td class="text-fg">{report.reason}</td>
              <td><span class="badge badge-neutral">{report.status}</span></td>
              <td class="max-w-sm text-sm text-fg-muted">{report.details || '—'}</td>
              <td class="text-right">
                <select value={report.status} on:change={(e) => updateReportStatus(report.id, e.target.value)} class="select min-w-32 text-xs">
                  <option value="open">Open</option>
                  <option value="reviewing">Reviewing</option>
                  <option value="resolved">Resolved</option>
                  <option value="dismissed">Dismissed</option>
                </select>
              </td>
            </tr>
          {/each}
          {#if reports.length === 0}
            <tr><td colspan="5" class="py-10 text-center text-fg-dim">No abuse reports yet.</td></tr>
          {/if}
        </tbody>
      </table>
    </div>

  {:else if activeTab === 'privacy'}
    <div class="grid gap-6 lg:grid-cols-2">
      <section class="card">
        <p class="eyebrow mb-4">External processors</p>
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-4"><dt class="text-fg-muted">Plausible</dt><dd class="text-fg">{settings.ENABLE_PLAUSIBLE === 'true' ? settings.PLAUSIBLE_DOMAIN || 'Enabled' : 'Disabled'}</dd></div>
          <div class="flex justify-between gap-4"><dt class="text-fg-muted">Google Web Risk</dt><dd class="text-fg">{settings.ENABLE_WEB_RISK === 'true' ? 'Enabled' : 'Disabled'}</dd></div>
          <div class="flex justify-between gap-4"><dt class="text-fg-muted">URLhaus</dt><dd class="text-fg">{settings.ENABLE_URLHAUS === 'true' ? 'Enabled' : 'Disabled'}</dd></div>
          <div class="flex justify-between gap-4"><dt class="text-fg-muted">PhishTank</dt><dd class="text-fg">{settings.ENABLE_PHISHTANK === 'true' ? 'Enabled' : 'Disabled'}</dd></div>
          <div class="flex justify-between gap-4"><dt class="text-fg-muted">Spamhaus DBL</dt><dd class="text-fg">{settings.ENABLE_SPAMHAUS_DBL === 'true' ? 'Enabled' : 'Disabled'}</dd></div>
        </dl>
      </section>
      <section class="card">
        <p class="eyebrow mb-4">Privacy notice guidance</p>
        <div class="space-y-3 text-sm text-fg-muted">
          <p>{data.hostedScans
            ? 'Reports cover shared scans for up to 30 days. The per-code total includes both choices. Each network ID is specific to one code and UTC day.'
            : 'Open-QR stores scan timestamps, coarse country, device class, and hashes of IP/User-Agent values.'}</p>
          {#if settings.ENABLE_PLAUSIBLE === 'true'}
            <p>Public-page analytics is enabled. Your privacy notice should disclose the collector origin, configured domain, retention and whether Plausible is self-hosted or hosted by Plausible Insights.</p>
          {/if}
          {#if settings.ENABLE_THREAT_INTEL === 'true'}
            <p>External URL reputation checks are enabled. Your privacy notice should disclose that submitted destination URLs may be sent to enabled reputation providers for abuse prevention.</p>
          {/if}
          <p>When changing privacy-impacting settings, bump the Terms version so existing users are asked to re-accept.</p>
        </div>
      </section>
    </div>

    {:else if activeTab === 'analytics'}
    <div class="space-y-8">
      <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {#each [
          { label: 'Total scans', value: analytics.totalScans || 0 },
          { label: "Today's scans", value: analytics.todayScans || 0 },
          { label: 'Total QR codes', value: analytics.totalQRs || 0 },
          { label: 'Active QR codes', value: analytics.activeQRs || 0 }
        ] as stat}
          <div class="card">
            <p class="eyebrow">{stat.label}</p>
            <p class="mt-2 font-mono text-3xl font-semibold tabular text-fg">{stat.value}</p>
          </div>
        {/each}
      </div>

      <div class="grid gap-6 lg:grid-cols-2">
        <div class="card">
          <p class="eyebrow mb-4">Top countries</p>
          {#if analytics.countries?.length}
            <ul class="space-y-2 text-sm">
              {#each analytics.countries as c}
                <li class="flex items-baseline justify-between gap-3">
                  <span class="font-mono text-fg">{c.country}</span>
                  <span class="font-mono tabular text-fg-muted">{c.count}</span>
                </li>
              {/each}
            </ul>
          {:else}
            <p class="text-sm text-fg-dim">
              No country data yet. Country is read from upstream-proxy headers
              (Cloudflare, Vercel, Fly, Netlify). Direct-to-Node deployments record null.
            </p>
          {/if}
        </div>

        <div class="card">
          <p class="eyebrow mb-4">Device class</p>
          {#if analytics.devices?.length}
            <ul class="space-y-2 text-sm">
              {#each analytics.devices as d}
                <li class="flex items-baseline justify-between gap-3">
                  <span class="capitalize text-fg">{d.device_class}</span>
                  <span class="font-mono tabular text-fg-muted">{d.count}</span>
                </li>
              {/each}
            </ul>
          {:else}
            <p class="text-sm text-fg-dim">No scans recorded yet.</p>
          {/if}
        </div>
      </div>

      <div>
        <p class="eyebrow mb-3">Top QR codes by scan count</p>
        <div class="card-flush overflow-hidden">
          <table class="table">
            <thead>
              <tr>
                <th>Short code</th>
                <th>Target URL</th>
                <th class="text-right">Scans</th>
              </tr>
            </thead>
            <tbody>
              {#each analytics.topQRs || [] as qr}
                <tr>
                  <td class="font-mono text-xs text-fg">{qr.short_code}</td>
                  <td class="max-w-md truncate text-fg-muted">{qr.target_url}</td>
                  <td class="text-right font-mono tabular text-fg">{qr.scan_count}</td>
                </tr>
              {/each}
              {#if !analytics.topQRs?.length}
                <tr><td colspan="3" class="py-10 text-center text-fg-dim">No QR codes yet.</td></tr>
              {/if}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  {/if}

  <!-- Save feedback: persistent live region so screen readers announce updates -->
  <div class="fixed bottom-6 right-6 z-50" aria-live="polite">
    {#if toast}
      <div class="{toast.type === 'success' ? 'alert alert-success' : 'alert alert-danger'} shadow-lg">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" class="mt-0.5 shrink-0" aria-hidden="true">
          {#if toast.type === 'success'}
            <path d="M20 6 9 17l-5-5"/>
          {:else}
            <circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>
          {/if}
        </svg>
        <span>{toast.text}</span>
      </div>
    {/if}
  </div>
</main>
