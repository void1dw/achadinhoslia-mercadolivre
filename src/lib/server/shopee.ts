/**
 * Integração mínima com a API de afiliados da Shopee, só para o /admin:
 * buscar um produto (por link ou palavra-chave) para preencher o cadastro e
 * conferir o preço atual de um produto já cadastrado.
 *
 * Credenciais vêm de secrets do Worker (SHOPEE_APP_ID / SHOPEE_APP_SECRET);
 * sem elas, o admin continua funcionando 100% manual. Cada ação do admin faz
 * no máximo uma chamada — nada roda sozinho em segundo plano.
 */

const ENDPOINT = 'https://open-api.affiliate.shopee.com.br/graphql';
const TIMEOUT_MS = 10_000;

export type ShopeeCredentials = Pick<Cloudflare.Env, 'SHOPEE_APP_ID' | 'SHOPEE_APP_SECRET'>;

export function isShopeeConfigured(env: ShopeeCredentials): boolean {
	return Boolean(env.SHOPEE_APP_ID && env.SHOPEE_APP_SECRET);
}

export class ShopeeError extends Error {}

export type ShopeeOffer = {
	itemId: string;
	shopId: string;
	name: string;
	/** Link de afiliado (offerLink) quando a API devolve; senão o link comum do produto. */
	url: string;
	/** true só quando a API devolveu offerLink (link que gera comissão). */
	isAffiliateLink: boolean;
	image: string;
	price: number;
	priceMax?: number;
	/**
	 * Percentual de desconto que a API informa, só como referência para o admin.
	 * Não vira preço anterior: preço "de" estimado é desconto inventado.
	 */
	discountRate?: number;
};

