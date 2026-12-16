# Deploy

## Secrets obrigatórios

```sh
npx wrangler secret put ADMIN_USERNAME
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put ADMIN_SESSION_SECRET
# Opcionais, para buscar produto/preço na Shopee pelo /admin:
npx wrangler secret put SHOPEE_APP_ID
npx wrangler secret put SHOPEE_APP_SECRET
```

## Migration

Aplique **antes** de publicar o código que depende dela (ex.: `0015_featured_rank.sql`,
do top 10 manual). A leitura pública tolera a coluna ausente, mas gravar produto e
marcar destaque exigem a migration.

```sh
npx wrangler d1 migrations apply achadinhos-catalogo --remote
```

## Publicação

```sh
npm run build
npx wrangler deploy
```

Proteja `/admin/*` com autenticação forte e, preferencialmente, Cloudflare Access.
