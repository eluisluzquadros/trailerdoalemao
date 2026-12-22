# Imagens

`public/images/logo-trailer.png`: logotipo real fornecido em `docs/logo/logo.jfif`, recortado e preparado com transparência para cabeçalho, rodapé e painel da equipe. O original permanece preservado.

`public/images/xis-hero.webp`: imagem ilustrativa de um xis prensado, gerada no Higgsfield, modelo `gpt_image_2_5`, job `406f838f-a378-45a6-b6c6-269275e43a99`, em 29/09/2026. Direção visual: sanduíche prensado, recheio aparente, iluminação quente e fundo carvão. Convertida para WebP com largura de 1536 px.

Não é fotografia fornecida pelo restaurante e não é mais usada na home.

`public/images/xis-real.webp` (1005×450), `xis-real.avif` e as variantes `xis-real-640.*`: foto real do xis, recortada de `docs/foto_lanche/WhatsApp Image 2026-12-06 at 16.53.09.jpeg` (original preservado). Fundo removido com rembg (`isnet-general-use`), borda com anti-alias e limpeza de contaminação do fundo amarelo e da tábua, contraste e saturação levemente ajustados (+8% croma, curva S suave), sem ingredientes acrescentados nem upscale além da resolução da fonte. Foi a imagem da hero até 22/12/2026; os arquivos ficam no repositório caso o cliente prefira voltar à foto real. `docs/foto_lanche/Gemini_Generated_Image_*.jfif` é uma versão gerada por IA e não é usada no site.

Sobre a ilustração antiga: a interface exibia a identificação de imagem ilustrativa. Os demais produtos usam ícones até receberem fotografias reais. A identidade tipográfica utiliza DM Sans e Barlow Condensed instaladas localmente; ícones Lucide.

## Redesign de 22/12/2026 (Nano Banana 3)

Imagens geradas por IA a partir de `docs/mockup_nano_banana3/`, recortadas e comprimidas. **Não são fotos dos produtos reais**: a interface mostra "Imagem ilustrativa" na hero e no detalhe do lanche, e "Fotos ilustrativas" abaixo do cardápio.

- `public/images/hero/`: xis da hero (`xis-*`), ingredientes soltos (um arquivo por peça, para animar separadamente), faíscas e fumaça (`brasas-*`) e a chapa da seção "Do jeito gaúcho" (`chapa-*`).
- `public/images/menu/`: cards de 8 produtos. O vínculo produto → imagem fica em `src/lib/product-photos.ts`. Uma foto enviada pelo painel sempre substitui a ilustração.
- `public/images/mapa-trailer.svg`: mapa desenhado com dados do OpenStreetMap (ODbL, crédito exibido na página), centrado na ficha do trailer no Google Maps (-30.096505, -51.3180618). Some da página se o link do mapa no painel apontar para outra ficha.

Produtos sem imagem correspondente usam ícones por categoria (src/components/food-icons.tsx), um por categoria, iguais no filtro e no card. As capturas do Instagram em docs/fotos_instagram/ ficam como referência e não são usadas no site.

`src/app/icon.png`, `src/app/apple-icon.png` e `public/images/app-*.png` (22/12/2026): ícones do site e das notificações, preparados a partir do logotipo.
