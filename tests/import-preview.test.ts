import test from 'node:test';
import assert from 'node:assert/strict';
import { importProductsCsv } from '../src/lib/server/catalog-admin.ts';
import { splitBackupCsv } from '../src/lib/server/catalog-backup.ts';
import { planUpsertProducts } from '../src/lib/server/product-store.ts';
import { productsToCsv } from '../src/lib/server/product-csv.ts';
import type { Product } from '../src/lib/types.ts';

const existing: Product[] = [
	{
		id: 'manual-1',
		name: 'Fone Bluetooth',
		category: 'Fones de ouvido',
		categoryId: 'eletronicos-audio-fones',
		price: 49.9,
		image: 'https://cf.shopee.com.br/file/fone.jpg',
		url: 'https://s.shopee.com.br/fone',
		publishedAt: '2026-01-02',
		featuredRank: 1
	}
];

/** D1 falso mínimo: lista produtos e registra qualquer escrita (batch/run). */
function fakeDb(rows: Product[]) {
	const writes: string[] = [];
	const db = {
		prepare(sql: string) {
			return {
				bind: () => ({
					all: async () => ({
						results: rows.map((p) => ({
							id: p.id,
							name: p.name,
							category: p.category,
							category_id: p.categoryId ?? null,
							price: p.price,
							price_max: p.priceMax ?? null,
							previous_price: p.previousPrice ?? null,
							previous_price_max: p.previousPriceMax ?? null,
							image: p.image,
							url: p.url,
							published_at: p.publishedAt ?? null,
							featured_rank: p.featuredRank ?? null
						}))
					}),
					first: async () => null,
					run: async () => {
						writes.push(sql);
						return { meta: { changes: 1 } };
					}
				}),
				all: async () => ({
					results: rows.map((p) => ({
						id: p.id,
						name: p.name,
						category: p.category,
						category_id: p.categoryId ?? null,
						price: p.price,
						price_max: p.priceMax ?? null,
						previous_price: p.previousPrice ?? null,
						previous_price_max: p.previousPriceMax ?? null,
						image: p.image,
						url: p.url,
						published_at: p.publishedAt ?? null,
						featured_rank: p.featuredRank ?? null
					}))
				}),
				first: async () => null,
				run: async () => {
					writes.push(sql);
					return { meta: { changes: 1 } };
				}
			};
		},
		batch: async (statements: unknown[]) => {
			writes.push(`batch:${statements.length}`);
			return [];
		}
	};
	return { db: db as unknown as D1Database, writes };
}

test('prévia da planilha conta novos/atualizados sem gravar nada', async () => {
	const edited = [{ ...existing[0], price: 39.9, featuredRank: undefined }];
	const csv = productsToCsv([
		...edited,
		{
			id: 'manual-2',
			name: 'Mouse sem fio',
			category: 'Eletrônicos',
			categoryId: 'eletronicos',
			price: 29.9,
			image: 'https://example.com/mouse.jpg',
			url: 'https://s.shopee.com.br/mouse',
			publishedAt: '2026-01-03'
		}
	]);
	const { db, writes } = fakeDb(existing);
	const report = await importProductsCsv(db, csv, { dryRun: true });
	assert.equal(report.preview, true);
	assert.equal(report.inserted, 1);
	assert.equal(report.updated, 1);
	assert.equal(report.unchanged, 0);
	assert.deepEqual(writes, []);
});

test('plano de upsert identifica quem perde o top 10', () => {
	const incoming: Product[] = [
		{
			id: 'manual-9',
			name: 'Novo queridinho',
			category: 'Casa',
			categoryId: 'casa',
			price: 10,
			image: 'https://example.com/x.jpg',
			url: 'https://s.shopee.com.br/x',
			featuredRank: 1
		}
	];
	const plan = planUpsertProducts(existing, incoming);
	assert.equal(plan.inserted, 1);
	assert.deepEqual(plan.featuredCleared, ['manual-1']);
});

test('backup da planilha é fatiado e remonta igual', () => {
	const csv = 'x'.repeat(200_000);
	const chunks = splitBackupCsv(csv);
	assert.ok(chunks.length >= 3);
	assert.equal(chunks.join(''), csv);
	assert.deepEqual(splitBackupCsv(''), ['']);
});
