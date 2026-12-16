import { env } from 'cloudflare:workers';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
	ADMIN_SESSION_COOKIE,
	ADMIN_SESSION_SECONDS,
	clearLoginFailures,
	createAdminSession,
	isAdminAuthConfigured,
	isAdminSessionValid,
	isLoginRateLimited,
	isSameOrigin,
	loginClientIp,
	recordLoginFailure,
	verifyAdminCredentials
} from '../../../lib/server/admin-auth';

export const load: PageServerLoad = async ({ cookies, setHeaders, request }) => {
	// After a failed login SvelteKit re-runs load on the POST; the action already set these headers.
	if (request.method === 'GET') {
		setHeaders({
			'cache-control': 'private, no-store',
			'x-content-type-options': 'nosniff',
			'x-frame-options': 'DENY',
			// no-referrer makes browsers send "Origin: null" on same-site form POSTs, which CSRF rejects
			'referrer-policy': 'same-origin'
		});
	}

	if (
		isAdminAuthConfigured(env) &&
		(await isAdminSessionValid(cookies.get(ADMIN_SESSION_COOKIE), env))
	) {
		redirect(303, '/admin');
	}
	return { authConfigured: isAdminAuthConfigured(env) };
};

export const actions: Actions = {
	default: async ({ request, cookies, setHeaders, url }) => {
		setHeaders({
			'cache-control': 'private, no-store',
			'x-content-type-options': 'nosniff',
			'x-frame-options': 'DENY',
			'referrer-policy': 'same-origin'
		});
		if (!isSameOrigin(request)) return fail(403, { message: 'Origem da requisição inválida.' });
		if (!isAdminAuthConfigured(env)) {
			return fail(503, {
				message: 'A autenticação administrativa ainda não foi configurada.'
			});
		}

		const ip = loginClientIp(request);
		if (await isLoginRateLimited(env.CANDIDATES_DB, ip)) {
			return fail(429, {
				message: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'
			});
		}
		const form = await request.formData();
		const username = String(form.get('username') ?? '');
		const password = String(form.get('password') ?? '');
		if (!verifyAdminCredentials(username, password, env)) {
			await recordLoginFailure(env.CANDIDATES_DB, ip);
			return fail(401, { message: 'Usuário ou senha inválidos.' });
		}
		await clearLoginFailures(env.CANDIDATES_DB, ip);

		const sessionSecret = env.ADMIN_SESSION_SECRET;
		if (!sessionSecret) {
			return fail(503, {
				message: 'A autenticação administrativa ainda não está configurada corretamente.'
			});
		}
		const session = await createAdminSession(sessionSecret, env.CANDIDATES_DB);
		cookies.set(ADMIN_SESSION_COOKIE, session, {
			path: '/admin',
			httpOnly: true,
			secure: url.protocol === 'https:',
			sameSite: 'strict',
			maxAge: ADMIN_SESSION_SECONDS
		});
		redirect(303, '/admin');
	}
};
