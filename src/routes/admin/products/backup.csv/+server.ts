import { env } from 'cloudflare:workers';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { ADMIN_SESSION_COOKIE, isAdminSessionValid } from '../../../../lib/server/admin-auth';
import { getCatalogBackupCsv } from '../../../../lib/server/catalog-backup';

/** Download de um backup automático do catálogo (só com sessão admin válida). */
export const GET: RequestHandler = async ({ cookies, url }) => {
	if (!(await isAdminSessionValid(cookies.get(ADMIN_SESSION_COOKIE), env)))
		error(401, 'Sessão expirada.');
	const db = env.CANDIDATES_DB;
	if (!db) error(503, 'Banco indisponível.');
	const id = url.searchParams.get('id') ?? '';
	if (!/^backup-[0-9a-f-]{36}$/.test(id)) error(404, 'Backup não encontrado.');
	const backup = await getCatalogBackupCsv(db, id);
	if (!backup) error(404, 'Backup não encontrado.');
	const stamp = backup.createdAt.slice(0, 19).replace(/[:T]/g, '-');
	return new Response(backup.csv, {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="backup-catalogo-${stamp}.csv"`,
			'cache-control': 'private, no-store',
			'x-content-type-options': 'nosniff'
		}
	});
};
