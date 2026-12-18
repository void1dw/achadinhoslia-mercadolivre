Vitrine de ofertas da Achadinhos da Lia (maioria Shopee, qualquer loja). Feita com
SvelteKit + Tailwind e catálogo no Cloudflare D1. A home mostra produtos com
desconto exibido de pelo menos 20%; o catálogo completo mantém todos os produtos
com categoria válida. Categorias e destaques são escolhidos no /admin.

## Dia a dia pelo /admin

Tudo se resolve logado no admin, sem mexer em código nem no banco:

- `/admin` — desempenho comercial (GA4).
- `/admin/products/manage` — adicionar/editar/remover produtos, baixar e importar
  a planilha completa (CSV), marcar o **top 10 mais quentes do dia** da home e,
  com as credenciais configuradas, buscar produto na Shopee para preencher o
  cadastro e conferir preço.

Guia completo: [docs/admin.md](./docs/admin.md).

## Rodando

```sh
npm install
npm run dev       # desenvolvimento
npm run build     # versão de produção
npm run check     # confere tipos e Svelte
npm test          # testes unitários
npm run format    # arruma a formatação (Prettier)
```

A configuração local está em [docs/local-development.md](./docs/local-development.md).

## Banco e migration do top 10

Os produtos ficam na tabela `products` do D1 (binding `CANDIDATES_DB`). O destaque
manual usa a coluna `featured_rank` (migration `0015_featured_rank.sql` — o número
continua a sequência do banco compartilhado com a versão Shopee da Lia).

Antes do deploy desta versão, aplique a migration em produção:

```sh
npx wrangler d1 migrations apply achadinhos-catalogo --remote
```

A leitura pública tolera o banco ainda sem a coluna (site não quebra), mas
marcar o top 10 e gravar produtos exigem a migration aplicada.

## Relatórios do Google Analytics 4

A configuração do GA4 e os eventos comerciais usam a propriedade `G-LE7LEHM879`.
Clique em produto de qualquer loja gera `affiliate_click` (com `affiliate_store`:
`shopee`, `mercado-livre` ou `outra`). O endpoint privado de relatórios, as
métricas disponíveis e a configuração necessária estão em
[docs/ga4-reporting.md](./docs/ga4-reporting.md).

## Categorias

A taxonomia fica em `src/lib/categories.ts` (hierarquia de até 3 níveis). A
categoria de cada produto é escolha manual no cadastro, na edição ou na planilha
(`categoria_id`); páginas de categoria e URLs de SEO derivam dela. Categoria nova
entra na taxonomia por código, para não quebrar URLs.

## Onde fica cada coisa

```
src/
  routes/
    +page.server.ts            home: produtos + top 10 manual
    admin/products/manage/     CRUD, planilha, top 10, Shopee
    admin/products/export.csv/ download da planilha (autenticado)
    catalogo/                  catálogo completo com busca/filtros
    categoria/[slug]/          páginas de categoria (SEO)
  lib/
    products.ts                vitrine e destaques (sem motor automático)
    categories.ts              taxonomia de categorias
    category-pages.ts          SEO das páginas de categoria
    analytics.ts               eventos GA4
    server/catalog-admin.ts    regras de manutenção do /admin
    server/product-csv.ts      exportação/importação da planilha
    server/product-store.ts    SQL da tabela products
    server/shopee.ts           busca de produto/preço na API da Shopee
migrations/                    schema do D1 (0003 products, 0015 featured_rank)
docs/admin.md                  guia do dia a dia pelo /admin
```
