<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let busy = $state(false);
	const money = (value: number) =>
		new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
	const input =
		'mt-1 w-full rounded-xl border border-lia-line bg-white px-3 py-2 text-sm text-lia-navy';
</script>

<svelte:head>
	<title>Catálogo admins | Administração — Achadinhos da Lia</title>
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
				<h1 class="mt-1 text-2xl font-black text-lia-navy">Catálogo admins</h1>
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
			{#if form && 'added' in form && form.added}
				<p class="rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-800" role="status">
					Adicionado: {(form.added as { name: string }).name}
				</p>
			{:else if form && 'removed' in form && form.removed}
				<p class="rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-800" role="status">
					Produto removido do catálogo.
				</p>
			{:else if form && 'imported' in form && form.imported}
				{@const r = form.imported as { inserted: number; ignored: number; failed: number; invalid: number }}
				<p class="rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-800" role="status">
					Planilha incorporada: {r.inserted} novos, {r.ignored} ignorados (id já existente), {r.invalid}
					linhas inválidas, {r.failed} falhas.
				</p>
			{:else if form && 'message' in form && form.message}
				<p class="rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{form.message}</p>
			{/if}

			<form
				method="POST"
				action="?/add"
				class="rounded-3xl border border-lia-line bg-white p-5 shadow-sm sm:p-7"
				use:enhance={() => {
					busy = true;
					return async ({ update, result }) => {
						await update({ reset: result.type === 'success' });
						busy = false;
					};
				}}
			>
				<h2 class="text-xl font-black text-lia-navy">Adicionar produto</h2>
				<p class="mt-1 text-sm text-lia-muted">
					Entra direto no banco e aparece no site na hora. Use um link https válido do Mercado Livre
					e uma imagem https.
				</p>
				<div class="mt-4 grid gap-4 sm:grid-cols-2">
					<label class="text-sm font-bold text-lia-navy sm:col-span-2"
						>Nome
						<input name="name" required minlength="2" maxlength="200" class={input} /></label
					>
					<label class="text-sm font-bold text-lia-navy"
						>Categoria
						<select name="category" required class={input}>
							<option value="">Selecione…</option>
							{#each data.categories as category (category)}<option value={category}
									>{category}</option
								>{/each}
						</select></label
					>
					<label class="text-sm font-bold text-lia-navy"
						>Preço (R$)
						<input name="price" required inputmode="decimal" placeholder="49,90" class={input} /></label
					>
					<label class="text-sm font-bold text-lia-navy"
						>Preço máximo (opcional, faixa)
						<input name="priceMax" inputmode="decimal" class={input} /></label
					>
					<label class="text-sm font-bold text-lia-navy"
						>Preço anterior (opcional)
						<input name="previousPrice" inputmode="decimal" class={input} /></label
					>
					<label class="text-sm font-bold text-lia-navy sm:col-span-2"
						>Link de afiliado
						<input
							name="url"
							type="url"
							required
							placeholder="https://mercadolivre.com.br/..."
							class={input}
						/></label
					>
					<label class="text-sm font-bold text-lia-navy sm:col-span-2"
						>URL da imagem
						<input name="image" type="url" required placeholder="https://..." class={input} /></label
					>
				</div>
				<button
					disabled={busy}
					class="mt-5 rounded-xl bg-lia-navy px-5 py-3 text-sm font-bold text-white transition hover:bg-lia-orange disabled:opacity-60"
					>{busy ? 'Salvando…' : 'Adicionar ao catálogo'}</button
				>
			</form>


			<section class="rounded-3xl border border-lia-line bg-white p-5 shadow-sm sm:p-7">
				<h2 class="text-xl font-black text-lia-navy">Produtos no catálogo ({data.list.total})</h2>
				<form method="GET" class="mt-3 flex gap-2">
					<input
						name="q"
						value={data.q}
						placeholder="Buscar por nome ou id"
						class="w-full rounded-xl border border-lia-line px-3 py-2 text-sm"
					/>
					<button class="rounded-xl bg-lia-navy px-4 py-2 text-sm font-bold text-white">Buscar</button>
				</form>
				<ul class="mt-4 divide-y divide-lia-line">
					{#each data.list.items as item (item.id)}
						<li class="flex items-center gap-3 py-3">
							<img src={item.image} alt="" loading="lazy" class="h-12 w-12 rounded-lg object-cover" />
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm font-bold text-lia-navy">{item.name}</p>
								<p class="text-xs text-lia-muted">
									{item.category} · {money(item.price)} · {item.id}
								</p>
							</div>
							<form
								method="POST"
								action={`?/remove&q=${encodeURIComponent(data.q)}&page=${data.list.page}`}
								class="flex items-center gap-2"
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
