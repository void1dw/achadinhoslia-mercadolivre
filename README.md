
Vitrine de produtos do Mercado Livre. Feita com SvelteKit + Tailwind e catálogo ativo no Cloudflare D1.
Não usa API de marketplace: os links exibidos são adicionados manualmente ou por meio da área administrativa.

## Rodando

```sh
npm install
npm run dev       # desenvolvimento
npm run build     # versão de produção
npm run check     # confere tipos e Svelte
npm run format    # arruma a formatação (Prettier)
```

A configuração local está em [docs/local-development.md](./docs/local-development.md).

## Como os produtos entram

Os produtos são gerenciados em `/admin/products/manage`. O cadastro exige nome, categoria, preço, URL HTTPS
do Mercado Livre e URL HTTPS da imagem.

## Relatórios do Google Analytics 4

A configuração do GA4 e os eventos comerciais usam a propriedade `G-LE7LEHM879`. O endpoint privado de relatórios, as métricas disponíveis e a configuração necessária no Google Cloud, GA4 e Cloudflare estão descritos em [docs/ga4-reporting.md](./docs/ga4-reporting.md).


## Categorias

`src/lib/categories.ts` padroniza nomes e aliases de categorias ("pets", "Pets", "eletronico"... viram a mesma categoria, com nome bonito e emoji). Categoria nova funciona sozinha; para escolher nome e emoji exatos, acrescente uma linha em `CATEGORY_DEFS`.

## Onde fica cada coisa

```
src/
  routes/
    +page.server.ts      carrega produtos do D1
    +page.svelte         só monta a página com os componentes
  lib/
    components/          SiteHeader, Hero (HeroFeed + LiaStage + OrbitCard),
                         FilterBar, ProductGrid, ProductCard,
                         SiteFooter, Toast
    filters.svelte.ts    estado e regras dos filtros/busca/ordenação
    spotlight.svelte.ts  animação dos destaques da hero
    products.ts          prepara os produtos para a vitrine
    categories.ts        cadastro de categorias
    format.ts            moeda, preço e texto sem acento
```
