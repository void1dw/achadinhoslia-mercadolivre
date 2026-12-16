import { env } from 'cloudflare:workers';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { toShowcase } from '../../../lib/products';
import { publicCacheControl } from '../../../lib/server/feed';
import { getProductById, listRelatedProducts } from '../../../lib/server/product-store';

export const load: PageServerLoad = async ({ params, setHeaders }) => {
	const db = env.CANDIDATES_DB;
	if (!db) {
		setHeaders({ 'cache-control': 'no-store' });
		error(503, 'Catálogo temporariamente indisponível');
	}
	const product = await getProductById(db, params.id);
	const showcase = product ? toShowcase([product])[0] : undefined;
	if (!product || !showcase) {
		setHeaders({ 'cache-control': 'no-store' });
		error(404, 'Produto não encontrado');
	}

	const related = toShowcase(
		await listRelatedProducts(db, showcase.categoryPath, product.id, 8)
	).slice(0, 8);

	const totalRow = await db
		.prepare('SELECT COUNT(*) AS total FROM products')
		.first<{ total: number }>();
	setHeaders({ 'cache-control': publicCacheControl(false) });
	return { product: showcase, related, total: totalRow?.total ?? 0 };
};
