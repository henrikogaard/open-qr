<script lang="ts">
  import type { PageData } from './$types';
  import type { ActionData } from './$types';

  let { data, form }: { data: PageData; form: ActionData } = $props();

  function focusOnMount(node: HTMLInputElement) {
    node.focus();
  }

  const staticLabels: Record<string, string> = {
    text: 'Plain text',
    wifi: 'Wi-Fi network',
    vcard: 'Contact card',
    event: 'Calendar event',
    email: 'Email',
    sms: 'SMS',
    geo: 'Location'
  };
</script>

<main class="min-h-screen bg-bg flex items-center justify-center px-4 py-12">
  {#if form?.receipt}
    <section class="w-full max-w-md card p-6 sm:p-8">
      <p class="eyebrow">One scan shared</p>
      <h1 class="mt-2 text-2xl font-semibold text-fg">Keep your receipt</h1>
      <p class="mt-3 text-sm leading-relaxed text-fg-muted">
        To remove this scan from our statistics later, save this private code and enter it at
        <a href="/scan-privacy" class="link">/scan-privacy</a> on this site. Anyone with the code can withdraw this scan.
      </p>
      <code class="my-5 block break-all select-all rounded-md bg-bg-soft p-3 text-center font-mono text-sm text-fg">{form.receipt}</code>
      <a class="btn-primary w-full justify-center" rel="noreferrer noopener" data-sveltekit-reload href={form.destination}>
        <span class="min-w-0 break-all whitespace-normal">Open {form.targetHost}</span>
      </a>
      <form method="POST" action="/scan-privacy" class="mt-3">
        <input type="hidden" name="receipt" value={form.receipt} />
        <button class="btn-secondary w-full justify-center" type="submit">Withdraw now</button>
      </form>
      <p class="mt-4 text-xs leading-relaxed text-fg-muted">Withdrawing removes the details. The simple code total stays. You can still open the destination by scanning again.</p>
    </section>
  {:else if form?.destination}
    <section class="w-full max-w-md card p-6 sm:p-8">
      <h1 class="text-2xl font-semibold text-fg">Continue to {form.targetHost}</h1>
      <p class="my-4 text-sm text-fg-muted">No scan details were saved. Your device may ask to open an app.</p>
      <a class="btn-primary w-full justify-center" rel="noreferrer noopener" data-sveltekit-reload href={form.destination}>
        Open {form.targetHost}
      </a>
    </section>
  {:else if data.choice}
    <section class="w-full max-w-md card p-6 sm:p-8">
      <p class="eyebrow">Leaving Open-QR</p>
      <h1 class="mt-2 text-2xl font-semibold text-fg">Open this destination?</h1>
      <p class="mt-3 break-all rounded-md border border-border bg-bg-soft px-3 py-2 font-mono text-sm text-fg">{data.choice.targetHost}</p>
      {#if form?.choiceExpired}
        <p class="mt-3 text-sm text-warning" role="alert">The link changed or the choice expired. Check the destination and choose again.</p>
      {/if}
      <p class="mt-4 text-sm leading-relaxed text-fg-muted">
        Either choice adds one to the code’s total. The destination has its own privacy rules.
      </p>
      <p class="mt-3 text-sm leading-relaxed text-fg-muted">
        With your permission, Ogard Labs AS includes this scan in the code owner’s statistics for 30 days. Daily cleanup then removes the details.
        We record the time, destination variant, device type, country if available and an IP-based ID that changes by code and day.
      </p>
      <p class="mt-3 text-sm leading-relaxed text-fg-muted">
        You get a receipt to withdraw before leaving or later. <a href="/terms#scan-privacy" class="link">Scan privacy</a>
      </p>
      <form method="POST" action="?/visit" class="mt-5 flex flex-col gap-3">
        <input type="hidden" name="ticket" value={data.choice.ticket} />
        <button type="submit" name="choice" value="skip" class="btn-secondary w-full justify-center">Open without details</button>
        <button type="submit" name="choice" value="allow" class="btn-secondary w-full justify-center">Allow details once</button>
      </form>
      <div class="mt-5 flex flex-wrap justify-between gap-3 text-xs">
        <a href="/scan-privacy" class="link">Withdraw a previous scan</a>
        <a href={`/report/${data.shortCode}`} class="link">Report QR</a>
      </div>
    </section>
  {:else if data.interstitial}
  <section class="w-full max-w-lg card p-8">
    <div class="mb-6">
      <p class="eyebrow">Leaving Open-QR</p>
      <h1 class="mt-2 text-2xl font-semibold text-fg">Continue to destination?</h1>
      <p class="mt-2 text-sm text-fg-muted">This QR code points to:</p>
      <p class="mt-3 break-all rounded-md border border-border bg-bg-soft px-3 py-2 font-mono text-sm text-fg">{data.targetHost}</p>
    </div>
    <div class="flex flex-col gap-2 sm:flex-row">
      <a href={data.continueHref} class="btn-primary flex-1 justify-center">Continue</a>
      <a href={`/report/${data.shortCode}`} class="btn-secondary flex-1 justify-center">Report QR</a>
    </div>
  </section>
  {:else if data.staticContent}
  <section class="w-full max-w-lg card p-8">
    <div class="mb-6">
      <p class="eyebrow">Static QR code</p>
      <h1 class="mt-2 text-2xl font-semibold text-fg">{staticLabels[data.staticKind] ?? 'Content'}</h1>
      <p class="mt-2 text-sm text-fg-muted">
        This QR encodes its content directly — scanning it opens this on the phone
        without passing through this server. This page is just what the code contains.
      </p>
    </div>
    <pre class="max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-md border border-border bg-bg-soft px-3 py-2 font-mono text-xs leading-relaxed text-fg">{data.staticContent}</pre>
  </section>
  {:else}
  <section class="w-full max-w-sm card p-8">
    <div class="mb-6 flex items-center gap-3">
      <span class="grid h-10 w-10 place-items-center rounded-md bg-accent/15 text-accent">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="11" width="18" height="11" rx="2"/>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
        </svg>
      </span>
      <div>
        <h1 class="text-lg font-semibold text-fg">Protected link</h1>
        <p class="text-xs text-fg-dim font-mono">Enter password to continue</p>
      </div>
    </div>

    <form method="POST" action="?/password" class="space-y-4">
      <div>
        <label for="qr-password" class="field-label">Password</label>
        <input
          id="qr-password"
          name="password"
          type="password"
          required
          class="input"
          use:focusOnMount
        />
      </div>

      {#if form?.throttled}
        <div class="alert alert-warning">
          <span>Too many attempts — wait a few minutes and try again.</span>
        </div>
      {:else if form?.invalid}
        <div class="alert alert-danger">
          <span>Incorrect password.</span>
        </div>
      {/if}

      <button type="submit" class="btn-primary w-full">Continue</button>
    </form>
  </section>
  {/if}
</main>
