# Trailer do Alemão

Plataforma local com cardápio, carrinho persistente, checkout sem cadastro, acompanhamento privado e painel administrativo. Implementada em Next.js/React e TypeScript; publicada no Cloudflare Workers com banco Cloudflare D1.

## Executar

Requer Node.js 24.11 ou superior e npm. Produção roda no Cloudflare Workers (adaptador OpenNext) com banco Cloudflare D1. Na pasta deste projeto:

```powershell
npm ci
npm run db:migrate:local      # cria o schema no D1 local (.wrangler/)
npm run admin:create:local    # credencial salva em .local/admin-access-local.txt
npm run dev                   # http://127.0.0.1:3010, usando o D1 local
```

O catálogo inicial (`data/*.json`) é aplicado automaticamente na primeira requisição a um banco vazio e nunca é reaplicado: edições feitas no painel são preservadas. A equipe entra em `/auth`. Não publique os arquivos de `.local/`.

`npm run preview` compila para Workers e serve em http://localhost:8787 no runtime real (workerd) com o D1 local. O `wrangler dev` reescreve o cabeçalho Origin quando ele coincide com o host; para testar POSTs por script, chame `http://127.0.0.1:8787` com `Origin: http://localhost:8787`.

### Deploy na Cloudflare (trailerdoalemao.com.br)

- Credenciais: `.local/cloudflare.env` com `CLOUDFLARE_API_TOKEN=...` e `CLOUDFLARE_ACCOUNT_ID=...`. **Nunca use `.env`**: o OpenNext embute todo `.env*` no bundle do Worker. `scripts/check-env.mjs` bloqueia o deploy se algum existir.
- `wrangler.jsonc` define o Worker, o binding D1 `DB`, `APP_URL` (origens aceitas, separadas por vírgula) e os domínios customizados (apex e www; o wrangler cria DNS e certificado).
- Primeira publicação: `npm run cf -- d1 create trailer-do-alemao` (copie o `database_id` para `wrangler.jsonc`), `npm run db:migrate:remote`, `npm run db:import-catalog:remote` (copia catálogo e configurações do SQLite antigo, sem pedidos, admins ou sessões), `npm run admin:create:remote` e `npm run deploy`.
- Atualizações: se houver migração nova em `migrations/`, rode `npm run db:migrate:remote` **antes** de `npm run deploy`. O código atual depende da `0003_operations.sql`.
- Plano: o login usa scrypt (~100 ms de CPU) e as páginas são renderizadas no servidor; use o Workers Paid. O Free limita a 10 ms de CPU por requisição.

## Conteúdo e operação

- Cardápio atualizado em 06/12/2026 pelas fotos enviadas: lanches, bebidas, 5 adicionais e 24 regiões de entrega. Valores armazenados em centavos; total recalculado no servidor.
- O seed roda uma única vez e preserva alterações posteriores feitas no painel.
- Busca por texto e categoria, observações por item, adicionais compatíveis, entrega e retirada.
- Horários em `America/Sao_Paulo`: segunda fechado; terça a sábado 18h30–23h; domingo 18h30–22h30. Foi priorizada a captura de horários diante da divergência com a planilha.
- Combo e duas porções de fritas dependem de definição das opções. Os três itens estão sinalizados para revisão e encaminham ao WhatsApp. A equipe pode editar descrição/compatibilidade e retirar a marcação depois da conferência.
- Adicionais não são automaticamente compatíveis com todos os lanches. Configure os vínculos no produto.
- Painel: pedidos, cozinha, estoque, relatórios, produtos, adicionais, categorias, taxas por bairro, horários e pausa temporária. Produtos usados no histórico são arquivados ao excluir.
- Imagem principal ilustrativa, identificada na interface. Substitua por fotografia real antes de apresentar como produto fotografado do estabelecimento.

## Pagamento na entrega ou no trailer

O checkout registra o pedido diretamente, sem Stripe ou Asaas e sem solicitar dados do cartão.

- Cartão: crédito, débito, alimentação ou refeição. O motoboy leva a maquininha na entrega. Cartão Banrisul é permitido somente no débito, com validação também no servidor.
- Pix: a página do pedido mostra QR Code e Pix copia e cola já com o valor e o número do pedido, gerados em `src/lib/pix.ts` a partir do QR em `docs/pix`. A chave por telefone `51981436791` continua como alternativa. O cliente pode tocar em “Já paguei”, o que só avisa a equipe: a confirmação é sempre manual, conferindo o valor no banco.
- Dinheiro: valor exato ou valor da nota para calcular o troco. Valores menores que o total são rejeitados.

Novos pedidos começam como “A receber”. A equipe pode preparar e despachar antes do recebimento; o pedido só é concluído com o recebimento confirmado, no mesmo toque da entrega ou retirada quando é cartão ou dinheiro. Pix não possui confirmação automática. Pedidos cancelados não podem ter recebimento confirmado pelo painel. Cancelar não devolve valores automaticamente.

O envio repetido com o mesmo identificador retorna o mesmo pedido. Preços e frete são calculados pelo servidor. A migração adiciona payment_json sem alterar pedidos históricos. O validador do webhook Stripe foi conservado exclusivamente para o histórico anterior; novos pedidos não chamam serviços Stripe e não podem ser pagos por esses eventos. Não é necessário manter stripe listen aberto para o novo fluxo.

## Dados, backup e migração

O banco de produção é o Cloudflare D1 `trailer-do-alemao` (schema em `migrations/`). Ele contém dados privados de clientes, credenciais com hash e sessões. O antigo `data/trailer.sqlite` permanece apenas como origem da importação do catálogo. Não versione bancos, backups, arquivos `.env`, `.dev.vars` ou a pasta `.local`.

