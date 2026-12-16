<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';

	const STORAGE_KEY = 'lia-consentimento-cookies';
	let visible = $state(false);

	onMount(() => {
		try {
			visible = !localStorage.getItem(STORAGE_KEY);
		} catch {
			visible = false;
		}
	});

	function choose(accepted: boolean) {
		try {
			localStorage.setItem(STORAGE_KEY, accepted ? 'aceito' : 'recusado');
		} catch {
			// Sem storage, vale só para esta visita.
		}
		const gtag = (
			window as unknown as {
				gtag?: (command: string, action: string, params: Record<string, string>) => void;
			}
		).gtag;
		gtag?.('consent', 'update', {
			analytics_storage: accepted ? 'granted' : 'denied',
			ad_storage: 'denied',
			ad_user_data: 'denied',
			ad_personalization: 'denied'
		});
		visible = false;
	}
</script>

{#if visible}
	<div
		class="fixed right-4 bottom-4 left-4 z-50 mx-auto max-w-xl rounded-2xl border border-lia-line bg-white p-4 shadow-xl sm:right-6 sm:left-auto"
		role="dialog"
		aria-label="Consentimento de cookies"
	>
		<p class="text-sm leading-relaxed text-lia-ink">
			Usamos cookies de medição (Google Analytics) para entender quais achadinhos fazem sucesso.
			Você pode aceitar ou recusar — o site funciona dos dois jeitos.
			<a class="font-bold text-lia-orange hover:underline" href={resolve('/privacidade')}>
				Privacidade e cookies
			</a>
		</p>
		<div class="mt-3 flex gap-2">
			<button
				type="button"
				class="rounded-full bg-lia-orange px-5 py-2.5 text-sm font-black text-white"
				onclick={() => choose(true)}
			>
				Aceitar
			</button>
			<button
				type="button"
				class="rounded-full border border-lia-line px-5 py-2.5 text-sm font-bold text-lia-navy"
				onclick={() => choose(false)}
			>
				Recusar
			</button>
		</div>
	</div>
{/if}
