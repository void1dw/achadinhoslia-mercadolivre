import type { Ga4Reports } from './ga4-reporting';

export type AdminReport =
	| { state: 'pending' }
	| { state: 'error'; message: string }
	| { state: 'ready'; reports: Ga4Reports };

export async function loadAdminReport(
	fetcher: typeof fetch,
	token: string | undefined,
	dateRange: { startDate: string; endDate: string }
): Promise<AdminReport> {
	if (!token) return { state: 'pending' };

	const query = new URLSearchParams(dateRange);
	let response: Response;
	try {
		response = await fetcher(`/api/analytics/report?${query}`, {
			headers: { authorization: `Bearer ${token}` },
			signal: AbortSignal.timeout(25_000)
		});
	} catch (error) {
		console.error('GA4 dashboard request failed:', error);
		return {
			state: 'error',
			message: 'O GA4 demorou demais para responder. Tente novamente em instantes.'
		};
	}
	if (response.status === 503) return { state: 'pending' };
	if (!response.ok) {
		return {
			state: 'error',
			message:
				'Não foi possível consultar o GA4. Verifique as credenciais e as permissões da propriedade.'
		};
	}

	try {
		const payload: unknown = await response.json();
		const reports =
			typeof payload === 'object' && payload !== null
				? (payload as { reports?: unknown }).reports
				: undefined;
		if (typeof reports !== 'object' || reports === null)
			throw new Error('Resposta do relatório sem o campo reports.');
		return { state: 'ready', reports: reports as Ga4Reports };
	} catch (error) {
		console.error('GA4 dashboard response could not be read:', error);
		return {
			state: 'error',
			message: 'Não foi possível ler os relatórios do GA4. Tente novamente em instantes.'
		};
	}
}
