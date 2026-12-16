<script lang="ts">
	import { PUBLIC_SITE_URL } from '../../lib/config';

	const canonical = new URL('/privacidade', PUBLIC_SITE_URL).toString();
</script>

<svelte:head>
	<title>Privacidade e cookies | Achadinhos da Lia</title>
	<meta
		name="description"
		content="Como a Achadinhos da Lia usa dados de navegação, cookies, favoritos e links de afiliados."
	/>
	<link rel="canonical" href={canonical} />
</svelte:head>

<main class="mx-auto max-w-3xl px-4 py-10 sm:px-6">
	<h1 class="text-3xl font-extrabold text-lia-navy">Privacidade e cookies</h1>
	<p class="mt-4 leading-relaxed">
		A Achadinhos da Lia é uma vitrine de ofertas. Você não cria conta nem compra aqui: ao clicar num
		produto, a compra acontece na loja indicada (Shopee, Mercado Livre ou outra).
	</p>

	<h2 class="mt-8 text-xl font-bold text-lia-navy">O que medimos</h2>
	<p class="mt-2 leading-relaxed">
		Usamos o Google Analytics 4 para entender, de forma agregada, quais páginas e produtos recebem
		visitas e cliques. Isso envolve cookies do Google e dados como páginas acessadas, origem da
		visita, tipo de dispositivo e cliques em links de afiliados. Não vendemos esses dados.
	</p>

	<h2 class="mt-8 text-xl font-bold text-lia-navy">Favoritos e recentes</h2>
	<p class="mt-2 leading-relaxed">
		Seus favoritos e produtos vistos recentemente ficam guardados só no seu navegador
		(localStorage). Eles não são enviados para a gente e somem se você limpar os dados do site no
		navegador.
	</p>

	<h2 class="mt-8 text-xl font-bold text-lia-navy">Links de afiliados</h2>
	<p class="mt-2 leading-relaxed">
		Os links de produto são de afiliados: se você comprar depois de clicar, podemos receber uma
		comissão da loja, sem custo adicional para você. A loja pode usar cookies próprios para
		reconhecer essa indicação, conforme a política dela.
	</p>

	<h2 class="mt-8 text-xl font-bold text-lia-navy">Suas escolhas</h2>
	<p class="mt-2 leading-relaxed">
		Na primeira visita mostramos um aviso para aceitar ou recusar os cookies de medição; sem o seu
		aceite, o Google Analytics roda sem cookies. Você também pode bloquear ou apagar cookies nas
		configurações do navegador. O site continua funcionando dos dois jeitos.
	</p>
</main>
