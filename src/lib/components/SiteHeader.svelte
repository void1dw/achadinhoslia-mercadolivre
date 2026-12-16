<script lang="ts">
	import { resolve } from '$app/paths';
	import { Heart } from '@lucide/svelte';
	import SocialLinks from './SocialLinks.svelte';

	let {
		achadinhos,
		catalog,
		favoriteCount,
		onshowfavorites,
		showFavorites = true
	}: {
		/** Produtos classificados como Achadinho (destaque principal). */
		achadinhos: number;
		/** Total do Catálogo Completo (informação complementar). */
		catalog: number;
		favoriteCount: number;
		onshowfavorites: () => void;
		/** O catálogo não tem favoritos, então esconde o atalho. */
		showFavorites?: boolean;
	} = $props();

	const format = (value: number) => value.toLocaleString('pt-BR');
</script>

<header id="top" class="site-header border-b border-lia-line bg-lia-cream/90 backdrop-blur">
	<div class="header-inner mx-auto grid min-h-[4.5rem] max-w-7xl items-center gap-3 px-4 sm:px-6">
		<a href={resolve('/')} class="inline-flex items-center gap-2.5 rounded-lg focus-ring">
			<img
				src="/achadinhoslia-logo-header.png"
				alt=""
				width="64"
				height="64"
				class="brand-mark size-16 object-contain"
			/>
			<span class="brand-copy">
				<strong>Achadinhos da <span>Lia</span></strong>
				<small>Seu radar de ofertas</small>
			</span>
		</a>
		<div class="header-socials"><SocialLinks /></div>
		<div class="header-actions">
			{#if showFavorites}
				<nav class="header-nav" aria-label="Navegação principal">
					<a href="#produtos" class="nav-link favorite-link" onclick={onshowfavorites}>
						<Heart size={15} fill={favoriteCount > 0 ? 'currentColor' : 'none'} />
						Favoritos
						<span class="favorite-count">{favoriteCount}</span>
					</a>
				</nav>
			{/if}
			<span class="live"><i class="pulse-dot"></i>{format(achadinhos)} <span>achadinhos</span></span
			>
			<a
				href={resolve('/catalogo')}
				class="live live-link"
				aria-label="Catálogo completo: {format(catalog)} produtos"
			>
				Catálogo completo
			</a>
		</div>
	</div>
</header>

<style>
	.header-inner {
		grid-template-columns: minmax(0, 1fr) auto;
	}
	.header-socials {
		grid-column: 1 / -1;
		grid-row: 2;
		padding-bottom: 0.7rem;
	}
	@media (min-width: 1024px) {
		.header-inner {
			grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		}
		.header-socials {
			grid-column: 2;
			grid-row: 1;
			padding-bottom: 0;
		}
	}
	.header-inner > a {
		justify-self: start;
		min-height: 2.75rem;
	}
	.live-link {
		min-height: 2.75rem;
	}
	.header-actions {
		display: flex;
		align-items: center;
		justify-self: end;
		gap: 0.45rem;
	}
	.site-header {
		position: relative;
		isolation: isolate;
		background:
			radial-gradient(ellipse at 82% 0%, rgb(251 198 25 / 13%), transparent 32%),
			linear-gradient(100deg, rgb(255 255 255 / 96%), rgb(249 247 240 / 92%));
		box-shadow: 0 6px 24px rgb(13 40 107 / 5%);
	}
	.site-header::after {
		position: absolute;
		right: 0;
		bottom: -1px;
		left: 0;
		height: 3px;
		background: linear-gradient(
			90deg,
			transparent,
			var(--lia-orange),
			var(--lia-yellow),
			transparent
		);
		background-size: 200% 100%;
		content: '';
		animation: header-glide 9s linear infinite;
	}
	.brand-mark {
		transition: transform 250ms ease;
	}
	a:hover .brand-mark {
		transform: rotate(-8deg) scale(1.06);
	}
	.brand-copy {
		display: grid;
		gap: 0.1rem;
		line-height: 1.1;
	}
	.brand-copy strong {
		color: var(--lia-navy);
		font-size: 1.05rem;
		font-weight: 900;
		letter-spacing: -0.035em;
	}
	.brand-copy strong span {
		color: var(--lia-orange);
	}
	.brand-copy small {
		color: var(--lia-muted);
		font-size: 0.67rem;
		font-weight: 600;
		letter-spacing: 0.04em;
	}
	.header-nav {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		margin-left: auto;
	}
	.nav-link {
		display: inline-flex;
		height: 2.4rem;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		padding: 0 0.8rem;
		border-radius: 999px;
		color: var(--lia-navy);
		font-size: 0.78rem;
		font-weight: 750;
		transition:
			background 180ms,
			color 180ms,
			transform 180ms;
	}
	.nav-link:hover {
		background: rgb(13 40 107 / 6%);
	}
	.favorite-link {
		color: var(--lia-orange);
	}
	.favorite-count {
		display: grid;
		min-width: 1.2rem;
		height: 1.2rem;
		place-items: center;
		border-radius: 99px;
		background: rgb(244 99 16 / 10%);
		font-size: 0.65rem;
	}
	.live {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		padding: 0.3rem 0.7rem;
		border: 1px solid var(--lia-line);
		border-radius: 999px;
		background: #fff;
		color: var(--lia-navy);
		font-size: 0.75rem;
		font-weight: 600;
	}
	.live {
		white-space: nowrap;
	}
	.live-link {
		transition:
			border-color 180ms,
			transform 180ms,
			box-shadow 180ms;
	}
	.live-link:hover {
		border-color: var(--lia-orange);
		box-shadow: 0 4px 12px rgb(244 99 16 / 14%);
		transform: translateY(-1px);
	}
	.live-link:active {
		transform: scale(0.97);
	}
	@media (max-width: 700px) {
		.header-inner {
			grid-template-columns: minmax(0, 1fr) auto;
			gap: 0.45rem;
			padding-top: 0.45rem;
			padding-bottom: 0.5rem;
		}
		.header-actions {
			grid-column: 2;
			grid-row: 1;
			gap: 0.25rem;
		}
		.header-nav {
			gap: 0;
		}
		.nav-link {
			width: 2.4rem;
			padding: 0;
			font-size: 0;
		}
		.favorite-link {
			position: relative;
		}
		.favorite-count {
			position: absolute;
			top: 0;
			right: -1px;
			min-width: 1rem;
			height: 1rem;
			border: 1px solid var(--lia-cream);
			background: var(--lia-orange);
			color: #fff;
			font-size: 0.58rem;
		}
	}
	@media (max-width: 420px) {
		.header-inner {
			padding-right: 0.75rem;
			padding-left: 0.75rem;
		}
		.brand-mark {
			width: 3rem;
			height: 3rem;
		}
		.header-actions {
			gap: 0.15rem;
		}
		.header-nav {
			display: none;
		}
		.brand-copy small {
			display: none;
		}
		.brand-copy strong {
			font-size: 0.72rem;
			white-space: nowrap;
		}
		.live {
			gap: 0.2rem;
			padding: 0.22rem 0.35rem;
			font-size: 0.6rem;
		}
		.live-link .no {
			display: none;
		}
	}
	@media (max-width: 380px) {
		.brand-copy strong {
			font-size: 0.64rem;
		}
		.header-actions .live {
			padding-right: 0.25rem;
			padding-left: 0.25rem;
		}
		.header-actions > span .pulse-dot {
			display: none;
		}
	}
	@keyframes header-glide {
		to {
			background-position: 200% 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.site-header::after {
			animation: none;
		}
		.brand-mark {
			transition: none;
		}
		.nav-link {
			transition: none;
		}
	}
</style>
