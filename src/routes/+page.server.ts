import { env } from 'cloudflare:workers';
import type { PageServerLoad } from './$types';
import { categoryPagesFromCounts } from '../lib/category-pages';
import { SHOW_DEMO_DATA } from '../lib/config';
import { INITIAL_PRODUCT_COUNT } from '../lib/product-feed';
import { byNewest, featuredHighlights } from '../lib/products';
import { loadHomeFeed, publicCacheControl } from '../lib/server/feed';

export const load: PageServerLoad = async ({ setHeaders }) => {
	const feed = await loadHomeFeed(env.CANDIDATES_DB);

	if (!SHOW_DEMO_DATA) {
		setHeaders({ 'cache-control': publicCacheControl(feed.unavailable) });
	}

	const ordered = [...feed.recent].sort(byNewest);
	// Destaques: top 10 manual + preenchimento com recentes (sem repetir).
	const featuredIds = new Set(feed.featured.map((product) => product.id));
	const highlightPool = [
		...feed.featured,
		...ordered.filter((product) => !featuredIds.has(product.id))
	];
	// Só os primeiros produtos vão no HTML; filtrar/buscar busca a lista completa (ver product-feed.ts).
	return {
		products: ordered.slice(0, INITIAL_PRODUCT_COUNT),
		total: feed.total,
		catalogTotal: feed.catalogTotal,
		complete: feed.total <= INITIAL_PRODUCT_COUNT,
		highlights: featuredHighlights(highlightPool),
		categories: categoryPagesFromCounts(feed.counts),
		counts: { total: feed.total, featured: feed.featured.length },
		productsUnavailable: feed.unavailable
	};
};