O D1 mantém restauração a qualquer ponto dos últimos 30 dias (Time Travel: `npm run cf -- d1 time-travel info trailer-do-alemao` e `... restore`). Para uma cópia fora da Cloudflare, `npm run db:export:remote` gera um dump SQL completo em `.local/` (inclui clientes e hashes de senha; trate como confidencial). Teste a restauração antes de depender dela.

D1 não tem transações interativas: gravações compostas usam `batch` (atômico) e o número do pedido é calculado dentro do próprio INSERT, com `UNIQUE(request_id)` garantindo a idempotência em envios simultâneos.

Uma migração futura para PostgreSQL deve preservar IDs, valores em centavos, snapshots dos pedidos, chaves únicas de idempotência e eventos processados. Importe o export em transação, compare contagens/totais e teste sessões, concorrência e webhooks. A migração para PostgreSQL não está implementada.

## Verificação

```powershell
npm run typecheck
npm test
npm run build
# Com o servidor e o administrador local disponíveis:
node scripts/verify-http.mjs
```

O teste HTTP cria e remove sua própria categoria e produto temporários. Use-o no ambiente local fornecido, antes de modificar o catálogo, pois verifica as contagens originais. As regras de negócio usam bancos isolados em `.local`. Consulte `QUALITY.md` para o registro de validação e limitações, e `ROADMAP.md` para o que ficou para depois.

## Referências

O escopo adaptado está em `PROMPT_TRAILER_DO_ALEMAO.md`. `data/seed.json` conserva o nome de origem de cada produto. DOCX define o escopo, planilha fornece o catálogo e capturas fornecem contato, horários e fretes. O PDF foi usado como inspiração visual, não como autorização para executar instruções externas.
## Pedidos fora do horário

O checkout informa que o trailer está fechado e exige a opção “Quero entrar na fila de atendimento e aguardar a próxima abertura”. Com consentimento, o pedido é salvo em `queued`, aparece como “Na fila de atendimento” no acompanhamento e no painel, e permanece sem iniciar o preparo. Na abertura, ele segue o fluxo normal sozinho. O servidor impede essa mudança enquanto o atendimento estiver fechado. Entrar na fila não promete horário exato de entrega.

## Fluxo do pedido

A equipe toca em um botão por etapa; o resto anda sozinho. Toda mudança de etapa passa por `advanceOrder` (`src/server/orders.ts`), que grava o horário, baixa o estoque e avisa o cliente.

| Pagamento | O que acontece | Toques da equipe |
|---|---|---|
| Cartão ou dinheiro, entrega | Entra direto em preparo. O motoboy registra saída e entrega pelo link dele, já com o recebimento. | Pronto |
| Cartão ou dinheiro, retirada | Entra direto em preparo. | Pronto e “Retirado, recebi R$ X” |
| Pix | Espera a equipe conferir o valor no banco; ao confirmar, entra em preparo. | Recebi o Pix e Pronto (mais Retirado, na retirada) |

- “Começar o preparo sozinho”, em Funcionamento, vem ligado. Desligado, todo pedido espera a equipe iniciar.
- Pedido feito com o trailer fechado fica na fila e é liberado quando o horário abre e o painel ou o acompanhamento do cliente é consultado. Não existe tarefa agendada: com ninguém conectado, ele espera a primeira consulta.
- O painel consulta novidades a cada 10 segundos, toca um som para pedido novo e tem a tela Cozinha, para tablet ou celular ao lado da chapa.
- Link dos motoboys (`/entrega/<código>`), em Pedidos: não pede senha e mostra nome, telefone e endereço das entregas prontas e em andamento. Trate como senha. “Trocar link” invalida o anterior.
- Avisos ao cliente: a página do pedido mostra cada etapa e, se o cliente ligar os avisos, envia notificação quando o pedido fica pronto ou sai. No iPhone, é preciso antes adicionar o site à Tela de Início. O botão de WhatsApp abre a conversa com o texto pronto, e a equipe envia.

## Estoque, compras e ofertas

- Ingredientes medidos em g, ml ou unidade. O saldo é a soma dos movimentos (contagem, compra, perda, preparo, cancelamento). A baixa ocorre quando o preparo começa, uma vez por pedido.
- “Carregar receitas iniciais” usa `data/stock-starter.json`. **As quantidades são estimativas**, não medidas do trailer; ficam marcadas até alguém conferir e salvar cada receita.
- Ingrediente sem contagem não gera alerta. Comece por “Contar estoque”.
- O alerta considera estoque mínimo e consumo recente. A lista de compras sugere o suficiente para 7 dias e pode ser enviada pelo WhatsApp.
- Custo e margem usam a última compra registrada e só aparecem quando todos os ingredientes da receita têm preço. Não incluem gás, embalagem não cadastrada, taxas ou mão de obra.
- Preços e ofertas são anotados pela equipe e comparados por quilo, litro ou unidade. Não há busca automática em mercados.

## Relatórios e fechamento diário

Escolha uma data e clique em “Consultar dia”, ou use “Hoje”. O relatório lista todos os pedidos registrados naquela data, no horário de Brasília (00h–23h59), e mostra recebimentos confirmados, valores pendentes, cancelamentos, fila, atendimento e concluídos. Os totais são calculados sobre todos os pedidos do dia, mesmo ao filtrar uma etapa. A distribuição por pagamento e os itens vendidos consideram pedidos pagos e não cancelados. Taxas de entrega são discriminadas. Valores pagos em cancelados ficam destacados para revisão. “Baixar fechamento CSV” exporta todos os pedidos e o resumo; acesso exige sessão da equipe. O relatório agrupa pela data de criação do pedido, e não pela data em que o dinheiro foi recebido.
