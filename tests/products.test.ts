import test from 'node:test';
import assert from 'node:assert/strict';
import { isAchadinho, productIdFromParam, productPath } from '../src/lib/products.ts';
import type { Product } from '../src/lib/types.ts';

test('achadinho usa o desconto exibido e exige preços comparáveis', () => {
	const product: Product = {
		id: '1',
		name: 'Produto',
		category: 'Eletrônicos',
		price: 81,
		previousPrice: 100,
		image: 'https://example.com/image',
		url: 'https://example.com/product'
	};
	assert.equal(isAchadinho(product), false);
	assert.equal(isAchadinho({ ...product, price: 80 }), true);
	assert.equal(isAchadinho({ ...product, previousPrice: undefined }), false);
	assert.equal(isAchadinho({ ...product, price: 9 }), false);
	assert.equal(isAchadinho({ ...product, price: 10 }), true);
	assert.equal(isAchadinho({ ...product, price: 80.4 }), true);
	assert.equal(isAchadinho({ ...product, price: 80, priceMax: 90 }), false);
	assert.equal(isAchadinho({ ...product, price: 80, priceMax: 90, previousPriceMax: 120 }), true);
});

test('productPath gera slug legível e productIdFromParam aceita formato antigo', () => {
	assert.equal(
		productPath({ id: 'manual-123', name: 'Body Modelador Colombiano! 9 peças' }),
		'/produto/body-modelador-colombiano-9-pecas--manual-123'
	);
	assert.equal(productIdFromParam('body-modelador--manual-123'), 'manual-123');
	assert.equal(productIdFromParam('manual-123'), 'manual-123');
});
