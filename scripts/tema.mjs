// Tema escuro, sem tocar no código das secções.
//
// O site tem as cores escritas nos estilos de cada elemento. Este passo do build
// (a seguir ao `astro build` e à tradução) converte as cores da paleta em variáveis
// CSS e injeta no <head> de cada página a definição dos dois temas. O tema escuro
// redefine a paleta na mesma família de azuis; dentro das ilustrações, dos cartões
// de exemplo e das secções que já são escuras, as variáveis voltam aos valores
// claros, para esses blocos ficarem exatamente como foram desenhados.
//
// O botão na navbar (site.ts) liga e desliga a classe `dark` no <html> e guarda a
// escolha no localStorage; o layout aplica-a antes de a página pintar.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';

// nome da variável → [valor no tema claro, valor no tema escuro]
const PALETA = {
  c0: ['#FFFFFF', '#0F1F3A'], // fundo das páginas e dos cartões (mais claro que #071330, o das secções escuras)
  ink: ['#0A1B3D', '#E8EEF9'], // texto principal
  mut: ['#44546B', '#A8B5CC'], // texto secundário
  blue: ['#006ADC', '#1773DD'], // azul da marca em fundos e linhas (branco por cima a 4,6:1; o texto azul usa --k-bluet)
  s1: ['#EEF2F8', '#172A47'], // superfícies suaves
  s2: ['#EEF1F5', '#172A47'],
  s3: ['#F1F3F6', '#15273F'],
  s4: ['#F2F6FC', '#172A47'],
  b1: ['#E3E8F0', '#22365A'], // linhas e contornos
  b2: ['#D5DEEA', '#24385C'],
  b3: ['#DCE3EE', '#22365A'],
  b4: ['#C9D3E2', '#2A3E62'],
  g1: ['#64738C', '#8FA0BC'], // cinzentos de apoio
  g2: ['#6B7A92', '#93A3BE'],
  g3: ['#8592A8', '#9FADC5'],
  g4: ['#5B6470', '#97A3B4'],
  g5: ['#2C3B56', '#C2CDE2'],
  g6: ['#5B6A82', '#8FA0BC'], // números dos passos, rótulos de Quem somos
  g7: ['#76849B', '#93A3BE'], // títulos inativos
  v1: ['#4B2FC4', '#A493F5'], // violeta das automações (texto)
  v2: ['#7B5CFF', '#B3A6FF'], // violeta ativo
  v3: ['#8C74FF', '#9A8CE6'], // violeta inativo (o "+")
  br1: ['rgba(10,27,61,0.12)', 'rgba(232,240,255,0.16)'],
  br2: ['rgba(10,27,61,0.14)', 'rgba(232,240,255,0.18)'],
  br3: ['rgba(10,27,61,0.16)', 'rgba(232,240,255,0.2)'],
};

// Dentro destes blocos, o tema escuro não muda nada: ilustrações e cartões-exemplo
// (.kk-as, .kk-std exceto o texto dos passos, .k-mess, .k-rep, a moldura dos projetos .pb-box),
// as secções que já são escuras (#ia e a
// faixa final com o rodapé), os botões azuis e os textos escritos por cima de fotos.
const FICAM_COMO_ESTAO =
  '.kk-as, .kk-std:not(.pr-d), .k-mess, .k-rep, .pb-box, #ia, #diagnostico, .k-dark, .k-btn, .k-btnnav, .k-cur, .sb-cap2';

// o azul como cor de texto tem variável própria: no escuro passa ao azul claro (5,6:1 em vez de 4,2:1)
const AZUL_TEXTO = ['#006ADC', '#5A9DEE'];

const defs = (i) =>
  Object.entries(PALETA)
    .map(([n, v]) => `--k-${n}:${v[i]}`)
    .concat(`--k-bluet:${AZUL_TEXTO[i]}`)
    .join(';');

const TEMA =
  `<style id="k-tema">` +
  `:root{${defs(0)};color-scheme:light}` +
  `html.dark{${defs(1)};color-scheme:dark}` +
  `html.dark :is(${FICAM_COMO_ESTAO}){${defs(0)}}` +
  `</style>`;

// troca as cores por variáveis, só dentro de estilos (style="…", <style> e ficheiros .css)
function paraVariaveis(css) {
  // primeiro o azul usado como cor de texto (não apanha background-color nem border-color)
  css = css.replace(/(^|[^-\w])color:(\s*)#006adc(?![0-9a-f])/gi, '$1color:$2var(--k-bluet)');
  // texto branco só existe sobre fundos de cor (botões, passo ativo): fica branco nos dois temas
  css = css.replace(/(^|[^-\w])color:(\s*)#(?:ffffff|fff)(?![0-9a-f])/gi, '$1color:$2white');
  for (const [nome, [claro]] of Object.entries(PALETA)) {
    const variavel = `var(--k-${nome})`;
    css = css.split(claro).join(variavel);
    if (claro.startsWith('#')) {
      css = css.split(claro.toLowerCase()).join(variavel);
      // o empacotador encurta pares repetidos (#FFFFFF → #fff)
      const [r, g, b] = [claro.slice(1, 3), claro.slice(3, 5), claro.slice(5, 7)];
      if (r[0] === r[1] && g[0] === g[1] && b[0] === b[1]) {
        css = css.replace(new RegExp(`#${r[0]}${g[0]}${b[0]}(?![0-9a-fA-F])`, 'gi'), variavel);
      }
    }
  }
  return css;
}

function tratarHtml(html) {
  html = html.replace(/style="([^"]*)"/g, (m, s) => `style="${paraVariaveis(s)}"`);
  html = html.replace(/<style( id="k-tema")?>([\s\S]*?)<\/style>/g, (m, id, s) => (id ? m : `<style>${paraVariaveis(s)}</style>`));
  return html.replace('</head>', TEMA + '</head>');
}

const ficheiros = (d) =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? ficheiros(p) : /\.(html|css)$/.test(f) ? [p] : [];
  });

let paginas = 0;
for (const f of ficheiros(DIST)) {
  const conteudo = readFileSync(f, 'utf8');
  if (f.endsWith('.css')) {
    writeFileSync(f, paraVariaveis(conteudo));
  } else {
    if (conteudo.includes('id="k-tema"')) continue; // já tratado
    writeFileSync(f, tratarHtml(conteudo));
    paginas++;
  }
}
console.log(`tema: variáveis de cor aplicadas a ${paginas} página(s)`);
