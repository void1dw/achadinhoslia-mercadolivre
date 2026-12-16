import type { Product } from '../types';

/**
 * Acesso à tabela `products` do D1. É a única camada que fala SQL de produto;
 * o /admin e as páginas públicas passam por aqui.
 *
 * A coluna `auto_rule` (motor antigo de classificação) continua existindo no banco
 * compartilhado, mas não é mais lida nem escrita: categoria é escolha manual.
 * A coluna `featured_rank` vem da migration 0015; a leitura pública tolera a
 * ausência dela (site no ar antes da migration), a escrita exige a migration.
 */

export type ProductRow = {
	id: string;
	name: string;
	category: string;
	category_id: string | null;
	price: number;
	price_max: number | null;
	previous_price: number | null;
	previous_price_max: number | null;
	image: string;
	url: string;
	published_at: string | null;
	featured_rank?: number | null;
};

const BASE_COLUMNS = `id, name, category, category_id, price, price_max,
	previous_price, previous_price_max, image, url, published_at`;
const COLUMNS = `${BASE_COLUMNS}, featured_rank`;

export function toProduct(row: ProductRow): Product {
	const product: Product = {
		id: row.id,
		name: row.name,
		price: row.price,
		category: row.category,
		image: row.image,
		url: row.url
	};
	if (row.price_max !== null) product.priceMax = row.price_max;
	if (row.previous_price !== null) product.previousPrice = row.previous_price;
	if (row.previous_price_max !== null) product.previousPriceMax = row.previous_price_max;
	if (row.category_id !== null) product.categoryId = row.category_id;
	if (row.published_at !== null) product.publishedAt = row.published_at;
	if (row.featured_rank !== null && row.featured_rank !== undefined)
		product.featuredRank = row.featured_rank;
	return product;
}

/** Valores editáveis na ordem das colunas de INSERT/UPDATE (sem o id). */
function editableValues(product: Product) {
	return [
		product.name,
		product.category,
		product.categoryId ?? null,
		product.price,
		product.priceMax ?? null,
		product.previousPrice ?? null,
		product.previousPriceMax ?? null,
		product.image,
		product.url,
		product.publishedAt ?? null,
		product.featuredRank ?? null
	];
}

