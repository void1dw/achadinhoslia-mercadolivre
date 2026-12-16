import { env } from 'cloudflare:workers';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { ADMIN_SESSION_COOKIE, isAdminSessionValid } from '../../../../lib/server/admin-auth';
import { exportProductsCsv } from '../../../../lib/server/catalog-admin';

/** Download da planilha completa do catálogo (só com sessão admin válida). */
export const GET: RequestHandler = async ({ cookies }) => {
	if (!(await isAdminSessionValid(cookies.get(ADMIN_SESSION_COOKIE), env)))
		error(401, 'Sessão expirada.');
	const db = env.CANDIDATES_DB;
	if (!db) error(503, 'Banco indisponível.');
	const csv = await exportProductsCsv(db);
	const today = new Date().toISOString().slice(0, 10);
	return new Response(csv, {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="produtos-achadinhos-${today}.csv"`,
			'cache-control': 'private, no-store',
			'x-content-type-options': 'nosniff'
		}
	});
};
