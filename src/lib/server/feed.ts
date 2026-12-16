import { ALSO_LISTED_IN, categoryChain, resolveCategory } from '../categories';
import { membershipCounts } from '../category-pages';
import { SHOW_DEMO_DATA } from '../config';
import { demoProducts } from '../data/demo-data';
import { toShowcase } from '../products';
import type { Product, ShowcaseProduct } from '../types';
import {
	categoryGroupCounts,
	listFeaturedProducts,
	listProducts,
	listRecentProducts
} from './product-store';

export type ProductFeed = {
	products: Product[];
	/** O D1 está ausente ou a consulta falhou: não há produtos confiáveis. */
	unavailable: boolean;
};

/**
 * Catálogo público: o D1 (tabela products) é a única fonte, sem fallback para a origem.
 * As páginas públicas têm cache curto de borda (ver publicCacheControl e hooks.server):
 * alteração do admin aparece em até ~1 minuto, e o D1 não é lido a cada visita.
 */
export async function loadFeed(
	db: D1Database | null | undefined,
	options: { demo?: boolean } = {}
): Promise<ProductFeed> {
	if (options.demo ?? SHOW_DEMO_DATA) return { products: demoProducts, unavailable: false };
	if (!db) return { products: [], unavailable: true };
	try {
		return { products: await listProducts(db), unavailable: false };
	} catch {
		console.error('Public product query failed.');
		return { products: [], unavailable: true };
	}
}

/**
 * Cache das páginas públicas: navegador sempre revalida (max-age=0), a borda da
 * Cloudflare guarda por 60s e serve a cópia por até 5 min enquanto revalida.
 * Catálogo indisponível nunca entra no cache.
 */
export function publicCacheControl(unavailable: boolean): string {
	return unavailable ? 'no-store' : 'public, max-age=0, s-maxage=60, stale-while-revalidate=300';
}

/** Produtos públicos já preparados para a vitrine (todos, sem filtro automático). */
export function publicShowcase(products: Product[]): ShowcaseProduct[] {
	return toShowcase(products);
}

export type CategoryCounts = {
	/** Total de produtos com categoria válida (o mesmo conjunto da vitrine). */
	total: number;
	/** Pertinência por categoria da taxonomia (mesma regra de isInCategory). */
	counts: Map<string, number>;
	unavailable: boolean;
};

/**
 * Total e contagens por categoria sem ler o catálogo inteiro: o D1 agrupa por
 * categoria gravada e a taxonomia é resolvida em memória, grupo a grupo.
 */
export async function loadCategoryCounts(
	db: D1Database | null | undefined,
	options: { demo?: boolean } = {}
): Promise<CategoryCounts> {
	if (options.demo ?? SHOW_DEMO_DATA) {
		const showcase = toShowcase(demoProducts);
		return { total: showcase.length, counts: membershipCounts(showcase), unavailable: false };
	}
	if (!db) return { total: 0, counts: new Map(), unavailable: true };
	try {
		const groups = await categoryGroupCounts(db);
		const counts = new Map<string, number>();
		let total = 0;
		for (const group of groups) {
			const path = group.categoryId
				? categoryChain(group.categoryId)
				: (() => {
						const resolution = resolveCategory(group.category);
						return resolution.status === 'ok' ? resolution.path : [];
					})();
			if (path.length === 0 || !path.every((node) => node.status === 'approved')) continue;
			total += group.count;
			const ids = new Set<string>();
			for (const node of path) {
				ids.add(node.id);
				for (const parent of ALSO_LISTED_IN[node.id] ?? []) ids.add(parent);
			}
			for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + group.count);
		}
		return { total, counts, unavailable: false };
	} catch {
		console.error('Public category count query failed.');
		return { total: 0, counts: new Map(), unavailable: true };
	}
}

export type HomeFeed = {
	/** Candidatos recentes já na vitrine (a home corta os primeiros 40). */
	recent: ShowcaseProduct[];
	/** Marcados no top 10 manual, já na vitrine. */
	featured: ShowcaseProduct[];
	total: number;
	counts: Map<string, number>;
	unavailable: boolean;
};

/**
 * Home sem ler o catálogo inteiro: recentes com limite, top 10 e contagens
 * agregadas. A lista completa só é buscada pelo navegador quando a pessoa
 * filtra/busca (ver product-feed.ts), e mesmo ela vem do cache de borda.
 */
export async function loadHomeFeed(
	db: D1Database | null | undefined,
	options: { demo?: boolean } = {}
): Promise<HomeFeed> {
	if (options.demo ?? SHOW_DEMO_DATA) {
		const showcase = toShowcase(demoProducts);
		return {
			recent: showcase,
			featured: showcase.filter((product) => product.featuredRank !== undefined),
			total: showcase.length,
			counts: membershipCounts(showcase),
			unavailable: false
		};
	}
	if (!db) return { recent: [], featured: [], total: 0, counts: new Map(), unavailable: true };
	try {
		const [recentRows, featuredRows, categoryCounts] = await Promise.all([
			// Margem para produtos sem categoria válida não esvaziarem os 40 do HTML.
			listRecentProducts(db, 300),
			listFeaturedProducts(db),
			loadCategoryCounts(db)
		]);
		if (categoryCounts.unavailable) throw new Error('category counts unavailable');
		return {
			recent: toShowcase(recentRows),
			featured: toShowcase(featuredRows),
			total: categoryCounts.total,
			counts: categoryCounts.counts,
			unavailable: false
		};
	} catch {
		console.error('Public home query failed.');
		return { recent: [], featured: [], total: 0, counts: new Map(), unavailable: true };
	}
}
