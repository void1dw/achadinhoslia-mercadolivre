import test from 'node:test';
import assert from 'node:assert/strict';
import { env } from 'cloudflare:workers';
import { fetchProductFeed } from '../src/lib/product-feed.ts';
import { loadHomeFeed } from '../src/lib/server/feed.ts';
import { load as loadHome } from '../src/routes/+page.server.ts';
import { GET as getProducts } from '../src/routes/api/produtos/+server.ts';
import type { Product } from '../src/lib/types.ts';

function product(id: string, extra: Partial<Product> = {}): Product {
	return {
		id,
		name: `Produto ${id}`,
		category: 'Eletrônicos',
		categoryId: 'eletronicos',
		price: 80,
		image: 'https://example.com/image',
		url: `https://example.com/${id}`,
		publishedAt: '2026-01-01',
		...extra
	};
}

function fakeDb(products: Product[]): D1Database {
	const rows = products.map((p) => ({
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
	}));
	return {
		prepare: () => ({ all: async () => ({ results: rows }) })
	} as unknown as D1Database;
}

test('home encontra achadinhos antigos e mantém contagem do catálogo completo', async () => {
	const recentWithoutDiscount = Array.from({ length: 350 }, (_, i) =>
		product(`sem-${i}`, { publishedAt: '2026-02-01', featuredRank: i === 0 ? 1 : undefined })
	);
	const olderDeals = Array.from({ length: 45 }, (_, i) =>
		product(`com-${i}`, { previousPrice: 100, featuredRank: i === 0 ? 2 : undefined })
	);
	const db = fakeDb([...recentWithoutDiscount, ...olderDeals]);
	const feed = await loadHomeFeed(db);
	assert.equal(feed.total, 45);
	assert.equal(feed.catalogTotal, 395);
	assert.equal(feed.counts.get('eletronicos'), 45);
	assert.deepEqual(
		feed.featured.map((p) => p.id),
		['com-0']
	);
	assert.ok(feed.recent.every((p) => p.id.startsWith('com-')));

	Object.assign(env, { CANDIDATES_DB: db });
	const data = await loadHome({ setHeaders: () => {} } as Parameters<typeof loadHome>[0]);
	assert.equal(data.products.length, 40);
	assert.equal(data.total, 45);
	assert.equal(data.catalogTotal, 395);
	assert.equal(data.complete, false);
	assert.ok(data.highlights.every((p) => p.id.startsWith('com-')));
});

test('API filtra apenas com parâmetro explícito, inclusive na paginação', async () => {
	Object.assign(env, {
		CANDIDATES_DB: fakeDb([
			product('sem'),
			product('baixo', { previousPrice: 98.77 }),
			product('achado', { previousPrice: 100 })
		])
	});
	async function request(query: string) {
		const url = new URL(`https://example.com/api/produtos${query}`);
		const response = await getProducts({ url } as Parameters<typeof getProducts>[0]);
		return response.json();
	}
	const all = await request('');
	const deals = await request('?achadinhos=1');
	const paginated = await request('?pagina=1&achadinhos=1');
	assert.equal(all.length, 3);
	assert.deepEqual(
		deals.map((p: Product) => p.id),
		['achado']
	);
	assert.equal(paginated.total, 1);
	assert.equal(paginated.items[0].id, 'achado');

	const urls: string[] = [];
	const fetcher: typeof fetch = async (input) => {
		urls.push(String(input));
		return new Response('[]', { headers: { 'content-type': 'application/json' } });
	};
	await fetchProductFeed(fetcher, undefined, { achadinhos: true });
	await fetchProductFeed(fetcher, 'eletronicos');
	assert.deepEqual(urls, ['/api/produtos?achadinhos=1', '/api/produtos?categoria=eletronicos']);
});
