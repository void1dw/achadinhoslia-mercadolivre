import type { Product } from '../types';
import { getProductById, insertProduct } from './product-store';

export class CatalogAdminError extends Error {}

export type ManualProductInput = {
	name: string;
	category: string;
	price: string;
	priceMax?: string;
	previousPrice?: string;
	url: string;
	image: string;
};

const NAME_MAX = 200;

function parseMoney(raw: string | undefined, label: string, required: boolean): number | undefined {
	const text = (raw ?? '').trim();
	if (!text) {
		if (required) throw new CatalogAdminError(`${label} é obrigatório.`);
		return undefined;
	}
	const normalized = text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text;
	const value = Number(normalized);
	if (!Number.isFinite(value) || value <= 0 || value > 1_000_000)
		throw new CatalogAdminError(`${label} inválido.`);
	return Math.round(value * 100) / 100;
}

function parseHttpsUrl(raw: string, label: string, mercadoLivreOnly: boolean): string {
	let parsed: URL;
	try {
		parsed = new URL(raw.trim());
	} catch {
		throw new CatalogAdminError(`${label} inválido.`);
	}
	if (parsed.protocol !== 'https:' || parsed.username || parsed.password)
		throw new CatalogAdminError(`${label} deve começar com https://.`);
	if (
		mercadoLivreOnly &&
		parsed.hostname !== 'mercadolivre.com.br' &&
		!parsed.hostname.endsWith('.mercadolivre.com.br') &&
		parsed.hostname !== 'mercadolivre.com'
	)
		throw new CatalogAdminError(`${label} deve ser um link do Mercado Livre.`);
	return parsed.toString();
}

/** Valida a entrada do formulário e devolve um produto pronto para inserir. */
export function validateManualProduct(
	input: ManualProductInput,
	knownCategories: readonly string[],
	now = new Date()
): Product {
	const name = input.name.trim().replace(/\s+/g, ' ');
	if (name.length < 2 || name.length > NAME_MAX)
		throw new CatalogAdminError(`O nome deve ter entre 2 e ${NAME_MAX} caracteres.`);
	const category = input.category.trim();
	if (!knownCategories.includes(category))
		throw new CatalogAdminError('Escolha uma categoria existente no catálogo.');
	const price = parseMoney(input.price, 'Preço', true)!;
	const priceMax = parseMoney(input.priceMax, 'Preço máximo', false);
	if (priceMax !== undefined && priceMax <= price)
		throw new CatalogAdminError('O preço máximo deve ser maior que o preço.');
	const previousPrice = parseMoney(input.previousPrice, 'Preço anterior', false);
	const url = parseHttpsUrl(input.url, 'Link de afiliado', true);
	const image = parseHttpsUrl(input.image, 'Imagem', false);
	return {
		id: `manual-${crypto.randomUUID()}`,
		name,
		category,
		price,
		...(priceMax !== undefined ? { priceMax } : {}),
		...(previousPrice !== undefined ? { previousPrice } : {}),
		image,
		url,
		publishedAt: now.toISOString().slice(0, 10)
	};
}

export async function addManualProduct(
	db: D1Database,
	input: ManualProductInput,
	knownCategories: readonly string[]
): Promise<Product> {
	const product = validateManualProduct(input, knownCategories);
	const duplicate = await db
		.prepare('SELECT id FROM products WHERE url = ? LIMIT 1')
		.bind(product.url)
		.first<{ id: string }>();
	if (duplicate) throw new CatalogAdminError('Já existe um produto com esse link.');
	return insertProduct(db, product);
}

export type ProductListItem = Pick<
	Product,
	'id' | 'name' | 'category' | 'price' | 'image' | 'url' | 'publishedAt'
>;

export const PAGE_SIZE = 20;

export async function searchProducts(
	db: D1Database,
	query: string,
	page: number
): Promise<{ items: ProductListItem[]; total: number; page: number; pages: number }> {
	const term = query.trim().slice(0, 100).replace(/[\\%_]/g, (c) => `\\${c}`);
	const like = `%${term}%`;
	const where = term ? "WHERE name LIKE ?1 ESCAPE '\\' OR id = ?2" : '';
	const binds = term ? [like, query.trim()] : [];
	const count = await db
		.prepare(`SELECT COUNT(*) AS n FROM products ${where}`)
		.bind(...binds)
		.first<{ n: number }>();
	const total = count?.n ?? 0;
	const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
	const safePage = Math.min(Math.max(1, Math.floor(page) || 1), pages);
	const rows = await db
		.prepare(
			`SELECT id, name, category, price, image, url, published_at AS publishedAt
			 FROM products ${where}
			 ORDER BY created_at DESC, rowid DESC LIMIT ${PAGE_SIZE} OFFSET ${(safePage - 1) * PAGE_SIZE}`
		)
		.bind(...binds)
		.all<ProductListItem>();
	return { items: rows.results, total, page: safePage, pages };
}

/** Remove o produto e todas as linhas dependentes (FKs sem cascade) numa única transação. */
export async function deleteProductSafely(db: D1Database, id: string): Promise<void> {
	if (!id || id.length > 200) throw new CatalogAdminError('Produto inválido.');
	const product = await getProductById(db, id);
	if (!product) throw new CatalogAdminError('Produto não encontrado (já removido?).');
	const result = await db.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
	if ((result.meta.changes ?? 0) !== 1)
		throw new CatalogAdminError('Falha ao remover o produto.');
}
