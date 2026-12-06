# Imagens

`public/images/logo-trailer.png`: logotipo real fornecido em `docs/logo/logo.jfif`, recortado e preparado com transparência para cabeçalho, rodapé e painel da equipe. O original permanece preservado.

`public/images/xis-hero.webp`: imagem ilustrativa de um xis prensado, gerada no Higgsfield, modelo `gpt_image_2_5`, job `406f838f-a378-45a6-b6c6-269275e43a99`, em 29/09/2026. Direção visual: sanduíche prensado, recheio aparente, iluminação quente e fundo carvão. Convertida para WebP com largura de 1536 px.

Não é fotografia fornecida pelo restaurante e não é mais usada na home (substituída pela foto real abaixo).

`public/images/xis-real.webp` (1005×450), `xis-real.avif` e as variantes `xis-real-640.*`: foto real do xis, recortada de `docs/foto_lanche/WhatsApp Image 2026-12-06 at 16.53.09.jpeg` (original preservado). Fundo removido com rembg (`isnet-general-use`), borda com anti-alias e limpeza de contaminação do fundo amarelo e da tábua, contraste e saturação levemente ajustados (+8% croma, curva S suave), sem ingredientes acrescentados nem upscale além da resolução da fonte. Exibida na hero com `<picture>` (AVIF/WebP). `docs/foto_lanche/Gemini_Generated_Image_*.jfif` é uma versão gerada por IA e não é usada no site.

Sobre a ilustração antiga: a interface exibia a identificação de imagem ilustrativa. Os demais produtos usam ícones até receberem fotografias reais. A identidade tipográfica utiliza DM Sans e Barlow Condensed instaladas localmente; ícones Lucide.

`public/images/menu/*.webp` (fotos dos cards e do detalhe do produto): recortes quadrados das capturas do Instagram do trailer em `docs/fotos_instagram/` (originais preservados), sem retoque além de recorte e redimensionamento. `xis.webp` (201009, xis com ovo e bacon) é a imagem da categoria Xis; `xis-salada.webp` (201040) é a do Xis salada; `hamburguer.webp` (201022) e `pastel.webp` (201105) foram recortados para tirar a maior parte da arte e do texto do post. O mapeamento fica em `src/components/storefront.tsx` (`productImages`, `categoryImages`); imagem cadastrada no painel tem prioridade. A captura 200956 (sacola de entrega) não é usada.
