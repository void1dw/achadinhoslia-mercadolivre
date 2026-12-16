-- Sessões do admin revogáveis (logout invalida o token no banco, não só o
-- cookie), limite de tentativas de login por IP e link de produto único.
CREATE TABLE IF NOT EXISTS admin_sessions (
	jti TEXT PRIMARY KEY,
	created_at INTEGER NOT NULL,
	expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_login_attempts (
	ip TEXT NOT NULL,
	attempted_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_admin_login_attempts_ip_time
	ON admin_login_attempts (ip, attempted_at);

CREATE UNIQUE INDEX IF NOT EXISTS idx_products_url_unique ON products (url);
