<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import SiteFooter from '../lib/components/SiteFooter.svelte';
	import SiteHeader from '../lib/components/SiteHeader.svelte';
	import type { LayoutData } from './$types';

	let { data }: { data: LayoutData } = $props();

	const notFound = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{notFound ? 'Página não encontrada' : 'Algo deu errado'} | Achadinhos da Lia</title>
	<meta name="robots" content="noindex, follow" />
</svelte:head>

<div class="min-h-screen font-sans antialiased">
	<SiteHeader
		total={data.catalogTotal}
		favoriteCount={0}
		onshowfavorites={() => {}}
		showFavorites={false}
	/>

	<main class="mx-auto max-w-3xl px-4 pt-16 pb-16 text-center sm:px-6">
		<img
			src="/lia-carrossel.webp"
			alt="Lia, a mascote da Achadinhos da Lia"
			width="320"
			height="213"
			class="mx-auto rounded-3xl"
		/>
		<h1 class="mt-8 text-3xl font-extrabold text-lia-navy">
			{notFound ? 'Esse achadinho sumiu da prateleira' : 'Algo deu errado por aqui'}
		</h1>
		<p class="mx-auto mt-3 max-w-xl leading-relaxed text-lia-ink">
			{notFound
				? 'A página que você procura não existe ou o produto saiu da vitrine. Mas tem milhares de ofertas esperando no catálogo.'
				: 'Tivemos um problema temporário. Tente de novo em instantes ou volte para a página inicial.'}
		</p>
		<div class="mt-8 flex flex-wrap justify-center gap-3">
			<a
				class="rounded-full bg-lia-orange px-7 py-3.5 font-black text-white"
				href={resolve('/catalogo')}
			>
				Ver o catálogo
			</a>
			<a
				class="rounded-full border border-lia-line px-7 py-3.5 font-bold text-lia-navy"
				href={resolve('/')}
			>
				Página inicial
			</a>
		</div>
	</main>

	<SiteFooter />
</div>
