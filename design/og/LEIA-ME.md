# Imagem de partilha e ícone

`og.html` → `public/og.png` (1200×630) e `icon.html` → `public/apple-touch-icon.png` (180×180).
Feitos com as fontes do próprio site. Para voltar a gerar (depois de `npm install`):

    python3 design/og/render.py "$PWD/design/og/og.html" "$PWD/public/og.png" 1200 630 .og
    python3 design/og/render.py "$PWD/design/og/icon.html" "$PWD/public/apple-touch-icon.png" 180 180 .ic

O `render.py` usa Playwright (Python) e procura as fontes em `node_modules/@fontsource`; ajusta o caminho no topo do ficheiro se o repositório estiver noutro sítio.
