# Desenvolvimento local

## Configuração

Crie `.dev.vars` na raiz:

```dotenv
ADMIN_USERNAME="seu-usuario"
ADMIN_PASSWORD="senha-com-pelo-menos-32-caracteres"
ADMIN_SESSION_SECRET="segredo-com-pelo-menos-32-caracteres"
```

O arquivo é ignorado pelo Git.

## Banco D1

Configure o banco em `wrangler.jsonc` e aplique a migration local:

```sh
npm run db:migrate:local
```

## Execução

```sh
npm install
npm run dev
```

Acesse `/admin/login` e depois `/admin/products/manage` para cadastrar produtos.

Cada produto exige um link HTTPS do Mercado Livre e uma imagem HTTPS.
