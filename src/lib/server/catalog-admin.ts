import { CATEGORIES, CATEGORY_BY_ID, categoryChain, resolveCategory } from '../categories';
import { affiliateStore } from '../analytics';
import { parsePrice as parsePriceText } from '../format';
import { FEATURED_LIMIT, priceRangeError } from '../products';
import type { Product } from '../types';
import { createCatalogBackup, type CatalogBackupInfo } from './catalog-backup';
import { parseProductsCsv, productsToCsv, type CsvRowError } from './product-csv';
import {
	FeaturedColumnMissingError,
	PartialUpsertError,
	deleteProduct,
	getProductById,
	insertProduct,
	listProducts,
	planUpsertProducts,
	setFeaturedOrder,
	updateProduct,
	upsertProducts
} from './product-store';

/**
 * Regras de manutenção do catálogo pelo /admin: CRUD manual, top 10 e planilha.
 * Tudo que o dia a dia precisa passa por aqui — sem motor automático decidindo
 * categoria, visibilidade ou destaque.
 */

export class CatalogAdminError extends Error {}

export type ManualProductInput = {
	name: string;
	/** Id da categoria na taxonomia (o formulário lista só categorias aprovadas). */
	categoryId: string;
	price: string;
	priceMax?: string;
	previousPrice?: string;
	previousPriceMax?: string;
	url: string;
	image: string;
};

const NAME_MAX = 200;

function parseMoney(raw: string | undefined, label: string, required: boolean): number | undefined {
	const text = (raw ?? '').trim().replace(/^R\$\s*/i, '');
	if (!text) {
		if (required) throw new CatalogAdminError(`${label} é obrigatório.`);
		return undefined;
	}
	const value = parsePriceText(text);
	if (value === undefined || value <= 0 || value > 1_000_000)
		throw new CatalogAdminError(`${label} inválido.`);
	return Math.round(value * 100) / 100;
}

function parseHttpsUrl(raw: string, label: string): string {
	let parsed: URL;
	try {
		parsed = new URL(raw.trim());
	} catch {
		throw new CatalogAdminError(`${label} inválido.`);
	}
	if (parsed.protocol !== 'https:' || parsed.username || parsed.password)
		throw new CatalogAdminError(`${label} deve começar com https://.`);
	return parsed.toString();
}

/** Categoria aprovada da taxonomia ou erro claro. */
export function approvedCategory(categoryId: string): { id: string; name: string } {
	const node = CATEGORY_BY_ID.get(categoryId.trim());
	if (!node || !categoryChain(node.id).every((item) => item.status === 'approved'))
		throw new CatalogAdminError('Escolha uma categoria válida da lista.');
	return { id: node.id, name: node.name };
}

/**
 * Valida o formulário e devolve o produto pronto para gravar.
 * `existing` preserva id, data de publicação e posição no top 10 numa edição.
 */
export function validateManualProduct(
	input: ManualProductInput,
	options: { existing?: Product; now?: Date } = {}
): Product {
	const name = input.name.trim().replace(/\s+/g, ' ');
	if (name.length < 2 || name.length > NAME_MAX)
		throw new CatalogAdminError(`O nome deve ter entre 2 e ${NAME_MAX} caracteres.`);
	const category = approvedCategory(input.categoryId);
	const price = parseMoney(input.price, 'Preço', true)!;
	const priceMax = parseMoney(input.priceMax, 'Preço máximo', false);
	const previousPrice = parseMoney(input.previousPrice, 'Preço anterior', false);
	const previousPriceMax = parseMoney(input.previousPriceMax, 'Preço anterior máximo', false);
	const rangeError = priceRangeError({ price, priceMax, previousPrice, previousPriceMax });
	if (rangeError) throw new CatalogAdminError(rangeError);
	const url = parseHttpsUrl(input.url, 'Link de afiliado');
	const image = parseHttpsUrl(input.image, 'Imagem');
	const existing = options.existing;
	return {
		id: existing?.id ?? `manual-${crypto.randomUUID()}`,
		name,
		category: category.name,
		categoryId: category.id,
		price,
		...(priceMax !== undefined ? { priceMax } : {}),
		...(previousPrice !== undefined ? { previousPrice } : {}),
		...(previousPriceMax !== undefined ? { previousPriceMax } : {}),
		image,
		url,
		publishedAt: existing?.publishedAt ?? (options.now ?? new Date()).toISOString().slice(0, 10),
		...(existing?.featuredRank !== undefined ? { featuredRank: existing.featuredRank } : {})
	};
}

