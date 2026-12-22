# Próximos passos

O site está em POC com os donos do trailer. Esta lista separa o que falta para operar de verdade do que é evolução.

## Antes de usar com clientes

1. Fazer um Pix de valor baixo pelo QR Code gerado e conferir em qual conta cai. O QR usa a chave aleatória do arquivo em `docs/pix`; não foi confirmado se é a mesma conta da chave por telefone.
2. Conferir as receitas com a cozinha. As quantidades iniciais são estimativas.
3. Fazer a primeira contagem de estoque e registrar as próximas compras com preço.
4. Testar os avisos em um Android e em um iPhone reais.
5. Entregar o link dos motoboys e combinar quando trocá-lo.

## Melhorias candidatas

- Impressão da comanda na cozinha.
- Repetir o último pedido e programa de fidelidade.
- Importar compras pela nota fiscal (NFC-e), para não digitar preço e quantidade.
- Ler encartes de mercados por foto e propor ofertas para a equipe aprovar.
- Confirmação automática do Pix. Depende de um provedor que avise o pagamento e muda a decisão atual de usar só meios manuais.
- WhatsApp oficial (API da Meta) para avisos automáticos. Tem custo por mensagem e exige aprovação; confirmar a tabela vigente antes de decidir.

## Backlog: atendimento e gestão com agentes

Decisão de 22/12/2026: fora do escopo atual. O site é o primeiro passo para depois integrar ou ampliar o `skyvidya_shopagentmesh`, com o `skyvidya_gdr_agent` como referência complementar. O material do trailer dentro do shopagentmesh é mockup e não deve ser usado como dado.

- Canais possíveis: WhatsApp, chat no próprio site e voz (TTS).
- Atendimento: tirar dúvidas do cardápio, montar o pedido e informar a etapa.
- Gestão: sugerir compras, apontar margem baixa e resumir o dia.

O que já existe e um agente poderia usar: catálogo e cálculo de preço no servidor, criação de pedido com identificador que evita duplicidade, uma única função para mudar etapa e o histórico de movimentos do estoque. Ainda faltaria uma forma de acesso própria para agentes, com permissões limitadas e registro de quem fez cada ação.
