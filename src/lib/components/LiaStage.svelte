<script lang="ts">
	import type { ShowcaseProduct } from '../types';
	import LiaGlobe from './LiaGlobe.svelte';
	import OrbitProduct from './OrbitProduct.svelte';

	type Props = {
		/** Produtos nas posições da órbita (null = posição vazia). */
		slots: (ShowcaseProduct | null)[];
		/** Congela as animações (hero fora da tela). */
		paused?: boolean;
		oninteractionchange?: (interacting: boolean) => void;
	};
	let { slots, paused = false, oninteractionchange }: Props = $props();

	/** Ângulo de cada posição em volta da Lia. */
	const SLOT_ANGLES = [-90, 0, 90, 180];

	function trackInteraction(element: HTMLElement) {
		let hovering = false;
		let focused = false;
		const update = () => oninteractionchange?.(hovering || focused);
		const enter = (event: PointerEvent) => {
			if (event.pointerType === 'touch') return;
			hovering = true;
			update();
		};
		const leave = (event: PointerEvent) => {
			if (event.pointerType === 'touch') return;
			hovering = false;
			update();
		};
		const focusIn = () => {
			focused = true;
			update();
		};
		const focusOut = (event: FocusEvent) => {
			focused = event.relatedTarget instanceof Node && element.contains(event.relatedTarget);
			update();
		};
		element.addEventListener('pointerenter', enter);
		element.addEventListener('pointerleave', leave);
		element.addEventListener('focusin', focusIn);
		element.addEventListener('focusout', focusOut);
		return () => {
			element.removeEventListener('pointerenter', enter);
			element.removeEventListener('pointerleave', leave);
			element.removeEventListener('focusin', focusIn);
			element.removeEventListener('focusout', focusOut);
			oninteractionchange?.(false);
		};
	}
</script>

