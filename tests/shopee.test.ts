import test from 'node:test';
import assert from 'node:assert/strict';
import {
	ShopeeError,
	lookupShopeeOfferByUrl,
	offerFromNode,
	parseShopeeProductUrl,
	searchShopeeOffers
} from '../src/lib/server/shopee.ts';

test('extrai shop/item dos formatos de link da Shopee', () => {
	assert.deepEqual(parseShopeeProductUrl('https://shopee.com.br/Fone-i.123.456?sp_atk=x'), {
		shopId: '123',
		itemId: '456'
	});
	assert.deepEqual(parseShopeeProductUrl('https://shopee.com.br/product/123/456'), {
		shopId: '123',
		itemId: '456'
	});
	assert.equal(parseShopeeProductUrl('https://s.shopee.com.br/abc123'), null);
	assert.equal(parseShopeeProductUrl('https://example.com/produto-i.1.2'), null);
	assert.equal(parseShopeeProductUrl('não é url'), null);
});

test('converte oferta da API para o cadastro, com preço anterior estimado', () => {
	const offer = offerFromNode({
		itemId: 456,
		shopId: '123',
		productName: 'Fone Bluetooth',
		productLink: 'https://shopee.com.br/Fone-i.123.456',
		offerLink: 'https://s.shopee.com.br/xyz',
		imageUrl: 'https://cf.shopee.com.br/file/fone.jpg',
		priceMin: '49.90',
		priceMax: 79.9,
		priceDiscountRate: 50
	});
	assert.deepEqual(offer, {
		itemId: '456',
		shopId: '123',
		name: 'Fone Bluetooth',
		url: 'https://s.shopee.com.br/xyz',
		image: 'https://cf.shopee.com.br/file/fone.jpg',
		price: 49.9,
		priceMax: 79.9,
		previousPrice: 99.8
	});
	assert.equal(offerFromNode({ itemId: 1, shopId: 2, productName: 'X' }), null);
	assert.equal(offerFromNode(null), null);
});

const credentials = { SHOPEE_APP_ID: 'app-teste', SHOPEE_APP_SECRET: 'segredo-teste' };

function fakeFetcher(body: unknown, capture?: (init: RequestInit) => void): typeof fetch {
	return async (_input, init) => {
		capture?.(init ?? {});
		return new Response(JSON.stringify(body), {
			status: 200,
			headers: { 'content-type': 'application/json' }
		});
	};
}

test('busca assina a chamada e devolve ofertas válidas', async () => {
	let authorization = '';
	const fetcher = fakeFetcher(
		{
			data: {
				productOfferV2: {
					nodes: [
						{
							itemId: 456,
							shopId: 123,
							productName: 'Fone Bluetooth',
							offerLink: 'https://s.shopee.com.br/xyz',
							imageUrl: 'https://cf.shopee.com.br/file/fone.jpg',
							priceMin: 49.9
						},
						{ itemId: null }
					]
				}
			}
		},
		(init) => {
			authorization = String((init.headers as Record<string, string>).authorization ?? '');
		}
	);
	const offers = await searchShopeeOffers(credentials, 'fone', fetcher);
	assert.equal(offers.length, 1);
	assert.equal(offers[0].price, 49.9);
	assert.match(
		authorization,
		/^SHA256 Credential=app-teste, Timestamp=\d+, Signature=[0-9a-f]{64}$/
	);
});

test('sem credenciais, erro claro e nenhuma chamada', async () => {
	await assert.rejects(
		() => searchShopeeOffers({}, 'fone', fakeFetcher({})),
		(error: unknown) => error instanceof ShopeeError && /não configuradas/.test(error.message)
	);
});

test('link sem ids reconhecíveis nem chama a API', async () => {
	await assert.rejects(
		() => lookupShopeeOfferByUrl(credentials, 'https://s.shopee.com.br/abc', fakeFetcher({})),
		(error: unknown) => error instanceof ShopeeError && /Não reconheci/.test(error.message)
	);
});
