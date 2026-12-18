import { categoryChain, resolveCategory } from './categories';
import { normalizeText } from './format';
import type { Product, ShowcaseProduct } from './types';

/**
 * Desconto em %, só entre valores comparáveis: preço atual e original ambos únicos ou ambos
 * intervalos (compara mínimo com mínimo). Caso contrário, ou sem preço original, não há desconto.
 * O percentual exibido também determina quais produtos aparecem na home.
 */
export function discountPercent(product: Product): number | null {
	const { price, priceMax, previousPrice, previousPriceMax } = product;
	if (previousPrice === undefined || !(previousPrice > price)) return null;
	if ((priceMax === undefined) !== (previousPriceMax === undefined)) return null;
	const percent = Math.round((1 - price / previousPrice) * 100);
	// Acima de 90% é desconto inflado/sem fonte: não vira selo na vitrine.
	return percent > 0 && percent <= 90 ? percent : null;
}

export const ACHADINHO_MIN_DISCOUNT_PERCENT = 20;

export function isAchadinho(product: Product): boolean {
	const discount = discountPercent(product);
	return discount !== null && discount >= ACHADINHO_MIN_DISCOUNT_PERCENT;
}

/** Teto de desconto aceito no cadastro: acima disso, o preço "de" não tem fonte confiável. */
export const MAX_DISCOUNT_PERCENT = 90;

/**
 * Valida o conjunto de preços (atual/anterior, único ou intervalo).
 * Devolve a mensagem de erro ou null. Usado pelo formulário e pela planilha,
 * para a regra ser uma só: sem preço anterior menor/igual, sem desconto
 * inflado acima do teto e sem intervalo pela metade.
 */
export function priceRangeError(prices: {
	price: number;
	priceMax?: number;
	previousPrice?: number;
	previousPriceMax?: number;
}): string | null {
	const { price, priceMax, previousPrice, previousPriceMax } = prices;
	if (priceMax !== undefined && priceMax <= price)
		return 'O preço máximo deve ser maior que o preço.';
	if (previousPriceMax !== undefined && previousPrice === undefined)
		return 'Preencha também o preço anterior (o máximo sozinho não faz sentido).';
	if (previousPrice !== undefined) {
		if (previousPrice <= price)
			return 'O preço anterior deve ser maior que o preço atual (ou deixe em branco).';
		if (previousPrice > price * (100 / (100 - MAX_DISCOUNT_PERCENT)))
			return `Desconto acima de ${MAX_DISCOUNT_PERCENT}%: confira o preço anterior na loja ou deixe em branco.`;
	}
	if (previousPrice !== undefined && previousPriceMax !== undefined) {
		if (previousPriceMax < previousPrice)
			return 'O preço anterior máximo deve ser maior ou igual ao anterior.';
		if (
			priceMax !== undefined &&
			previousPriceMax > priceMax * (100 / (100 - MAX_DISCOUNT_PERCENT))
		)
			return `Desconto acima de ${MAX_DISCOUNT_PERCENT}% no preço máximo: confira ou deixe em branco.`;
	}
	return null;
}

/** Quantos produtos o destaque manual da home comporta ("10 mais quentes do dia"). */
export const FEATURED_LIMIT = 10;

/**
 * Prepara os produtos para a vitrine resolvendo a categoria escolhida manualmente
 * (`categoryId`, ou o nome em `category` nos registros antigos). A categoria inválida
 * exclui o produto da vitrine; o filtro de desconto é aplicado separadamente na home.
 */
export function toShowcase(products: Product[]): ShowcaseProduct[] {
	return products.flatMap((product) => {
		const path = product.categoryId
			? categoryChain(product.categoryId)
			: (() => {
					const resolution = resolveCategory(product.category);
					return resolution.status === 'ok' ? resolution.path : [];
				})();

		if (path.length === 0 || !path.every((node) => node.status === 'approved')) return [];

		const category = path[path.length - 1];
		const names = path.map((node) => node.name).join(' ');

		return {
			...product,
			categoryId: category.id,
			categoryKey: category.id,
			categoryLabel: category.name,
			categoryPath: path.map((node) => node.id),
			searchText: normalizeText(`${product.name} ${names}`),
			discountPercent: discountPercent(product)
		};
	});
}

/** Do mais novo para o mais antigo (datas em formato ISO ordenam como texto). */
export function byNewest(a: Product, b: Product): number {
	const first = a.publishedAt ?? '';
	const second = b.publishedAt ?? '';
	return first < second ? 1 : first > second ? -1 : 0;
}

/**
 * Destaques da home: os marcados manualmente no /admin, na ordem escolhida (1..10).
 * Se houver menos de 10 marcados, completa com os produtos mais recentes ainda não
 * marcados — regra explícita e simples, só para a vitrine não ficar vazia.
 */
export function featuredHighlights(
	items: ShowcaseProduct[],
	count = FEATURED_LIMIT
): ShowcaseProduct[] {
	const marked = items
		.filter((item) => item.featuredRank !== undefined)
		.sort((a, b) => (a.featuredRank ?? 0) - (b.featuredRank ?? 0));
	if (marked.length >= count) return marked.slice(0, count);
	const markedIds = new Set(marked.map((item) => item.id));
	const fill = items.filter((item) => !markedIds.has(item.id)).sort(byNewest);
	return [...marked, ...fill].slice(0, count);
}

/** Slug legível do nome para a URL do produto (sem acento, máx. 60 chars). */
export function productSlug(name: string): string {
	const slug = normalizeText(name)
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 60)
		.replace(/-+$/g, '');
	return slug || 'produto';
}

/** Caminho canônico da página do produto: /produto/<slug>--<id>. */
export function productPath(product: { id: string; name: string }): string {
	return `/produto/${productSlug(product.name)}--${encodeURIComponent(product.id)}`;
}

/** Extrai o id de um parâmetro /produto/... (aceita o id puro, formato antigo). */
export function productIdFromParam(param: string): string {
	const separator = param.lastIndexOf('--');
	return separator >= 0 ? param.slice(separator + 2) : param;
}
