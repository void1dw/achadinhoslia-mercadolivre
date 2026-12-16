<script lang="ts">
	type Social = { name: string; href?: string; tone: string };

	const socials: Social[] = [
		{
			name: 'Instagram',
			href: 'https://www.instagram.com/liaachadinhosedescontos/',
			tone: '#d6249f'
		},
		{ name: 'TikTok', href: 'https://www.tiktok.com/@cuponsdomelivre', tone: '#0d286b' },
		{ name: 'YouTube', href: 'https://www.youtube.com/@AchadinhoseDescontosLia', tone: '#e11d1d' },
		{
			name: 'Facebook',
			href: 'https://www.facebook.com/profile.php?id=61595450194270',
			tone: '#1877f2'
		},
		{ name: 'WhatsApp', tone: '#17a34a' }
	];

</script>

{#snippet icon(name: string)}
	<svg
		viewBox="0 0 24 24"
		width="19"
		height="19"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		{#if name === 'Instagram'}
			<rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle
				cx="17.3"
				cy="6.7"
				r=".6"
				fill="currentColor"
			/>
		{:else if name === 'TikTok'}
			<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" /><path d="M14 3c.4 2.6 2 4.2 5 4.5" />
		{:else if name === 'YouTube'}
			<rect x="2.5" y="5.5" width="19" height="13" rx="4" /><path
				d="m10 9.2 4.6 2.8-4.6 2.8z"
				fill="currentColor"
			/>
		{:else if name === 'Facebook'}
			<path
				d="M14.5 21v-8h2.7l.5-3.2h-3.2V7.9c0-.9.4-1.6 1.7-1.6h1.6V3.5A18 18 0 0 0 15.4 3c-2.4 0-4 1.5-4 4.1v2.7H8.7V13h2.7v8"
			/>
		{:else}
			<path d="M3.5 20.5 5 16A8.5 8.5 0 1 1 8 19z" /><path
				d="M9 8.5c0 3.2 3 6.2 6.2 6.2l1-1.4-2-1-.9.8a4.6 4.6 0 0 1-2-2l.8-.9-1-2z"
			/>
		{/if}
	</svg>
{/snippet}

<nav class="socials" aria-label="Redes sociais da Lia">
	{#each socials as social (social.name)}
		{#if social.href}
			<a
				href={social.href}
				target="_blank"
				rel="noopener noreferrer"
				class="social focus-ring"
				style="--tone: {social.tone}"
				aria-label="{social.name} da Lia"
				title={social.name}
			>
				{@render icon(social.name)}
			</a>
		{:else}
			<span
				class="social soon"
				style="--tone: {social.tone}"
				role="img"
				aria-label="Grupo de {social.name}: em breve"
				title="Grupo de {social.name} em breve"
			>
				{@render icon(social.name)}<em>em breve</em>
			</span>
		{/if}
	{/each}
</nav>

<style>
	.socials {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
	}
	.social {
		position: relative;
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		place-items: center;
		border: 1px solid color-mix(in srgb, var(--tone) 22%, white);
		border-radius: 50%;
		background: color-mix(in srgb, var(--tone) 8%, white);
		color: var(--tone);
		transition:
			transform 200ms ease,
			background 200ms ease,
			color 200ms ease,
			box-shadow 200ms ease;
	}
	a.social:hover {
		background: var(--tone);
		color: #fff;
		box-shadow: 0 6px 16px color-mix(in srgb, var(--tone) 40%, transparent);
		transform: translateY(-3px) rotate(-6deg);
	}
	.soon {
		border-style: dashed;
		opacity: 0.8;
		cursor: default;
	}
	.soon em {
		position: absolute;
		bottom: -0.35rem;
		padding: 0 0.3rem;
		border-radius: 999px;
		background: var(--lia-yellow);
		color: var(--lia-navy);
		font-size: 0.5rem;
		font-style: normal;
		font-weight: 800;
		letter-spacing: 0.02em;
		line-height: 1.3;
		text-transform: uppercase;
		white-space: nowrap;
	}
	@media (prefers-reduced-motion: reduce) {
		.social {
			transition: none;
		}
		a.social:hover {
			transform: none;
		}
	}
</style>
