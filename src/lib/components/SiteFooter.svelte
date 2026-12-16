<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve -- WhatsApp é externo; privacidade é rota fixa. */
	import { resolve } from '$app/paths';
	import { ArrowUp, Cloud, Eye, ShieldCheck, ShoppingBag, Sparkles } from '@lucide/svelte';
	import { onMount } from 'svelte';
	import { CATEGORY_PAGES } from '../category-pages';
	import { WHATSAPP_GROUP_URL } from '../config';
	import { isSecureConnection } from '../trust';

	// Decidido no navegador: o servidor atrás da Cloudflare não sabe se o visitante usou HTTPS.
	let secure = $state(false);
	onMount(() => {
		secure = isSecureConnection(window.location.protocol);
	});
</script>

<footer class="foot">
	<div class="foot-inner mx-auto max-w-7xl px-4 py-9 sm:px-6">
		<div class="footer-top">
			<div class="footer-brand">
				<div class="footer-mark">
					<img src="/achadinhoslia-logo-header.webp" alt="" width="46" height="46" />
				</div>
				<div>
					<p class="footer-title">Achadinhos da <span>Lia</span></p>
					<p class="footer-tagline">Seu próximo achado pode estar aqui.</p>
					<a
						class="footer-group focus-ring"
						href={WHATSAPP_GROUP_URL}
						target="_blank"
						rel="noopener noreferrer"
					>
						Grupo de ofertas no WhatsApp
					</a>
					<a class="footer-group focus-ring" href={resolve('/sobre')}>Sobre a Lia</a>
					<a class="footer-group focus-ring" href={resolve('/privacidade')}>Privacidade e cookies</a
					>
				</div>
			</div>
			<a class="back-top focus-ring" href="#top" aria-label="Voltar ao topo">
				Voltar ao topo <ArrowUp size={15} />
			</a>
		</div>

		<nav class="footer-categories" aria-label="Categorias de achadinhos">
			{#each CATEGORY_PAGES as category (category.slug)}
				<a class="focus-ring" href={`/categoria/${category.slug}`}>{category.label}</a>
			{/each}
		</nav>

		<section class="trust" aria-label="Confiança e transparência">
			<ul class="trust-list">
				{#if secure}
					<li class="trust-item">
						<span class="seal"><ShieldCheck size={22} aria-hidden="true" /></span>
						<strong>Conexão protegida</strong>
						<span class="trust-note">Conexão protegida por HTTPS</span>
					</li>
				{/if}
				<li class="trust-item">
					<span class="seal"><ShoppingBag size={22} aria-hidden="true" /></span>
					<strong>Compra na loja</strong>
					<span class="trust-note">Você compra diretamente na loja do produto.</span>
				</li>
				<li class="trust-item">
					<span class="seal"><Eye size={22} aria-hidden="true" /></span>
					<strong>Links de afiliados</strong>
					<span class="trust-note">
						Podemos receber comissão pelas compras realizadas, sem custo adicional para você.
					</span>
				</li>
				<li class="trust-item">
					<span class="seal"><Cloud size={22} aria-hidden="true" /></span>
					<strong>Cloudflare</strong>
					<span class="trust-note">Usamos serviços da Cloudflare</span>
				</li>
			</ul>
		</section>

		<div class="footer-bottom">
			<p>
				<span class="footer-spark"><Sparkles size={14} /></span>
				Seleção independente de ofertas e cupons.
			</p>
			<p class="disclosure">
				Seleção independente. Preço e disponibilidade são definidos pela loja e podem mudar.
			</p>
			<span class="copyright">© {new Date().getFullYear()} Achadinhos da Lia</span>
		</div>
	</div>
</footer>

<style>
	.foot {
		position: relative;
		isolation: isolate;
		margin-top: 2rem;
		overflow: hidden;
		background:
			radial-gradient(ellipse at 90% 0%, rgb(244 99 16 / 8%), transparent 32%),
			radial-gradient(ellipse at 8% 100%, rgb(251 198 25 / 16%), transparent 38%),
			linear-gradient(120deg, #fffaf0, #fff 55%, #fff8f1);
	}
	.foot-inner {
		position: relative;
		z-index: 1;
	}
	.footer-top,
	.footer-brand,
	.footer-bottom,
	.footer-bottom p,
	.back-top {
		display: flex;
		align-items: center;
	}
	.footer-top {
		justify-content: space-between;
		gap: 1.5rem;
		padding-bottom: 1.5rem;
		border-bottom: 1px solid #eee7dc;
	}
	.footer-brand {
		gap: 0.85rem;
	}
	.footer-mark {
		display: grid;
		width: 58px;
		height: 58px;
		place-items: center;
		border: 0;
		border-radius: 18px;
		background: transparent;
		transition: transform 220ms ease;
	}
	.footer-mark img {
		width: 46px;
		height: 46px;
		object-fit: contain;
	}
	.footer-title {
		color: var(--lia-navy);
		font-size: clamp(1.25rem, 3vw, 1.75rem);
		font-weight: 900;
		letter-spacing: -0.04em;
	}
	.footer-title span {
		color: var(--lia-orange);
	}
	.footer-categories {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 1.1rem;
		margin-top: 1.6rem;
		padding-top: 1.4rem;
		border-top: 1px solid rgb(255 255 255 / 14%);
	}
	.footer-categories a {
		color: #c9d8f5;
		font-size: 0.9rem;
		font-weight: 600;
	}
	.footer-categories a:hover {
		color: #fff;
		text-decoration: underline;
	}
	.footer-group {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		margin-top: 0.35rem;
		color: #128c4a;
		font-size: 0.85rem;
		font-weight: 800;
		text-decoration: none;
	}
	.footer-group:hover {
		text-decoration: underline;
	}
	.footer-tagline {
		margin-top: 0.2rem;
		color: #737982;
		font-size: 0.8rem;
	}
	.back-top {
		gap: 0.45rem;
		min-height: 2.75rem;
		padding: 0.65rem 0.9rem;
		border: 1px solid #f0d9c2;
		border-radius: 999px;
		background: #fff4e7;
		color: #9e4d20;
		font-size: 0.75rem;
		font-weight: 700;
		transition:
			background 180ms,
			transform 180ms;
	}
	.back-top:hover {
		transform: translateY(-2px);
		border-color: #edc297;
		background: #ffead5;
	}
	.trust {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1rem;
		padding: 1.25rem 0;
		border-bottom: 1px solid #eee7dc;
	}
	.trust-list {
		display: flex;
		flex-wrap: wrap;
		align-items: stretch;
		justify-content: center;
		gap: 0.85rem;
		width: 100%;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.trust-item {
		position: relative;
		display: flex;
		flex: 1 1 11rem;
		flex-direction: column;
		align-items: center;
		max-width: 15rem;
		gap: 0.3rem;
		padding: 1.1rem 0.9rem 1rem;
		overflow: hidden;
		border: 1px solid rgb(13 40 107 / 10%);
		border-radius: 16px;
		background: #fffdf9;
		box-shadow: 0 3px 12px rgb(13 40 107 / 4%);
		color: #46536a;
		text-align: center;
		transition:
			border-color 220ms ease,
			background-color 220ms ease,
			box-shadow 220ms ease;
	}
	.trust-item::before {
		position: absolute;
		right: 0;
		bottom: 0;
		left: 0;
		height: 3px;
		background: #61a980;
		content: '';
		transform: scaleX(0);
		transform-origin: left;
		transition: transform 300ms ease;
		pointer-events: none;
	}
	.trust-item::after {
		position: absolute;
		top: 0.7rem;
		right: 0.7rem;
		display: grid;
		width: 1.25rem;
		height: 1.25rem;
		place-items: center;
		border-radius: 50%;
		background: #e6f4ea;
		color: #247248;
		content: '✓';
		font-size: 0.75rem;
		font-weight: 800;
		opacity: 0;
		transform: scale(0.85);
		transition:
			opacity 220ms ease,
			transform 220ms ease;
		pointer-events: none;
	}
	@media (hover: hover) {
		.trust-item:hover {
			border-color: #b7d4c1;
			background: #f7fbf8;
			box-shadow: 0 8px 20px rgb(24 76 48 / 8%);
		}
		.trust-item:hover::before {
			transform: scaleX(1);
		}
		.trust-item:hover::after {
			opacity: 1;
			transform: scale(1);
		}
		.trust-item:hover .seal {
			background: #e6f4ea;
			color: #247248;
		}
	}
	@media (hover: none) {
		.trust-item::after {
			opacity: 1;
			transform: none;
		}
	}
	.seal {
		display: grid;
		width: 3rem;
		height: 3rem;
		place-items: center;
		margin-bottom: 0.25rem;
		border-radius: 14px;
		background: #eef2f8;
		color: var(--lia-navy);
		transition:
			background-color 220ms ease,
			color 220ms ease;
	}
	.trust-item strong {
		color: var(--lia-navy);
		font-size: 0.82rem;
		font-weight: 800;
		letter-spacing: -0.01em;
	}
	.trust-note {
		font-size: 0.68rem;
		line-height: 1.4;
	}
	.footer-bottom {
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.75rem 2rem;
		padding-top: 1.1rem;
	}
	.footer-bottom p {
		gap: 0.45rem;
		color: #46536a;
		font-size: 0.74rem;
	}
	.footer-spark {
		display: inline-flex;
		flex: none;
		align-items: center;
		color: var(--lia-orange);
	}
	.footer-bottom .disclosure {
		max-width: 600px;
		color: #777d87;
		font-size: 0.68rem;
		line-height: 1.55;
	}
	.copyright {
		color: #777d87;
		font-size: 0.68rem;
		white-space: nowrap;
	}
	@media (prefers-reduced-motion: reduce) {
		.back-top,
		.trust-item,
		.trust-item::before,
		.trust-item::after,
		.seal,
		.footer-mark {
			animation: none;
			transition: none;
		}
	}
	@media (max-width: 600px) {
		.foot-inner {
			padding-top: 1.75rem;
			padding-bottom: 1.75rem;
		}
		.footer-top {
			align-items: flex-start;
		}
		.back-top {
			flex: none;
			width: 2.75rem;
			height: 2.75rem;
			justify-content: center;
			gap: 0;
			padding: 0;
			font-size: 0;
		}
		.footer-bottom {
			align-items: flex-start;
			flex-direction: column;
			gap: 0.8rem;
		}
		.trust-list {
			gap: 0.6rem;
		}
		.trust-item {
			flex: 0 1 calc(50% - 0.3rem);
			max-width: none;
			padding: 0.9rem 0.6rem 0.8rem;
		}
		.seal {
			width: 2.6rem;
			height: 2.6rem;
		}
	}
</style>
