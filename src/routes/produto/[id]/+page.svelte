<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve -- CTA externo de afiliado e categoria montada por slug. */
	import { ExternalLink } from '@lucide/svelte';
	import ProductCard from '../../../lib/components/ProductCard.svelte';
	import SiteFooter from '../../../lib/components/SiteFooter.svelte';
	import SiteHeader from '../../../lib/components/SiteHeader.svelte';
	import { affiliateStore, handleProductAffiliateClick } from '../../../lib/analytics';
	import { PUBLIC_SITE_URL } from '../../../lib/config';
	import { money, priceLabel } from '../../../lib/format';
	import { jsonLdScript } from '../../../lib/json-ld';
	import { productPath } from '../../../lib/products';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const product = $derived(data.product);
	const canonical = $derived(new URL(productPath(product), PUBLIC_SITE_URL).toString());
	const storeLabel = $derived(
		affiliateStore(product.url) === 'shopee'
			? 'Shopee'
			: affiliateStore(product.url) === 'mercado-livre'
				? 'Mercado Livre'
				: 'loja parceira'
	);
	const title = $derived(`${product.name} por ${priceLabel(product)} | Achadinhos da Lia`);
	const description = $derived(
		`${product.name} por ${priceLabel(product)} na ${storeLabel}. Achadinho selecionado pela Lia em ${product.categoryLabel}. Confira o preço atual na loja.`
	);
	const structuredData = $derived({
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'BreadcrumbList',
				itemListElement: [
					{ '@type': 'ListItem', position: 1, name: 'Início', item: PUBLIC_SITE_URL },
					{
						'@type': 'ListItem',
						position: 2,
						name: product.categoryLabel,
						item: new URL(`/categoria/${product.categoryPath[0]}`, PUBLIC_SITE_URL).toString()
					},
					{ '@type': 'ListItem', position: 3, name: product.name, item: canonical }
				]
			},
			{
				'@type': 'Product',
				name: product.name,
				image: product.image,
				category: product.categoryLabel,
				offers: {
					'@type': 'Offer',
					url: product.url,
					priceCurrency: 'BRL',
					price: product.price,
					availability: 'https://schema.org/InStock'
				}
			}
		]
	});
	let imageFailed = $state(false);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={canonical} />
	<meta property="og:type" content="product" />
	<meta property="og:site_name" content="Achadinhos da Lia" />
	<meta property="og:locale" content="pt_BR" />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={canonical} />
	<meta property="og:image" content={product.image} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={product.image} />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- JSON-LD gerado por jsonLdScript, que escapa "<". -->
	{@html jsonLdScript(structuredData)}
</svelte:head>

<div class="min-h-screen font-sans antialiased">
	<SiteHeader
		total={data.total}
		favoriteCount={0}
		onshowfavorites={() => {}}
		showFavorites={false}
	/>

	<main class="mx-auto max-w-7xl px-4 pt-8 pb-10 sm:px-6">
		<nav aria-label="Você está aqui" class="text-sm text-lia-muted">
			<a class="hover:underline" href="/">Início</a>
			<span aria-hidden="true"> › </span>
			<a class="hover:underline" href={`/categoria/${product.categoryPath[0]}`}>
				{product.categoryLabel}
			</a>
		</nav>

		<section class="mt-6 grid gap-8 md:grid-cols-2">
			<div class="overflow-hidden rounded-3xl border border-lia-line bg-white">
				<img
					src={imageFailed ? '/achadinhoslia-logo-header.webp' : product.image}
					onerror={() => (imageFailed = true)}
					alt={product.name}
					class="aspect-square w-full object-cover"
					width="800"
					height="800"
				/>
			</div>
			<div>
				<p class="text-sm font-bold tracking-wide text-lia-orange uppercase">
					{product.categoryLabel}
				</p>
				<h1 class="mt-2 text-3xl font-extrabold text-lia-navy">{product.name}</h1>
				{#if product.discountPercent && product.previousPrice}
					<p class="mt-4 text-lg text-lia-muted">
						<s>{money(product.previousPrice)}</s>
						<span class="ml-2 rounded-full bg-lia-orange px-2 py-0.5 text-sm font-black text-white">
							{product.discountPercent}% OFF
						</span>
					</p>
				{/if}
				<p class="mt-1 text-4xl font-black text-lia-navy">{priceLabel(product)}</p>
				<p class="mt-3 leading-relaxed text-lia-ink">
					Achadinho selecionado pela Lia. O preço e a disponibilidade são conferidos na {storeLabel}
					ao clicar — podem mudar sem aviso.
				</p>
				<a
					href={product.url}
					target="_blank"
					rel="noopener noreferrer sponsored"
					class="mt-6 inline-flex items-center gap-2 rounded-full bg-lia-orange px-7 py-3.5 font-black text-white"
					onclick={(event) =>
						handleProductAffiliateClick(event, product, 'produto', 'Página do produto')}
					onauxclick={(event) =>
						handleProductAffiliateClick(event, product, 'produto', 'Página do produto')}
				>
					Ver oferta na {storeLabel}
					<ExternalLink size={17} aria-hidden="true" />
				</a>
				<p class="mt-3 text-sm text-lia-muted">
					Link de afiliado: podemos receber comissão, sem custo adicional para você.
				</p>
			</div>
		</section>

		{#if data.related.length}
			<section class="mt-14" aria-label="Produtos relacionados">
				<h2 class="text-2xl font-extrabold text-lia-navy">Você também pode gostar</h2>
				<div class="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
					{#each data.related as related, index (related.id)}
						<ProductCard
							product={related}
							{index}
							onproductclick={(clicked) =>
								handleProductAffiliateClick(
									{ type: 'click', button: 0 },
									clicked,
									'relacionados',
									'Produtos relacionados'
								)}
						/>
					{/each}
				</div>
			</section>
		{/if}
	</main>

	<div
		class="fixed right-0 bottom-0 left-0 z-40 flex items-center gap-3 border-t border-lia-line bg-white/95 px-4 py-3 backdrop-blur md:hidden"
	>
		<div class="min-w-0">
			<p class="truncate text-sm font-bold text-lia-navy">{product.name}</p>
			<p class="text-lg leading-tight font-black text-lia-navy">{priceLabel(product)}</p>
		</div>
		<a
			href={product.url}
			target="_blank"
			rel="noopener noreferrer sponsored"
			class="ml-auto shrink-0 rounded-full bg-lia-orange px-6 py-3 font-black text-white"
			onclick={(event) => handleProductAffiliateClick(event, product, 'produto', 'CTA fixo mobile')}
		>
			Ver oferta
		</a>
	</div>

	<SiteFooter />
</div>
