export type Product = {
	id: string;
	name: string;
	/** Preço atual; em intervalos ("R$ 27,97 - R$ 56,90") é o menor valor. */
	price: number;
	/** Maior valor do intervalo de preço atual, quando a origem traz uma faixa. */
	priceMax?: number;
	/** Preço original; em intervalos é o menor valor. Opcional. */
	previousPrice?: number;
	/** Maior valor do intervalo de preço original, quando houver. */
	previousPriceMax?: number;
	/** Nome da categoria escolhida manualmente (espelho legível de `categoryId`). */
	category: string;
	/**
	 * Id da categoria na taxonomia, escolhido manualmente no /admin ou na planilha.
	 * Ausente em registros antigos: nesse caso o nome em `category` é resolvido na taxonomia.
	 */
	categoryId?: string;
	image: string;
	url: string;
	publishedAt?: string;
	/** Posição manual no "top 10 mais quentes do dia" (1..10); ausente = fora do top 10. */
	featuredRank?: number;
};

/** Produto pronto para a vitrine: categoria padronizada e campos pré-calculados. */
export type ShowcaseProduct = Product & {
	/** Id da categoria mais específica em que o produto foi classificado. */
	categoryKey: string;
	/** Nome da categoria mais específica (exibido no card e enviado ao GA4). */
	categoryLabel: string;
	/** Ids da categoria primária até a mais específica, ex.: ['moda', 'moda-feminina']. */
	categoryPath: string[];
	/** Nome + categoria sem acento e em minúsculas, usado na busca. */
	searchText: string;
	/** Desconto em %, ou null quando não há preço anterior maior que o atual. */
	discountPercent: number | null;
};
