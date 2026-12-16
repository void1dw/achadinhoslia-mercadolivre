-- Backup automático do catálogo antes de importação de planilha em lote.
-- A planilha completa vai em pedaços (catalog_backup_chunks) porque passa do
-- limite de tamanho de uma linha do D1. O código mantém os 5 mais recentes.
CREATE TABLE IF NOT EXISTS catalog_backups (
	id TEXT PRIMARY KEY,
	created_at TEXT NOT NULL,
	reason TEXT NOT NULL,
	product_count INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS catalog_backup_chunks (
	backup_id TEXT NOT NULL,
	chunk_index INTEGER NOT NULL,
	chunk_text TEXT NOT NULL,
	PRIMARY KEY (backup_id, chunk_index)
);
