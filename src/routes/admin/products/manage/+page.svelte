<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve -- Download do CSV e paginação montam a URL com query. */
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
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
	};
	type ImportReport = {
		totalRows: number;
		inserted: number;
		updated: number;
		unchanged: number;
		invalid: { line: number; reason: string }[];
		featuredCleared: string[];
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
	const money = (value: number) =>
		new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
	const moneyInput = (value: number | undefined) =>
		value === undefined ? '' : value.toFixed(2).replace('.', ',');
	const input =
		'mt-1 w-full rounded-xl border border-lia-line bg-white px-3 py-2 text-sm text-lia-navy';
	const card = 'rounded-3xl border border-lia-line bg-white p-5 shadow-sm sm:p-7';
	const button =
		'rounded-xl bg-lia-navy px-4 py-2 text-sm font-bold text-white transition hover:bg-lia-orange disabled:opacity-60';
	const smallButton =
		'rounded-lg border border-lia-line px-3 py-2 text-xs font-bold text-lia-navy hover:bg-lia-cream disabled:opacity-60';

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
	<header class="border-b border-lia-line bg-white">
		<div
			class="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8"
		>
			<div>
				<a href={resolve('/admin')} class="text-sm font-bold text-lia-orange hover:underline"
					>← Painel admin</a
				>
				<h1 class="mt-1 text-2xl font-black text-lia-navy">Produtos</h1>
				<p class="text-sm text-lia-muted">
					Tudo do dia a dia se resolve aqui: cadastrar, editar, planilha e top 10.
				</p>
			</div>
			<form method="POST" action="/admin/logout">
				<button class="rounded-xl bg-lia-navy px-4 py-2 text-sm font-bold text-white">Sair</button>
			</form>
		</div>
	</header>

	<div class="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
		{#if data.state !== 'ready'}
			<p class="rounded-xl bg-amber-50 p-3 text-sm text-amber-900" role="alert">
				{data.state === 'unavailable'
					? 'O banco D1 não está disponível neste ambiente.'
					: 'Não foi possível carregar o catálogo.'}
			</p>
		{:else}
			{#if message}
				<p class="rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{message}</p>
			{:else if added}
				<p class="rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-800" role="status">
					Adicionado: {added.name} — já aparece na vitrine.
				</p>
			{:else if edited}
				<p class="rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-800" role="status">
					Salvo: {edited.name}
				</p>
			{:else if removed}
				<p class="rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-800" role="status">
					Produto removido do catálogo.
				</p>
			{:else if featuredChanged}
				<p class="rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-800" role="status">
					Top 10 atualizado — a home já mostra a nova ordem.
				</p>
			{:else if priceRefreshed}
				<p class="rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-800" role="status">
					Preço conferido na Shopee: {priceRefreshed.name} de {money(priceRefreshed.from)} para {money(
						priceRefreshed.to
					)}.
				</p>
			{:else if imported}
				{@const r = imported}
				<div class="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900" role="status">
					<p class="font-bold">
						Planilha importada: {r.inserted} novos, {r.updated} atualizados, {r.unchanged} sem mudança,
						{r.invalid.length} linhas inválidas (de {r.totalRows}).
					</p>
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
				<h2 class="text-xl font-black text-lia-navy">Estado do catálogo</h2>
				<dl class="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
					<div>
						<dt class="text-lia-muted">Produtos</dt>
						<dd class="text-2xl font-black text-lia-navy">{data.stats.total}</dd>
					</div>
					<div>
						<dt class="text-lia-muted">Top 10 marcados</dt>
						<dd class="text-2xl font-black text-lia-navy">{data.stats.featured} / 10</dd>
					</div>
					<div>
						<dt class="text-lia-muted">Categorias em uso</dt>
						<dd class="text-2xl font-black text-lia-navy">{data.stats.categoriesInUse}</dd>
					</div>
					<div>
						<dt class="text-lia-muted">Última alteração</dt>
						<dd class="font-bold text-lia-navy">
							{data.stats.lastUpdatedAt
								? new Date(data.stats.lastUpdatedAt).toLocaleString('pt-BR')
								: '—'}
						</dd>
					</div>
				</dl>
				{#if data.stats.withoutCategoryId > 0}
					<p class="mt-3 text-sm text-lia-muted">
						{data.stats.withoutCategoryId} produto(s) antigos sem categoria_id: eles aparecem na vitrine
						pelo nome da categoria. Ao editar ou importar a planilha, ganham o id.
					</p>
				{/if}
			</section>

			<section class={card} aria-label="Planilha de produtos">
				<h2 class="text-xl font-black text-lia-navy">Planilha (CSV)</h2>
				<p class="mt-1 text-sm text-lia-muted">
					Baixe todos os produtos, edite no Excel (mudar preços, adicionar linhas, marcar o top 10
					na coluna destaque_top10) e suba de volta. Linha com id atualiza, sem id cria novo, e
					produto que não está na planilha nunca é apagado.
				</p>
				<div class="mt-4 flex flex-wrap items-end gap-3">
					<a href="/admin/products/export.csv" class={button} download>Baixar planilha completa</a>
					<form
						method="POST"
						action="?/importCsv"
						enctype="multipart/form-data"
						class="flex flex-wrap items-end gap-2"
						use:enhance={() => {
							busy = true;
							return async ({ update }) => {
								await update();
								busy = false;
							};
						}}
					>
						<label class="text-sm font-bold text-lia-navy">
							Enviar planilha editada
							<input name="file" type="file" accept=".csv,text/csv" required class={input} />
						</label>
						<button disabled={busy} class={button}>{busy ? 'Importando…' : 'Importar'}</button>
					</form>
				</div>
			</section>

			<section class={card} aria-label="Top 10 mais quentes do dia">
				<h2 class="text-xl font-black text-lia-navy">Top 10 mais quentes do dia</h2>
				<p class="mt-1 text-sm text-lia-muted">
					Estes aparecem como destaque na home, nesta ordem. Marque até 10 na lista de produtos
					abaixo; se houver menos, a home completa com os mais recentes.
				</p>
				{#if data.featured.length === 0}
					<p class="mt-4 text-sm text-lia-muted">
						Nenhum marcado ainda — a home está mostrando os mais recentes.
					</p>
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
									<button disabled={index === 0} class={smallButton} aria-label="Subir">↑</button>
								</form>
								<form method="POST" action="?/featuredMove" use:enhance>
									<input type="hidden" name="id" value={item.id} />
									<input type="hidden" name="direction" value="down" />
									<button
										disabled={index === data.featured.length - 1}
										class={smallButton}
										aria-label="Descer">↓</button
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
				<h2 class="text-xl font-black text-lia-navy">Buscar na Shopee</h2>
				{#if data.shopeeConfigured}
					<p class="mt-1 text-sm text-lia-muted">
						Cole o link completo de um produto ou digite uma palavra-chave. Escolha o resultado para
						preencher o cadastro abaixo — aí é só conferir a categoria e salvar.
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
								placeholder="https://shopee.com.br/produto-i.123.456 ou fone bluetooth"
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
											<p class="text-xs text-lia-muted">{offer.price} · link de afiliado pronto</p>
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
					<p class="mt-1 text-sm text-lia-muted">
						Credenciais da Shopee ainda não configuradas neste ambiente (secrets SHOPEE_APP_ID e
						SHOPEE_APP_SECRET). O cadastro manual e a planilha funcionam normalmente.
					</p>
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
				<h2 class="text-xl font-black text-lia-navy">Adicionar produto</h2>
				<p class="mt-1 text-sm text-lia-muted">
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
				<button disabled={busy} class="mt-5 {button} px-5 py-3"
					>{busy ? 'Salvando…' : 'Adicionar ao catálogo'}</button
				>
			</form>

			<section class={card} aria-label="Produtos no catálogo">
				<h2 class="text-xl font-black text-lia-navy">Produtos no catálogo ({data.list.total})</h2>
				<form method="GET" class="mt-3 flex gap-2">
					<input
						name="q"
						value={data.q}
						placeholder="Buscar por nome, categoria ou id"
						class="w-full rounded-xl border border-lia-line px-3 py-2 text-sm"
					/>
					<button class={button}>Buscar</button>
				</form>
				<ul class="mt-4 divide-y divide-lia-line">
					{#each data.list.items as item (item.id)}
						<li class="py-3">
							<div class="flex items-center gap-3">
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
										class="rounded-lg border border-red-300 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50"
										>Remover</button
									>
								</form>
							</div>
							<details class="mt-2">
								<summary class="cursor-pointer text-xs font-bold text-lia-orange">Editar</summary>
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
						<li class="py-4 text-sm text-lia-muted">Nenhum produto encontrado.</li>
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