const INSERT_SQL = `INSERT INTO products
	(id, name, category, category_id, price, price_max, previous_price,
	previous_price_max, image, url, published_at, featured_rank)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

const UPDATE_SQL = `UPDATE products SET
		name = ?, category = ?, category_id = ?, price = ?, price_max = ?,
		previous_price = ?, previous_price_max = ?, image = ?, url = ?, published_at = ?,
		featured_rank = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
	WHERE id = ?`;

const UPSERT_SQL = `${INSERT_SQL}
ON CONFLICT(id) DO UPDATE SET
	name = excluded.name, category = excluded.category, category_id = excluded.category_id,
	price = excluded.price, price_max = excluded.price_max,
	previous_price = excluded.previous_price, previous_price_max = excluded.previous_price_max,
	image = excluded.image, url = excluded.url, published_at = excluded.published_at,
	featured_rank = excluded.featured_rank,
	updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`;

/** Erro de escrita porque a migration do top 10 ainda não foi aplicada. */
export class FeaturedColumnMissingError extends Error {
	constructor() {
		super(
			'A coluna do top 10 ainda não existe no banco. Aplique a migration 0015_featured_rank.sql (ver README) e tente de novo.'
		);
		this.name = 'FeaturedColumnMissingError';
	}
}

function isMissingFeaturedColumn(error: unknown): boolean {
	return error instanceof Error && /featured_rank/.test(error.message);
}

async function write<T>(operation: () => Promise<T>): Promise<T> {
	try {
		return await operation();
	} catch (error) {
		if (isMissingFeaturedColumn(error)) throw new FeaturedColumnMissingError();
		throw error;
	}
}

/** True quando a migration 0015 (featured_rank) já foi aplicada neste banco. */
export async function hasFeaturedColumn(db: D1Database): Promise<boolean> {
	try {
		const result = await db.prepare('PRAGMA table_info(products)').all<{ name: string }>();
		return result.results.some((column) => column.name === 'featured_rank');
	} catch {
		return false;
	}
}

export async function getProductById(db: D1Database, id: string): Promise<Product | null> {
	try {
		const row = await db
			.prepare(`SELECT ${COLUMNS} FROM products WHERE id = ?`)
			.bind(id)
			.first<ProductRow>();
		return row ? toProduct(row) : null;
	} catch (error) {
		if (!isMissingFeaturedColumn(error)) throw error;
		const row = await db
			.prepare(`SELECT ${BASE_COLUMNS} FROM products WHERE id = ?`)
			.bind(id)
			.first<ProductRow>();
		return row ? toProduct(row) : null;
	}
}

/** Todos os produtos, mais recentes primeiro. Tolera banco sem a migration 0015. */
export async function listProducts(db: D1Database): Promise<Product[]> {
	try {
		const result = await db
			.prepare(`SELECT ${COLUMNS} FROM products ORDER BY published_at DESC, id ASC`)
			.all<ProductRow>();
		return result.results.map(toProduct);
	} catch (error) {
		if (!isMissingFeaturedColumn(error)) throw error;
		const result = await db
			.prepare(`SELECT ${BASE_COLUMNS} FROM products ORDER BY published_at DESC, id ASC`)
			.all<ProductRow>();
		return result.results.map(toProduct);
	}
}

export async function insertProduct(db: D1Database, product: Product): Promise<Product> {
	await write(() =>
		db
			.prepare(INSERT_SQL)
			.bind(product.id, ...editableValues(product))
			.run()
	);
	const stored = await getProductById(db, product.id);
	if (!stored) throw new Error('Product was not found after insert.');
	return stored;
}

/** Atualiza os dados editáveis do produto; null se o id não existe. */
export async function updateProduct(db: D1Database, product: Product): Promise<Product | null> {
	const result = await write(() =>
		db
			.prepare(UPDATE_SQL)
			.bind(...editableValues(product), product.id)
			.run()
	);
	if ((result.meta.changes ?? 0) === 0) return null;
	return getProductById(db, product.id);
}

export async function deleteProduct(db: D1Database, id: string): Promise<boolean> {
	const result = await db.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
	return (result.meta.changes ?? 0) === 1;
}

/** True se algum campo editável difere (usado para contar "sem mudança" na planilha). */
export function productsDiffer(a: Product, b: Product): boolean {
	const x = editableValues(a);
	const y = editableValues(b);
	return x.some((value, index) => value !== y[index]);
}

export type UpsertOutcome = {
	inserted: number;
	updated: number;
	unchanged: number;
	/** Produtos fora da planilha que perderam a posição no top 10 para uma linha importada. */
	featuredCleared: string[];
};

/**
 * Importação de planilha: upsert por id em uma única transação (db.batch).
 * Produtos ausentes na planilha nunca são apagados nem alterados — com uma única
 * exceção explícita: se uma linha importada pede uma posição do top 10 ocupada por
 * um produto fora da planilha, esse produto perde a posição (e volta no relatório).
 */
export async function upsertProducts(db: D1Database, incoming: Product[]): Promise<UpsertOutcome> {
	const existing = new Map((await listProducts(db)).map((product) => [product.id, product]));
	const incomingIds = new Set(incoming.map((product) => product.id));

	let inserted = 0;
	let updated = 0;
	let unchanged = 0;
	const toWrite: Product[] = [];
	for (const product of incoming) {
		const current = existing.get(product.id);
		if (!current) {
			inserted += 1;
			toWrite.push(product);
		} else if (productsDiffer(current, product)) {
			updated += 1;
			toWrite.push(product);
		} else {
			unchanged += 1;
		}
	}

	const wantedRanks = new Set(
		incoming.flatMap((product) =>
			product.featuredRank !== undefined ? [product.featuredRank] : []
		)
	);
	const featuredCleared = [...existing.values()]
		.filter(
			(product) =>
				product.featuredRank !== undefined &&
				wantedRanks.has(product.featuredRank) &&
				!incomingIds.has(product.id)
		)
		.map((product) => product.id);

	if (toWrite.length === 0 && featuredCleared.length === 0) {
		return { inserted, updated, unchanged, featuredCleared };
	}

	const statements = [
		// Libera as posições pedidas antes dos upserts (índice único parcial).
		...featuredCleared.map((id) =>
			db.prepare('UPDATE products SET featured_rank = NULL WHERE id = ?').bind(id)
		),
		// Linhas importadas que mudam de posição também liberam a antiga primeiro,
		// para duas linhas poderem trocar de lugar na mesma planilha.
		...toWrite
			.filter((product) => existing.get(product.id)?.featuredRank !== undefined)
			.map((product) =>
				db.prepare('UPDATE products SET featured_rank = NULL WHERE id = ?').bind(product.id)
			),
		...toWrite.map((product) => db.prepare(UPSERT_SQL).bind(product.id, ...editableValues(product)))
	];

	// D1 aceita no máximo ~100 comandos por batch; lotes maiores vão em sequência.
	// As liberações de posição vão sempre no primeiro lote, antes de qualquer upsert.
	const BATCH_LIMIT = 90;
	await write(async () => {
		for (let start = 0; start < statements.length; start += BATCH_LIMIT) {
			await db.batch(statements.slice(start, start + BATCH_LIMIT));
		}
	});

	return { inserted, updated, unchanged, featuredCleared };
}

/**
 * Define o top 10 manual na ordem dada (ids[0] = posição 1). Lista vazia limpa tudo.
 * Uma transação só: limpa as posições atuais e grava as novas.
 */
export async function setFeaturedOrder(db: D1Database, ids: string[]): Promise<void> {
	const statements = [
		db.prepare('UPDATE products SET featured_rank = NULL WHERE featured_rank IS NOT NULL'),
		...ids.map((id, index) =>
			db.prepare('UPDATE products SET featured_rank = ? WHERE id = ?').bind(index + 1, id)
		)
	];
	await write(() => db.batch(statements));
}

export type CatalogStats = {
	total: number;
	featured: number;
	/** Produtos sem category_id (registros antigos resolvidos pelo nome). */
	withoutCategoryId: number;
	categoriesInUse: number;
	lastUpdatedAt: string | null;
	featuredColumnReady: boolean;
};

/** Contagens para o painel do /admin enxergar o estado do catálogo sem abrir o banco. */
export async function catalogStats(db: D1Database): Promise<CatalogStats> {
	const featuredColumnReady = await hasFeaturedColumn(db);
	const row = await db
		.prepare(
			`SELECT COUNT(*) AS total,
				${featuredColumnReady ? 'SUM(featured_rank IS NOT NULL)' : '0'} AS featured,
				SUM(category_id IS NULL) AS without_category_id,
				COUNT(DISTINCT COALESCE(category_id, category)) AS categories_in_use,
				MAX(updated_at) AS last_updated_at
			FROM products`
		)
		.first<{
			total: number;
			featured: number | null;
			without_category_id: number | null;
			categories_in_use: number;
			last_updated_at: string | null;
		}>();
	return {
		total: row?.total ?? 0,
		featured: row?.featured ?? 0,
		withoutCategoryId: row?.without_category_id ?? 0,
		categoriesInUse: row?.categories_in_use ?? 0,
		lastUpdatedAt: row?.last_updated_at ?? null,
		featuredColumnReady
	};
}
