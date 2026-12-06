# Registro de validação — 29/09/2026

## Executado e aprovado

- `npm run typecheck`: TypeScript sem erros.
- `npm run build`: build de produção Next.js concluído; rotas públicas, checkout, acompanhamento, login, administração e API.
- `npm test`: 19 testes aprovados. Incluem total calculado no servidor, taxas por bairro, retirada, quantidade inválida, adicionais incompatíveis, horários/fechamento, persistência, seed idempotente, senhas/sessões, origem, assinatura e reentrega de webhooks, valor divergente, pagamento tardio e ausência de credenciais.
- `node scripts/verify-http.mjs`: aprovado também no servidor de produção local. Catálogo, total R$ 57,00 com Centro, R$ 50,00 na retirada, bloqueio de origem externa, autenticação, cookie HttpOnly/SameSite, CRUD, exclusão protegida de categoria ocupada, produto indisponível e logout. Produto e categoria temporários removidos.
- Navegador: busca sem acentos, combinação com categoria, busca sem resultados, modal, quantidade, inclusão no carrinho, persistência após recarregar, navegação para checkout, taxa do Centro, retirada gratuita, login real e listagem administrativa de 43 produtos. Carrinho de teste limpo e sessão encerrada.
- Corrigidos durante a validação: serialização de linhas SQLite na renderização do servidor; origem padrão das requisições locais; cidades do checkout passam a acompanhar regiões cadastradas no painel.

## Limites conhecidos

Evidências visuais: `docs/vitrine-desktop.png` (largura efetiva 1441 px), `docs/vitrine-mobile.png` (390 px) e `docs/painel.png`. Nas duas larguras da vitrine, o conteúdo não excedeu a largura da janela. O tamanho normal do navegador foi restaurado.

- Não houve cobrança, envio de pedido real ou validação ponta a ponta na conta Stripe. Eventos de pagamento foram testados com fixtures locais e assinatura de teste. O fluxo externo precisa de credenciais e webhook configurados.
- Pix é pago pela chave fixa e confirmado manualmente pela equipe.
- Três produtos precisam de conferência de opções e os vínculos entre adicionais e lanches precisam ser definidos pelo restaurante.
- Foto principal ilustrativa. Não foram inventadas fotos individuais de produtos, avaliações ou pedidos históricos.
- Revisão visual manual; não equivale a auditoria completa de acessibilidade nem certificação em todos os navegadores/dispositivos.
- SQLite nativo emite aviso de recurso experimental no Node utilizado. Operação com várias instâncias exige adaptação do banco e testes de concorrência.
- Migração para nuvem, publicação e automação de backup não executadas. As orientações estão no README.

Servidor local final: `http://127.0.0.1:3010`, usando `npm start` após build.

## Revisão do hero — 07/10/2026

Substituído o parallax anterior por uma sequência GSAP com cena fixada no desktop, mudança de enquadramento/perspectiva, iluminação, textos em etapas e indicador de progresso. A máscara da imagem passa a eliminar os limites retangulares e o fundo utiliza uma iluminação contínua. Entrada e rolagem animam elementos diferentes para evitar disputa por transformações.

Versão móvel sem pin; media query de movimento reduzido não cria timelines e desativa vapor/indicador. Conferidos no navegador: desktop de largura efetiva 1441 px, movimento nos dois sentidos, saída para o cardápio e celular de 390 px sem rolagem lateral nem pin. TypeScript e build de produção aprovados. A cena usa a imagem ilustrativa existente com transformações em perspectiva; não contém modelo 3D ou render de Blender.

Evidências em docs/hero-cinema-inicio.png, docs/hero-cinema-detalhe.png e docs/hero-cinema-mobile.png. Aplicação na porta 3010.

## Pagamentos presenciais — 13/10/2026

Checkout oferece cartão na maquininha (crédito, débito, alimentação e refeição; Banrisul somente débito), Pix por chave `51981436791` e dinheiro com cálculo de troco. Migração aditiva payment_json preserva histórico. Nenhuma chamada Stripe para novos pedidos.

## Cardápio atualizado e chave Pix — 06/12/2026

Preços revisados pela pasta docs/cardapio_menu_real/atualizado_20261206; Pastel coração R$ 26,00 e Hambúrguer filé R$ 35,00 foram conferidos em zoom e corrigidos. Seção Bebidas e Xis 2 sabores adicionados. Xis 3 sabores arquivado conforme menu enviado. Histórico de pedidos permanece preservado pelos snapshots.

Checkout e acompanhamento exibem apenas a chave Pix 51981436791, com ação para copiar; QR antigo e Pix Copia e Cola deixaram de ser disponibilizados pela API. Confirmação de recebimento permanece manual.

Validação: 24 testes de regras/negócio passaram; TypeScript e build de produção passaram. Teste HTTP em banco isolado cobriu criação, repetição, autorização, Banrisul, Pix, dinheiro/troco, preparo e despacho antes de recebimento, confirmação manual, conclusão apenas após pagamento e bloqueio de recebimento em cancelados. Teste HTTP de catálogo, autenticação e CRUD passou. UI conferida em desktop e celular, incluindo seleção automática e bloqueios de Banrisul, troco de R$ 23,00 para total de R$ 27,00 pago com R$ 50,00, QR e ausência de overflow horizontal no celular. Nenhum pagamento real foi realizado.

Fila fora do horário e legibilidade: 26 testes aprovados e build concluído. Teste HTTP isolado confirmou recusa sem consentimento, persistência em queued, bloqueio de atendimento antes da abertura e liberação depois. Browser confirmou botão habilitado após marcar consentimento. Endereço/horários/entrega em 16px; rodapé em 14–16px; painel com menu e tabela em 15px, informações auxiliares em 13–14px. Conferência visual em desktop registrada em docs/checkout-fila-atendimento.png, docs/informacoes-fontes-maiores.png e docs/painel-fontes-maiores.png.

Etapas e fechamento diário: 31 testes aprovados, TypeScript e build aprovados. Cobertura de limites de meia-noite em Brasília, data inválida/bissexto, 501 pedidos no mesmo dia, totais de recebidos/pendentes/cancelados/estornados, itens e modalidades, CSV com proteção contra fórmulas. Teste HTTP isolado confirmou autenticação obrigatória para relatório/CSV, data inválida rejeitada e fluxo completo de pedidos. Browser confirmou filtros sem alteração dos totais, consulta do dia anterior sem pedidos e restauração de Hoje com 2 pedidos e R$ 175,00 confirmados; conferência mobile sem overflow horizontal de página. Nenhum pedido existente foi alterado durante a conferência. Evidência: docs/painel-fechamento-diario.png.
