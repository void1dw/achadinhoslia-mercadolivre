# Admin do dia a dia

O `/admin` é a única porta de manutenção do site. Logado, dá para fazer tudo que a
rotina pede sem mexer em código nem no banco direto:

- `/admin` — desempenho comercial (GA4).
- `/admin/products/manage` — produtos, planilha, top 10 e busca na Shopee.

A autenticação é usuário/senha de secret + cookie de sessão de 8h registrada no
banco: sair (logout) revoga a sessão de verdade, e 10 senhas erradas em 15
minutos bloqueiam novas tentativas daquele IP por um tempo. Não há outro
acesso: exportação, importação e Shopee exigem a sessão válida. A lista de
produtos filtra por top 10, fora da vitrine e loja, e a busca aceita link.

## Produtos

- **Adicionar**: formulário no fim da página. Nome, categoria (lista da taxonomia),
  preço, link de afiliado https de qualquer loja e imagem https. Entra na vitrine
  no catálogo; na home aparece quando tem desconto exibido de pelo menos 20%.
- **Editar**: botão "Editar" em cada produto da lista. Id, data de publicação e
  posição no top 10 são preservados.
- **Remover**: botão "Remover" (pede confirmação).
- **Buscar**: por nome, categoria ou id, com paginação.
- Produto com selo "Fora da vitrine: categoria inválida" existe no banco, mas a
  categoria dele não resolve na taxonomia — edite e escolha uma categoria da lista.

## Top 10 mais quentes do dia

Destaque manual da home, até 10 produtos, na ordem escolhida:

1. Na lista de produtos, clique **Marcar top 10** (entra no fim da fila).
2. Na seção do top 10, use ↑/↓ para reordenar e **Tirar** para desmarcar.
3. Na home só entram marcados com desconto exibido de pelo menos 20%. Se houver
   menos de 10, ela completa com os achadinhos mais recentes ainda não marcados.

Também dá para marcar pela planilha, na coluna `destaque_top10` (1 a 10 ou vazio).

## Planilha (CSV)

Na seção "Planilha (CSV)":

1. **Baixar planilha completa** — todos os produtos, separador `;`, preços com
   vírgula decimal e BOM UTF-8: abre direto no Excel pt-BR.
2. Edite o que quiser: preços, nomes, categorias, top 10, linhas novas.
3. **Enviar planilha editada** e clique **Conferir antes (prévia)**: o relatório
   mostra quantos seriam inseridos, atualizados, sem mudança e quais linhas são
   inválidas (com número da linha e motivo), sem gravar nada.
4. Confira os números e clique **Importar de verdade**. Antes de gravar, o
   sistema guarda um **backup automático** do catálogo inteiro (link para baixar
   no relatório; ficam os 5 mais recentes). Linha inválida não impede as válidas
   de entrarem; se a gravação parar no meio, o relatório diz que foi parcial.

Colunas:

| Coluna                                     | Regra                                                                                                                                      |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`                                       | Existente atualiza; novo cria com esse id; vazio cria com id gerado.                                                                       |
| `nome`                                     | Obrigatório, 2–200 caracteres.                                                                                                             |
| `categoria_id`                             | Id da taxonomia (ex.: `eletronicos-audio-fones`). Se preenchido, manda.                                                                    |
| `categoria`                                | Nome/alias/caminho ("Moda feminina > Calças") quando não há `categoria_id`.                                                                |
| `preco`                                    | Obrigatório, maior que zero. Vírgula ou ponto decimal.                                                                                     |
| `preco_maximo`                             | Opcional, faixa de preço; maior que `preco`.                                                                                               |
| `preco_anterior` / `preco_anterior_maximo` | Opcionais, para o selo de desconto. Maior que o preço atual e desconto de até 90%; acima disso a linha é rejeitada (preço "de" sem fonte). |
| `imagem` / `link`                          | Obrigatórios, https, de qualquer loja. Link repetido é rejeitado.                                                                          |
| `publicado_em`                             | `AAAA-MM-DD`. Vazio mantém a data atual (ou hoje, se novo).                                                                                |
| `destaque_top10`                           | 1–10 ou vazio (fora do top 10). Posição repetida na planilha é erro.                                                                       |

Semântica importante:

- **Produto ausente na planilha nunca é apagado nem alterado.** Para remover,
  use o botão Remover. A única exceção: se uma linha importada pede uma posição
  do top 10 ocupada por produto fora da planilha, esse produto perde a posição —
  e o relatório avisa quem foi.
- A importação aceita separador `;` ou `,` e cabeçalho em português ou inglês
  (`name`, `price`, `url`...). Arquivo de até 5 MB.
- O backup automático de antes da importação fica guardado no banco e pode ser
  baixado pelo link no relatório. Para voltar atrás, reimporte o backup.

## Shopee (opcional)

Com os secrets `SHOPEE_APP_ID` e `SHOPEE_APP_SECRET` configurados no Worker:

- **Buscar na Shopee**: cole o link de um produto (completo ou o curto de
  afiliado `s.shopee.com.br/...`) ou uma palavra-chave, escolha o resultado e o
  cadastro vem preenchido (nome, preços, imagem e link). Se a API não devolver
  link de afiliado, a tela avisa que o link é comum. O preço anterior **não** é
  estimado a partir do desconto: fica em branco para conferir na página.
- **Conferir preço Shopee** em cada produto: busca o preço atual na API (aceita
  o link curto cadastrado) e atualiza preço, faixa e imagem, mostrando o
  antes/depois. O preço anterior cadastrado à mão só fica se continuar maior
  que o preço novo, sem desconto acima de 90%.

Sem os secrets, a seção avisa e todo o resto funciona manual. Cada clique faz no
máximo uma chamada à API; nada roda sozinho em segundo plano.

## Estado do catálogo

O topo da página de produtos mostra total, quantos estão no top 10, categorias em
uso e a última alteração — para enxergar o estado sem abrir o banco. Se a
migration do top 10 ainda não foi aplicada, aparece um aviso com o caminho.