/** Extrai shopId/itemId de um link de produto da Shopee, ou null se não der. */
export function parseShopeeProductUrl(raw: string): { shopId: string; itemId: string } | null {
	let url: URL;
	try {
		url = new URL(raw.trim());
	} catch {
		return null;
	}
	const host = url.hostname.toLowerCase();
	if (host !== 'shopee.com.br' && !host.endsWith('.shopee.com.br')) return null;
	// Formato comum: /nome-do-produto-i.<shopId>.<itemId>
	const dotted = /-i\.(\d+)\.(\d+)(?:[/?#]|$)/.exec(url.pathname);
	if (dotted) return { shopId: dotted[1], itemId: dotted[2] };
	// Formato alternativo: /product/<shopId>/<itemId>
	const slashed = /\/product\/(\d+)\/(\d+)(?:[/?#]|$)/.exec(url.pathname);
	if (slashed) return { shopId: slashed[1], itemId: slashed[2] };
	return null;
}

const SHORT_LINK_HOSTS = new Set(['s.shopee.com.br', 'shope.ee', 'shp.ee']);

function isShopeeHost(host: string): boolean {
	return (
		host === 'shopee.com.br' ||
		host.endsWith('.shopee.com.br') ||
		SHORT_LINK_HOSTS.has(host) ||
		host.endsWith('.shp.ee')
	);
}

/** Link curto de afiliado (s.shopee.com.br, shope.ee, shp.ee) ou link completo de produto. */
export function isShopeeProductLink(raw: string): boolean {
	if (parseShopeeProductUrl(raw)) return true;
	try {
		const url = new URL(raw.trim());
		return url.protocol === 'https:' && SHORT_LINK_HOSTS.has(url.hostname.toLowerCase());
	} catch {
		return false;
	}
}

/**
 * Resolve um link curto seguindo os redirects, só dentro de domínios da Shopee
 * (nada de seguir redirect para fora: o link vem do cadastro, mas a rede não é confiável).
 */
export async function resolveShopeeShortLink(
	rawUrl: string,
	fetcher: typeof fetch = fetch
): Promise<{ shopId: string; itemId: string } | null> {
	let current: URL;
	try {
		current = new URL(rawUrl.trim());
	} catch {
		return null;
	}
	for (let hop = 0; hop < 5; hop += 1) {
		if (current.protocol !== 'https:' || !isShopeeHost(current.hostname.toLowerCase())) {
			return null;
		}
		const ids = parseShopeeProductUrl(current.toString());
		if (ids) return ids;
		let response: Response;
		try {
			response = await fetcher(current.toString(), {
				method: 'HEAD',
				redirect: 'manual',
				signal: AbortSignal.timeout(TIMEOUT_MS)
			});
		} catch {
			return null;
		}
		const location = response.headers.get('location');
		if (response.status < 300 || response.status >= 400 || !location) return null;
		try {
			current = new URL(location, current);
		} catch {
			return null;
		}
	}
	return parseShopeeProductUrl(current.toString());
}

function toNumber(value: unknown): number | null {
	if (typeof value === 'number') return Number.isFinite(value) ? value : null;
	if (typeof value === 'string' && value.trim() !== '') {
		const parsed = Number(value);
		return Number.isFinite(parsed) ? parsed : null;
	}
	return null;
}

function toId(value: unknown): string | null {
	if (typeof value === 'number' && Number.isSafeInteger(value)) return String(value);
	if (typeof value === 'string' && /^\d+$/.test(value)) return value;
	return null;
}

function isHttpsUrl(value: unknown): value is string {
	if (typeof value !== 'string') return false;
	try {
		return new URL(value).protocol === 'https:';
	} catch {
		return false;
	}
}

/** Converte um nó productOfferV2 da API no formato do cadastro; null se incompleto. */
export function offerFromNode(node: unknown): ShopeeOffer | null {
	if (typeof node !== 'object' || node === null) return null;
	const record = node as Record<string, unknown>;
	const itemId = toId(record.itemId);
	const shopId = toId(record.shopId);
	const name = typeof record.productName === 'string' ? record.productName.trim() : '';
	const isAffiliateLink = isHttpsUrl(record.offerLink);
	const url = isAffiliateLink
		? (record.offerLink as string)
		: isHttpsUrl(record.productLink)
			? record.productLink
			: null;
	const image = isHttpsUrl(record.imageUrl) ? record.imageUrl : null;
	const price = toNumber(record.priceMin) ?? toNumber(record.price);
	if (!itemId || !shopId || name.length < 2 || !url || !image || price === null || price <= 0)
		return null;

	const offer: ShopeeOffer = {
		itemId,
		shopId,
		name: name.slice(0, 200),
		url,
		isAffiliateLink,
		image,
		price: Math.round(price * 100) / 100
	};
	const priceMax = toNumber(record.priceMax);
	if (priceMax !== null && priceMax > offer.price)
		offer.priceMax = Math.round(priceMax * 100) / 100;
	const discountRate = toNumber(record.priceDiscountRate);
	if (discountRate !== null && discountRate > 0 && discountRate < 100) {
		offer.discountRate = Math.round(discountRate * 100) / 100;
	}
	return offer;
}

const OFFER_FIELDS = `nodes {
	itemId
	shopId
	productName
	productLink
	offerLink
	imageUrl
	price
	priceMin
	priceMax
	priceDiscountRate
}`;

async function sha256Hex(text: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
	return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

type OfferQuery = { itemId?: string; shopId?: string; keyword?: string; limit: number };

async function fetchOffers(
	env: ShopeeCredentials,
	query: OfferQuery,
	fetcher: typeof fetch
): Promise<ShopeeOffer[]> {
	if (!isShopeeConfigured(env))
		throw new ShopeeError(
			'Credenciais da Shopee não configuradas (SHOPEE_APP_ID / SHOPEE_APP_SECRET). O cadastro manual continua funcionando.'
		);
	const args = [`page: 1`, `limit: ${query.limit}`];
	if (query.itemId && query.shopId) args.push(`itemId: ${query.itemId}`, `shopId: ${query.shopId}`);
	if (query.keyword) args.push(`keyword: ${JSON.stringify(query.keyword)}`);
	const graphql = `query { productOfferV2(${args.join(', ')}) { ${OFFER_FIELDS} } }`;
	const payload = JSON.stringify({ query: graphql });
	const timestamp = String(Math.floor(Date.now() / 1000));
	const signature = await sha256Hex(
		`${env.SHOPEE_APP_ID}${timestamp}${payload}${env.SHOPEE_APP_SECRET}`
	);

	let response: Response;
	try {
		response = await fetcher(ENDPOINT, {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				authorization: `SHA256 Credential=${env.SHOPEE_APP_ID}, Timestamp=${timestamp}, Signature=${signature}`
			},
			body: payload,
			signal: AbortSignal.timeout(TIMEOUT_MS)
		});
	} catch {
		throw new ShopeeError('Não foi possível falar com a API da Shopee agora. Tente de novo.');
	}
	if (response.status === 429)
		throw new ShopeeError(
			'A Shopee limitou as chamadas por agora. Aguarde um pouco e tente de novo.'
		);
	if (!response.ok)
		throw new ShopeeError(`A API da Shopee respondeu com erro (HTTP ${response.status}).`);

	const body: unknown = await response.json().catch(() => null);
	if (typeof body !== 'object' || body === null)
		throw new ShopeeError('A Shopee devolveu uma resposta que não deu para ler.');
	const record = body as Record<string, unknown>;
	if (Array.isArray(record.errors) && record.errors.length > 0) {
		const first = record.errors[0] as Record<string, unknown> | undefined;
		const message = typeof first?.message === 'string' ? first.message : '';
		if (/10030|rate.?limit|too many/i.test(message))
			throw new ShopeeError(
				'A Shopee limitou as chamadas por agora. Aguarde um pouco e tente de novo.'
			);
		if (/10020|credential|auth/i.test(message))
			throw new ShopeeError('A Shopee recusou as credenciais configuradas. Confira os secrets.');
		throw new ShopeeError('A Shopee recusou a consulta. Confira o link ou a palavra-chave.');
	}
	const data = record.data as Record<string, unknown> | undefined;
	const offerPage = data?.productOfferV2 as Record<string, unknown> | undefined;
	const nodes = Array.isArray(offerPage?.nodes) ? offerPage.nodes : [];
	return nodes.flatMap((node) => offerFromNode(node) ?? []);
}

/** Busca ofertas por palavra-chave (até 10) para escolher e preencher o cadastro. */
export async function searchShopeeOffers(
	env: ShopeeCredentials,
	keyword: string,
	fetcher: typeof fetch = fetch
): Promise<ShopeeOffer[]> {
	const term = keyword.trim().slice(0, 100);
	if (term.length < 2) throw new ShopeeError('Digite pelo menos 2 caracteres para buscar.');
	return fetchOffers(env, { keyword: term, limit: 10 }, fetcher);
}

/** Busca a oferta exata de um link de produto da Shopee. */
export async function lookupShopeeOfferByUrl(
	env: ShopeeCredentials,
	rawUrl: string,
	fetcher: typeof fetch = fetch
): Promise<ShopeeOffer> {
	const ids = parseShopeeProductUrl(rawUrl) ?? (await resolveShopeeShortLink(rawUrl, fetcher));
	if (!ids)
		throw new ShopeeError(
			'Não reconheci shop/item nesse link. Cole o link do produto na Shopee (completo, com "-i.", ou o curto de afiliado) ou busque por palavra-chave.'
		);
	const offers = await fetchOffers(env, { ...ids, limit: 1 }, fetcher);
	const offer = offers.find((item) => item.itemId === ids.itemId && item.shopId === ids.shopId);
	if (!offer) throw new ShopeeError('A Shopee não devolveu oferta para esse produto.');
	return offer;
}
