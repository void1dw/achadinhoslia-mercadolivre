<script lang="ts">
	/* eslint-disable svelte/prefer-svelte-reactivity -- Map/Date locais de cálculo em $derived, não estado. */
	import { onMount, untrack } from 'svelte';
	import { invalidateAll, goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Check, RefreshCw, TriangleAlert, X } from '@lucide/svelte';
	import AdminHeader from '../../lib/components/AdminHeader.svelte';
	import type { Ga4Realtime } from '../../lib/server/ga4-reporting';
	import type { AdminReport } from '../../lib/server/admin-report';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const LIVE_REFRESH_MS = 60_000;
	const LIVE_EVENT_LABELS: Record<string, string> = {
		page_view: 'Visualização de página',
		affiliate_click: 'Clique afiliado',
		select_item: 'Produto selecionado',
		select_category: 'Categoria acessada',
		user_engagement: 'Engajamento',
		scroll: 'Rolagem',
		click: 'Clique de saída',
		session_start: 'Início de sessão',
		first_visit: 'Primeira visita'
	};

	let live = $state<Ga4Realtime | null>(null);
	let liveStatus = $state<'loading' | 'ready' | 'pending' | 'error'>('loading');
	let liveLoading = $state(false);
	let liveController: AbortController | null = null;

	// Only one request in flight at a time; a manual refresh during an auto refresh is ignored.
	async function loadLive() {
		if (liveController) return;
		const controller = new AbortController();
		liveController = controller;
		liveLoading = true;
		try {
			const response = await fetch('/admin/realtime', {
				signal: controller.signal,
				headers: { accept: 'application/json' }
			});
			if (response.status === 401) {
				await goto(resolve('/admin/login'));
				return;
			}
			if (response.status === 503) {
				live = null;
				liveStatus = 'pending';
				return;
			}
			if (!response.ok) throw new Error('realtime failed');
			live = ((await response.json()) as { realtime: Ga4Realtime }).realtime;
			liveStatus = 'ready';
		} catch {
			if (!controller.signal.aborted) liveStatus = 'error';
		} finally {
			if (liveController === controller) {
				liveController = null;
				liveLoading = false;
			}
		}
	}

	onMount(() => {
		void loadLive();
		const timer = setInterval(() => {
			if (!document.hidden) void loadLive();
		}, LIVE_REFRESH_MS);
		return () => {
			clearInterval(timer);
			liveController?.abort();
			liveController = null;
		};
	});

	function liveEvent(eventName: string): number {
		return live?.events.find((event) => event.eventName === eventName)?.eventCount ?? 0;
	}

	const liveTime = $derived(
		live
			? new Intl.DateTimeFormat('pt-BR', { timeStyle: 'medium' }).format(new Date(live.fetchedAt))
			: ''
	);

	type Row = Record<string, string | number>;
	type ProductMetric = {
		id: string;
		name: string;
		category: string;
		selected: number;
		affiliate: number;
	};
	type CategoryMetric = { name: string; selected: number; affiliate: number };
	type ChartPoint = {
		label: string;
		views: number;
		clicks: number;
		x: number;
		viewY: number;
		clickY: number;
	};

	let report = $state<AdminReport | null>(
		untrack(() => (data.report instanceof Promise ? null : data.report))
	);
	$effect(() => {
		let active = true;
		const nextReport = data.report;
		report = nextReport instanceof Promise ? null : nextReport;
		void Promise.resolve(nextReport).then(
			(result) => {
				if (active) report = result;
			},
			(error) => {
				console.error('Falha ao carregar relatórios do GA4:', error);
				if (active) {
					report = {
						state: 'error',
						message: 'Não foi possível carregar os relatórios. Tente novamente em instantes.'
					};
				}
			}
		);
		return () => {
			active = false;
		};
	});

	const reports = $derived(report?.state === 'ready' ? report.reports : null);
	const dailyRows = $derived(reports?.daily ?? []);
	const eventRows = $derived(reports?.dailyCommercialEvents ?? []);
	const summary = $derived(reports?.summary[0] ?? {});

	function value(row: Row, key: string): string {
		return String(row[key] ?? '');
	}

	function count(row: Row, key: string): number {
		const parsed = Number(row[key] ?? 0);
		return Number.isFinite(parsed) ? parsed : 0;
	}

	function formatNumber(number: number): string {
		return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(number);
	}

	function formatDay(value: string): string {
		const normalized =
			value.length === 8 ? `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}` : value;
		const date = new Date(`${normalized}T00:00:00Z`);
		return Number.isNaN(date.getTime())
			? value
			: new Intl.DateTimeFormat('pt-BR', {
					day: '2-digit',
					month: 'short',
					timeZone: 'UTC'
				}).format(date);
	}

	function eventCount(eventName: string): number {
		return eventRows
			.filter((row) => value(row, 'eventName') === eventName)
			.reduce((total, row) => total + count(row, 'eventCount'), 0);
	}

	const affiliateClicks = $derived(eventCount('affiliate_click'));
	const selectedCount = $derived(eventCount('select_item'));
	const categorySelections = $derived(eventCount('select_category'));

	const chartPoints = $derived.by((): ChartPoint[] => {
		const viewByDate = new Map(
			dailyRows.map((row) => [value(row, 'date'), count(row, 'screenPageViews')])
		);
		const clicksByDate = new Map<string, number>();
		for (const row of eventRows) {
			if (value(row, 'eventName') === 'affiliate_click') {
				const day = value(row, 'date');
				clicksByDate.set(day, (clicksByDate.get(day) ?? 0) + count(row, 'eventCount'));
			}
		}

		const { startDate, endDate } = data.dateRange;
		const cursor = new Date(`${startDate}T00:00:00Z`);
		const end = new Date(`${endDate}T00:00:00Z`);
		const points: Omit<ChartPoint, 'x' | 'viewY' | 'clickY'>[] = [];
		while (cursor <= end) {
			const key = cursor.toISOString().slice(0, 10).replace(/-/g, '');
			points.push({
				label: formatDay(key),
				views: viewByDate.get(key) ?? 0,
				clicks: clicksByDate.get(key) ?? 0
			});
			cursor.setUTCDate(cursor.getUTCDate() + 1);
		}
		const maxValue = Math.max(1, ...points.flatMap((point) => [point.views, point.clicks]));
		const chartHeight = 190;
		return points.map((point, index) => ({
			...point,
			x: points.length <= 1 ? 400 : 32 + (index / (points.length - 1)) * 736,
			viewY: 20 + chartHeight - (point.views / maxValue) * chartHeight,
			clickY: 20 + chartHeight - (point.clicks / maxValue) * chartHeight
		}));
	});
	const chartViews = $derived(chartPoints.map((point) => `${point.x},${point.viewY}`).join(' '));
	const chartClicks = $derived(chartPoints.map((point) => `${point.x},${point.clickY}`).join(' '));
	const maxDaily = $derived(
		Math.max(0, ...chartPoints.flatMap((point) => [point.views, point.clicks]))
	);

	const productMetrics = $derived.by((): ProductMetric[] => {
		if (!reports) return [];
		const byId = new Map<string, ProductMetric>();
		for (const row of reports.productSelections) {
			const id = value(row, 'itemId');
			if (!id) continue;
			byId.set(id, {
				id,
				name: value(row, 'itemName') || id,
				category: value(row, 'itemCategory') || '—',
				selected: count(row, 'itemsClickedInList'),
				affiliate: 0
			});
		}
		for (const row of reports.affiliateProducts) {
			const id = value(row, 'customEvent:affiliate_product_id');
			if (!id) continue;
			const product = byId.get(id) ?? {
				id,
				name: value(row, 'customEvent:affiliate_product_name') || id,
				category: value(row, 'customEvent:affiliate_product_category') || '—',
				selected: 0,
				affiliate: 0
			};
			product.name = value(row, 'customEvent:affiliate_product_name') || product.name;
			product.category = value(row, 'customEvent:affiliate_product_category') || product.category;
			product.affiliate = count(row, 'eventCount');
			byId.set(id, product);
		}
		return [...byId.values()]
			.sort((left, right) => right.affiliate - left.affiliate || right.selected - left.selected)
			.slice(0, 8);
	});

	const categoryMetrics = $derived.by((): CategoryMetric[] => {
		if (!reports) return [];
		const byName = new Map<string, CategoryMetric>();
		for (const row of reports.categoryInterest) {
			const name = value(row, 'customEvent:category_name');
			if (name) {
				byName.set(name, {
					name,
					selected: count(row, 'eventCount'),
					affiliate: 0
				});
			}
		}
		for (const row of reports.affiliateProducts) {
			const name = value(row, 'customEvent:affiliate_product_category');
			if (!name) continue;
			const metric = byName.get(name) ?? { name, selected: 0, affiliate: 0 };
			metric.affiliate += count(row, 'eventCount');
			byName.set(name, metric);
		}
		return [...byName.values()]
			.sort((left, right) => right.affiliate - left.affiliate || right.selected - left.selected)
			.slice(0, 8);
	});

	const sources = $derived(
		(reports?.acquisition ?? [])
			.slice()
			.sort((left, right) => count(right, 'sessions') - count(left, 'sessions'))
			.slice(0, 8)
	);
	const domains = $derived(
		(reports?.affiliateDomains ?? [])
			.slice()
			.sort((left, right) => count(right, 'eventCount') - count(left, 'eventCount'))
	);
	const storeLabel = (store: string) =>
		store === 'shopee'
			? 'Shopee'
			: store === 'mercado-livre'
				? 'Mercado Livre'
				: store === 'outra'
					? 'Outra loja'
					: store || '(não informado)';
	const stores = $derived(
		(reports?.affiliateStores ?? [])
			.slice()
			.sort((left, right) => count(right, 'eventCount') - count(left, 'eventCount'))
	);
	const maxStoreValue = $derived(Math.max(1, ...stores.map((row) => count(row, 'eventCount'))));
	// Cliques afiliados por origem, para cruzar com as sessões da aquisição.
	const clicksBySource = $derived.by(() => {
		const map = new Map<string, number>();
		for (const row of reports?.affiliateBySource ?? []) {
			const key = `${value(row, 'sessionSource')}\u0000${value(row, 'sessionMedium')}`;
			map.set(key, (map.get(key) ?? 0) + count(row, 'eventCount'));
		}
		return map;
	});
	const sourceClicks = (source: (typeof sources)[number]) =>
		clicksBySource.get(
			`${value(source, 'sessionSource')}\u0000${value(source, 'sessionMedium')}`
		) ?? 0;
	const pages = $derived(
		(reports?.affiliateByPage ?? [])
			.slice()
			.sort((left, right) => count(right, 'eventCount') - count(left, 'eventCount'))
			.slice(0, 8)
	);
	const maxPageValue = $derived(Math.max(1, ...pages.map((row) => count(row, 'eventCount'))));
	const maxCategoryValue = $derived(
		Math.max(1, ...categoryMetrics.flatMap((metric) => [metric.selected, metric.affiliate]))
	);

	async function changePeriod(days: number) {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolve() + query string
		await goto(resolve('/admin') + `?days=${days}`);
	}
