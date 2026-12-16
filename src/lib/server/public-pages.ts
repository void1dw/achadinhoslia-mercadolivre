import { sitemapCategorySlugsFromCounts } from '../category-pages';
import { PUBLIC_SITE_URL } from '../config';
import type { SitemapUrl } from '../sitemap';
import { loadCategoryCounts } from './feed';

/** URLs públicas indexáveis (home, catálogo e categorias elegíveis); null se o D1 está indisponível. */
export async function loadPublicPageUrls(
	db: D1Database | null | undefined,
	options: { demo?: boolean } = {}
): Promise<SitemapUrl[] | null> {
	const { counts, unavailable } = await loadCategoryCounts(db, options);
	if (unavailable) return null;

	let lastmod: string | undefined;
	if (db && !options.demo) {
		try {
			const row = await db
				.prepare('SELECT MAX(updated_at) AS lastmod FROM products')
				.first<{ lastmod: string | null }>();
			lastmod = row?.lastmod?.slice(0, 10);
		} catch {
			lastmod = undefined;
		}
	}
	const categoryUrls = sitemapCategorySlugsFromCounts(counts).map((slug) => ({
		url: new URL(`/categoria/${slug}`, PUBLIC_SITE_URL).toString(),
		lastmod
	}));
	return [
		{ url: PUBLIC_SITE_URL, lastmod },
		{ url: new URL('/catalogo', PUBLIC_SITE_URL).toString(), lastmod },
		...categoryUrls,
		{ url: new URL('/sobre', PUBLIC_SITE_URL).toString() },
		{ url: new URL('/privacidade', PUBLIC_SITE_URL).toString() }
	];
}
