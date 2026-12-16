export const ADMIN_SESSION_COOKIE = 'lia_admin_session';
export const ADMIN_SESSION_SECONDS = 8 * 60 * 60;

const MIN_SECRET_LENGTH = 32;
const SESSION_PREFIX = 'achadinhos-lia-admin:v2:';

export const LOGIN_MAX_FAILURES = 10;
export const LOGIN_WINDOW_SECONDS = 15 * 60;

type AdminCredentials = Pick<
	Cloudflare.Env,
	'ADMIN_USERNAME' | 'ADMIN_PASSWORD' | 'ADMIN_SESSION_SECRET'
>;

type AdminEnv = AdminCredentials & { CANDIDATES_DB?: D1Database };

function constantTimeEqual(left: string, right: string): boolean {
	const leftBytes = new TextEncoder().encode(left);
	const rightBytes = new TextEncoder().encode(right);
	let difference = leftBytes.length ^ rightBytes.length;
	for (let index = 0; index < Math.max(leftBytes.length, rightBytes.length); index++) {
		difference |= (leftBytes[index] ?? 0) ^ (rightBytes[index] ?? 0);
	}
	return difference === 0;
}

function base64Url(bytes: Uint8Array): string {
	let binary = '';
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

async function signSession(payload: string, secret: string): Promise<string> {
	const key = await crypto.subtle.importKey(
		'raw',
		new TextEncoder().encode(secret),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign']
	);
	const signature = await crypto.subtle.sign(
		'HMAC',
		key,
		new TextEncoder().encode(`${SESSION_PREFIX}${payload}`)
	);
	return base64Url(new Uint8Array(signature));
}

export function isAdminAuthConfigured(env: AdminCredentials): boolean {
	return Boolean(
		env.ADMIN_USERNAME &&
		env.ADMIN_PASSWORD &&
		env.ADMIN_PASSWORD.length >= MIN_SECRET_LENGTH &&
		env.ADMIN_SESSION_SECRET &&
		env.ADMIN_SESSION_SECRET.length >= MIN_SECRET_LENGTH
	);
}

export async function isAdminSessionValid(
	token: string | undefined,
	env: AdminEnv,
	now = Date.now()
): Promise<boolean> {
	if (!isAdminAuthConfigured(env)) return false;
	const jti = await verifyAdminSession(token, env.ADMIN_SESSION_SECRET, now);
	if (!jti || !env.CANDIDATES_DB) return false;
	try {
		await ensureAdminTables(env.CANDIDATES_DB);
		const row = await env.CANDIDATES_DB.prepare(
			'SELECT jti FROM admin_sessions WHERE jti = ? AND expires_at > ?'
		)
			.bind(jti, Math.floor(now / 1000))
			.first();
		return row !== null;
	} catch {
		return false;
	}
}

async function ensureAdminTables(db: D1Database): Promise<void> {
	await db.batch([
		db.prepare(
			'CREATE TABLE IF NOT EXISTS admin_sessions (jti TEXT PRIMARY KEY, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)'
		),
		db.prepare(
			'CREATE TABLE IF NOT EXISTS admin_login_attempts (ip TEXT NOT NULL, attempted_at INTEGER NOT NULL)'
		)
	]);
}

export function loginClientIp(request: Request): string {
	return (
		request.headers.get('cf-connecting-ip') ??
		request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
		'desconhecido'
	);
}

/** true quando o IP estourou o limite de falhas na janela. Sem banco, não bloqueia. */
export async function isLoginRateLimited(
	db: D1Database | undefined,
	ip: string,
	now = Date.now()
): Promise<boolean> {
	if (!db) return false;
	try {
		await ensureAdminTables(db);
		const since = Math.floor(now / 1000) - LOGIN_WINDOW_SECONDS;
		const row = await db
			.prepare(
				'SELECT COUNT(*) AS failures FROM admin_login_attempts WHERE ip = ? AND attempted_at > ?'
			)
			.bind(ip, since)
			.first<{ failures: number }>();
		return (row?.failures ?? 0) >= LOGIN_MAX_FAILURES;
	} catch {
		return false;
	}
}

export async function recordLoginFailure(
	db: D1Database | undefined,
	ip: string,
	now = Date.now()
): Promise<void> {
	if (!db) return;
	try {
		await ensureAdminTables(db);
		await db.batch([
			db
				.prepare('INSERT INTO admin_login_attempts (ip, attempted_at) VALUES (?, ?)')
				.bind(ip, Math.floor(now / 1000)),
			db
				.prepare('DELETE FROM admin_login_attempts WHERE attempted_at <= ?')
				.bind(Math.floor(now / 1000) - LOGIN_WINDOW_SECONDS)
		]);
	} catch {
		// Rate limit é proteção extra; falha aqui não pode derrubar o login.
	}
}

export async function clearLoginFailures(db: D1Database | undefined, ip: string): Promise<void> {
	if (!db) return;
	try {
		await ensureAdminTables(db);
		await db.prepare('DELETE FROM admin_login_attempts WHERE ip = ?').bind(ip).run();
	} catch {
		// idem
	}
}

export async function revokeAdminSession(token: string | undefined, env: AdminEnv): Promise<void> {
	const jti = await verifyAdminSession(token, env.ADMIN_SESSION_SECRET);
	if (!jti || !env.CANDIDATES_DB) return;
	try {
		await ensureAdminTables(env.CANDIDATES_DB);
		await env.CANDIDATES_DB.prepare('DELETE FROM admin_sessions WHERE jti = ?').bind(jti).run();
	} catch {
		// Cookie é apagado de qualquer forma; token expira em até 8h.
	}
}

export function isSameOrigin(request: Request): boolean {
	const origin = request.headers.get('origin');
	return origin !== null && origin === new URL(request.url).origin;
}

export function verifyAdminCredentials(
	username: string,
	password: string,
	env: AdminCredentials
): boolean {
	const expectedUsername = env.ADMIN_USERNAME;
	const expectedPassword = env.ADMIN_PASSWORD;
	if (
		!expectedUsername ||
		!expectedPassword ||
		expectedPassword.length < MIN_SECRET_LENGTH ||
		!env.ADMIN_SESSION_SECRET ||
		env.ADMIN_SESSION_SECRET.length < MIN_SECRET_LENGTH
	) {
		return false;
	}
	return (
		constantTimeEqual(username, expectedUsername) && constantTimeEqual(password, expectedPassword)
	);
}

export async function createAdminSession(
	secret: string,
	db?: D1Database,
	now = Date.now()
): Promise<string> {
	const expiry = String(Math.floor(now / 1000) + ADMIN_SESSION_SECONDS);
	const jti = crypto.randomUUID();
	if (db) {
		await ensureAdminTables(db);
		await db.batch([
			db
				.prepare('INSERT INTO admin_sessions (jti, created_at, expires_at) VALUES (?, ?, ?)')
				.bind(jti, Math.floor(now / 1000), Number(expiry)),
			db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').bind(Math.floor(now / 1000))
		]);
	}
	const payload = `${expiry}.${jti}`;
	return `${payload}.${await signSession(payload, secret)}`;
}

/** Devolve o jti da sessão quando assinatura e validade conferem; senão null. */
export async function verifyAdminSession(
	token: string | undefined,
	secret: string | undefined,
	now = Date.now()
): Promise<string | null> {
	if (!token || !secret || secret.length < MIN_SECRET_LENGTH) return null;
	const [expiry, jti, signature, extra] = token.split('.');
	if (!expiry || !jti || !signature || extra !== undefined || !/^\d{10}$/.test(expiry)) return null;
	if (!/^[0-9a-f-]{36}$/.test(jti)) return null;
	const expiresAt = Number(expiry);
	const nowSeconds = Math.floor(now / 1000);
	if (expiresAt <= nowSeconds || expiresAt > nowSeconds + ADMIN_SESSION_SECONDS) return null;
	const expected = await signSession(`${expiry}.${jti}`, secret);
	return constantTimeEqual(signature, expected) ? jti : null;
}
