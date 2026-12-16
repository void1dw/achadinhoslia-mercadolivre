-- Destaque manual "10 mais quentes do dia": posição 1..10 escolhida no /admin.
-- NULL = produto fora do top 10. O índice único parcial garante no máximo um
-- produto por posição; o limite de 10 vem do CHECK de faixa.
-- Compatível com os dados existentes: nenhum produto nasce destacado.
ALTER TABLE products ADD COLUMN featured_rank INTEGER
	CHECK (featured_rank IS NULL OR (featured_rank >= 1 AND featured_rank <= 10));

CREATE UNIQUE INDEX IF NOT EXISTS idx_products_featured_rank
	ON products (featured_rank)
	WHERE featured_rank IS NOT NULL;
