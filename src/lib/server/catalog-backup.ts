import type { Product } from '../types';
import { productsToCsv } from './product-csv';

/**
 * Backup automático do catálogo antes de importação em lote: a planilha completa
 * de como o catálogo estava, guardada no próprio D1 em pedaços (a planilha de
 * ~5 mil produtos passa do limite de tamanho de uma linha do D1).
 * Mantém os 5 backups mais recentes. Download pelo /admin.
 */

export type CatalogBackupInfo = {
	id: string;
	createdAt: string;
	productCount: number;
};

const CHUNK_SIZE = 80_000;
const KEEP_BACKUPS = 5;

export function splitBackupCsv(csv: string): string[] {
	const chunks: string[] = [];
	for (let start = 0; start < csv.length; start += CHUNK_SIZE) {
		chunks.push(csv.slice(start, start + CHUNK_SIZE));
	}
	return chunks.length > 0 ? chunks : [''];
}

async function ensureBackupTables(db: D1Database): Promise<void> {
	// A migration 0016 cria as tabelas; o IF NOT EXISTS cobre deploy antes dela.
	await db.batch([
		db.prepare(
			`CREATE TABLE IF NOT EXISTS catalog_backups (
				id TEXT PRIMARY KEY,
				created_at TEXT NOT NULL,
				reason TEXT NOT NULL,
				product_count INTEGER NOT NULL
			)`
		),
		db.prepare(
			`CREATE TABLE IF NOT EXISTS catalog_backup_chunks (
				backup_id TEXT NOT NULL,
				chunk_index INTEGER NOT NULL,
				chunk_text TEXT NOT NULL,
				PRIMARY KEY (backup_id, chunk_index)
			)`
		)
	]);
}

export async function createCatalogBackup(
	db: D1Database,
	products: Product[],
	reason: string
): Promise<CatalogBackupInfo> {
	await ensureBackupTables(db);
	const id = `backup-${crypto.randomUUID()}`;
	const createdAt = new Date().toISOString();
	const chunks = splitBackupCsv(productsToCsv(products));
	const statements = [
		db
			.prepare(
				'INSERT INTO catalog_backups (id, created_at, reason, product_count) VALUES (?, ?, ?, ?)'
			)
			.bind(id, createdAt, reason, products.length),
		...chunks.map((chunk, index) =>
			db
				.prepare(
					'INSERT INTO catalog_backup_chunks (backup_id, chunk_index, chunk_text) VALUES (?, ?, ?)'
				)
				.bind(id, index, chunk)
		)
	];
	for (let start = 0; start < statements.length; start += 90) {
		await db.batch(statements.slice(start, start + 90));
	}

	// Poda: só os mais recentes ficam (backup velho não pode lotar o banco).
	const old = await db
		.prepare(
			`SELECT id FROM catalog_backups ORDER BY created_at DESC LIMIT -1 OFFSET ${KEEP_BACKUPS}`
		)
		.all<{ id: string }>();
	if (old.results.length > 0) {
		await db.batch(
			old.results.flatMap((row) => [
				db.prepare('DELETE FROM catalog_backup_chunks WHERE backup_id = ?').bind(row.id),
				db.prepare('DELETE FROM catalog_backups WHERE id = ?').bind(row.id)
			])
		);
	}
	return { id, createdAt, productCount: products.length };
}

export async function getCatalogBackupCsv(
	db: D1Database,
	id: string
): Promise<{ csv: string; createdAt: string } | null> {
	await ensureBackupTables(db);
	const backup = await db
		.prepare('SELECT created_at FROM catalog_backups WHERE id = ?')
		.bind(id)
		.first<{ created_at: string }>();
	if (!backup) return null;
	const chunks = await db
		.prepare(
			'SELECT chunk_text FROM catalog_backup_chunks WHERE backup_id = ? ORDER BY chunk_index ASC'
		)
		.bind(id)
		.all<{ chunk_text: string }>();
	if (chunks.results.length === 0) return null;
	return {
		csv: chunks.results.map((row) => row.chunk_text).join(''),
		createdAt: backup.created_at
	};
}
