# Deploy

Worker publicado: **`achadinhoslia-mercadolivre`**
(https://achadinhoslia-mercadolivre.brunomarinhomattoss2.workers.dev).
Banco D1: `achadinhos-catalogo`.

## Secrets

Obrigatórios para o /admin (login):

```sh
npx wrangler secret put ADMIN_USERNAME
npx wrangler secret put ADMIN_PASSWORD          # 32+ caracteres
npx wrangler secret put ADMIN_SESSION_SECRET    # valor aleatório, 32+ caracteres
```

GA4 no painel (relatórios e tempo real): roteiro completo em
[ga4-reporting.md](./ga4-reporting.md). Resumo:

```sh
node scripts/configurar-ga4.mjs --chave caminho/da-chave.json --propriedade ID_NUMERICO
```

Shopee (opcional; busca de produto e conferir preço no /admin). Pegue o App ID e
o App Secret no painel de afiliados da Shopee e grave:

```sh
npx wrangler secret put SHOPEE_APP_ID
npx wrangler secret put SHOPEE_APP_SECRET
```

Sem os opcionais, o painel avisa o que falta e o resto funciona normalmente.
Conferir a presença de todos (sem ver valores): `node scripts/check-secrets.mjs`.

## Migration

Aplique **antes** de publicar código que depende dela. A leitura pública tolera
coluna ausente, mas gravar produto e marcar destaque exigem a migration.

```sh
npx wrangler d1 migrations apply achadinhos-catalogo --remote
```

## Publicação

```sh
npm test && npm run check
npm run build
npx wrangler deploy
```

Proteja `/admin/*` com autenticação forte e, preferencialmente, Cloudflare Access.
