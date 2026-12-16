<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve -- Download do CSV e paginação montam a URL com query. */
	import { enhance } from '$app/forms';
	import {
		ChevronDown,
		ChevronUp,
		CircleAlert,
		CircleCheck,
		Download,
		FileSpreadsheet,
		Flame,
		Package,
		Plus,
		Search,
		ShoppingBag,
		Trash2,
		Upload
	} from '@lucide/svelte';
	import AdminHeader from '../../../../lib/components/AdminHeader.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	// Cada ação devolve um formato; estes derivados dão tipo a cada resultado.
	type OfferForm = {
		name: string;
		price: string;
		priceMax: string;
		previousPrice: string;
		url: string;
		image: string;
		isAffiliateLink: boolean;
		discountRate: number | null;
	};
	type ImportReport = {
		totalRows: number;
		inserted: number;
		updated: number;
		unchanged: number;
		invalid: { line: number; reason: string }[];
		featuredCleared: string[];
		preview: boolean;
		backup?: { id: string; createdAt: string; productCount: number };
		partial?: { appliedBatches: number; totalBatches: number };
	};
	const result = <T,>(key: string): T | undefined =>
		form && key in form ? ((form as Record<string, unknown>)[key] as T) : undefined;
	const added = $derived(result<{ name: string }>('added'));
	const edited = $derived(result<{ name: string }>('edited'));
	const removed = $derived(result<string>('removed'));
	const featuredChanged = $derived(result<boolean>('featuredChanged'));
	const priceRefreshed = $derived(
		result<{ name: string; from: number; to: number }>('priceRefreshed')
	);
	const imported = $derived(result<ImportReport>('imported'));
	const shopeeOffers = $derived(result<OfferForm[]>('shopeeOffers'));
	const message = $derived(result<string>('message'));
	let busy = $state(false);
	let csvFileName = $state('');
	const money = (value: number) =>
		new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
	const moneyInput = (value: number | undefined) =>
		value === undefined ? '' : value.toFixed(2).replace('.', ',');
	const input =
		'mt-1.5 w-full rounded-xl border border-lia-line bg-white px-3.5 py-2.5 text-sm text-lia-navy transition outline-none placeholder:text-lia-muted/70 focus:border-lia-orange focus:ring-2 focus:ring-lia-orange/20';
	const card = 'rounded-3xl border border-lia-line bg-white p-5 shadow-sm sm:p-7';
	const button =
		'inline-flex items-center justify-center gap-2 rounded-full bg-lia-navy px-5 py-2.5 text-sm font-bold text-white transition hover:bg-lia-orange disabled:cursor-not-allowed disabled:opacity-60 focus-ring';
	const accentButton =
		'inline-flex items-center justify-center gap-2 rounded-full bg-lia-orange px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 focus-ring';
	const smallButton =
		'inline-flex items-center justify-center gap-1.5 rounded-full border border-lia-line bg-white px-3.5 py-2 text-xs font-bold text-lia-navy transition hover:border-lia-orange/50 hover:text-lia-orange disabled:cursor-not-allowed disabled:opacity-50 focus-ring';
	const fmt = (value: number) => value.toLocaleString('pt-BR');

	// Formulário de cadastro: preenchido à mão ou a partir de uma oferta da Shopee.
	let draft = $state({
		name: '',
		categoryId: '',
		price: '',
		priceMax: '',
		previousPrice: '',
		previousPriceMax: '',
		url: '',
		image: ''
	});
</script>

