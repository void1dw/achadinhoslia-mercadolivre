# Deploy

## Secrets obrigatórios

```sh
npx wrangler secret put ADMIN_USERNAME
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put ADMIN_SESSION_SECRET
```

## Migration

```sh
npx wrangler d1 migrations apply achadinhos-catalogo --remote
```

## Publicação

```sh
npm run build
npx wrangler deploy
```

Proteja `/admin/*` com autenticação forte e, preferencialmente, Cloudflare Access.