<div class={['stage', paused && 'paused']} {@attach trackInteraction}>
	<!-- Fundo decorativo: só CSS, animando apenas transform/opacity (camadas de GPU, sem repintar). -->
	<div class="cosmos" aria-hidden="true">
		<span class="nebula nebula-a"></span>
		<span class="nebula nebula-b"></span>
		<span class="stars stars-far"></span>
		<span class="stars stars-near"></span>
		<span class="system-glow"></span>
		<span class="system-track track-wide"><span class="planet-path"><i></i></span></span>
		<span class="system-track track-mid"><span class="planet-path"><i></i></span></span>
		<span class="system-track track-inner"><span class="planet-path"><i></i></span></span>
		<span class="comet"></span>
	</div>
	<span class="halo" aria-hidden="true"></span>
	<span class="ring" aria-hidden="true"></span>

	<div class="orbit">
		{#each slots as item, i (i)}
			<div class="slot" style="--a:{SLOT_ANGLES[i]}deg">
				<div class="upright">
					<OrbitProduct product={item} />
				</div>
			</div>
		{/each}
	</div>

	<LiaGlobe {paused} />
</div>

<style>
	.stage {
		--lia: 52%;
		--orbit-radius: 46cqw;
		position: relative;
		container-type: inline-size;
		isolation: isolate;
		justify-self: center;
		width: min(224px, 64vw);
		aspect-ratio: 1;
		margin-top: 1.25rem;
	}
	/* Hero fora da tela: tudo para, sem gastar bateria. */
	.stage.paused,
	.stage.paused :global(*) {
		animation-play-state: paused;
	}

	/* ---------- Cosmos ao fundo ---------- */
	.cosmos {
		position: absolute;
		z-index: 0;
		inset: 3%;
		overflow: hidden;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 42%, #22388a 0%, #0f1d55 42%, #070c2a 100%);
		box-shadow:
			0 0 0 1px rgb(255 255 255 / 14%),
			0 0 0 5px rgb(13 40 107 / 7%),
			0 18px 44px rgb(13 40 107 / 30%),
			inset 0 0 28px rgb(179 71 187 / 22%);
		pointer-events: none;
		contain: paint;
	}
	/* Nebulosas: gradientes já macios (sem filter blur) girando muito devagar. */
	.nebula {
		position: absolute;
		inset: -30%;
		border-radius: 50%;
		will-change: transform;
	}
	.nebula-a {
		background:
			radial-gradient(circle at 30% 34%, rgb(179 71 187 / 58%), transparent 34%),
			radial-gradient(circle at 70% 66%, rgb(244 99 16 / 34%), transparent 30%),
			radial-gradient(circle at 56% 24%, rgb(93 120 255 / 30%), transparent 26%);
		animation: drift 140s linear infinite;
	}
	.nebula-b {
		background:
			radial-gradient(circle at 66% 38%, rgb(255 110 199 / 30%), transparent 28%),
			radial-gradient(circle at 34% 72%, rgb(63 195 255 / 24%), transparent 30%),
			radial-gradient(circle at 50% 50%, rgb(251 198 25 / 12%), transparent 40%);
		animation: drift 210s linear infinite reverse;
	}
	/* Campo de estrelas: duas camadas de "tiles" com tamanhos diferentes, sem repetição aparente. */
	.stars {
		position: absolute;
		inset: -10%;
		background-repeat: repeat;
	}
	.stars-far {
		background-image:
			radial-gradient(circle at 12px 18px, rgb(255 255 255 / 85%) 0 0.8px, transparent 1.3px),
			radial-gradient(circle at 63px 41px, rgb(255 255 255 / 60%) 0 0.7px, transparent 1.2px),
			radial-gradient(circle at 98px 88px, rgb(217 178 255 / 80%) 0 0.8px, transparent 1.3px),
			radial-gradient(circle at 37px 104px, rgb(255 255 255 / 55%) 0 0.7px, transparent 1.2px),
			radial-gradient(circle at 121px 12px, rgb(255 217 184 / 75%) 0 0.8px, transparent 1.3px);
		background-size: 131px 117px;
		animation: twinkle-layer 5.5s ease-in-out infinite;
	}
	.stars-near {
		background-image:
			radial-gradient(
				circle at 24px 52px,
				#fff 0 1.1px,
				rgb(255 255 255 / 25%) 2.6px,
				transparent 3.6px
			),
			radial-gradient(
				circle at 142px 120px,
				#ffe9a8 0 1.2px,
				rgb(251 198 25 / 28%) 2.8px,
				transparent 3.8px
			),
			radial-gradient(
				circle at 86px 14px,
				#fff 0 1px,
				rgb(255 255 255 / 20%) 2.4px,
				transparent 3.4px
			);
		background-size: 173px 149px;
		animation: twinkle-layer 3.8s ease-in-out -1.7s infinite;
	}
	.system-glow {
		position: absolute;
		inset: 22%;
		border-radius: 50%;
		background:
			radial-gradient(circle, rgb(255 226 150 / 55%) 0 14%, transparent 62%),
			radial-gradient(circle at 55% 59%, rgb(244 99 16 / 26%), transparent 70%);
		animation: system-pulse 8s ease-in-out infinite;
	}
	.system-track {
		position: absolute;
		top: 50%;
		left: 50%;
		display: block;
		border: 1px solid var(--track-line);
		border-radius: 50%;
		transform: translate(-50%, -50%) rotate(var(--tilt));
		animation: system-track-glow 6s ease-in-out infinite;
	}
	.planet-path {
		position: absolute;
		inset: 0;
		transform: scaleY(var(--flatten)) rotate(0deg);
		transform-origin: center;
		animation: planet-revolve var(--duration) linear infinite;
	}
	.system-track i {
		position: absolute;
		top: 50%;
		left: 0;
		display: block;
		width: var(--planet-size);
		height: var(--planet-size);
		border-radius: 50%;
		background: radial-gradient(
			circle at 32% 27%,
			#fff 0 7%,
			var(--planet-light) 13%,
			var(--planet-color) 48%,
			var(--planet-shadow) 100%
		);
		box-shadow: 0 0 8px 1px var(--planet-glow);
		transform: translate(-50%, -50%) scaleY(var(--unflatten));
	}
	.track-wide {
		--tilt: -24deg;
		--duration: 30s;
		--flatten: 0.593;
		--unflatten: 1.686;
		--track-line: rgb(255 190 135 / 22%);
		--planet-size: 9px;
		--planet-light: #ffbe87;
		--planet-color: var(--lia-orange);
		--planet-shadow: #9a3708;
		--planet-glow: rgb(244 99 16 / 55%);
		width: 91%;
		height: 54%;
	}
	.track-mid {
		--tilt: 58deg;
		--duration: 43s;
		--flatten: 1.397;
		--unflatten: 0.716;
		--track-line: rgb(217 178 255 / 22%);
		--planet-size: 7px;
		--planet-light: #f2d8ff;
		--planet-color: var(--lia-purple);
		--planet-shadow: #5c2463;
		--planet-glow: rgb(179 71 187 / 60%);
		width: 63%;
		height: 88%;
	}
	.track-mid .planet-path {
		animation-direction: reverse;
	}
	.track-inner {
		--tilt: -8deg;
		--duration: 21s;
		--flatten: 0.513;
		--unflatten: 1.949;
		--track-line: rgb(255 232 150 / 24%);
		--planet-size: 5px;
		--planet-light: #fff4b0;
		--planet-color: var(--lia-yellow);
		--planet-shadow: #9b6900;
		--planet-glow: rgb(251 198 25 / 65%);
		width: 76%;
		height: 39%;
	}
	/* Estrela cadente ocasional: invisível na maior parte do ciclo. */
	.comet {
		position: absolute;
		top: 14%;
		left: 70%;
		width: 44px;
		height: 1.5px;
		border-radius: 1px;
		background: linear-gradient(90deg, transparent, rgb(255 255 255 / 95%));
		opacity: 0;
		rotate: -35deg;
		animation: comet 11s ease-in infinite 3s;
	}

	/* Halo e anel só aparecem em telas maiores. */
	.halo,
	.ring {
		display: none;
	}

	/* ---------- Órbita dos produtos ---------- */
	.orbit {
		position: absolute;
		z-index: 3;
		inset: 0;
		animation: spin 18s linear infinite;
		pointer-events: none;
	}
	@media (hover: hover) {
		.orbit:has(.upright:hover),
		.orbit:has(.upright:hover) .upright {
			animation-play-state: paused;
		}
	}
	.orbit:has(:global(.pop:focus-visible)),
	.orbit:has(:global(.pop:focus-visible)) .upright {
		animation-play-state: paused;
	}
	.slot {
		position: absolute;
		top: 50%;
		left: 50%;
		display: block;
		width: 0;
		height: 0;
		transform: rotate(var(--a)) translateX(var(--orbit-radius));
	}
	/* O card gira junto com a órbita, mas se mantém sempre de pé. */
	.upright {
		position: absolute;
		top: 0;
		left: 0;
		transform: translate(-50%, -50%) rotate(calc(-1 * var(--a)));
		animation: unspin 18s linear infinite;
		pointer-events: auto;
	}
	@media (min-width: 768px) {
		.stage {
			width: min(280px, 100%);
			margin-top: 0;
		}
		.halo {
			position: absolute;
			inset: 6%;
			display: block;
			border-radius: 50%;
			background: radial-gradient(
				circle,
				rgb(251 198 25 / 55%),
				rgb(244 99 16 / 12%) 55%,
				transparent 70%
			);
			animation: breathe 4s ease-in-out infinite;
		}
		.ring {
			position: absolute;
			z-index: 1;
			inset: 3% 8%;
			display: block;
			border: 1px solid rgb(255 255 255 / 14%);
			border-radius: 50%;
			transform: rotate(-18deg);
		}
	}
	@media (min-width: 1024px) {
		.stage {
			width: min(370px, calc(100% - 170px));
		}
	}

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	@keyframes unspin {
		from {
			transform: translate(-50%, -50%) rotate(calc(-1 * var(--a)));
		}
		to {
			transform: translate(-50%, -50%) rotate(calc(-1 * var(--a) - 360deg));
		}
	}
	@keyframes breathe {
		0%,
		100% {
			opacity: 0.75;
			transform: scale(0.94);
		}
		50% {
			opacity: 1;
			transform: scale(1.04);
		}
	}
	@keyframes planet-revolve {
		to {
			transform: scaleY(var(--flatten)) rotate(360deg);
		}
	}
	@keyframes system-pulse {
		0%,
		100% {
			opacity: 0.6;
			transform: scale(0.94);
		}
		50% {
			opacity: 1;
			transform: scale(1.04);
		}
	}
	/* Só opacidade: animar filter/drop-shadow obrigava o navegador a repintar a cada quadro. */
	@keyframes system-track-glow {
		0%,
		100% {
			opacity: 0.62;
		}
		50% {
			opacity: 1;
		}
	}
	@keyframes system-twinkle {
		0%,
		100% {
			opacity: 0.35;
		}
		50% {
			opacity: 1;
		}
	}
	@keyframes twinkle-layer {
		0%,
		100% {
			opacity: 0.45;
		}
		50% {
			opacity: 1;
		}
	}
	@keyframes drift {
		to {
			transform: rotate(360deg);
		}
	}
	@keyframes comet {
		0%,
		62% {
			opacity: 0;
			transform: translate(0, 0);
		}
		64% {
			opacity: 1;
		}
		76%,
		100% {
			opacity: 0;
			transform: translate(-96px, 67px);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.halo,
		.comet {
			animation: none;
		}
		.nebula-a,
		.nebula-b {
			animation-duration: 600s;
		}
		.stars,
		.system-glow {
			animation-duration: 14s;
		}
		.system-track {
			animation-duration: 8s;
		}
		.planet-path {
			animation-duration: 90s;
		}
		.orbit,
		.upright {
			animation-duration: 36s;
		}
	}
</style>
