<script>
  // @ts-nocheck
  import Navbar from '$lib/components/Navbar.svelte';
  import Footer from '$lib/components/Footer.svelte';

  export let data;
  $: t = data.terms;
</script>

<svelte:head>
  <title>Terms of Use — {t.brandName}</title>
  <meta name="description" content="Terms of Use and privacy notice for {t.brandName}." />
</svelte:head>

<Navbar user={data?.user} />

<main class="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
  <header class="mb-10">
    <p class="eyebrow">Terms of Use</p>
    <h1 class="mt-1 text-3xl font-semibold tracking-tight text-fg sm:text-4xl">
      {t.brandName} Terms of Use
    </h1>
    <p class="mt-3 text-sm text-fg-muted">
      Terms acceptance version <span class="font-mono">{t.version}</span>
      {#if t.operator}· operated by {t.operator}{/if}
      {#if t.contactEmail}· <a class="link" href={`mailto:${t.contactEmail}`}>{t.contactEmail}</a>{/if}
    </p>
  </header>

  <article class="space-y-10 text-sm leading-relaxed text-fg-muted">
    {#each t.sections as section}
      <section id={section.id} class:scroll-mt-20={!!section.id}>
        <h2 class="mb-3 text-lg font-semibold text-fg">{section.heading}</h2>
        {#if section.id === 'privacy'}
          <p class="mb-3">Privacy notice last updated {#if data.hostedScans}<time datetime="2027-01-01">1 January 2027</time>{:else}<time datetime="2026-12-28">28 December 2026</time>{/if}</p>
        {/if}
        <div class="space-y-3">
          {#each section.body as paragraph}
            <p>{paragraph}</p>
          {/each}
          {#if section.id === 'scan-privacy'}
            <a class="link" href="/scan-privacy">Withdraw a scan with your receipt</a>
          {/if}
          {#if section.providerRegisterUrl}
            <p>The <a class="underline" href={section.providerRegisterUrl}>OpenQR provider register</a> forms part of this notice. It lists providers, locations and transfer safeguards. Contact the operator for a copy of the safeguards.</p>
          {/if}
        </div>
      </section>
    {/each}
  </article>

  <p class="mt-12 text-xs text-fg-dim">
    Open-QR is open source under the MIT license. Run your own instance:
    <a href="https://github.com/henrikogaard/open-qr" target="_blank" rel="noopener" class="link">source on GitHub</a>.
  </p>
</main>

<Footer />
