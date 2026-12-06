# Validação do cardápio pelas fotos reais

Data: 12/10/2026. Comparação com o catálogo servido pela aplicação em http://127.0.0.1:3010/api/catalog.

## Resultado

Foram examinadas as seis fotos JPEG de cardapio_menu_real. As imagens são fotografias do cardápio impresso; as ilustrações nele não comprovam a aparência dos produtos servidos.

- 43 produtos e 5 adicionais no app.
- 42 preços divergentes; 5 preços coincidentes; 1 item não localizado nas fotos.
- Diferenças de nomes/preços entre catálogo atual e seed: nenhuma.
- Nenhum preço ou produto foi alterado nesta validação.

## Comparação de preços

| Item no app | App | Foto | Resultado |
|---|---:|---:|---|
| Xis salada | R$ 25,00 | R$ 27,00 | Divergente |
| Xis calabresa | R$ 25,00 | R$ 27,00 | Divergente |
| Xis frango | R$ 25,00 | R$ 27,00 | Divergente |
| Xis fricassê | R$ 30,00 | R$ 32,00 | Divergente |
| Xis frango catupiry | R$ 30,00 | R$ 32,00 | Divergente |
| Xis strogonoff | R$ 30,00 | R$ 35,00 | Divergente |
| Xis bacon | R$ 35,00 | R$ 37,00 | Divergente |
| Xis coração | R$ 35,00 | R$ 37,00 | Divergente |
| Xis 3 sabores (frango, bacon, coração) | R$ 35,00 | R$ 37,00 | Divergente |
| Xis 4 sabores (frango, bacon, coração, calabresa) | R$ 35,00 | R$ 40,00 | Divergente |
| Xis 5 sabores (frango, bacon, coração, calabresa, bife) | R$ 40,00 | R$ 45,00 | Divergente |
| Xis filé | R$ 40,00 | R$ 45,00 | Divergente |
| Xis picanha | R$ 40,00 | R$ 45,00 | Divergente |
| Xis lombo de porco c/ abacaxi | R$ 30,00 | R$ 32,00 | Divergente |
| Xis lombo | R$ 28,00 | R$ 30,00 | Divergente |
| Dog 1 salsicha | R$ 18,00 | R$ 20,00 | Divergente |
| Dog 2 salsichas | R$ 20,00 | R$ 22,00 | Divergente |
| Dog 1 linguiça | R$ 22,00 | R$ 24,00 | Divergente |
| Dog 2 linguiças | R$ 25,00 | R$ 27,00 | Divergente |
| Dog frango | R$ 25,00 | R$ 27,00 | Divergente |
| Hambúrguer carne | R$ 20,00 | R$ 22,00 | Divergente |
| Hambúrguer frango | R$ 20,00 | R$ 22,00 | Divergente |
| Hambúrguer coração | R$ 25,00 | R$ 27,00 | Divergente |
| Hambúrguer bacon | R$ 25,00 | R$ 27,00 | Divergente |
| Hambúrguer strogonoff | R$ 25,00 | R$ 27,00 | Divergente |
| Hambúrguer filé | R$ 30,00 | R$ 30,00 | Confere |
| Combo hambúrguer (somente carne) | R$ 30,00 | R$ 32,00 | Divergente |
| Torrada | R$ 10,00 | R$ 13,00 | Divergente |
| Prensado | R$ 13,00 | R$ 16,00 | Divergente |
| Prensado com bife | R$ 22,00 | R$ 25,00 | Divergente |
| Pastel carne | R$ 20,00 | R$ 22,00 | Divergente |
| Pastel frango | R$ 20,00 | R$ 22,00 | Divergente |
| Pastel calabresa | R$ 20,00 | R$ 22,00 | Divergente |
| Pastel coração | R$ 20,00 | R$ 22,00 | Divergente |
| Pastel queijo | R$ 20,00 | R$ 22,00 | Divergente |
| Pastel frango com catupiry | R$ 20,00 | R$ 22,00 | Divergente |
| Pastel chocolate | R$ 20,00 | R$ 22,00 | Divergente |
| Fritas 250g | R$ 20,00 | R$ 28,00 | Divergente |
| Fritas 500g | R$ 30,00 | R$ 35,00 | Divergente |
| Fritas 250g (cheddar, catupiry, bacon ou calabresa) | R$ 30,00 | R$ 40,00 | Divergente |
| Fritas 500g (cheddar, catupiry, bacon ou calabresa) | R$ 40,00 | R$ 45,00 | Divergente |
| Bauru filé | R$ 50,00 | R$ 55,00 | Divergente |
| Bauru picanha | R$ 50,00 | R$ 55,00 | Divergente |
| Cheddar | R$ 1,00 | Não localizado | Não aparece nas fotos |
| Catupiry | R$ 1,00 | R$ 1,00 | Confere |
| Ovo | R$ 1,00 | R$ 1,00 | Confere |
| Cebola | R$ 1,00 | R$ 1,00 | Confere |
| Queijo mussarela fatia | R$ 2,00 | R$ 2,00 | Confere |

