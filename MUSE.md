# Contexto completo para a Muse

## O que é este projeto

Este repositório contém o site **Achadinhos da Lia**, uma vitrine de ofertas com identidade visual própria,
busca, filtros, categorias e painel administrativo. O público vê produtos curados pela Lia e é enviado
diretamente ao site do varejista ao clicar em uma oferta. A maioria dos produtos é da Shopee, mas o
catálogo é multi-loja.

## Estado atual da integração

Controle manual, sem motor automático: nenhuma regra de título reclassifica produto, nenhum desconto
mínimo esconde produto da vitrine e o destaque da home é o **top 10 manual** marcado no /admin
(coluna `featured_rank`, migration `0015_featured_rank.sql`; menos de 10 marcados completa com os
mais recentes). A antiga classificação automática (`category-rules.ts`, `auto_rule`, "Achadinho =
desconto ≥ 20%") foi removida a pedido do Bruno — não reintroduza.

Os produtos ficam em uma tabela `products` no Cloudflare D1 (banco compartilhado com a versão Shopee
da Lia; por isso a numeração de migrations continua de 0015). Cada registro contém:

- `id`, `name`, `category`, `category_id`
- `price`, `price_max`, `previous_price`, `previous_price_max`
- `image`, `url` (link de afiliado HTTPS de qualquer loja), `published_at`
- `featured_rank` (1–10 ou NULL)
- `auto_rule` (legado, não é mais lido nem escrito)

A API de afiliados da Shopee é opcional e só serve ao /admin: buscar produto para preencher o
cadastro e conferir preço (`src/lib/server/shopee.ts`, secrets `SHOPEE_APP_ID`/`SHOPEE_APP_SECRET`).
Nada roda sozinho em segundo plano; sem credenciais, tudo funciona manual.

## Como o produto entra no site

Tudo pelo `/admin` (guia em `docs/admin.md`): cadastro manual, edição, remoção, planilha CSV
(exportar tudo, editar, importar com upsert por id — ausência na planilha nunca apaga), top 10
manual e busca na Shopee. A categoria é escolha manual da taxonomia (`category_id`).

## Estrutura principal

- `src/routes/+page.svelte`: interface da página inicial.
- `src/routes/+page.server.ts`: carregamento dos produtos e do top 10 da home.
- `src/routes/catalogo/+page.server.ts`: consulta e filtros do catálogo completo.
- `src/routes/categoria/[slug]/+page.server.ts`: páginas públicas por categoria.
- `src/routes/admin/products/manage/`: CRUD, planilha, top 10 e Shopee.
- `src/lib/server/product-store.ts`: SQL da tabela `products`.
- `src/lib/server/catalog-admin.ts`: regras de manutenção do /admin.
- `src/lib/server/product-csv.ts`: exportação/importação da planilha.
- `src/lib/server/shopee.ts`: cliente mínimo da API de afiliados da Shopee.
- `src/lib/categories.ts`: taxonomia de categorias.
- `src/lib/category-pages.ts`: páginas, slug e conteúdo SEO das categorias.
- `src/lib/components/`: componentes Svelte da interface.
- `src/lib/analytics.ts`: eventos GA4 de clique e navegação (qualquer loja).
- `migrations/`: schema do D1.

## Comportamento visual

A interface usa Svelte 5, Tailwind 4, componentes em `src/lib/components` e o visual definido em
`src/app.css`. Preserve a identidade existente: fundo claro, texto azul-marinho, laranja de destaque,
cards arredondados, tipografia forte e uma apresentação independente. Não introduza banners de
plataforma.

## Regras de implementação para futuras alterações

1. Produtos são dados do D1 gerenciados pelo /admin; o dia a dia não deve exigir código nem banco direto.
2. Sem motor automático: categoria, visibilidade e destaque são decisões manuais.
3. A URL pública de compra deve ser HTTPS (qualquer loja) e validada no servidor.
4. Não insira dados fictícios no catálogo público.
5. Preserve `/admin` fora dos índices de busca e dos eventos públicos.
6. Preço e disponibilidade podem mudar na loja; o site não deve prometer atualização em tempo real.
7. Execute `npm install`, `npm run check` e `npm test` antes de concluir alterações.
8. Use `npm run build` para confirmar o deploy Cloudflare.
9. Migration nova entra antes do deploy do código que depende dela.

## Variáveis administrativas

São necessárias no ambiente:

- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`
- `ADMIN_SESSION_SECRET`
- `CANDIDATES_DB`

Opcionais:

- `SHOPEE_APP_ID`, `SHOPEE_APP_SECRET` (busca/preço no /admin)
- `GA4_PROPERTY_ID`, `GA4_SERVICE_ACCOUNT_EMAIL`, `GA4_SERVICE_ACCOUNT_PRIVATE_KEY`,
  `GA4_DASHBOARD_TOKEN` (relatórios do /admin)

Não coloque secrets no código ou no Git.
