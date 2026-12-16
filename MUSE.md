# Contexto completo para a Muse

## O que é este projeto

Este repositório contém o site **Achadinhos da Lia**, uma vitrine de ofertas com identidade visual própria,
busca, filtros, categorias e painel administrativo. O público vê produtos curados pela Lia e é enviado
diretamente ao site do varejista ao clicar em uma oferta.

## Estado atual da integração

O site não consulta APIs de marketplace. Não há coleta automática, credenciais da Shopee, candidatos,
sincronização de preço, rotinas agendadas ou link por item/shop ID.

Os produtos ficam em uma tabela `products` no Cloudflare D1. Cada registro contém:

- `id`
- `name`
- `category`
- `category_id`
- `auto_rule`
- `price`
- `price_max`
- `previous_price`
- `previous_price_max`
- `image`
- `url`
- `published_at`

O campo `url` é o único vínculo externo necessário. Ele deve usar HTTPS e pertencer ao Mercado Livre.

## Como o produto entra no site

Entre em `/admin/login`, autentique-se e acesse `/admin/products/manage`. Preencha o formulário com:

- nome do produto;
- categoria da taxonomia;
- preço atual;
- preço máximo opcional, usado em faixas;
- preço anterior opcional;
- link HTTPS do Mercado Livre;
- URL HTTPS da imagem.

Os links são validados no servidor. Produtos com o mesmo link não são duplicados.

## Estrutura principal

- `src/routes/+page.svelte`: interface da página inicial.
- `src/routes/+page.server.ts`: carregamento dos produtos da home.
- `src/routes/catalogo/+page.server.ts`: consulta e filtros do catálogo completo.
- `src/routes/categoria/[slug]/+page.server.ts`: páginas públicas por categoria.
- `src/lib/server/product-store.ts`: leitura, inserção e atualização no D1.
- `src/lib/server/catalog-admin.ts`: regras do painel administrativo.
- `src/lib/categories.ts`: taxonomia e classificação das categorias.
- `src/lib/category-pages.ts`: páginas, slug e conteúdo SEO das categorias.
- `src/lib/components/`: componentes Svelte da interface.
- `src/lib/analytics.ts`: eventos GA4 de clique e navegação.
- `migrations/0003_products.sql`: criação da tabela atual do catálogo.

## Comportamento visual

A interface usa Svelte 5, Tailwind 4, componentes em `src/lib/components` e o visual definido em
`src/app.css`. Preserve a identidade existente: fundo claro, texto azul-marinho, laranja de destaque,
cards arredondados, tipografia forte e uma apresentação independente. Não introduza banners de
plataforma nem anuncie integração com API.

## Regras de implementação para futuras alterações

1. Produtos são apenas dados locais do D1.
2. Não reconecte APIs da Shopee sem uma solicitação explícita.
3. A URL pública de compra deve continuar sendo HTTPS e Mercado Livre.
4. Toda URL de produto deve ser validada no servidor.
5. Não insira dados fictícios no catálogo público.
6. Preserve `/admin` fora dos índices de busca e dos eventos públicos.
7. Preço e disponibilidade podem mudar no Mercado Livre; o site não deve prometer atualização em tempo real.
8. Execute `npm install`, `npm run check` e `npm test` antes de concluir alterações.
9. Use `npm run build` para confirmar o deploy Cloudflare.

## Variáveis administrativas

São necessárias no ambiente:

- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`
- `ADMIN_SESSION_SECRET`
- `CANDIDATES_DB`

Integrações opcionais do GA4 podem usar:

- `GA4_PROPERTY_ID`
- `GA4_SERVICE_ACCOUNT_EMAIL`
- `GA4_SERVICE_ACCOUNT_PRIVATE_KEY`
- `GA4_DASHBOARD_TOKEN`

Não coloque secrets no código ou no Git.
