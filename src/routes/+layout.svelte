<script lang="ts">
	import '../app.css';
	import CookieConsent from '../lib/components/CookieConsent.svelte';
	import Toast from '../lib/components/Toast.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" type="image/png" href="/favicon-v2.png" />
	<link rel="apple-touch-icon" href="/favicon-v2.png" />
	<link rel="manifest" href="/manifest.webmanifest" />
	<meta name="theme-color" content="#0d286b" />
</svelte:head>

{@render children()}

<Toast />
<CookieConsent />