## Diferenças de conteúdo e dúvidas

1. **Xis 2 sabores / Xis 3 sabores:** o impresso diz literalmente “XIS 2 SABORES (Frango, Bacon, Coração, Calabresa)” por R$ 37,00. O app possui “Xis 3 sabores (frango, bacon, coração)” por R$ 35,00. A correspondência de preço acima segue a posição da linha, mas nome e composição precisam de confirmação do estabelecimento. Não se deve converter automaticamente em “2 sabores”.
2. **Combo hambúrguer:** o impresso oferece opções frango e carne por R$ 32,00; o app restringe a “somente carne” por R$ 30,00. A imagem mostra hambúrguer, fritas e refrigerante, mas não especifica gramatura das fritas, volume da bebida ou regras de substituição. Confirmar composição antes de cadastrar as opções.
3. **Cheddar adicional:** o app oferece Cheddar por R$ 1,00; a seção de adicionais das fotos mostra apenas Catupiry, Ovo, Cebola e Queijo mussarela fatia. Cheddar aparece nas fritas especiais, mas isso não comprova disponibilidade ou preço como adicional avulso.
4. **Fritas especiais:** a foto mantém “cheddar, catupiry, bacon ou calabresa”, sem explicar combinações ou quantas escolhas são permitidas. As duas pendências de revisão continuam válidas.
5. **Ingredientes gerais:** os ingredientes-base de Xis e Hambúrguer conferem. Cachorro-quente confere em conteúdo; o impresso usa “Ketchup” e o app usa “Catchup”, diferença de grafia. As fotos não detalham ingredientes de torradas, pastéis e baurus.
6. **Xis 4 e 5 sabores:** a lista de carnes confere com o app.
7. **Cobertura:** as sete categorias de alimentos do impresso estão no app. “Combo” aparece como bloco próprio no impresso e dentro de Hambúrguer no app. Não há tabela de bebidas avulsas nas imagens.

## Evidências

- [Visão geral](<cardapio_menu_real/WhatsApp Image 2026-10-12 at 20.03.11 (1).jpeg>).
- [Xis em detalhe](<cardapio_menu_real/WhatsApp Image 2026-10-12 at 20.03.11.jpeg>).
- [Cachorros-quentes e hambúrgueres](<cardapio_menu_real/WhatsApp Image 2026-10-12 at 20.03.11 (2).jpeg>).
- [Hambúrgueres e pastéis](<cardapio_menu_real/WhatsApp Image 2026-10-12 at 20.03.10 (1).jpeg>).
- [Torradas, fritas e combo](<cardapio_menu_real/WhatsApp Image 2026-10-12 at 20.03.10 (2).jpeg>).
- [Pastéis, baurus e adicionais](<cardapio_menu_real/WhatsApp Image 2026-10-12 at 20.03.10.jpeg>).

## Atualização aplicada em 12/10/2026

A tabela acima registra a situação anterior à atualização. Conforme autorização do usuário, os preços das fotos foram aplicados ao catálogo inicial (data/seed.json) e ao banco em uso: 42 preços alterados e 47 preços conferidos pela API após a atualização. Cheddar avulso foi preservado em R$ 1,00 por não ter preço visível nas fotos. Nomes, composições, taxas de entrega e pedidos históricos foram preservados. Backup do banco e do seed guardado em .local/menu-backup-2026-10-12T23-12-26-262Z.
