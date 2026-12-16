<script lang="ts">
	import '../app.css';
	import Toast from '../lib/components/Toast.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" type="image/png" href="/achadinhoslia-logo-header.png" />
</svelte:head>

{@render children()}

<Toast />
