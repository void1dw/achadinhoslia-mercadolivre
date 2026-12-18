import { env } from 'cloudflare:workers';
import { error, json } from '@sveltejs/kit';
import { categoryProducts, findCategoryPage } from '../../../lib/category-pages';
import { parseCatalogQuery, queryCatalog } from '../../../lib/catalog';
import { byNewest, isAchadinho } from '../../../lib/products';
import { loadFeed, publicCacheControl, publicShowcase } from '../../../lib/server/feed';
import type { RequestHandler } from './$types';

/**
 * Produtos da vitrine carregados depois do HTML inicial.
 * Sem parâmetros de paginação, devolve a lista completa (home/categoria filtram
 * no navegador quando a pessoa busca). Com `pagina`/`limite`/`q`/`ordem`,
 * devolve só a página pedida: { items, total, page, pageCount }.
 * Resposta com cache curto de borda (60s), igual às páginas públicas.
 */
export const GET: RequestHandler = async ({ url }) => {
	const slug = url.searchParams.get('categoria');
	const category = slug ? findCategoryPage(slug) : undefined;
	if (slug && !category) error(404, 'Categoria não encontrada');

	const feed = await loadFeed(env.CANDIDATES_DB);
	if (feed.unavailable) {
		return json([], { status: 503, headers: { 'cache-control': 'no-store', 'retry-after': '60' } });
	}

	const headers = {
		'cache-control': publicCacheControl(false),
		'x-robots-tag': 'noindex'
	};
	const products = publicShowcase(feed.products);
	const showcase =
		url.searchParams.get('achadinhos') === '1' ? products.filter(isAchadinho) : products;
	const paginated = ['pagina', 'limite', 'q', 'ordem'].some((key) => url.searchParams.has(key));
	if (!paginated) {
		const items = category ? categoryProducts(showcase, category) : showcase;
		return json(items.sort(byNewest), { headers });
	}

	const query = parseCatalogQuery(url.searchParams);
	if (category) query.category = category.slug;
	const limit = Math.min(
		200,
		Math.max(1, Number.parseInt(url.searchParams.get('limite') ?? '', 10) || 48)
	);
	return json(queryCatalog(showcase, query, limit), { headers });
};