</script>

<svelte:head>
	<title>Desempenho comercial | Administração — Achadinhos da Lia</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div class="min-h-screen bg-lia-cream">
	<AdminHeader active="dashboard" />

	<main class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
		<div class="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
			<div>
				<p class="text-xs font-extrabold tracking-[0.18em] text-lia-orange uppercase">Analytics</p>
				<h1 class="mt-1 text-3xl font-black tracking-tight text-lia-navy sm:text-4xl">
					Desempenho comercial
				</h1>
				<p class="mt-1.5 text-sm text-lia-muted">
					{formatDay(data.dateRange.startDate.replace(/-/g, ''))} — {formatDay(
						data.dateRange.endDate.replace(/-/g, '')
					)}
				</p>
			</div>
			<div class="flex flex-wrap items-center gap-2">
				<div
					class="flex items-center gap-1 rounded-full border border-lia-line bg-white p-1"
					role="group"
					aria-label="Período do relatório"
				>
					{#each [7, 30, 90] as days (days)}
						<button
							type="button"
							onclick={() => changePeriod(days)}
							aria-pressed={data.days === days}
							class="rounded-full px-3.5 py-1.5 text-sm font-bold whitespace-nowrap focus-ring transition {data.days ===
							days
								? 'bg-lia-navy text-white shadow-sm'
								: 'text-lia-muted hover:bg-lia-cream hover:text-lia-navy'}"
						>
							{days} dias
						</button>
					{/each}
				</div>
				<button
					type="button"
					onclick={() => invalidateAll()}
					class="flex items-center gap-1.5 rounded-full border border-lia-line bg-white px-3.5 py-2 text-sm font-bold text-lia-navy focus-ring transition hover:border-lia-orange/50 hover:text-lia-orange"
				>
					<RefreshCw size={15} aria-hidden="true" />
					Atualizar
				</button>
			</div>
		</div>

		<section class="live" aria-labelledby="live-heading">
			<div class="live-head">
				<div>
					<p class="live-kicker"><span class="live-dot" aria-hidden="true"></span>Tempo real</p>
					<h2 id="live-heading">Ao vivo — últimos 30 minutos</h2>
					<p class="live-sub">
						Dados diretos do GA4 Realtime, independentes do histórico consolidado abaixo.
					</p>
				</div>
				<div class="live-actions">
					{#if live}<span class="live-updated">Atualizado às {liveTime}</span>{/if}
					<button type="button" onclick={() => loadLive()} disabled={liveLoading}>
						{liveLoading ? 'Atualizando…' : 'Atualizar agora'}
					</button>
				</div>
			</div>

			{#if liveStatus === 'pending'}
				<p class="live-note" role="status">
					Tempo real aguardando as credenciais do GA4 — o passo a passo está no cartão abaixo.
				</p>
			{:else if liveStatus === 'loading' && !live}
				<p class="live-note" role="status">Carregando dados em tempo real…</p>
			{:else}
				{#if liveStatus === 'error'}
					<p class="live-note live-note-error" role="alert">
						Não foi possível atualizar o tempo real.{live
							? ' Exibindo os últimos dados carregados.'
							: ''} Nova tentativa em até 1 minuto.
					</p>
				{/if}
				{#if live}
					<div class="live-grid">
						<article class="live-card">
							<span>Usuários ativos</span><strong>{formatNumber(live.activeUsers)}</strong>
						</article>
						<article class="live-card">
							<span>Visualizações</span><strong>{formatNumber(live.screenPageViews)}</strong>
						</article>
						<article class="live-card live-card-accent">
							<span>Cliques afiliados</span><strong
								>{formatNumber(liveEvent('affiliate_click'))}</strong
							>
						</article>
						<article class="live-card">
							<span>Produtos selecionados</span><strong
								>{formatNumber(liveEvent('select_item'))}</strong
							>
						</article>
						<article class="live-card">
							<span>Categorias acessadas</span><strong
								>{formatNumber(liveEvent('select_category'))}</strong
							>
						</article>
					</div>
					{#if live.events.length > 0}
						<ul class="live-events" aria-label="Eventos dos últimos 30 minutos">
							{#each live.events as event (event.eventName)}
								<li>
									<span>
										{LIVE_EVENT_LABELS[event.eventName] ?? event.eventName}
										<code>{event.eventName}</code>
									</span>
									<strong>{formatNumber(event.eventCount)}</strong>
								</li>
							{/each}
						</ul>
					{:else}
						<p class="live-note">Nenhuma atividade nos últimos 30 minutos.</p>
					{/if}
					<p class="live-foot">
						Produtos e domínios de destino por clique não existem no relatório em tempo real do GA4;
						eles aparecem no histórico, após o processamento.
					</p>
				{/if}
			{/if}
		</section>

		{#if !report}
			<p
				class="rounded-3xl border border-lia-line bg-white p-6 text-sm text-lia-muted"
				role="status"
			>
				Carregando relatórios do GA4…
			</p>
			<noscript>
				<form class="mt-2 text-sm text-lia-muted" action={resolve('/admin')} method="GET">
					JavaScript está desativado.
					<input type="hidden" name="days" value={data.days} />
					<button
						class="font-bold text-lia-orange underline"
						type="submit"
						name="render"
						value="server"
					>
						Carregar relatórios sem JavaScript
					</button>
				</form>
			</noscript>
		{:else if report.state === 'pending'}
			<section
				class="rounded-3xl border border-amber-200 bg-white p-6 shadow-sm sm:p-8"
				role="status"
			>
				<div class="flex flex-wrap items-start gap-4">
					<div
						class="grid size-12 shrink-0 place-items-center rounded-2xl bg-amber-100 text-amber-700"
					>
						<TriangleAlert size={22} aria-hidden="true" />
					</div>
					<div class="min-w-0 flex-1">
						<h2 class="text-xl font-black tracking-tight text-lia-navy">
							Falta conectar o GA4 neste painel
						</h2>
						<p class="mt-1.5 max-w-2xl text-sm leading-6 text-lia-muted">
							A loja já envia os eventos para a propriedade <strong>G-LE7LEHM879</strong>; o que
							falta é a credencial de leitura (Data API) neste Worker para o painel mostrar os
							números. Nenhum dado de demonstração é exibido enquanto isso.
						</p>
					</div>
				</div>

				<ul class="mt-6 grid gap-2 sm:grid-cols-2" aria-label="Credenciais do GA4">
					{#each [{ label: 'ID numérico da propriedade GA4', secret: 'GA4_PROPERTY_ID', ok: data.ga4Setup.propertyId }, { label: 'E-mail da conta de serviço', secret: 'GA4_SERVICE_ACCOUNT_EMAIL', ok: data.ga4Setup.serviceAccountEmail }, { label: 'Chave privada da conta de serviço', secret: 'GA4_SERVICE_ACCOUNT_PRIVATE_KEY', ok: data.ga4Setup.serviceAccountKey }, { label: 'Token interno do painel', secret: 'GA4_DASHBOARD_TOKEN', ok: data.ga4Setup.dashboardToken }] as item (item.secret)}
						<li
							class="flex items-center gap-3 rounded-2xl border px-4 py-3 {item.ok
								? 'border-emerald-200 bg-emerald-50'
								: 'border-lia-line bg-lia-cream'}"
						>
							<span
								class="grid size-6 shrink-0 place-items-center rounded-full {item.ok
									? 'bg-emerald-600 text-white'
									: 'bg-white text-lia-muted ring-1 ring-lia-line'}"
							>
								{#if item.ok}<Check size={14} strokeWidth={3} aria-hidden="true" />{:else}<X
										size={14}
										aria-hidden="true"
									/>{/if}
							</span>
							<span class="min-w-0">
								<strong class="block truncate text-sm font-bold text-lia-navy">{item.label}</strong>
								<code class="text-xs text-lia-muted">{item.secret}</code>
							</span>
							<span
								class="ml-auto shrink-0 text-xs font-extrabold tracking-wide uppercase {item.ok
									? 'text-emerald-700'
									: 'text-amber-700'}"
							>
								{item.ok ? 'Pronto' : 'Falta'}
							</span>
						</li>
					{/each}
				</ul>

				<ol class="mt-6 list-decimal space-y-2 pl-5 text-sm leading-6 text-lia-muted">
					<li>
						Na conta Google da loja, crie a conta de serviço e baixe a chave JSON (roteiro curto em <code
							>docs/ga4-reporting.md</code
						>).
					</li>
					<li>
						Adicione o e-mail da conta de serviço como <strong>Leitor</strong> na propriedade do GA4.
					</li>
					<li>
						Rode <code
							>node scripts/configurar-ga4.mjs --chave caminho/da-chave.json --propriedade
							ID_NUMERICO</code
						> — o script grava os secrets sem mostrar os valores.
					</li>
				</ol>
			</section>
		{:else if report.state === 'error'}
			<section class="rounded-3xl border border-red-200 bg-white p-6 shadow-sm" role="alert">
				<h2 class="text-lg font-black text-red-800">Não foi possível carregar os relatórios</h2>
				<p class="mt-2 text-sm text-lia-muted">{report.message}</p>
				<button
					type="button"
					onclick={() => invalidateAll()}
					class="mt-4 rounded-xl bg-lia-navy px-4 py-2.5 text-sm font-bold text-white"
				>
					Tentar novamente
				</button>
			</section>
		{:else}
			{#if reports && Object.keys(reports.errors ?? {}).length > 0}
				<section
					class="mb-5 rounded-3xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
					role="status"
				>
					<strong>Alguns relatórios estão indisponíveis:</strong>
					{Object.keys(reports.errors).join(', ')}. As demais seções mostram dados reais. Provável
					causa: dimensões personalizadas ainda não registradas no GA4 (veja docs/ga4-reporting.md).
				</section>
			{/if}
			<section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Indicadores principais">
				<article class="metric-card">
					<span class="metric-label">Usuários</span>
					<strong>{formatNumber(count(summary, 'totalUsers'))}</strong>
					<span class="metric-note">no período selecionado</span>
				</article>
				<article class="metric-card">
					<span class="metric-label">Sessões</span>
					<strong>{formatNumber(count(summary, 'sessions'))}</strong>
					<span class="metric-note">visitas iniciadas</span>
				</article>
				<article class="metric-card">
					<span class="metric-label">Visualizações</span>
					<strong>{formatNumber(count(summary, 'screenPageViews'))}</strong>
					<span class="metric-note">páginas e telas vistas</span>
				</article>
				<article class="metric-card metric-card-accent">
					<span class="metric-label">Cliques afiliados</span>
					<strong>{formatNumber(affiliateClicks)}</strong>
					<span class="metric-note">saídas para lojas parceiras</span>
				</article>
			</section>

			<section class="panel mt-5">
				<div class="panel-heading">
					<div>
						<h2>Evolução diária</h2>
						<p>Visualizações de página e cliques afiliados</p>
					</div>
					<div class="flex flex-wrap gap-4 text-xs font-bold text-lia-muted">
						<span class="flex items-center gap-2"
							><i class="legend-dot bg-lia-navy"></i>Visualizações</span
						>
						<span class="flex items-center gap-2"
							><i class="legend-dot bg-lia-orange"></i>Cliques afiliados</span
						>
					</div>
				</div>
				{#if maxDaily === 0}
					<p class="chart-empty">Ainda não há atividade registrada no período.</p>
				{:else}
					<div class="chart-wrap">
						<div class="chart-y-labels" aria-hidden="true">
							<span>{formatNumber(maxDaily)}</span><span
								>{formatNumber(Math.round(maxDaily / 2))}</span
							><span>0</span>
						</div>
						<svg
							class="trend-chart"
							viewBox="0 0 800 250"
							role="img"
							aria-label="Gráfico diário de visualizações e cliques afiliados"
						>
							<line x1="32" y1="20" x2="768" y2="20" class="grid-line" />
							<line x1="32" y1="115" x2="768" y2="115" class="grid-line" />
							<line x1="32" y1="210" x2="768" y2="210" class="grid-line" />
							<polyline points={chartViews} class="chart-line chart-line-views" />
							<polyline points={chartClicks} class="chart-line chart-line-clicks" />
							{#each chartPoints as point, index (point.label)}
								{#if chartPoints.length <= 7 || index === 0 || index === Math.floor(chartPoints.length / 2) || index === chartPoints.length - 1}
									<text x={point.x} y="239" text-anchor="middle" class="chart-label"
										>{point.label}</text
									>
								{/if}
							{/each}
						</svg>
					</div>
				{/if}
			</section>

			<div class="mt-5 grid gap-5 xl:grid-cols-2">
				<section class="panel">
					<div class="panel-heading">
						<div>
							<h2>Produtos em destaque</h2>
							<p>Seleções e saídas afiliadas por produto</p>
						</div>
					</div>
					{#if productMetrics.length}
						<div class="table-scroll">
							<table>
								<thead><tr><th>Produto</th><th>Selecionado</th><th>Afiliado</th></tr></thead>
								<tbody>
									{#each productMetrics as product (product.id)}
										<tr>
											<td><strong>{product.name}</strong><small>{product.category}</small></td>
											<td>{formatNumber(product.selected)}</td>
											<td class="font-extrabold text-lia-orange"
												>{formatNumber(product.affiliate)}</td
											>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					{:else}
						<p class="empty-note">Sem eventos de produtos neste período.</p>
					{/if}
					<p class="panel-footnote">Seleções: {formatNumber(selectedCount)}</p>
				</section>

				<section class="panel">
					<div class="panel-heading">
						<div>
							<h2>Categorias com mais interesse</h2>
							<p>Navegação por categoria e cliques afiliados associados</p>
						</div>
					</div>
					{#if categoryMetrics.length}
						<div class="space-y-5">
							{#each categoryMetrics as category (category.name)}
								<div>
									<div class="mb-2 flex items-center justify-between gap-3 text-sm">
										<strong class="truncate text-lia-navy">{category.name}</strong>
										<span class="shrink-0 text-xs text-lia-muted">
											{formatNumber(category.selected)} interesse · {formatNumber(
												category.affiliate
											)} cliques
										</span>
									</div>
									<div class="space-y-1.5">
										<div class="bar-track">
											<span
												class="bar-fill bg-lia-navy"
												style={`width:${(category.selected / maxCategoryValue) * 100}%`}
											></span>
										</div>
										<div class="bar-track">
											<span
												class="bar-fill bg-lia-orange"
												style={`width:${(category.affiliate / maxCategoryValue) * 100}%`}
											></span>
										</div>
									</div>
								</div>
							{/each}
						</div>
					{:else}
						<p class="empty-note">Sem eventos de categorias neste período.</p>
					{/if}
					<p class="panel-footnote">{formatNumber(categorySelections)} seleções de categoria</p>
				</section>

				<section class="panel">
					<div class="panel-heading">
						<div>
							<h2>Origem dos visitantes</h2>
							<p>Sessões e cliques afiliados por origem e mídia</p>
						</div>
					</div>
					{#if sources.length}
						<div class="table-scroll">
							<table>
								<thead
									><tr
										><th>Origem / mídia</th><th>Sessões</th><th>Usuários</th><th
											>Cliques afiliados</th
										><th>Cliques/sessão</th></tr
									></thead
								>
								<tbody>
									{#each sources as source (`${value(source, 'sessionSource')}|${value(source, 'sessionMedium')}`)}
										<tr>
											<td
												><strong>{value(source, 'sessionSource') || '(direct)'}</strong><small
													>{value(source, 'sessionMedium') || '(none)'}</small
												></td
											>
											<td>{formatNumber(count(source, 'sessions'))}</td>
											<td>{formatNumber(count(source, 'totalUsers'))}</td>
											<td>{formatNumber(sourceClicks(source))}</td>
											<td
												>{count(source, 'sessions') > 0
													? `${((sourceClicks(source) / count(source, 'sessions')) * 100).toFixed(1).replace('.', ',')}%`
													: '—'}</td
											>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					{:else}
						<p class="empty-note">Sem dados de aquisição neste período.</p>
					{/if}
				</section>

				<section class="panel">
					<div class="panel-heading">
						<div>
							<h2>Lojas de destino</h2>
							<p>Cliques afiliados por loja (domínio como detalhe)</p>
						</div>
					</div>
					{#if stores.length}
						<div class="space-y-4">
							{#each stores as store (value(store, 'customEvent:affiliate_store'))}
								{@const name = storeLabel(value(store, 'customEvent:affiliate_store'))}
								{@const clicks = count(store, 'eventCount')}
								<div>
									<div class="mb-2 flex justify-between gap-3 text-sm">
										<strong class="truncate text-lia-navy">{name}</strong>
										<span class="font-bold text-lia-ink">{formatNumber(clicks)}</span>
									</div>
									<div class="bar-track h-2.5">
										<span
											class="bar-fill bg-lia-orange"
											style={`width:${(clicks / maxStoreValue) * 100}%`}
										></span>
									</div>
								</div>
							{/each}
						</div>
						{#if domains.length}
							<p class="panel-footnote">
								Por domínio: {domains
									.map(
										(domain) =>
											`${value(domain, 'customEvent:link_domain') || '(não informado)'} ${formatNumber(count(domain, 'eventCount'))}`
									)
									.join(' · ')}
							</p>
						{/if}
					{:else}
						<p class="empty-note">Sem cliques afiliados por loja neste período.</p>
					{/if}
				</section>

				<section class="panel">
					<div class="panel-heading">
						<div>
							<h2>Páginas que geram clique</h2>
							<p>Cliques afiliados por página do site</p>
						</div>
					</div>
					{#if pages.length}
						<div class="space-y-4">
							{#each pages as page (value(page, 'pagePath'))}
								{@const path = value(page, 'pagePath')}
								{@const clicks = count(page, 'eventCount')}
								<div>
									<div class="mb-2 flex justify-between gap-3 text-sm">
										<strong class="truncate text-lia-navy">{path || '/'}</strong>
										<span class="font-bold text-lia-ink">{formatNumber(clicks)}</span>
									</div>
									<div class="bar-track h-2.5">
										<span
											class="bar-fill bg-lia-navy"
											style={`width:${(clicks / maxPageValue) * 100}%`}
										></span>
									</div>
								</div>
							{/each}
						</div>
					{:else}
						<p class="empty-note">Sem cliques afiliados por página neste período.</p>
					{/if}
				</section>
			</div>
		{/if}
	</main>
</div>

<style>
	.live {
		margin-bottom: 2rem;
		border-radius: 1.5rem;
		background: linear-gradient(145deg, var(--lia-navy), #1b3f94);
		padding: 1.25rem;
		color: #fff;
		box-shadow: 0 12px 32px rgb(13 40 107 / 18%);
	}
	.live-head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1.1rem;
	}
	.live-kicker {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		color: #ffd9bd;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.16em;
		text-transform: uppercase;
	}
	.live-dot {
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 999px;
		background: #4ade80;
		animation: live-pulse 1.8s ease-in-out infinite;
	}
	.live h2 {
		margin-top: 0.25rem;
		font-size: 1.35rem;
		font-weight: 900;
		letter-spacing: -0.02em;
	}
	.live-sub,
	.live-foot,
	.live-updated {
		color: rgb(255 255 255 / 70%);
		font-size: 0.75rem;
	}
	.live-sub {
		margin-top: 0.25rem;
	}
	.live-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
	}
	.live-actions button {
		border: 1px solid rgb(255 255 255 / 35%);
		border-radius: 0.75rem;
		padding: 0.55rem 0.9rem;
		font-size: 0.8rem;
		font-weight: 700;
		transition: background 150ms ease;
	}
	.live-actions button:hover:not(:disabled) {
		background: rgb(255 255 255 / 14%);
	}
	.live-actions button:disabled {
		opacity: 0.6;
	}
	.live-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		gap: 0.75rem;
	}
	.live-card {
		display: flex;
		min-height: 92px;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.4rem;
		border: 1px solid rgb(255 255 255 / 16%);
		border-radius: 1rem;
		background: rgb(255 255 255 / 8%);
		padding: 0.9rem 1rem;
	}
	.live-card span {
		color: rgb(255 255 255 / 75%);
		font-size: 0.75rem;
		font-weight: 700;
	}
	.live-card strong {
		font-size: 1.75rem;
		font-weight: 900;
		letter-spacing: -0.03em;
		line-height: 1;
	}
	.live-card-accent {
		border-color: rgb(244 99 16 / 60%);
		background: rgb(244 99 16 / 22%);
	}
	.live-events {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
		gap: 0.5rem 1.25rem;
		margin-top: 1rem;
	}
	.live-events li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		border-bottom: 1px solid rgb(255 255 255 / 14%);
		padding: 0.45rem 0;
		font-size: 0.82rem;
	}
	.live-events code {
		display: block;
		color: rgb(255 255 255 / 55%);
		font-size: 0.68rem;
	}
	.live-note {
		border-radius: 0.75rem;
		background: rgb(255 255 255 / 10%);
		padding: 0.75rem 1rem;
		font-size: 0.82rem;
	}
	.live-note-error {
		margin-bottom: 0.75rem;
		background: rgb(239 68 68 / 25%);
	}
	.live-foot {
		margin-top: 0.9rem;
	}
	@keyframes live-pulse {
		50% {
			opacity: 0.35;
			transform: scale(0.8);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.live-dot {
			animation: none;
		}
	}
	@media (max-width: 640px) {
		.live {
			padding: 1rem;
		}
	}

	.metric-card {
		display: flex;
		min-height: 150px;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.45rem;
		border: 1px solid var(--lia-line);
		border-radius: 1.25rem;
		background: #fff;
		padding: 1.25rem;
		box-shadow: 0 8px 24px rgb(13 40 107 / 4%);
	}
	.metric-card-accent {
		border-color: rgb(244 99 16 / 24%);
		background: linear-gradient(145deg, #fff 48%, #fff3e9);
	}
	.metric-label {
		color: var(--lia-muted);
		font-size: 0.8rem;
		font-weight: 700;
	}
	.metric-card strong {
		color: var(--lia-navy);
		font-size: 2rem;
		font-weight: 900;
		letter-spacing: -0.04em;
		line-height: 1;
	}
	.metric-card-accent strong {
		color: var(--lia-orange);
	}
	.metric-note {
		color: var(--lia-muted);
		font-size: 0.75rem;
	}
	.panel {
		min-width: 0;
		border: 1px solid var(--lia-line);
		border-radius: 1.5rem;
		background: #fff;
		padding: 1.25rem;
		box-shadow: 0 8px 24px rgb(13 40 107 / 4%);
	}
	.panel-heading {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1.35rem;
	}
	.panel-heading h2 {
		color: var(--lia-navy);
		font-size: 1.05rem;
		font-weight: 850;
		letter-spacing: -0.02em;
	}
	.panel-heading p {
		margin-top: 0.25rem;
		color: var(--lia-muted);
		font-size: 0.78rem;
	}
	.legend-dot {
		display: inline-block;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 999px;
	}
	.chart-wrap {
		display: flex;
		align-items: stretch;
		gap: 0.75rem;
	}
	.chart-y-labels {
		display: flex;
		flex: none;
		flex-direction: column;
		justify-content: space-between;
		padding: 0.2rem 0 1.7rem;
		color: var(--lia-muted);
		font-size: 0.65rem;
		text-align: right;
	}
	.trend-chart {
		display: block;
		width: 100%;
		overflow: visible;
	}
	.grid-line {
		stroke: var(--lia-line);
		stroke-dasharray: 4 5;
		stroke-width: 1;
	}
	.chart-line {
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-width: 3;
		vector-effect: non-scaling-stroke;
	}
	.chart-line-views {
		stroke: var(--lia-navy);
	}
	.chart-line-clicks {
		stroke: var(--lia-orange);
	}
	.chart-label {
		fill: var(--lia-muted);
		font-size: 10px;
	}
	.chart-empty,
	.empty-note {
		padding: 2.5rem 1rem;
		color: var(--lia-muted);
		font-size: 0.85rem;
		text-align: center;
	}
	.table-scroll {
		overflow-x: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		text-align: left;
	}
	th {
		padding: 0.65rem 0.5rem;
		border-bottom: 1px solid var(--lia-line);
		color: var(--lia-muted);
		font-size: 0.68rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
	td {
		padding: 0.8rem 0.5rem;
		border-bottom: 1px solid #f2f0eb;
		color: var(--lia-ink);
		font-size: 0.82rem;
		white-space: nowrap;
	}
	td:first-child {
		max-width: 18rem;
		white-space: normal;
	}
	td strong,
	td small {
		display: block;
	}
	td strong {
		overflow: hidden;
		text-overflow: ellipsis;
	}
	td small {
		margin-top: 0.2rem;
		color: var(--lia-muted);
		font-size: 0.7rem;
	}
	.panel-footnote {
		margin-top: 1rem;
		color: var(--lia-muted);
		font-size: 0.72rem;
	}
	.bar-track {
		height: 0.45rem;
		overflow: hidden;
		border-radius: 999px;
		background: #f1f0ec;
	}
	.bar-fill {
		display: block;
		height: 100%;
		min-width: 0;
		border-radius: inherit;
		transition: width 240ms ease;
	}
	@media (max-width: 640px) {
		.panel {
			padding: 1rem;
		}
		.panel-heading {
			flex-direction: column;
		}
		.metric-card {
			min-height: 130px;
		}
	}
</style>
