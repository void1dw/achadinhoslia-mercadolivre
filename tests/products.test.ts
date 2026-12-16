import test from 'node:test';
import assert from 'node:assert/strict';
import { productIdFromParam, productPath } from '../src/lib/products.ts';
test('productPath gera slug legível e productIdFromParam aceita formato antigo', () => {
	assert.equal(
		productPath({ id: 'manual-123', name: 'Body Modelador Colombiano! 9 peças' }),
		'/produto/body-modelador-colombiano-9-pecas--manual-123'
	);
	assert.equal(productIdFromParam('body-modelador--manual-123'), 'manual-123');
	assert.equal(productIdFromParam('manual-123'), 'manual-123');
});
