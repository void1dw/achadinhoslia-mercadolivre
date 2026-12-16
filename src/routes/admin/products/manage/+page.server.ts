import { env } from 'cloudflare:workers';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
	ADMIN_SESSION_COOKIE,
	isAdminSessionValid,
	isSameOrigin
} from '../../../../lib/server/admin-auth';
import { CATEGORIES } from '../../../../lib/categories';
import {
	addManualProduct,
	CatalogAdminError,
	deleteProductSafely,
	searchProducts
} from '../../../../lib/server/catalog-admin';

const responseHeaders = {
	'cache-control': 'private, no-store',
	'x-content-type-options': 'nosniff'
};
const catalogCategories = CATEGORIES.filter((category) => category.status === 'approved').map(
	(category) => category.name
);
async function authenticated(cookies: { get(name: string): string | undefined }): Promise<boolean> {
	return isAdminSessionValid(cookies.get(ADMIN_SESSION_COOKIE), env);
}
function text(form: FormData, key: string): string {
	const value = form.get(key);
	return typeof value === 'string' ? value : '';
}

export const load: PageServerLoad = async ({ cookies, request, setHeaders, url }) => {
	if (request.method === 'GET') setHeaders(responseHeaders);
	if (!(await authenticated(cookies))) redirect(303, '/admin/login');
	const db = env.CANDIDATES_DB;
	if (!db) return { state: 'unavailable' as const };
	try {
		const q = url.searchParams.get('q') ?? '';
		const list = await searchProducts(db, q, Number(url.searchParams.get('page') ?? 1));
		const categories = catalogCategories;
		return { state: 'ready' as const, q, list, categories };
	} catch (error) {
		console.error('Falha ao carregar catálogo admin', error instanceof Error ? error.message : 'erro');
		return { state: 'error' as const };
	}
};

async function guard(
	cookies: { get(name: string): string | undefined },
	request: Request
): Promise<{ error: ReturnType<typeof fail> } | { db: D1Database }> {
	if (!(await authenticated(cookies))) return { error: fail(401, { message: 'Sessão expirada.' }) };
	if (!isSameOrigin(request)) return { error: fail(403, { message: 'Origem não permitida.' }) };
	const db = env.CANDIDATES_DB;
	if (!db) return { error: fail(503, { message: 'Banco indisponível.' }) };
	return { db };
}

export const actions: Actions = {
	add: async ({ cookies, request, setHeaders }) => {
		setHeaders(responseHeaders);
		const g = await guard(cookies, request);
		if ('error' in g) return g.error;
		const form = await request.formData();
		try {
			const product = await addManualProduct(
				g.db,
				{
					name: text(form, 'name'),
					category: text(form, 'category'),
					price: text(form, 'price'),
					priceMax: text(form, 'priceMax'),
					previousPrice: text(form, 'previousPrice'),
					url: text(form, 'url'),
					image: text(form, 'image')
				},
				catalogCategories
			);
			return { added: { id: product.id, name: product.name } };
		} catch (error) {
			if (error instanceof CatalogAdminError) return fail(400, { message: error.message });
			console.error('Falha ao adicionar produto', error instanceof Error ? error.message : 'erro');
			return fail(500, { message: 'Não foi possível adicionar o produto.' });
		}
	},
	remove: async ({ cookies, request, setHeaders }) => {
		setHeaders(responseHeaders);
		const g = await guard(cookies, request);
		if ('error' in g) return g.error;
		const form = await request.formData();
		if (text(form, 'confirm') !== 'yes')
			return fail(400, { message: 'Confirme a remoção para continuar.' });
		try {
			await deleteProductSafely(g.db, text(form, 'id'));
			return { removed: text(form, 'id') };
		} catch (error) {
			if (error instanceof CatalogAdminError) return fail(400, { message: error.message });
			console.error('Falha ao remover produto', error instanceof Error ? error.message : 'erro');
			return fail(500, { message: 'Não foi possível remover o produto.' });
		}
	}
};
