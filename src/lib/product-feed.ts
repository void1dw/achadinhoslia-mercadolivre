import type { ShowcaseProduct } from './types';

/** Quantos produtos vão no HTML inicial; o restante chega pelo endpoint depois da hidratação. */
export const INITIAL_PRODUCT_COUNT = 40;

/** Busca a lista completa, com filtro opcional de categoria e de achadinhos. */
export async function fetchProductFeed(
	fetcher: typeof fetch,
	category?: string,
	options: { achadinhos?: boolean } = {}
): Promise<ShowcaseProduct[]> {
	const params = new URLSearchParams();
	if (category) params.set('categoria', category);
	if (options.achadinhos) params.set('achadinhos', '1');
	const query = params.size ? `?${params}` : '';
	const response = await fetcher(`/api/produtos${query}`);
	if (!response.ok) throw new Error(`Falha ao carregar produtos (${response.status}).`);
	const body: unknown = await response.json();
	if (!Array.isArray(body)) throw new TypeError('Resposta inválida do feed de produtos.');
	return body as ShowcaseProduct[];
}
