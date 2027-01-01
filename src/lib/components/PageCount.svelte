<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { offerPageCount } from '$lib/public-analytics';

  let choice: ReturnType<typeof offerPageCount> = null;
  let panel: HTMLElement;
  let message = '';
  let dismiss: number;

  onMount(() => {
    if (typeof HTMLElement.prototype.hidePopover !== 'function') return;
    choice = offerPageCount(() => ({
      ...page.data.plausible,
      url: new URL(location.href),
      authenticated: !!page.data.user,
      topLevel: window.top === window,
      dnt: navigator.doNotTrack,
      gpc: navigator.globalPrivacyControl === true
    }));
    return () => window.clearTimeout(dismiss);
  });

  function choose(event: MouseEvent, allow: boolean) {
    const answer = choice?.choose(event, panel, allow);
    if (!answer) return;
    choice = null;
    message = answer.message;
    dismiss = window.setTimeout(() => { message = ''; }, 3000);
    void answer.result?.then(ok => {
      if (!ok && message) message = 'Count unconfirmed';
    });
  }
</script>

{#if choice || message}
  <div class="page-count text-sm text-fg">
    {#if choice}
      <button
        type="button" popovertarget="count-choice" aria-haspopup="dialog"
        class="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3 text-xs font-medium hover:bg-surface-2"
      >
        <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M3 13V9m5 4V3m5 10V6"/>
        </svg>
        Site stats
      </button>
      <div
        bind:this={panel} id="count-choice" popover="auto" role="dialog"
        aria-labelledby="count-title" aria-describedby="count-info"
        class="fixed m-0 overflow-auto rounded-2xl border border-border-strong bg-surface p-4 text-fg shadow-lg"
      >
        <strong id="count-title" class="text-base font-semibold">Count this view?</strong>
        <p id="count-info" class="mb-4 mt-1 text-sm text-fg-muted">
          {choice.hosted ? 'Ogard Labs AS' : 'The site operator'} uses Plausible to estimate daily visitors by country and traffic source.
          We send the page and a source category. The service receives your IP address and browser details.
          <a href="/terms#website-analytics" on:click={() => panel.hidePopover()} class="underline underline-offset-2">Privacy</a>
        </p>
        <div class="flex flex-wrap gap-2">
          <button type="button" data-decline on:click={(event) => choose(event, false)} class="btn-secondary min-h-11 flex-1 rounded-full">No thanks</button>
          <button type="button" data-allow on:click={(event) => choose(event, true)} class="btn-secondary min-h-11 flex-1 rounded-full">Allow once</button>
        </div>
      </div>
    {/if}
    <span role="status" class="text-xs font-medium">{message}</span>
  </div>
{/if}

<style>
  [popover] {
    inset: 4.5rem max(1rem, (100vw - 80rem) / 2 + 2rem) auto auto;
    width: min(21rem, 100% - 2rem);
    max-height: calc(100dvh - 5.5rem - env(safe-area-inset-bottom));
  }

  [popover] button {
    flex-basis: 7rem;
  }
</style>
