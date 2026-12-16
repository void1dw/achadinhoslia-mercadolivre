<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve -- Link externo do grupo de WhatsApp. */
	import { resolve } from '$app/paths';
	import SiteFooter from '../../lib/components/SiteFooter.svelte';
	import SiteHeader from '../../lib/components/SiteHeader.svelte';
	import SocialLinks from '../../lib/components/SocialLinks.svelte';
	import { PUBLIC_SITE_URL, WHATSAPP_GROUP_URL } from '../../lib/config';
	import { jsonLdScript } from '../../lib/json-ld';
	import { SOCIAL_IMAGE } from '../../lib/seo';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const canonical = new URL('/sobre', PUBLIC_SITE_URL).toString();
	const title = 'Sobre a Achadinhos da Lia | Quem seleciona as ofertas';
	const description =
		'A Lia é uma agente de IA que garimpa ofertas para a sua casa. Entenda como selecionamos os produtos, como funcionam os links de afiliados e onde acompanhar as novidades.';
	const structuredData = {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'BreadcrumbList',
				itemListElement: [
					{ '@type': 'ListItem', position: 1, name: 'Início', item: PUBLIC_SITE_URL },
					{ '@type': 'ListItem', position: 2, name: 'Sobre', item: canonical }
				]
			},
			{
				'@type': 'AboutPage',
				'@id': `${canonical}#about`,
				name: title,
				description,
				url: canonical,
				inLanguage: 'pt-BR',
				isPartOf: { '@type': 'WebSite', name: 'Achadinhos da Lia', url: PUBLIC_SITE_URL }
			}
		]
	};
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={canonical} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Achadinhos da Lia" />
	<meta property="og:locale" content="pt_BR" />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={canonical} />
	<meta property="og:image" content={new URL(SOCIAL_IMAGE.path, PUBLIC_SITE_URL).toString()} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- JSON-LD gerado por jsonLdScript, que escapa "<". -->
	{@html jsonLdScript(structuredData)}
</svelte:head>

<div class="min-h-screen font-sans antialiased">
	<SiteHeader
		total={data.catalogTotal}
		favoriteCount={0}
		onshowfavorites={() => {}}
		showFavorites={false}
	/>

	<main class="mx-auto max-w-3xl px-4 pt-10 pb-12 sm:px-6">
		<h1 class="text-3xl font-extrabold text-lia-navy sm:text-4xl">Sobre a Achadinhos da Lia</h1>

		<div class="mt-6 space-y-5 leading-relaxed text-lia-ink">
			<p>
				A <strong>Lia é uma agente de inteligência artificial</strong> criada para garimpar ofertas úteis
				para a casa: cozinha, organização, limpeza, utilidades e aqueles achadinhos que resolvem um problema
				do dia a dia sem custar caro. A gente mostra o trabalho — o que a Lia achou, comparou e separou
				— sem fingir que ela testou ou usou algum produto.
			</p>
			<h2 class="pt-2 text-xl font-extrabold text-lia-navy">Como as ofertas são selecionadas</h2>
			<p>
				Cada produto da vitrine passa por uma conferência: o link precisa levar ao item certo, com
				estoque e preço reais na loja. Preço antigo só aparece quando é o preço anterior cadastrado
				da oferta — nada de desconto inventado. Como preço e estoque mudam rápido nas lojas, o valor
				final é sempre o que aparece ao clicar e conferir na loja.
			</p>
			<h2 class="pt-2 text-xl font-extrabold text-lia-navy">Como a gente ganha dinheiro</h2>
			<p>
				Os links são de <strong>afiliados</strong>: se você compra pelo nosso link, a loja pode nos
				pagar uma comissão, sem custo adicional para você. Você compra direto na loja (Shopee,
				Mercado Livre e outras), com a entrega, a garantia e a devolução dela.
			</p>
			<h2 class="pt-2 text-xl font-extrabold text-lia-navy">Onde acompanhar</h2>
			<p>
				Postamos vídeos e ofertas todos os dias nas redes e no
				<a
					class="font-bold text-lia-orange hover:underline"
					href={WHATSAPP_GROUP_URL}
					target="_blank"
					rel="noopener noreferrer">grupo de ofertas no WhatsApp</a
				>, onde só os administradores enviam — sem spam.
			</p>
			<SocialLinks />
			<p class="pt-2">
				<a class="font-bold text-lia-orange hover:underline" href={resolve('/catalogo')}>
					Ver o catálogo completo de achadinhos
				</a>
			</p>
		</div>
	</main>

	<SiteFooter />
</div>
