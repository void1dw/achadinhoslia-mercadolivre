import test from 'node:test';
import assert from 'node:assert/strict';
import { CatalogAdminError, validateManualProduct } from '../src/lib/server/catalog-admin.ts';

test('accepts Mercado Livre links and rejects external domains', () => {
	const base = {
		name: 'Fone Bluetooth',
		category: 'Eletrônicos',
		price: '49,90',
		url: 'https://produto.mercadolivre.com.br/MLB-123',
		image: 'https://http2.mlstatic.com/image.jpg'
	};
	const product = validateManualProduct(base, ['Eletrônicos']);
	assert.equal(product.url, base.url);
	assert.equal(product.price, 49.9);

	assert.throws(
		() =>
			validateManualProduct(
				{ ...base, url: 'https://evil.example.com/MLB-123' },
				['Eletrônicos']
			),
		CatalogAdminError
	);
});

test('rejects invalid prices and incomplete names', () => {
	assert.throws(
		() =>
			validateManualProduct(
				{
					name: 'X',
					category: 'Eletrônicos',
					price: '0',
					url: 'https://mercadolivre.com.br/item',
					image: 'https://http2.mlstatic.com/image.jpg'
				},
				['Eletrônicos']
			),
		CatalogAdminError
	);
});
