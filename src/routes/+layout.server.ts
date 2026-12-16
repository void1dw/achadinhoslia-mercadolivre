import { env } from 'cloudflare:workers';
import type { LayoutServerLoad } from './$types';

/** Total do catálogo para o cabeçalho em páginas sem carga própria (/sobre, erro). */
export const load: LayoutServerLoad = async () => {
	try {
		const db = env.CANDIDATES_DB;
		if (!db) return { catalogTotal: 0 };
		const row = await db
			.prepare('SELECT COUNT(*) AS total FROM products')
			.first<{ total: number }>();
		return { catalogTotal: row?.total ?? 0 };
	} catch {
		return { catalogTotal: 0 };
	}
};
