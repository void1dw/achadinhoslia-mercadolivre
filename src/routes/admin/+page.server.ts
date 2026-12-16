import { env } from 'cloudflare:workers';
import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import {
	ADMIN_SESSION_COOKIE,
	isAdminAuthConfigured,
	verifyAdminSession
} from '../../lib/server/admin-auth';
import { loadAdminReport } from '../../lib/server/admin-report';

const ALLOWED_PERIODS = [7, 30, 90] as const;

/** Hoje no fuso da loja (o Worker roda em UTC; sem isso o período vira o dia seguinte à noite). */
function todayInSaoPaulo(): string {
	return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

function shiftDate(isoDate: string, days: number): string {
	const date = new Date(`${isoDate}T00:00:00Z`);
	date.setUTCDate(date.getUTCDate() + days);
	return date.toISOString().slice(0, 10);
}

export const load: PageServerLoad = async ({ cookies, fetch, setHeaders, url }) => {
	setHeaders({
		'cache-control': 'private, no-store',
		'x-content-type-options': 'nosniff',
		'x-frame-options': 'DENY',
		// no-referrer makes browsers send "Origin: null" on same-site form POSTs (logout), which CSRF rejects
		'referrer-policy': 'same-origin'
	});

	if (
		!isAdminAuthConfigured(env) ||
		!(await verifyAdminSession(cookies.get(ADMIN_SESSION_COOKIE), env.ADMIN_SESSION_SECRET))
	) {
		redirect(303, '/admin/login');
	}

	const requestedDays = Number(url.searchParams.get('days') ?? 30);
	const days = ALLOWED_PERIODS.includes(requestedDays as (typeof ALLOWED_PERIODS)[number])
		? requestedDays
		: 30;
	const endDate = todayInSaoPaulo();
	const dateRange = { startDate: shiftDate(endDate, -days + 1), endDate };

	const report = loadAdminReport(fetch, env.GA4_DASHBOARD_TOKEN, dateRange);
	return {
		days,
		dateRange,
		// Só presença/ausência de cada secret (nunca o valor), para o painel mostrar o que falta.
		ga4Setup: {
			propertyId: Boolean(env.GA4_PROPERTY_ID),
			serviceAccountEmail: Boolean(env.GA4_SERVICE_ACCOUNT_EMAIL),
			serviceAccountKey: Boolean(env.GA4_SERVICE_ACCOUNT_PRIVATE_KEY),
			dashboardToken: Boolean(env.GA4_DASHBOARD_TOKEN)
		},
		report: url.searchParams.get('render') === 'server' ? await report : report
	};
};