async function assertUrlIsFree(db: D1Database, url: string, exceptId?: string): Promise<void> {
	const duplicate = await db
		.prepare('SELECT id FROM products WHERE url = ? LIMIT 1')
		.bind(url)
		.first<{ id: string }>();
	if (duplicate && duplicate.id !== exceptId)
		throw new CatalogAdminError('Já existe um produto com esse link.');
}

function rethrowAsAdminError(error: unknown): never {
	if (error instanceof FeaturedColumnMissingError) throw new CatalogAdminError(error.message);
	throw error;
}

export async function addManualProduct(
	db: D1Database,
	input: ManualProductInput
): Promise<Product> {
	const product = validateManualProduct(input);
	await assertUrlIsFree(db, product.url);
	try {
		return await insertProduct(db, product);
	} catch (error) {
		rethrowAsAdminError(error);
	}
}

export async function editManualProduct(
	db: D1Database,
	id: string,
	input: ManualProductInput
): Promise<Product> {
	const existing = await getProductById(db, id);
	if (!existing) throw new CatalogAdminError('Produto não encontrado (já removido?).');
	const product = validateManualProduct(input, { existing });
	await assertUrlIsFree(db, product.url, id);
	try {
		const updated = await updateProduct(db, product);
		if (!updated) throw new CatalogAdminError('Produto não encontrado (já removido?).');
		return updated;
	} catch (error) {
		if (error instanceof CatalogAdminError) throw error;
		rethrowAsAdminError(error);
	}
}

export async function deleteProductSafely(db: D1Database, id: string): Promise<void> {
	if (!id || id.length > 200) throw new CatalogAdminError('Produto inválido.');
	const product = await getProductById(db, id);
	if (!product) throw new CatalogAdminError('Produto não encontrado (já removido?).');
	if (!(await deleteProduct(db, id))) throw new CatalogAdminError('Falha ao remover o produto.');
}

// ── Listagem e busca ─────────────────────────────────────────────────────────

export type ProductListItem = Product & {
	/** Caminho da categoria para exibição, ex.: "Eletrônicos › Áudio e vídeo". */
	categoryPathLabel: string;
	/** Sem categoria válida: o produto existe no banco, mas não aparece na vitrine. */
	hiddenFromShowcase: boolean;
};

function toListItem(product: Product): ProductListItem {
	const path = product.categoryId
		? categoryChain(product.categoryId)
		: (() => {
				const resolution = resolveCategory(product.category);
				return resolution.status === 'ok' ? resolution.path : [];
			})();
	const valid = path.length > 0 && path.every((node) => node.status === 'approved');
	return {
		...product,
		categoryPathLabel: valid ? path.map((node) => node.name).join(' › ') : product.category,
		hiddenFromShowcase: !valid
	};
}

export const PAGE_SIZE = 20;

export const PRODUCT_FILTERS = [
	'todos',
	'top10',
	'ocultos',
	'shopee',
	'mercado-livre',
	'outra'
] as const;
export type ProductFilter = (typeof PRODUCT_FILTERS)[number];

