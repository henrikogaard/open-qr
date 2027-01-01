<script>
  import '../styles/app.css';
  import ConfirmHost from '$lib/components/ConfirmHost.svelte';
</script>

<div class="min-h-screen bg-bg text-fg antialiased">
  <slot />
</div>

<ConfirmHost />
