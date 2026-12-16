<script lang="ts">
	import { resolve } from '$app/paths';
	import { ExternalLink, LayoutDashboard, LogOut, Package } from '@lucide/svelte';

	let { active }: { active: 'dashboard' | 'products' } = $props();

	const tabs = [
		{ id: 'dashboard', label: 'Visão geral', href: '/admin', icon: LayoutDashboard },
		{ id: 'products', label: 'Produtos', href: '/admin/products/manage', icon: Package }
	] as const;
</script>

<header class="sticky top-0 z-40 border-b border-lia-line bg-white/92 backdrop-blur-md">
	<div
		class="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 sm:px-6 lg:px-8"
	>
		<a
			href={resolve('/admin')}
			class="group flex min-w-0 items-center gap-3 rounded-xl focus-ring"
			aria-label="Achadinhos da Lia — painel administrativo"
		>
			<img
				src="/lia-admin.webp"
				alt=""
				width="192"
				height="192"
				class="size-11 shrink-0 rounded-full object-cover ring-2 ring-lia-orange/25 transition group-hover:ring-lia-orange/50"
			/>
			<span class="min-w-0 leading-tight">
				<strong class="block truncate text-[15px] font-black tracking-tight text-lia-navy">
					Achadinhos da <span class="text-lia-orange">Lia</span>
				</strong>
				<span class="block text-xs font-medium text-lia-muted">Painel administrativo</span>
			</span>
		</a>

		<nav
			class="order-3 flex w-full items-center gap-1 rounded-full border border-lia-line bg-lia-cream p-1 sm:order-none sm:ml-2 sm:w-auto"
			aria-label="Seções do painel"
		>
			{#each tabs as tab (tab.id)}
				{@const Icon = tab.icon}
				<a
					href={resolve(tab.href)}
					aria-current={active === tab.id ? 'page' : undefined}
					class="flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-bold whitespace-nowrap focus-ring transition sm:flex-none {active ===
					tab.id
						? 'bg-lia-navy text-white shadow-sm'
						: 'text-lia-muted hover:bg-white hover:text-lia-navy'}"
				>
					<Icon size={16} strokeWidth={2.4} aria-hidden="true" />
					{tab.label}
				</a>
			{/each}
		</nav>

		<div class="ml-auto flex items-center gap-1.5">
			<a
				href={resolve('/')}
				class="hidden items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-lia-muted focus-ring transition hover:bg-lia-cream hover:text-lia-navy md:flex"
			>
				Ver loja
				<ExternalLink size={14} aria-hidden="true" />
			</a>
			<form method="POST" action="/admin/logout">
				<button
					type="submit"
					class="flex items-center gap-1.5 rounded-full border border-lia-line bg-white px-3.5 py-2 text-sm font-bold text-lia-navy focus-ring transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
				>
					<LogOut size={15} aria-hidden="true" />
					Sair
				</button>
			</form>
		</div>
	</div>
</header>