export async function searchProducts(
	db: D1Database,
	query: string,
	page: number,
	filter: ProductFilter = 'todos'
): Promise<{ items: ProductListItem[]; total: number; page: number; pages: number }> {
	const all = await listProducts(db);
	const term = query.trim().toLowerCase();
	const filtered = all.filter((product) => {
		if (
			term &&
			!(
				product.name.toLowerCase().includes(term) ||
				product.id.toLowerCase() === term ||
				product.category.toLowerCase().includes(term) ||
				product.url.toLowerCase().includes(term)
			)
		)
			return false;
		switch (filter) {
			case 'top10':
				return product.featuredRank !== undefined;
			case 'ocultos':
				return toListItem(product).hiddenFromShowcase;
			case 'shopee':
			case 'mercado-livre':
			case 'outra':
				return affiliateStore(product.url) === filter;
			default:
				return true;
		}
	});
	const total = filtered.length;
	const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
	const safePage = Math.min(Math.max(1, Math.floor(page) || 1), pages);
	const items = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE).map(toListItem);
	return { items, total, page: safePage, pages };
}

/** Opções do seletor de categoria: só aprovadas, com o caminho completo no rótulo. */
export function categoryOptions(): { id: string; label: string }[] {
	return CATEGORIES.filter(
		(node) =>
			node.status === 'approved' && categoryChain(node.id).every((n) => n.status === 'approved')
	).map((node) => ({
		id: node.id,
		label: categoryChain(node.id)
			.map((item) => item.name)
			.join(' › ')
	}));
}

// ── Top 10 manual ────────────────────────────────────────────────────────────

/** Produtos marcados no top 10, na ordem escolhida. */
export async function listFeatured(db: D1Database): Promise<ProductListItem[]> {
	const all = await listProducts(db);
	return all
		.filter((product) => product.featuredRank !== undefined)
		.sort((a, b) => (a.featuredRank ?? 0) - (b.featuredRank ?? 0))
		.map(toListItem);
}

/** Valida a ordem pedida para o top 10 (puro, para testar sem banco). */
export function validateFeaturedOrder(ids: string[], knownIds: ReadonlySet<string>): string[] {
	const unique = [...new Set(ids)];
	if (unique.length !== ids.length)
		throw new CatalogAdminError('O top 10 não pode repetir o mesmo produto.');
	if (unique.length > FEATURED_LIMIT)
		throw new CatalogAdminError(`O top 10 aceita no máximo ${FEATURED_LIMIT} produtos.`);
	for (const id of unique) {
		if (!knownIds.has(id)) throw new CatalogAdminError('Produto do top 10 não encontrado.');
	}
	return unique;
}

async function applyFeaturedOrder(db: D1Database, ids: string[]): Promise<ProductListItem[]> {
	const all = await listProducts(db);
	const order = validateFeaturedOrder(ids, new Set(all.map((product) => product.id)));
	try {
		await setFeaturedOrder(db, order);
	} catch (error) {
		rethrowAsAdminError(error);
	}
	return listFeatured(db);
}

export async function addToFeatured(db: D1Database, id: string): Promise<ProductListItem[]> {
	const current = await listFeatured(db);
	if (current.some((product) => product.id === id))
		throw new CatalogAdminError('Esse produto já está no top 10.');
	if (current.length >= FEATURED_LIMIT)
		throw new CatalogAdminError(
			`O top 10 já tem ${FEATURED_LIMIT} produtos. Remova um antes de adicionar outro.`
		);
	return applyFeaturedOrder(db, [...current.map((product) => product.id), id]);
}

export async function removeFromFeatured(db: D1Database, id: string): Promise<ProductListItem[]> {
	const current = await listFeatured(db);
	return applyFeaturedOrder(
		db,
		current.filter((product) => product.id !== id).map((product) => product.id)
	);
}

export async function moveFeatured(
	db: D1Database,
	id: string,
	direction: 'up' | 'down'
): Promise<ProductListItem[]> {
	const ids = (await listFeatured(db)).map((product) => product.id);
	const index = ids.indexOf(id);
	if (index === -1) throw new CatalogAdminError('Esse produto não está no top 10.');
	const target = direction === 'up' ? index - 1 : index + 1;
	if (target < 0 || target >= ids.length) return listFeatured(db);
	[ids[index], ids[target]] = [ids[target], ids[index]];
	return applyFeaturedOrder(db, ids);
}

// ── Planilha (CSV) ───────────────────────────────────────────────────────────

