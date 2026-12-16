import { env } from 'cloudflare:workers';
import { fail, redirect, type ActionFailure } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
	ADMIN_SESSION_COOKIE,
	isAdminSessionValid,
	isSameOrigin
} from '../../../../lib/server/admin-auth';
import {
	CatalogAdminError,
	addManualProduct,
	addToFeatured,
	categoryOptions,
	editManualProduct,
	deleteProductSafely,
	importProductsCsv,
	listFeatured,
	moveFeatured,
	removeFromFeatured,
	PRODUCT_FILTERS,
	searchProducts,
	type ManualProductInput,
	type ProductFilter
} from '../../../../lib/server/catalog-admin';
import { catalogStats, getProductById, updateProduct } from '../../../../lib/server/product-store';
import {
	ShopeeError,
	isShopeeConfigured,
	isShopeeProductLink,
	lookupShopeeOfferByUrl,
	searchShopeeOffers,
	type ShopeeOffer
} from '../../../../lib/server/shopee';

const responseHeaders = {
	'cache-control': 'private, no-store',
	'x-content-type-options': 'nosniff'
};
const MAX_CSV_BYTES = 5 * 1024 * 1024;

async function authenticated(cookies: { get(name: string): string | undefined }): Promise<boolean> {
	return isAdminSessionValid(cookies.get(ADMIN_SESSION_COOKIE), env);
}
function text(form: FormData, key: string): string {
	const value = form.get(key);
	return typeof value === 'string' ? value : '';
}
function productInput(form: FormData): ManualProductInput {
	return {
		name: text(form, 'name'),
		categoryId: text(form, 'categoryId'),
		price: text(form, 'price'),
		priceMax: text(form, 'priceMax'),
		previousPrice: text(form, 'previousPrice'),
		previousPriceMax: text(form, 'previousPriceMax'),
		url: text(form, 'url'),
		image: text(form, 'image')
	};
}

