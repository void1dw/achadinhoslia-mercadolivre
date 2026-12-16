import { categoryChain, resolveCategory } from './categories';
import { normalizeText } from './format';
import type { Product, ShowcaseProduct } from './types';

/**
 * Desconto em %, só entre valores comparáveis: preço atual e original ambos únicos ou ambos
 * intervalos (compara mínimo com mínimo). Caso contrário, ou sem preço original, não há desconto.
 * É só um selo visual no card: nenhum produto depende de desconto para aparecer na vitrine.
 */
export function discountPercent(product: Product): number | null {
	const { price, priceMax, previousPrice, previousPriceMax } = product;
	if (previousPrice === undefined || !(previousPrice > price)) return null;
	if ((priceMax === undefined) !== (previousPriceMax === undefined)) return null;
	const percent = Math.round((1 - price / previousPrice) * 100);
	return percent > 0 ? percent : null;
}

/** Quantos produtos o destaque manual da home comporta ("10 mais quentes do dia"). */
export const FEATURED_LIMIT = 10;

/**
 * Prepara os produtos para a vitrine resolvendo a categoria escolhida manualmente
 * (`categoryId`, ou o nome em `category` nos registros antigos). Sem motor automático:
 * nenhuma regra de título reclassifica o produto e nenhum desconto mínimo o esconde.
 * Só fica fora quem está sem categoria válida na taxonomia (o /admin mostra esses casos).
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