/** Planilha completa do catálogo para download. */
export async function exportProductsCsv(db: D1Database): Promise<string> {
	return productsToCsv(await listProducts(db));
}

export type ImportReport = {
	totalRows: number;
	inserted: number;
	updated: number;
	/** Linhas válidas idênticas ao que já estava no banco. */
	unchanged: number;
	invalid: CsvRowError[];
	/** Nomes de produtos fora da planilha que perderam a posição no top 10. */
	featuredCleared: string[];
	/** true = prévia: nada foi gravado. */
	preview: boolean;
	/** Backup automático de antes da importação (só na importação de verdade). */
	backup?: CatalogBackupInfo;
	/** Gravação parou no meio: lotes aplicados de um total. */
	partial?: { appliedBatches: number; totalBatches: number };
};

/**
 * Importa a planilha: valida linha a linha, rejeita link que já pertence a outro
 * produto e faz upsert por id. Nada é apagado por ausência na planilha.
 * Com `dryRun`, devolve a prévia (o que entraria/mudaria) sem gravar nada.
 * Na importação de verdade, grava antes um backup automático do catálogo
 * inteiro; se a gravação parar no meio, o relatório diz que foi parcial.
 */
export async function importProductsCsv(
	db: D1Database,
	text: string,
	options: { dryRun?: boolean } = {}
): Promise<ImportReport> {
	let parsed;
	try {
		parsed = parseProductsCsv(text);
	} catch (error) {
		throw new CatalogAdminError(error instanceof Error ? error.message : 'Planilha inválida.');
	}

	const existing = await listProducts(db);
	const byId = new Map(existing.map((product) => [product.id, product]));
	const idByUrl = new Map(existing.map((product) => [product.url, product.id]));
	const today = new Date().toISOString().slice(0, 10);

	const invalid = [...parsed.errors];
	const accepted: Product[] = [];
	for (const { line, product } of parsed.entries) {
		const urlOwner = idByUrl.get(product.url);
		if (urlOwner !== undefined && urlOwner !== product.id) {
			invalid.push({ line, reason: 'link já pertence a outro produto do catálogo.' });
			continue;
		}
		accepted.push({
			...product,
			publishedAt: product.publishedAt ?? byId.get(product.id)?.publishedAt ?? today
		});
	}
	invalid.sort((a, b) => a.line - b.line);

	if (options.dryRun) {
		const plan = planUpsertProducts(existing, accepted);
		return {
			totalRows: parsed.totalRows,
			inserted: plan.inserted,
			updated: plan.updated,
			unchanged: plan.unchanged,
			invalid,
			featuredCleared: plan.featuredCleared.map((id) => byId.get(id)?.name ?? id),
			preview: true
		};
	}

	// Backup completo de antes do lote, sempre — sem backup, não importa.
	let backup: CatalogBackupInfo;
	try {
		backup = await createCatalogBackup(db, existing, 'antes de importar planilha');
	} catch (error) {
		console.error(
			'Falha no backup pré-importação',
			error instanceof Error ? error.message : 'erro'
		);
		throw new CatalogAdminError(
			'Não consegui gravar o backup automático do catálogo, então nada foi importado. Tente de novo.'
		);
	}

	try {
		const outcome = await upsertProducts(db, accepted, existing);
		return {
			totalRows: parsed.totalRows,
			inserted: outcome.inserted,
			updated: outcome.updated,
			unchanged: outcome.unchanged,
			invalid,
			featuredCleared: outcome.featuredCleared.map((id) => byId.get(id)?.name ?? id),
			preview: false,
			backup
		};
	} catch (error) {
		if (error instanceof PartialUpsertError) {
			return {
				totalRows: parsed.totalRows,
				inserted: error.outcome.inserted,
				updated: error.outcome.updated,
				unchanged: error.outcome.unchanged,
				invalid,
				featuredCleared: error.outcome.featuredCleared.map((id) => byId.get(id)?.name ?? id),
				preview: false,
				backup,
				partial: { appliedBatches: error.appliedBatches, totalBatches: error.totalBatches }
			};
		}
		rethrowAsAdminError(error);
	}
}