export const load: PageServerLoad = async ({ cookies, request, setHeaders, url }) => {
	if (request.method === 'GET') setHeaders(responseHeaders);
	if (!(await authenticated(cookies))) redirect(303, '/admin/login');
	const db = env.CANDIDATES_DB;
	if (!db) return { state: 'unavailable' as const };
	try {
		const q = url.searchParams.get('q') ?? '';
		const [list, featured, stats] = await Promise.all([
			searchProducts(
				db,
				q,
				Number(url.searchParams.get('page') ?? 1),
				PRODUCT_FILTERS.includes(url.searchParams.get('filtro') as ProductFilter)
					? (url.searchParams.get('filtro') as ProductFilter)
					: 'todos'
			),
			listFeatured(db),
			catalogStats(db)
		]);
		return {
			state: 'ready' as const,
			q,
			filtro: PRODUCT_FILTERS.includes(url.searchParams.get('filtro') as ProductFilter)
				? (url.searchParams.get('filtro') as ProductFilter)
				: ('todos' as const),
			list,
			featured,
			stats,
			categories: categoryOptions(),
			shopeeConfigured: isShopeeConfigured(env)
		};
	} catch (error) {
		console.error(
			'Falha ao carregar catálogo admin',
			error instanceof Error ? error.message : 'erro'
		);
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

/** Roda uma ação traduzindo erros conhecidos em mensagem para a tela. */
async function run<T>(
	label: string,
	action: () => Promise<T>
): Promise<T | ActionFailure<{ message: string }>> {
	try {
		return await action();
	} catch (error) {
		if (error instanceof CatalogAdminError || error instanceof ShopeeError)
			return fail(400, { message: error.message });
		console.error(label, error instanceof Error ? error.message : 'erro');
		return fail(500, { message: 'Não foi possível concluir. Tente de novo.' });
	}
}

function offerToForm(offer: ShopeeOffer) {
	const money = (value: number | undefined) =>
		value === undefined ? '' : value.toFixed(2).replace('.', ',');
	return {
		name: offer.name,
		price: money(offer.price),
		priceMax: money(offer.priceMax),
		// Preço anterior nunca é estimado a partir do desconto: fica em branco
		// para o admin conferir na página do produto, se quiser preencher.
		previousPrice: '',
		url: offer.url,
		image: offer.image,
		isAffiliateLink: offer.isAffiliateLink,
		discountRate: offer.discountRate ?? null
	};
}

export const actions: Actions = {
	add: async ({ cookies, request, setHeaders }) => {
		setHeaders(responseHeaders);
		const g = await guard(cookies, request);
		if ('error' in g) return g.error;
		const form = await request.formData();
		return run('Falha ao adicionar produto', async () => {
			const product = await addManualProduct(g.db, productInput(form));
			return { added: { id: product.id, name: product.name } };
		});
	},
	edit: async ({ cookies, request, setHeaders }) => {
		setHeaders(responseHeaders);
		const g = await guard(cookies, request);
		if ('error' in g) return g.error;
		const form = await request.formData();
		return run('Falha ao editar produto', async () => {
			const product = await editManualProduct(g.db, text(form, 'id'), productInput(form));
			return { edited: { id: product.id, name: product.name } };
		});
	},
	remove: async ({ cookies, request, setHeaders }) => {
		setHeaders(responseHeaders);
		const g = await guard(cookies, request);
		if ('error' in g) return g.error;
		const form = await request.formData();
		if (text(form, 'confirm') !== 'yes')
			return fail(400, { message: 'Confirme a remoção para continuar.' });
		return run('Falha ao remover produto', async () => {
			await deleteProductSafely(g.db, text(form, 'id'));
			return { removed: text(form, 'id') };
		});
	},
	featuredAdd: async ({ cookies, request, setHeaders }) => {
		setHeaders(responseHeaders);
		const g = await guard(cookies, request);
		if ('error' in g) return g.error;
		const form = await request.formData();
		return run('Falha ao marcar destaque', async () => {
			await addToFeatured(g.db, text(form, 'id'));
			return { featuredChanged: true };
		});
	},
	featuredRemove: async ({ cookies, request, setHeaders }) => {
		setHeaders(responseHeaders);
		const g = await guard(cookies, request);
		if ('error' in g) return g.error;
		const form = await request.formData();
		return run('Falha ao desmarcar destaque', async () => {
			await removeFromFeatured(g.db, text(form, 'id'));
			return { featuredChanged: true };
		});
	},
	featuredMove: async ({ cookies, request, setHeaders }) => {
		setHeaders(responseHeaders);
		const g = await guard(cookies, request);
		if ('error' in g) return g.error;
		const form = await request.formData();
		const direction = text(form, 'direction') === 'up' ? 'up' : 'down';
		return run('Falha ao reordenar destaque', async () => {
			await moveFeatured(g.db, text(form, 'id'), direction);
			return { featuredChanged: true };
		});
	},
	previewCsv: async ({ cookies, request, setHeaders }) => {
		setHeaders(responseHeaders);
		const g = await guard(cookies, request);
		if ('error' in g) return g.error;
		const form = await request.formData();
		const file = form.get('file');
		if (!(file instanceof File) || file.size === 0)
			return fail(400, { message: 'Escolha o arquivo CSV da planilha.' });
		if (file.size > MAX_CSV_BYTES)
			return fail(400, { message: 'Arquivo muito grande (máximo 5 MB).' });
		const content = await file.text();
		return run('Falha ao conferir planilha', async () => ({
			imported: await importProductsCsv(g.db, content, { dryRun: true })
		}));
	},
	importCsv: async ({ cookies, request, setHeaders }) => {
		setHeaders(responseHeaders);
		const g = await guard(cookies, request);
		if ('error' in g) return g.error;
		const form = await request.formData();
		const file = form.get('file');
		if (!(file instanceof File) || file.size === 0)
			return fail(400, { message: 'Escolha o arquivo CSV da planilha.' });
		if (file.size > MAX_CSV_BYTES)
			return fail(400, { message: 'Arquivo muito grande (máximo 5 MB).' });
		const content = await file.text();
		return run('Falha ao importar planilha', async () => ({
			imported: await importProductsCsv(g.db, content)
		}));
	},
	shopeeSearch: async ({ cookies, request, setHeaders }) => {
		setHeaders(responseHeaders);
		const g = await guard(cookies, request);
		if ('error' in g) return g.error;
		const form = await request.formData();
		const query = text(form, 'query').trim();
		return run('Falha na busca Shopee', async () => {
			// Link de produto (completo ou curto) -> oferta exata; texto -> busca por palavra-chave.
			const offers = isShopeeProductLink(query)
				? [await lookupShopeeOfferByUrl(env, query)]
				: await searchShopeeOffers(env, query);
			return { shopeeOffers: offers.map(offerToForm) };
		});
	},
	shopeeRefreshPrice: async ({ cookies, request, setHeaders }) => {
		setHeaders(responseHeaders);
		const g = await guard(cookies, request);
		if ('error' in g) return g.error;
		const form = await request.formData();
		return run('Falha ao conferir preço na Shopee', async () => {
			const product = await getProductById(g.db, text(form, 'id'));
			if (!product) throw new CatalogAdminError('Produto não encontrado (já removido?).');
			const offer = await lookupShopeeOfferByUrl(env, product.url);
			// O preço anterior cadastrado à mão só fica se continuar fazendo sentido
			// com o preço novo (maior que ele, sem desconto inflado acima de 90%).
			const keepPrevious =
				product.previousPrice !== undefined &&
				product.previousPrice > offer.price &&
				product.previousPrice <= offer.price * 10;
			const keepPreviousMax =
				keepPrevious &&
				offer.priceMax !== undefined &&
				product.previousPriceMax !== undefined &&
				product.previousPriceMax >= (product.previousPrice ?? 0) &&
				product.previousPriceMax <= offer.priceMax * 10;
			const updated = await updateProduct(g.db, {
				...product,
				price: offer.price,
				priceMax: offer.priceMax,
				previousPrice: keepPrevious ? product.previousPrice : undefined,
				previousPriceMax: keepPreviousMax ? product.previousPriceMax : undefined,
				image: offer.image
			});
			if (!updated) throw new CatalogAdminError('Produto não encontrado (já removido?).');
			return {
				priceRefreshed: { name: product.name, from: product.price, to: offer.price }
			};
		});
	}
};
