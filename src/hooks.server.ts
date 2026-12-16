import type { Handle } from '@sveltejs/kit/hooks';
import {
	HSTS_HEADER,
	httpsRedirectTarget,
	isWorkersDevHost,
	shouldSendHsts,
	wwwRedirectTarget
} from './lib/canonical-host';

function isAdminPath(pathname: string): boolean {
	return pathname === '/admin' || pathname.startsWith('/admin/');
}

/**
 * Cache de borda das páginas públicas: só GET fora do /admin, só resposta 200
 * que pediu s-maxage (ver publicCacheControl) e sem cookie de sessão. É o que
 * faz o D1 ser lido ~1x por minuto por URL, em vez de a cada visita.
 * A chave inclui o host no caminho porque o cache do Workers ignora o host.
 */
function edgeCacheKey(url: URL): Request {
	return new Request(
		`https://cache.achadinhoslia.internal/${url.hostname}${url.pathname}${url.search}`
	);
}

function isCacheableRequest(event: Parameters<Handle>[0]['event']): boolean {
	if (event.request.method !== 'GET') return false;
	if (isAdminPath(event.url.pathname)) return false;
	if (isWorkersDevHost(event.url.hostname)) return false;
	const cookie = event.request.headers.get('cookie') ?? '';
	if (cookie.includes('lia_admin_session')) return false;
	return true;
}

export const handle: Handle = async ({ event, resolve }) => {
	const target =
		httpsRedirectTarget(event.url, event.request.method) ??
		wwwRedirectTarget(event.url, event.request.method);
	// O cache do Workers não inclui o host na chave; um 301 guardado para "/" seria servido também na raiz.
	if (target) {
		return new Response(null, {
			status: 301,
			headers: { location: target, 'cache-control': 'no-store' }
		});
	}

	const cache =
		(event.platform?.caches as (CacheStorage & { default?: Cache }) | undefined)?.default ??
		(globalThis.caches as (CacheStorage & { default?: Cache }) | undefined)?.default;
	const cacheKey = cache && isCacheableRequest(event) ? edgeCacheKey(event.url) : null;
	if (cache && cacheKey) {
		const hit = await cache.match(cacheKey).catch(() => undefined);
		if (hit) {
			const response = new Response(hit.body, hit);
			response.headers.set('x-lia-cache', 'hit');
			return response;
		}
	}

	const response = await resolve(event);
	if (isAdminPath(event.url.pathname)) {
		response.headers.set('x-robots-tag', 'noindex, nofollow');
	} else if (isWorkersDevHost(event.url.hostname)) {
		response.headers.set('x-robots-tag', 'noindex, nofollow');
		// O cache do Workers ignora o host: sem no-store, o noindex poderia ser servido no domínio oficial.
		response.headers.set('cache-control', 'no-store');
	}
	if (shouldSendHsts(event.url)) {
		response.headers.set('strict-transport-security', HSTS_HEADER);
	}
	// Headers de segurança em toda resposta (inclusive as que vão pro cache de borda).
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
	response.headers.set('x-frame-options', 'DENY');
	response.headers.set(
		'permissions-policy',
		'camera=(), microphone=(), geolocation=(), payment=()'
	);
	response.headers.set(
		'content-security-policy',
		[
			"default-src 'self'",
			"script-src 'self' 'unsafe-inline' https://www.googletagmanager.com",
			"style-src 'self' 'unsafe-inline'",
			"img-src 'self' https: data:",
			"font-src 'self' data:",
			"connect-src 'self' https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com",
			"frame-ancestors 'none'",
			"base-uri 'self'",
			"form-action 'self'"
		].join('; ')
	);

	if (
		cache &&
		cacheKey &&
		response.status === 200 &&
		(response.headers.get('cache-control') ?? '').includes('s-maxage') &&
		!response.headers.has('set-cookie')
	) {
		const stored = response.clone();
		stored.headers.set('x-lia-cache', 'stored');
		const put = cache.put(cacheKey, stored).catch(() => undefined);
		if (event.platform?.ctx) event.platform.ctx.waitUntil(put);
		else await put;
		response.headers.set('x-lia-cache', 'miss');
	}
	return response;
};
