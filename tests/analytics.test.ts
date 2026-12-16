import test from 'node:test';
import assert from 'node:assert/strict';
import { affiliateStore, gaName, isMercadoLivreLink, isShopeeLink } from '../src/lib/analytics.ts';

test('recognizes Mercado Livre domains only', () => {
	assert.equal(isMercadoLivreLink('https://mercadolivre.com.br/item'), true);
	assert.equal(isMercadoLivreLink('https://produto.mercadolivre.com.br/MLB-123'), true);
	assert.equal(isMercadoLivreLink('https://evil.example.com/mercadolivre.com.br'), false);
	assert.equal(isMercadoLivreLink('invalid-url'), false);
});

test('recognizes Shopee domains, including short links', () => {
	assert.equal(isShopeeLink('https://shopee.com.br/produto-i.1.2'), true);
	assert.equal(isShopeeLink('https://s.shopee.com.br/abc123'), true);
	assert.equal(isShopeeLink('https://shope.ee/abc123'), true);
	assert.equal(isShopeeLink('https://evil.example.com/shopee.com.br'), false);
});

test('affiliate store covers every shop, not only Mercado Livre', () => {
	assert.equal(affiliateStore('https://shopee.com.br/produto-i.1.2'), 'shopee');
	assert.equal(affiliateStore('https://produto.mercadolivre.com.br/MLB-1'), 'mercado-livre');
	assert.equal(affiliateStore('https://www.amazon.com.br/dp/B000'), 'outra');
	assert.equal(affiliateStore('http://shopee.com.br/produto'), null);
	assert.equal(affiliateStore('invalid-url'), null);
});

test('nome de produto pro GA4 é cortado em 100 caracteres', () => {
	assert.equal(gaName('Fone'), 'Fone');
	assert.equal(gaName('x'.repeat(150)).length, 100);
});
