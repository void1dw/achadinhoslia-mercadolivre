import test from 'node:test';
import assert from 'node:assert/strict';
import {
	CatalogAdminError,
	validateFeaturedOrder,
	validateManualProduct
} from '../src/lib/server/catalog-admin.ts';
import {
	discountPercent,
	featuredHighlights,
	priceRangeError,
	toShowcase
} from '../src/lib/products.ts';
import type { Product } from '../src/lib/types.ts';

const baseInput = {
	name: 'Fone Bluetooth',
	categoryId: 'eletronicos-audio-fones',
	price: '49,90',
	url: 'https://shopee.com.br/produto-i.123.456',
	image: 'https://cf.shopee.com.br/file/fone.jpg'
};

test('aceita link de afiliado de qualquer loja e grava a categoria escolhida', () => {
	const product = validateManualProduct(baseInput);
	assert.equal(product.url, baseInput.url);
	assert.equal(product.price, 49.9);
	assert.equal(product.categoryId, 'eletronicos-audio-fones');
	assert.equal(product.category, 'Fones de ouvido');

	const mercadoLivre = validateManualProduct({
		...baseInput,
		url: 'https://produto.mercadolivre.com.br/MLB-123'
	});
	assert.equal(mercadoLivre.url, 'https://produto.mercadolivre.com.br/MLB-123');

	assert.throws(
		() => validateManualProduct({ ...baseInput, url: 'http://shopee.com.br/item' }),
		CatalogAdminError
	);
});

test('rejeita preço inválido, nome curto e categoria desconhecida', () => {
	assert.throws(
		() => validateManualProduct({ ...baseInput, name: 'X', price: '0' }),
		CatalogAdminError
	);
	assert.throws(
		() => validateManualProduct({ ...baseInput, categoryId: 'nao-existe' }),
		CatalogAdminError
	);
	assert.throws(
		() => validateManualProduct({ ...baseInput, priceMax: '40,00' }),
		CatalogAdminError
	);
});

test('edição preserva id, data de publicação e posição no top 10', () => {
	const existing: Product = {
		id: 'manual-1',
		name: 'Antigo',
		category: 'Fones de ouvido',
		categoryId: 'eletronicos-audio-fones',
		price: 10,
		image: baseInput.image,
		url: baseInput.url,
		publishedAt: '2026-01-02',
		featuredRank: 3
	};
	const edited = validateManualProduct({ ...baseInput, price: '59,90' }, { existing });
	assert.equal(edited.id, 'manual-1');
	assert.equal(edited.publishedAt, '2026-01-02');
	assert.equal(edited.featuredRank, 3);
	assert.equal(edited.price, 59.9);
});

function product(id: string, extra: Partial<Product> = {}): Product {
	return {
		id,
		name: `Produto ${id}`,
		category: 'Eletrônicos',
		categoryId: 'eletronicos',
		price: 10,
		image: 'https://example.com/i.jpg',
		url: `https://shopee.com.br/${id}`,
		publishedAt: '2026-01-01',
		...extra
	};
}

test('produto sem desconto aparece na vitrine (sem motor de desconto mínimo)', () => {
	const showcase = toShowcase([product('a'), product('b', { previousPrice: 11 })]);
	assert.equal(showcase.length, 2);
});

test('categoria manual não é reclassificada por regra de título', () => {
	// Nome cheio de palavras de outra categoria: vale a escolha manual.
	const showcase = toShowcase([
		product('a', { name: 'Tênis de corrida masculino', category: 'Eletrônicos' })
	]);
	assert.equal(showcase[0].categoryKey, 'eletronicos');
});

test('top 10: marcados primeiro na ordem manual, completa com mais recentes', () => {
	const items = toShowcase([
		product('novo', { publishedAt: '2026-02-01' }),
		product('segundo', { featuredRank: 2, publishedAt: '2026-01-01' }),
		product('primeiro', { featuredRank: 1, publishedAt: '2025-12-01' }),
		product('velho', { publishedAt: '2025-01-01' })
	]);
	assert.deepEqual(
		featuredHighlights(items, 3).map((item) => item.id),
		['primeiro', 'segundo', 'novo']
	);
});

test('ordem do top 10 valida limite, repetição e existência', () => {
	const known = new Set(Array.from({ length: 12 }, (_, index) => `p${index}`));
	assert.deepEqual(validateFeaturedOrder(['p1', 'p0'], known), ['p1', 'p0']);
	assert.throws(() => validateFeaturedOrder(['p1', 'p1'], known), CatalogAdminError);
	assert.throws(() => validateFeaturedOrder([...known].slice(0, 11), known), CatalogAdminError);
	assert.throws(() => validateFeaturedOrder(['sumiu'], known), CatalogAdminError);
});

test('preço anterior: sem desconto inflado, sem menor/igual, sem intervalo pela metade', () => {
	assert.equal(priceRangeError({ price: 50, previousPrice: 100 }), null);
	assert.match(priceRangeError({ price: 50, previousPrice: 50 }) ?? '', /maior que o preço atual/);
	assert.match(priceRangeError({ price: 50, previousPrice: 40 }) ?? '', /maior que o preço atual/);
	assert.match(priceRangeError({ price: 10, previousPrice: 200 }) ?? '', /acima de 90%/);
	assert.match(priceRangeError({ price: 50, previousPriceMax: 100 }) ?? '', /preço anterior/);
	assert.throws(
		() => validateManualProduct({ ...baseInput, price: '10,00', previousPrice: '200,00' }),
		CatalogAdminError
	);
	// Linha antiga no banco com desconto absurdo não vira selo na vitrine.
	assert.equal(discountPercent(product('x', { price: 10, previousPrice: 200 })), null);
	assert.equal(discountPercent(product('y', { price: 50, previousPrice: 100 })), 50);
});

test('preço pt-BR com milhar sem vírgula não vira centavos', async () => {
	const { parseProductsCsv } = await import('../src/lib/server/product-csv.ts');
	const csv = [
		'id;nome;categoria_id;preco;imagem;link;publicado_em;destaque_top10',
		'x1;Ar-condicionado split;eletronicos;1.299;https://example.com/a.jpg;https://s.shopee.com.br/a;2026-02-30;1',
		'x2;Ventilador;eletronicos;199,90;https://example.com/b.jpg;https://s.shopee.com.br/b;2026-12-01;1'
	].join('\n');
	const parsed = parseProductsCsv(csv);
	// Linha 1: data inválida (30/02) — e não consome a posição 1 do top 10.
	assert.equal(parsed.errors.length, 1);
	assert.match(parsed.errors[0].reason, /data válida/);
	assert.equal(parsed.entries.length, 1);
	assert.equal(parsed.entries[0].product.featuredRank, 1);

	const ok = parseProductsCsv(
		[
			'id;nome;categoria_id;preco;imagem;link',
			'x1;Ar-condicionado split;eletronicos;1.299;https://example.com/a.jpg;https://s.shopee.com.br/a'
		].join('\n')
	);
	assert.equal(ok.entries[0].product.price, 1299);
});
