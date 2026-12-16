import type { ShowcaseProduct } from './types';

type AnalyticsParameters = Record<string, unknown>;

declare global {
	interface Window {
		gtag?: (command: 'event', eventName: string, parameters: AnalyticsParameters) => void;
	}
}

const CURRENCY = 'BRL';

/**
 * O GA4 corta parâmetro/dimensão em 100 caracteres: nome de produto maior que
 * isso é truncado aqui, de propósito e igual em todo evento (a chave confiável
 * continua sendo o id). Sem isso, o corte é silencioso e inconsistente.
 */
export function gaName(name: string): string {
	return name.length > 100 ? name.slice(0, 100) : name;
}

/** Verifica se um caminho pertence à área administrativa. */
export function isAdminPath(pathname?: string): boolean {
	if (typeof window === 'undefined' && pathname === undefined) return false;
	const path = pathname ?? (typeof window !== 'undefined' ? (window.location?.pathname ?? '') : '');
	return path === '/admin' || path.startsWith('/admin/');
}

function sendEvent(eventName: string, parameters: AnalyticsParameters): void {
	if (typeof window === 'undefined') return;
	if (isAdminPath()) return;
	try {
		window.gtag?.('event', eventName, parameters);
	} catch (error) {
		console.warn('Falha silenciosa ao despachar evento para o GA4:', error);
	}
}

function hostnameOf(url: string): string | null {
	try {
		const parsed = new URL(url);
		return parsed.protocol === 'https:' ? parsed.hostname.toLowerCase() : null;
	} catch {
		return null;
	}
}

export function isMercadoLivreLink(url: string): boolean {
	const hostname = hostnameOf(url);
	return (
		hostname !== null &&
		(hostname === 'mercadolivre.com.br' ||
			hostname.endsWith('.mercadolivre.com.br') ||
			hostname === 'mercadolivre.com' ||
			hostname.endsWith('.mercadolivre.com') ||
			hostname === 'meli.la')
	);
}

export function isShopeeLink(url: string): boolean {
	const hostname = hostnameOf(url);
	return (
		hostname !== null &&
		(hostname === 'shopee.com.br' ||
			hostname.endsWith('.shopee.com.br') ||
			hostname === 'shope.ee' ||
			hostname === 'shp.ee' ||
			hostname.endsWith('.shp.ee'))
	);
}

/** Loja do link de afiliado, para o parâmetro affiliate_store do GA4. */
export function affiliateStore(url: string): 'shopee' | 'mercado-livre' | 'outra' | null {
	if (hostnameOf(url) === null) return null;
	if (isShopeeLink(url)) return 'shopee';
	if (isMercadoLivreLink(url)) return 'mercado-livre';
	return 'outra';
}

function sendAffiliateClick(product: ShowcaseProduct): void {
	// Qualquer loja conta: a vitrine é multi-loja (maioria Shopee). Antes só o
	// Mercado Livre gerava affiliate_click e o restante sumia do relatório.
	const store = affiliateStore(product.url);
	if (store === null) return;

	const linkDomain = new URL(product.url).hostname.toLowerCase();
	sendEvent('affiliate_click', {
		currency: CURRENCY,
		// value é o preço do produto, NÃO comissão/receita: não ler como faturamento.
		value: product.price,
		link_domain: linkDomain,
		affiliate_store: store,
		affiliate_product_id: product.id,
		affiliate_product_name: gaName(product.name),
		affiliate_product_category: product.categoryLabel,
		transport_type: 'beacon',
		items: [
			{
				item_id: product.id,
				item_name: gaName(product.name),
				item_category: product.categoryLabel,
				price: product.price
			}
		]
	});
}

export function trackProductListClick(
	product: ShowcaseProduct,
	itemListId: string,
	itemListName: string
): void {
	sendEvent('select_item', {
		item_list_id: itemListId,
		item_list_name: itemListName,
		currency: CURRENCY,
		value: product.price,
		transport_type: 'beacon',
		items: [
			{
				item_id: product.id,
				item_name: gaName(product.name),
				item_category: product.categoryLabel,
				price: product.price
			}
		]
	});

	sendAffiliateClick(product);
}

export function trackAffiliateClick(product: ShowcaseProduct): void {
	sendAffiliateClick(product);
}

export function trackCategorySelection(categoryName: string): void {
	sendEvent('select_category', { category_name: categoryName });
}

/**
 * Indica se o evento representa uma abertura legítima do link do produto.
 * `click` cobre botão esquerdo, Ctrl/Cmd + clique e Enter no teclado (button 0);
 * `auxclick` só conta para o botão do meio (button 1), ignorando o botão direito.
 * O navegador não dispara `click` e `auxclick` para a mesma ação, então não há duplicação.
 */
export function isCountableProductClick(event: { type: string; button?: number }): boolean {
	const button = event.button ?? 0;
	if (event.type === 'auxclick') return button === 1;
	return event.type === 'click' && button === 0;
}

export function handleProductAffiliateClick(
	event: { type: string; button?: number },
	product: ShowcaseProduct,
	itemListId: string,
	itemListName: string
): void {
	if (!isCountableProductClick(event)) return;
	trackProductListClick(product, itemListId, itemListName);
}
