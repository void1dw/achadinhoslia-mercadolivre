import test from 'node:test';
import assert from 'node:assert/strict';
import { isMercadoLivreLink } from '../src/lib/analytics.ts';

test('recognizes Mercado Livre domains only', () => {
	assert.equal(isMercadoLivreLink('https://mercadolivre.com.br/item'), true);
	assert.equal(isMercadoLivreLink('https://produto.mercadolivre.com.br/MLB-123'), true);
	assert.equal(isMercadoLivreLink('https://evil.example.com/mercadolivre.com.br'), false);
	assert.equal(isMercadoLivreLink('invalid-url'), false);
});
