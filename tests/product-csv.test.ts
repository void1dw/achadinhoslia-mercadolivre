import test from 'node:test';
import assert from 'node:assert/strict';
import { parseProductsCsv, productsToCsv } from '../src/lib/server/product-csv.ts';
import type { Product } from '../src/lib/types.ts';

const sample: Product[] = [
	{
		id: 'manual-1',
		name: 'Fone; com "aspas" e acento',
		category: 'Fones de ouvido',
		categoryId: 'eletronicos-audio-fones',
		price: 49.9,
		previousPrice: 99.9,
		image: 'https://cf.shopee.com.br/file/fone.jpg',
		url: 'https://shopee.com.br/fone-i.1.2',
		publishedAt: '2026-01-02',
		featuredRank: 1
	},
	{
		id: 'manual-2',
		name: '=SUM(A1:A2) fórmula disfarçada',
		category: 'Casa',
		categoryId: 'casa',
		price: 10,
		priceMax: 20.5,
		image: 'https://example.com/i.jpg',
		url: 'https://produto.mercadolivre.com.br/MLB-9',
		publishedAt: '2026-01-03'
	}
];

test('exportação abre no Excel pt-BR e volta igual na importação (round-trip)', () => {
	const csv = productsToCsv(sample);
	assert.ok(csv.startsWith('\uFEFFid;nome;categoria_id;'));
	assert.ok(csv.includes('49,90'));

	const parsed = parseProductsCsv(csv);
	assert.deepEqual(parsed.errors, []);
	assert.equal(parsed.totalRows, 2);
	assert.deepEqual(
		parsed.entries.map((entry) => entry.product),
		sample
	);
});

test('importação aceita vírgula como separador e cabeçalho em inglês', () => {
	const csv = [
		'id,name,category,price,image,url',
		',Mouse sem fio,Eletrônicos,39.90,https://example.com/m.jpg,https://shopee.com.br/mouse-i.3.4'
	].join('\n');
	const parsed = parseProductsCsv(csv, { generateId: () => 'novo-1' });
	assert.deepEqual(parsed.errors, []);
	assert.equal(parsed.entries[0].product.id, 'novo-1');
	assert.equal(parsed.entries[0].product.categoryId, 'eletronicos');
	assert.equal(parsed.entries[0].product.price, 39.9);
});

test('linhas inválidas voltam com linha e motivo, sem abortar as válidas', () => {
	const csv = [
		'id;nome;categoria_id;categoria;preco;preco_maximo;preco_anterior;preco_anterior_maximo;imagem;link;publicado_em;destaque_top10',
		'a;Produto bom;casa;Casa;10,00;;;;https://example.com/i.jpg;https://shopee.com.br/a;;1',
		'b;Preço ruim;casa;Casa;abc;;;;https://example.com/i.jpg;https://shopee.com.br/b;;',
		'c;Categoria ruim;nao-existe;;10,00;;;;https://example.com/i.jpg;https://shopee.com.br/c;;',
		'd;Top repetido;casa;Casa;10,00;;;;https://example.com/i.jpg;https://shopee.com.br/d;;1',
		'a;Id repetido;casa;Casa;10,00;;;;https://example.com/i.jpg;https://shopee.com.br/e;;',
		'f;Link http;casa;Casa;10,00;;;;https://example.com/i.jpg;http://shopee.com.br/f;;',
		'g;Top fora da faixa;casa;Casa;10,00;;;;https://example.com/i.jpg;https://shopee.com.br/g;;11'
	].join('\r\n');
	const parsed = parseProductsCsv(csv);
	assert.equal(parsed.totalRows, 7);
	assert.deepEqual(
		parsed.entries.map((entry) => entry.product.id),
		['a']
	);
	assert.deepEqual(
		parsed.errors.map((error) => error.line),
		[3, 4, 5, 6, 7, 8]
	);
	assert.match(parsed.errors[2].reason, /destaque_top10 1 repetido/);
});

test('cabeçalho sem coluna obrigatória é erro da planilha inteira', () => {
	assert.throws(() => parseProductsCsv('nome;preco\nMouse;10,00'), /colunas obrigatórias/);
	assert.throws(() => parseProductsCsv(''), /vazia|obrigatórias/);
});

test('categoria por nome ambíguo pede caminho ou categoria_id', () => {
	const csv = [
		'nome;categoria;preco;imagem;link',
		'Calça jeans;Calças;79,90;https://example.com/i.jpg;https://shopee.com.br/calca'
	].join('\n');
	const parsed = parseProductsCsv(csv);
	assert.equal(parsed.entries.length, 0);
	assert.match(parsed.errors[0].reason, /ambígua|desconhecida/);
});
