import test from 'node:test';
import assert from 'node:assert/strict';
import {
	createAdminSession,
	isLoginRateLimited,
	recordLoginFailure,
	verifyAdminSession
} from '../src/lib/server/admin-auth.ts';

const SECRET = 'segredo-de-teste-com-mais-de-32-caracteres';

test('sessão v2 carrega jti e rejeita token adulterado', async () => {
	const token = await createAdminSession(SECRET);
	const jti = await verifyAdminSession(token, SECRET);
	assert.match(jti ?? '', /^[0-9a-f-]{36}$/);
	assert.equal(await verifyAdminSession(`${token}x`, SECRET), null);
	assert.equal(await verifyAdminSession(token, `${SECRET}outro`), null);
	// Token antigo v1 (expiry.assinatura) não vale mais: relogin após o deploy.
	assert.equal(await verifyAdminSession('9999999999.assinatura', SECRET), null);
});

test('rate limit de login conta falhas na janela', async () => {
	const attempts: { ip: string; at: number }[] = [];
	const db = {
		prepare(sql: string) {
			return {
				bind(...args: unknown[]) {
					return {
						async first() {
							if (sql.startsWith('SELECT COUNT')) {
								const [ip, since] = args as [string, number];
								return {
									failures: attempts.filter((a) => a.ip === ip && a.at > since).length
								};
							}
							return null;
						},
						async run() {
							if (sql.startsWith('INSERT INTO admin_login_attempts')) {
								attempts.push({ ip: args[0] as string, at: args[1] as number });
							}
							return {};
						}
					};
				},
				async run() {
					return {};
				}
			};
		},
		async batch(statements: { run?: () => Promise<unknown> }[]) {
			for (const statement of statements) await statement.run?.();
			return [];
		}
	} as unknown as D1Database;

	const now = Date.now();
	for (let i = 0; i < 9; i++) await recordLoginFailure(db, '1.2.3.4', now);
	assert.equal(await isLoginRateLimited(db, '1.2.3.4', now), false);
	await recordLoginFailure(db, '1.2.3.4', now);
	assert.equal(await isLoginRateLimited(db, '1.2.3.4', now), true);
	assert.equal(await isLoginRateLimited(db, '5.6.7.8', now), false);
});
