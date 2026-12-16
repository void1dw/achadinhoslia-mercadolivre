import { sitemapCategorySlugsFromCounts } from '../category-pages';
import { PUBLIC_SITE_URL } from '../config';
import { loadCategoryCounts } from './feed';

/** URLs públicas indexáveis (home, catálogo e categorias elegíveis); null se o D1 está indisponível. */
export async function loadPublicPageUrls(
	db: D1Database | null | undefined,
	options: { demo?: boolean } = {}
): Promise<string[] | null> {
	const { counts, unavailable } = await loadCategoryCounts(db, options);
	if (unavailable) return null;

	const categoryUrls = sitemapCategorySlugsFromCounts(counts).map((slug) =>
		new URL(`/categoria/${slug}`, PUBLIC_SITE_URL).toString()
	);
	return [PUBLIC_SITE_URL, new URL('/catalogo', PUBLIC_SITE_URL).toString(), ...categoryUrls];
}
