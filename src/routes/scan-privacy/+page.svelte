<script lang="ts">
  import type { ActionData } from './$types';

  let { form }: { form: ActionData } = $props();
</script>

<svelte:head>
  <title>Withdraw a scan — Open-QR</title>
</svelte:head>

<main class="min-h-screen bg-bg flex items-center justify-center px-4 py-12">
  <section class="w-full max-w-md card p-6 sm:p-8">
    <p class="eyebrow">Open-QR · Scan privacy</p>
    <h1 class="mt-2 text-2xl font-semibold text-fg">Withdraw a scan</h1>
    {#if form?.withdrawn}
      <p class="mt-4 text-sm text-fg" role="status">Scan withdrawn. We removed its details from the active database and reports. The code’s running total stays.</p>
    {/if}
    <p class="mt-4 text-sm leading-relaxed text-fg-muted">
      Each receipt removes one scan. No account is needed. We stop reporting details after 30 days.
      We can’t recall statistics already seen or saved by others.
    </p>
    <form class="my-5 space-y-3" method="POST">
      <label class="field-label" for="receipt">Private receipt code</label>
      <input id="receipt" name="receipt" class="input font-mono" spellcheck="false" autocomplete="off"
        autocapitalize="none" maxlength="64" required />
      {#if form?.missing}
        <p class="text-sm text-fg-muted" role="alert">No matching scan. Check the code. It may already have expired or been withdrawn.</p>
      {/if}
      <button class="btn-secondary w-full justify-center" type="submit">Withdraw scan</button>
    </form>
    <p class="text-sm leading-relaxed text-fg-muted">Lost your receipt? <a href="/terms#privacy" class="link">Contact Ogard Labs AS</a>.
      We may need the short code and approximate time to find your scan.</p>
  </section>
</main>
