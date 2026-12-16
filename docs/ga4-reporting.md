# GA4 no painel — como conectar (roteiro curto)

A loja já envia os eventos (`select_item`, `affiliate_click`, `select_category`) para a
propriedade **G-LE7LEHM879**. O painel `/admin` lê os números pela **Google Analytics
Data API**, com uma conta de serviço. Enquanto a credencial de leitura não estiver no
Worker `achadinholia` (achadinhoslia.com.br), o painel mostra o cartão "Falta conectar o GA4"
com o checklist do que falta — nenhum dado de demonstração é exibido.

Faça tudo logado na conta Google dona da propriedade (a mesma do GA4 da loja).

## Passo a passo (uma vez só)

1. **Google Cloud** — https://console.cloud.google.com
   - Crie (ou escolha) um projeto.
   - Em **APIs e serviços → Biblioteca**, ative a **Google Analytics Data API**.
   - Em **IAM e administração → Contas de serviço**, crie uma conta de serviço
     (nome sugerido: `achadinhoslia-ga4`). Não precisa dar papel no projeto.
   - Na conta criada: **Chaves → Adicionar chave → Criar nova chave → JSON**.
     Guarde o arquivo baixado fora do repositório e nunca mande por chat/e-mail.
2. **GA4** — https://analytics.google.com → **Admin**
   - Copie o **ID numérico da propriedade** (Admin → Configurações da propriedade;
     é um número, diferente do `G-LE7LEHM879`).
   - Em **Gerenciamento de acesso à propriedade**, adicione o e-mail da conta de
     serviço (termina em `.iam.gserviceaccount.com`) com o papel **Leitor**.
   - Em **Definições personalizadas**, crie estas dimensões personalizadas de
     **evento** (escopo: Evento). Sem elas, os relatórios por produto/domínio vêm
     vazios; dimensão não é retroativa, então crie o quanto antes:
     - `affiliate_store` — loja do clique (shopee / mercado-livre / outra)
     - `link_domain` — domínio de destino do clique afiliado
     - `affiliate_product_id`, `affiliate_product_name`, `affiliate_product_category`
     - `category_name` — categoria selecionada
3. **Gravar os secrets no Worker** (na pasta do projeto, com `npx wrangler whoami`
   logado na Cloudflare da loja):

   ```sh
   node scripts/configurar-ga4.mjs --chave caminho/da-chave.json --propriedade ID_NUMERICO
   ```

   O script grava `GA4_PROPERTY_ID`, `GA4_SERVICE_ACCOUNT_EMAIL` e
   `GA4_SERVICE_ACCOUNT_PRIVATE_KEY` sem mostrar os valores. O
   `GA4_DASHBOARD_TOKEN` (token interno entre o painel e a API de relatórios) já
   existe no Worker; para gerar um novo, acrescente `--rotacionar-token`.

4. Abra **/admin**: tempo real e relatórios devem carregar. Erro de permissão =
   e-mail da conta de serviço ainda não é Leitor na propriedade (pode levar
   alguns minutos para propagar).

Para conferir só a presença dos secrets (sem ver valores):
`node scripts/check-secrets.mjs`.

## Como funciona por dentro

- Endpoint privado `GET /api/analytics/report` (token Bearer, só uso interno do
  painel): visualizações/sessões/usuários por dia, eventos comerciais, origem,
  produtos selecionados × cliques afiliados, lojas (`affiliate_store`), domínios,
  cliques por origem da sessão, cliques por página e categorias. Rankings com
  `orderBys` explícito (top-N garantido pelo código). Intervalo
  padrão de 30 dias, máximo de 90. Respostas: `401` token inválido, `400` data
  inválida, `503` credenciais ausentes, `502` falha no Google.
- Uma seção que falha sozinha (ex.: dimensão não registrada) volta vazia com
  mensagem em `reports.errors.<secao>`; as outras seções mostram dados reais.
- O clique afiliado dispara para **qualquer loja** e leva `affiliate_store`
  (`shopee`, `mercado-livre` ou `outra`), preço em `value` e só o hostname em
  `link_domain`. `value` é o preço do produto, não comissão/receita. Nome de
  produto vai cortado em 100 caracteres (limite do GA4); a chave é o id.
- Credenciais nunca vão para o navegador, para o Git nem para o chat. Se a chave
  JSON vazar, revogue no Google Cloud e gere outra.
