# Imagem de partilha e ícone

`og.html` → `public/og.png` (1200×630) e `icon.html` → `public/apple-touch-icon.png` (180×180).
Feitos com as fontes do próprio site. A imagem de partilha repete o título do topo da página inicial: quando o título muda, muda-se o `og.html` e gera-se de novo.

Para voltar a gerar (depois de `npm install`), na raiz do repositório:

    node design/og/render.mjs design/og/og.html public/og.png 1200 630 .og
    node design/og/render.mjs design/og/icon.html public/apple-touch-icon.png 180 180 .ic

O `render.mjs` usa o Playwright dos testes e o Chrome do computador (`PW_CHROME` aponta para o executável, se não estiver no sítio habitual) e procura as fontes em `node_modules/@fontsource`.

Quem preferir Python tem o `render.py`, que faz o mesmo (`python3 design/og/render.py "$PWD/design/og/og.html" "$PWD/public/og.png" 1200 630 .og`); usa o Playwright de Python e o Chrome em `/usr/bin/google-chrome`.
