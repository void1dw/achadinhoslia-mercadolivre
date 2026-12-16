<script lang="ts">
	import { ArrowRight, Sparkles } from '@lucide/svelte';
	import { createSpotlight } from '../spotlight.svelte';
	import type { ShowcaseProduct } from '../types';
	import HeroFeed from './HeroFeed.svelte';
	import LiaStage from './LiaStage.svelte';

	type Props = {
		/** Top 10 manual do dia (alimenta a órbita e a lista da primeira dobra). */
		highlights: ShowcaseProduct[];
		/** Chamado ao clicar em "Explorar achadinhos". */
		onexplore: () => void;
	};
	let { highlights, onexplore }: Props = $props();

	let inView = $state(true);
	let interacting = $state(false);
	const spotlight = createSpotlight({
		items: () => highlights,
		paused: () => !inView,
		orbitPaused: () => interacting
	});
	/** Ofertas clicáveis da primeira dobra, na ordem manual do top 10. */
	const offers = $derived(highlights);

	/** Avisa quando a hero sai da tela, para pausar animações e timers. */
	function watchVisibility(element: HTMLElement) {
		const observer = new IntersectionObserver(([entry]) => (inView = entry.isIntersecting));
		observer.observe(element);
		return () => observer.disconnect();
	}
</script>

<section class="hero" {@attach watchVisibility}>
	<div
		class="mx-auto grid max-w-7xl grid-cols-1 items-center gap-3 px-4 py-4 sm:px-6 md:grid-cols-2 md:py-8"
	>
		<div class="min-w-0 md:hidden">
			<h1 class="selection-badge">
				<Sparkles size={17} class="spark" aria-hidden="true" />
				<span class="sr-only">Ofertas com desconto: </span>
				<span>Seleção da Lia</span>
			</h1>
			<p class="selection-intro">Ofertas escolhidas para você descobrir com calma.</p>
			<a href="#buscar-produto" onclick={onexplore} class="hero-link focus-ring">
				Explorar achadinhos <ArrowRight size={16} aria-hidden="true" />
			</a>
		</div>
		<div class="hidden min-w-0 md:block">
			<h1 class="selection-badge">
				<Sparkles size={17} class="spark" aria-hidden="true" />
				<span class="sr-only">Ofertas com desconto: </span>
				<span>Seleção da Lia</span>
			</h1>
			<p class="selection-intro">Ofertas escolhidas para você descobrir com calma.</p>
			{#if highlights.length}
				<HeroFeed items={offers} paused={!inView} />
			{/if}
			<a href="#buscar-produto" onclick={onexplore} class="hero-link focus-ring">
				Explorar achadinhos <ArrowRight size={16} aria-hidden="true" />
			</a>
		</div>

		<div class="flex justify-center py-4 md:block md:py-0">
			<LiaStage
				slots={spotlight.slots}
				paused={!inView}
				oninteractionchange={(value) => (interacting = value)}
			/>
		</div>
	</div>
</section>

<style>
	.hero {
		background:
			radial-gradient(ellipse at 85% 20%, rgb(251 198 25 / 14%), transparent 48%),
			linear-gradient(180deg, #fffdf8, var(--lia-cream));
	}
	.selection-badge {
		display: inline-flex;
		align-items: center;
		gap: 0.55rem;
		color: var(--lia-navy);
		font-size: clamp(1.4rem, 4.8vw, 2rem);
		font-weight: 800;
		letter-spacing: -0.04em;
		line-height: 1.15;
	}
	.selection-badge :global(.spark) {
		color: #bb4c16;
	}
	.selection-intro {
		margin-top: 0.4rem;
		color: #596477;
		font-size: 0.9rem;
		line-height: 1.5;
	}
	.hero-link {
		display: inline-flex;
		min-height: 3rem;
		align-items: center;
		gap: 0.65rem;
		margin-top: 1rem;
		padding: 0 1.15rem;
		border-radius: 999px;
		background: #b94308;
		color: #fff;
		font-size: 0.875rem;
		font-weight: 700;
		transition:
			background 180ms ease,
			box-shadow 180ms ease;
	}
	.hero-link :global(svg) {
		transition: transform 180ms ease;
	}
	@media (hover: hover) {
		.hero-link:hover {
			background: #9e3807;
			box-shadow: 0 6px 16px rgb(154 56 7 / 18%);
		}
		.hero-link:hover :global(svg) {
			transform: translateX(3px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.hero-link,
		.hero-link :global(svg) {
			transition: none;
		}
		.hero-link:hover :global(svg) {
			transform: none;
		}
	}
</style>