<svelte:head>
	<title>Produtos | Administração — Achadinhos da Lia</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main class="min-h-screen bg-lia-cream">
	<AdminHeader active="products" />

	<div class="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
		<div>
			<p class="text-xs font-extrabold tracking-[0.18em] text-lia-orange uppercase">Catálogo</p>
			<h1 class="mt-1 text-3xl font-black tracking-tight text-lia-navy sm:text-4xl">Produtos</h1>
			<p class="mt-1.5 text-sm text-lia-muted">
				Tudo do dia a dia se resolve aqui: cadastrar, editar, planilha e top 10.
			</p>
		</div>
		{#if data.state !== 'ready'}
			<p class="rounded-xl bg-amber-50 p-3 text-sm text-amber-900" role="alert">
				{data.state === 'unavailable'
					? 'O banco D1 não está disponível neste ambiente.'
					: 'Não foi possível carregar o catálogo.'}
			</p>
		{:else}
			{#if message}
				<p
					class="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm font-semibold text-red-800"
					role="alert"
				>
					<CircleAlert size={17} class="mt-0.5 shrink-0" aria-hidden="true" /><span>{message}</span>
				</p>
			{:else if added}
				<p
					class="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm font-bold text-emerald-800"
					role="status"
				>
					<CircleCheck size={17} class="mt-0.5 shrink-0" aria-hidden="true" /><span>
						Adicionado: {added.name} — já aparece na vitrine.</span
					>
				</p>
			{:else if edited}
				<p
					class="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm font-bold text-emerald-800"
					role="status"
				>
					<CircleCheck size={17} class="mt-0.5 shrink-0" aria-hidden="true" /><span>
						Salvo: {edited.name}</span
					>
				</p>
			{:else if removed}
				<p
					class="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm font-bold text-emerald-800"
					role="status"
				>
					<CircleCheck size={17} class="mt-0.5 shrink-0" aria-hidden="true" /><span>
						Produto removido do catálogo.</span
					>
				</p>
			{:else if featuredChanged}
				<p
					class="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm font-bold text-emerald-800"
					role="status"
				>
					<CircleCheck size={17} class="mt-0.5 shrink-0" aria-hidden="true" /><span>
						Top 10 atualizado — a home já mostra a nova ordem.</span
					>
				</p>
			{:else if priceRefreshed}
				<p
					class="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm font-bold text-emerald-800"
					role="status"
				>
					<CircleCheck size={17} class="mt-0.5 shrink-0" aria-hidden="true" /><span>
						Preço conferido na Shopee: {priceRefreshed.name} de {money(priceRefreshed.from)} para {money(
							priceRefreshed.to
						)}.</span
					>
				</p>
			{:else if imported}
				{@const r = imported}
				<div
					class="rounded-xl p-3 text-sm {r.partial
						? 'bg-red-50 text-red-900'
						: r.preview
							? 'bg-amber-50 text-amber-900'
							: 'bg-emerald-50 text-emerald-900'}"
					role="status"
				>
					<p class="font-bold">
						{r.preview
							? 'Prévia (nada foi gravado):'
							: r.partial
								? `Importação PARCIAL (${r.partial.appliedBatches} de ${r.partial.totalBatches} lotes gravados):`
								: 'Planilha importada:'}
						{r.inserted} novos, {r.updated} atualizados, {r.unchanged} sem mudança,
						{r.invalid.length} linhas inválidas (de {r.totalRows}).
					</p>
					{#if r.preview}
						<p class="mt-1">Confira os números e clique em “Importar de verdade” para gravar.</p>
					{/if}
					{#if r.backup}
						<p class="mt-1">
							Backup automático de antes da importação ({fmt(r.backup.productCount)} produtos):
							<a
								class="font-bold underline"
								href="/admin/products/backup.csv?id={r.backup.id}"
								download>baixar backup</a
							>
						</p>
					{/if}
					{#if r.featuredCleared.length}
						<p class="mt-1">
							Perderam a posição no top 10 para linhas da planilha: {r.featuredCleared.join(', ')}.
						</p>
					{/if}
					{#if r.invalid.length}
						<ul class="mt-2 list-disc space-y-1 pl-5">
							{#each r.invalid.slice(0, 50) as error (error.line)}
								<li>Linha {error.line}: {error.reason}</li>
							{/each}
						</ul>
						{#if r.invalid.length > 50}<p class="mt-1">
								…e mais {r.invalid.length - 50} linhas.
							</p>{/if}
					{/if}
				</div>
			{/if}

			{#if !data.stats.featuredColumnReady}
				<p class="rounded-xl bg-amber-50 p-3 text-sm text-amber-900" role="alert">
					A migration do top 10 (0015_featured_rank.sql) ainda não foi aplicada neste banco.
					Cadastro, edição e planilha funcionam, mas marcar destaque vai falhar até aplicar —
					comando no README.
				</p>
			{/if}

			<section class={card} aria-label="Estado do catálogo">
				<div class="flex items-center gap-3">
					<span class="grid size-10 place-items-center rounded-2xl bg-lia-navy/5 text-lia-navy">
						<Package size={19} aria-hidden="true" />
					</span>
					<h2 class="text-xl font-black tracking-tight text-lia-navy">Estado do catálogo</h2>
				</div>
				<dl class="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
					<div class="rounded-2xl bg-lia-cream px-4 py-3.5">
						<dt class="text-xs font-bold tracking-wide text-lia-muted uppercase">Produtos</dt>
						<dd class="mt-1 text-2xl font-black tracking-tight text-lia-navy">
							{fmt(data.stats.total)}
						</dd>
					</div>
					<div class="rounded-2xl bg-lia-cream px-4 py-3.5">
						<dt class="text-xs font-bold tracking-wide text-lia-muted uppercase">
							Top 10 marcados
						</dt>
						<dd class="mt-1 text-2xl font-black tracking-tight text-lia-navy">
							{data.stats.featured} <span class="text-base font-bold text-lia-muted">/ 10</span>
						</dd>
					</div>
					<div class="rounded-2xl bg-lia-cream px-4 py-3.5">
						<dt class="text-xs font-bold tracking-wide text-lia-muted uppercase">
							Categorias em uso
						</dt>
						<dd class="mt-1 text-2xl font-black tracking-tight text-lia-navy">
							{fmt(data.stats.categoriesInUse)}
						</dd>
					</div>
					<div class="rounded-2xl bg-lia-cream px-4 py-3.5">
						<dt class="text-xs font-bold tracking-wide text-lia-muted uppercase">
							Última alteração
						</dt>
						<dd class="mt-1.5 text-sm font-bold text-lia-navy">
							{data.stats.lastUpdatedAt
								? new Date(data.stats.lastUpdatedAt).toLocaleString('pt-BR')
								: '—'}
						</dd>
					</div>
				</dl>
				{#if data.stats.withoutCategoryId > 0}
					<p class="mt-4 flex items-start gap-2 text-sm text-lia-muted">
						<CircleAlert size={16} class="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
						<span>
							{fmt(data.stats.withoutCategoryId)} produto(s) antigos ainda sem categoria vinculada: eles
							aparecem na vitrine pelo nome da categoria e ganham o vínculo ao editar ou importar a planilha.
						</span>
					</p>
				{/if}
			</section>

			<section class={card} aria-label="Planilha de produtos">
				<div class="flex items-center gap-3">
					<span class="grid size-10 place-items-center rounded-2xl bg-lia-navy/5 text-lia-navy">
						<FileSpreadsheet size={19} aria-hidden="true" />
					</span>
					<h2 class="text-xl font-black tracking-tight text-lia-navy">Planilha de produtos</h2>
				</div>
				<p class="mt-3 max-w-3xl text-sm leading-6 text-lia-muted">
					Baixe todos os produtos, edite no Excel (preços, nomes, linhas novas, top 10 na coluna
					<code>destaque_top10</code>) e envie de volta. Linha com id atualiza, sem id cria novo, e
					produto fora da planilha nunca é apagado. Use “Conferir antes” para ver a prévia sem
					gravar; ao importar, um backup automático do catálogo inteiro é guardado antes.
				</p>
				<div class="mt-5 flex flex-wrap items-stretch gap-3">
					<a href="/admin/products/export.csv" class={button} download>
						<Download size={16} aria-hidden="true" />
						Baixar planilha completa
					</a>
					<form
						method="POST"
						action="?/importCsv"
						enctype="multipart/form-data"
						class="flex flex-wrap items-stretch gap-3"
						use:enhance={() => {
							busy = true;
							return async ({ update }) => {
								// Sem reset: o arquivo continua escolhido para importar depois da prévia.
								await update({ reset: false });
								busy = false;
							};
						}}
					>
						<label
							class="flex cursor-pointer items-center gap-2.5 rounded-full border border-dashed border-lia-navy/30 bg-lia-cream px-5 py-2.5 text-sm font-bold text-lia-navy transition focus-within:ring-2 focus-within:ring-lia-orange/30 hover:border-lia-orange hover:text-lia-orange"
						>
							<Upload size={16} aria-hidden="true" />
							<span class="max-w-56 truncate">
								{csvFileName || 'Escolher planilha editada (.csv)'}
							</span>
							<input
								name="file"
								type="file"
								accept=".csv,text/csv"
								required
								class="sr-only"
								onchange={(event) => (csvFileName = event.currentTarget.files?.[0]?.name ?? '')}
							/>
						</label>
						<button disabled={busy || !csvFileName} class={button} formaction="?/previewCsv">
							{busy ? 'Conferindo…' : 'Conferir antes (prévia)'}
						</button>
						<button disabled={busy || !csvFileName} class={accentButton}>
							{busy ? 'Importando…' : 'Importar de verdade'}
						</button>
					</form>
				</div>
			</section>

			<section class={card} aria-label="Top 10 mais quentes do dia">
				<div class="flex items-center gap-3">
					<span
						class="grid size-10 place-items-center rounded-2xl bg-lia-orange/10 text-lia-orange"
					>
						<Flame size={19} aria-hidden="true" />
					</span>
					<h2 class="text-xl font-black tracking-tight text-lia-navy">
						Top 10 mais quentes do dia
					</h2>
				</div>
				<p class="mt-3 max-w-3xl text-sm leading-6 text-lia-muted">
					Estes aparecem como destaque na home, nesta ordem. Marque até 10 na lista de produtos
					abaixo; se houver menos, a home completa com os mais recentes.
				</p>
				{#if data.featured.length === 0}
					<div
						class="mt-5 rounded-2xl border border-dashed border-lia-line bg-lia-cream px-5 py-6 text-center"
					>
						<Flame size={22} class="mx-auto text-lia-orange" aria-hidden="true" />
						<p class="mt-2 text-sm font-bold text-lia-navy">Nenhum destaque marcado ainda</p>
						<p class="mx-auto mt-1 max-w-md text-sm text-lia-muted">
							Enquanto isso, a home mostra os produtos mais recentes. Use “Marcar top 10” em
							qualquer produto da lista abaixo.
						</p>
					</div>
				{:else}
					<ol class="mt-4 divide-y divide-lia-line">
						{#each data.featured as item, index (item.id)}
							<li class="flex items-center gap-3 py-3">
								<span
									class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lia-orange text-sm font-black text-white"
									>{index + 1}</span
								>
								<img
									src={item.image}
									alt=""
									loading="lazy"
									class="h-12 w-12 rounded-lg object-cover"
								/>
								<div class="min-w-0 flex-1">
									<p class="truncate text-sm font-bold text-lia-navy">{item.name}</p>
									<p class="text-xs text-lia-muted">
										{item.categoryPathLabel} · {money(item.price)}
									</p>
								</div>
								<form method="POST" action="?/featuredMove" use:enhance>
									<input type="hidden" name="id" value={item.id} />
									<input type="hidden" name="direction" value="up" />
									<button disabled={index === 0} class={smallButton} aria-label="Subir no top 10"
										><ChevronUp size={15} aria-hidden="true" /></button
									>
								</form>
								<form method="POST" action="?/featuredMove" use:enhance>
									<input type="hidden" name="id" value={item.id} />
									<input type="hidden" name="direction" value="down" />
									<button
										disabled={index === data.featured.length - 1}
										class={smallButton}
										aria-label="Descer no top 10"
										><ChevronDown size={15} aria-hidden="true" /></button
									>
								</form>
								<form method="POST" action="?/featuredRemove" use:enhance>
									<input type="hidden" name="id" value={item.id} />
									<button class={smallButton}>Tirar</button>
								</form>
							</li>
						{/each}
					</ol>
				{/if}
			</section>

			<section class={card} aria-label="Buscar na Shopee">
				<div class="flex items-center gap-3">
					<span
						class="grid size-10 place-items-center rounded-2xl bg-lia-orange/10 text-lia-orange"
					>
						<ShoppingBag size={19} aria-hidden="true" />
					</span>
					<h2 class="text-xl font-black tracking-tight text-lia-navy">Buscar na Shopee</h2>
				</div>
				{#if data.shopeeConfigured}
					<p class="mt-3 max-w-3xl text-sm leading-6 text-lia-muted">
						Cole o link de um produto (completo ou o curto de afiliado) ou digite uma palavra-chave.
						Escolha o resultado para preencher o cadastro abaixo — aí é só conferir a categoria e
						salvar.
					</p>
					<form
						method="POST"
						action="?/shopeeSearch"
						class="mt-4 flex flex-wrap items-end gap-2"
						use:enhance={() => {
							busy = true;
							return async ({ update }) => {
								await update();
								busy = false;
							};
						}}
					>
						<label class="min-w-64 flex-1 text-sm font-bold text-lia-navy">
							Link do produto ou palavra-chave
							<input
								name="query"
								required
								placeholder="https://s.shopee.com.br/abc123 ou fone bluetooth"
								class={input}
							/>
						</label>
						<button disabled={busy} class={button}>{busy ? 'Buscando…' : 'Buscar'}</button>
					</form>
					{#if shopeeOffers}
						{#if shopeeOffers.length === 0}
							<p class="mt-3 text-sm text-lia-muted">Nenhuma oferta encontrada.</p>
						{:else}
							<ul class="mt-4 divide-y divide-lia-line">
								{#each shopeeOffers as offer (offer.url)}
									<li class="flex items-center gap-3 py-3">
										<img
											src={offer.image}
											alt=""
											loading="lazy"
											class="h-12 w-12 rounded-lg object-cover"
										/>
										<div class="min-w-0 flex-1">
											<p class="truncate text-sm font-bold text-lia-navy">{offer.name}</p>
											<p class="text-xs text-lia-muted">
												R$ {offer.price} · {offer.isAffiliateLink
													? 'link de afiliado pronto'
													: 'link comum, sem comissão — confira antes de salvar'}{offer.discountRate
													? ` · API indica ${offer.discountRate}% de desconto (preço anterior não preenchido)`
													: ''}
											</p>
										</div>
										<button
											type="button"
											class={smallButton}
											onclick={() => {
												draft = { ...draft, ...offer };
												document.getElementById('cadastro')?.scrollIntoView({ behavior: 'smooth' });
											}}>Usar no cadastro</button
										>
									</li>
								{/each}
							</ul>
						{/if}
					{/if}
				{:else}
					<p class="mt-3 max-w-3xl text-sm leading-6 text-lia-muted">
						A busca automática está desligada porque faltam as credenciais da API de afiliados da
						Shopee neste Worker. O cadastro manual e a planilha funcionam normalmente.
					</p>
					<ol class="mt-4 list-decimal space-y-1.5 pl-5 text-sm leading-6 text-lia-muted">
						<li>
							Pegue o <strong>App ID</strong> e o <strong>App Secret</strong> no painel de afiliados da
							Shopee.
						</li>
						<li>
							Grave os dois como secrets do Worker <code>achadinholia</code>:
							<code>SHOPEE_APP_ID</code> e <code>SHOPEE_APP_SECRET</code> (comandos em
							<code>docs/deploy.md</code>).
						</li>
						<li>Recarregue esta página: a busca e o “Conferir preço” aparecem sozinhos.</li>
					</ol>
				{/if}
			</section>

			<form
				id="cadastro"
				method="POST"
				action="?/add"
				class={card}
				use:enhance={() => {
					busy = true;
					return async ({ update, result }) => {
						await update({ reset: result.type === 'success' });
						if (result.type === 'success')
							draft = {
								name: '',
								categoryId: '',
								price: '',
								priceMax: '',
								previousPrice: '',
								previousPriceMax: '',
								url: '',
								image: ''
							};
						busy = false;
					};
				}}
			>
				<div class="flex items-center gap-3">
					<span class="grid size-10 place-items-center rounded-2xl bg-lia-navy/5 text-lia-navy">
						<Plus size={19} aria-hidden="true" />
					</span>
					<h2 class="text-xl font-black tracking-tight text-lia-navy">Adicionar produto</h2>
				</div>
				<p class="mt-3 max-w-3xl text-sm leading-6 text-lia-muted">
					Entra direto no banco e aparece na vitrine na hora, em qualquer loja (Shopee, Mercado
					Livre ou outra). Só precisa de link e imagem https.
				</p>
				<div class="mt-4 grid gap-4 sm:grid-cols-2">
					<label class="text-sm font-bold text-lia-navy sm:col-span-2"
						>Nome
						<input
							name="name"
							required
							minlength="2"
							maxlength="200"
							bind:value={draft.name}
							class={input}
						/></label
					>
					<label class="text-sm font-bold text-lia-navy"
						>Categoria
						<select name="categoryId" required bind:value={draft.categoryId} class={input}>
							<option value="">Selecione…</option>
							{#each data.categories as category (category.id)}
								<option value={category.id}>{category.label}</option>
							{/each}
						</select></label
					>
					<label class="text-sm font-bold text-lia-navy"
						>Preço (R$)
						<input
							name="price"
							required
							inputmode="decimal"
							placeholder="49,90"
							bind:value={draft.price}
							class={input}
						/></label
					>
					<label class="text-sm font-bold text-lia-navy"
						>Preço máximo (opcional, faixa)
						<input
							name="priceMax"
							inputmode="decimal"
							bind:value={draft.priceMax}
							class={input}
						/></label
					>
					<label class="text-sm font-bold text-lia-navy"
						>Preço anterior (opcional)
						<input
							name="previousPrice"
							inputmode="decimal"
							bind:value={draft.previousPrice}
							class={input}
						/></label
					>
					<label class="text-sm font-bold text-lia-navy"
						>Preço anterior máximo (opcional)
						<input
							name="previousPriceMax"
							inputmode="decimal"
							bind:value={draft.previousPriceMax}
							class={input}
						/></label
					>
					<label class="text-sm font-bold text-lia-navy sm:col-span-2"
						>Link de afiliado
						<input
							name="url"
							type="url"
							required
							placeholder="https://shopee.com.br/..."
							bind:value={draft.url}
							class={input}
						/></label
					>
					<label class="text-sm font-bold text-lia-navy sm:col-span-2"
						>URL da imagem
						<input
							name="image"
							type="url"
							required
							placeholder="https://..."
							bind:value={draft.image}
							class={input}
						/></label
					>
				</div>
				<button disabled={busy} class="mt-5 {accentButton} px-6 py-3">
					<Plus size={16} aria-hidden="true" />
					{busy ? 'Salvando…' : 'Adicionar ao catálogo'}
				</button>
			</form>

			<section class={card} aria-label="Produtos no catálogo">
				<div class="flex flex-wrap items-center justify-between gap-3">
					<div class="flex items-center gap-3">
						<span class="grid size-10 place-items-center rounded-2xl bg-lia-navy/5 text-lia-navy">
							<Package size={19} aria-hidden="true" />
						</span>
						<h2 class="text-xl font-black tracking-tight text-lia-navy">
							Produtos no catálogo
							<span class="text-base font-bold text-lia-muted">({fmt(data.list.total)})</span>
						</h2>
					</div>
				</div>
				<form method="GET" class="mt-4 flex gap-2">
					<label class="relative flex-1">
						<Search
							size={16}
							class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-lia-muted"
							aria-hidden="true"
						/>
						<input
							name="q"
							value={data.q}
							placeholder="Buscar por nome, categoria, id ou link"
							class="w-full rounded-full border border-lia-line bg-white py-2.5 pr-4 pl-10 text-sm text-lia-navy transition outline-none placeholder:text-lia-muted/70 focus:border-lia-orange focus:ring-2 focus:ring-lia-orange/20"
						/>
					</label>
					<select
						name="filtro"
						value={data.filtro}
						aria-label="Filtrar produtos"
						class="rounded-full border border-lia-line bg-white px-3 py-2.5 text-sm font-bold text-lia-navy outline-none focus:border-lia-orange"
					>
						<option value="todos">Todos</option>
						<option value="top10">Top 10</option>
						<option value="ocultos">Fora da vitrine</option>
						<option value="shopee">Shopee</option>
						<option value="mercado-livre">Mercado Livre</option>
						<option value="outra">Outras lojas</option>
					</select>
					<button class={button}>Buscar</button>
				</form>
				<ul class="mt-4 divide-y divide-lia-line">
					{#each data.list.items as item (item.id)}
						<li class="py-3">
							<div class="flex flex-wrap items-center gap-3">
								<img
									src={item.image}
									alt=""
									loading="lazy"
									class="h-12 w-12 rounded-lg object-cover"
								/>
								<div class="min-w-0 flex-1">
									<p class="truncate text-sm font-bold text-lia-navy">
										{item.name}
										{#if item.featuredRank !== undefined}
											<span
												class="ml-1 rounded-full bg-lia-orange px-2 py-0.5 text-[11px] font-black text-white"
												>Top {item.featuredRank}</span
											>
										{/if}
										{#if item.hiddenFromShowcase}
											<span
												class="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-black text-amber-900"
												>Fora da vitrine: categoria inválida</span
											>
										{/if}
									</p>
									<p class="text-xs text-lia-muted">
										{item.categoryPathLabel} · {money(item.price)} · {item.id}
									</p>
								</div>
								{#if item.featuredRank === undefined}
									<form method="POST" action="?/featuredAdd" use:enhance>
										<input type="hidden" name="id" value={item.id} />
										<button class={smallButton}>Marcar top 10</button>
									</form>
								{/if}
								{#if data.shopeeConfigured}
									<form method="POST" action="?/shopeeRefreshPrice" use:enhance>
										<input type="hidden" name="id" value={item.id} />
										<button class={smallButton}>Conferir preço Shopee</button>
									</form>
								{/if}
								<form
									method="POST"
									action={`?/remove&q=${encodeURIComponent(data.q)}&page=${data.list.page}`}
									use:enhance={({ cancel }) => {
										if (!confirm(`Remover "${item.name}" do catálogo?`)) cancel();
										return async ({ update }) => update();
									}}
								>
									<input type="hidden" name="id" value={item.id} />
									<input type="hidden" name="confirm" value="yes" />
									<button
										class="inline-flex items-center justify-center gap-1.5 rounded-full border border-red-200 bg-white px-3.5 py-2 text-xs font-bold text-red-700 focus-ring transition hover:bg-red-50"
									>
										<Trash2 size={14} aria-hidden="true" />
										Remover
									</button>
								</form>
							</div>
							<details class="mt-2">
								<summary
									class="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-xs font-bold text-lia-orange transition hover:bg-lia-orange/10"
									>Editar produto</summary
								>
								<form
									method="POST"
									action={`?/edit&q=${encodeURIComponent(data.q)}&page=${data.list.page}`}
									class="mt-3 grid gap-3 rounded-2xl bg-lia-cream p-4 sm:grid-cols-2"
									use:enhance
								>
									<input type="hidden" name="id" value={item.id} />
									<label class="text-sm font-bold text-lia-navy sm:col-span-2"
										>Nome
										<input
											name="name"
											required
											minlength="2"
											maxlength="200"
											value={item.name}
											class={input}
										/></label
									>
									<label class="text-sm font-bold text-lia-navy"
										>Categoria
										<select name="categoryId" required class={input}>
											{#each data.categories as category (category.id)}
												<option value={category.id} selected={category.id === item.categoryId}
													>{category.label}</option
												>
											{/each}
										</select></label
									>
									<label class="text-sm font-bold text-lia-navy"
										>Preço (R$)
										<input
											name="price"
											required
											inputmode="decimal"
											value={moneyInput(item.price)}
											class={input}
										/></label
									>
									<label class="text-sm font-bold text-lia-navy"
										>Preço máximo (opcional)
										<input
											name="priceMax"
											inputmode="decimal"
											value={moneyInput(item.priceMax)}
											class={input}
										/></label
									>
									<label class="text-sm font-bold text-lia-navy"
										>Preço anterior (opcional)
										<input
											name="previousPrice"
											inputmode="decimal"
											value={moneyInput(item.previousPrice)}
											class={input}
										/></label
									>
									<label class="text-sm font-bold text-lia-navy"
										>Preço anterior máximo (opcional)
										<input
											name="previousPriceMax"
											inputmode="decimal"
											value={moneyInput(item.previousPriceMax)}
											class={input}
										/></label
									>
									<label class="text-sm font-bold text-lia-navy sm:col-span-2"
										>Link de afiliado
										<input name="url" type="url" required value={item.url} class={input} /></label
									>
									<label class="text-sm font-bold text-lia-navy sm:col-span-2"
										>URL da imagem
										<input
											name="image"
											type="url"
											required
											value={item.image}
											class={input}
										/></label
									>
									<div class="sm:col-span-2">
										<button class={button}>Salvar edição</button>
									</div>
								</form>
							</details>
						</li>
					{:else}
						<li class="py-8 text-center">
							<Search size={22} class="mx-auto text-lia-muted" aria-hidden="true" />
							<p class="mt-2 text-sm font-bold text-lia-navy">Nenhum produto encontrado</p>
							<p class="mt-1 text-sm text-lia-muted">Tente outro termo de busca.</p>
						</li>
					{/each}
				</ul>
				{#if data.list.pages > 1}
					<nav class="mt-4 flex items-center justify-between text-sm font-bold">
						{#if data.list.page > 1}
							<a
								class="text-lia-orange"
								href={`?q=${encodeURIComponent(data.q)}&page=${data.list.page - 1}`}>← Anterior</a
							>
						{:else}<span></span>{/if}
						<span class="text-lia-muted">{data.list.page} / {data.list.pages}</span>
						{#if data.list.page < data.list.pages}
							<a
								class="text-lia-orange"
								href={`?q=${encodeURIComponent(data.q)}&page=${data.list.page + 1}`}>Próxima →</a
							>
						{:else}<span></span>{/if}
					</nav>
				{/if}
			</section>
		{/if}
	</div>
</main>
