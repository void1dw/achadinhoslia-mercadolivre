import { env } from 'cloudflare:workers';
import { PUBLIC_SITE_URL } from '../../lib/config';
import { productPath } from '../../lib/products';
import { buildUrlset, SITEMAP_HEADERS, type SitemapUrl } from '../../lib/sitemap';
import type { RequestHandler } from './$types';

/** Todas as páginas de produto indexáveis (categoria válida), com lastmod. */
export const GET: RequestHandler = async () => {
	const db = env.CANDIDATES_DB;
	if (!db) {
		return new Response('Sitemap temporariamente indisponível.', {
			status: 503,
			headers: { 'cache-control': 'no-store', 'retry-after': '300' }
		});
	}
	try {
		const result = await db
			.prepare(
				`SELECT id, name, substr(updated_at, 1, 10) AS lastmod FROM products
				 WHERE category_id IS NOT NULL AND category_id != ''
				 ORDER BY published_at DESC, id ASC LIMIT 50000`
			)
			.all<{ id: string; name: string; lastmod: string | null }>();
		const urls: SitemapUrl[] = result.results.map((row) => ({
			url: new URL(productPath(row), PUBLIC_SITE_URL).toString(),
			lastmod: row.lastmod ?? undefined
		}));
		return new Response(buildUrlset(urls), { headers: SITEMAP_HEADERS });
	} catch {
		return new Response('Sitemap temporariamente indisponível.', {
			status: 503,
			headers: { 'cache-control': 'no-store', 'retry-after': '300' }
		});
	}
};
