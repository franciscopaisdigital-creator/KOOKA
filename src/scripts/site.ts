// Interações do site, sem bibliotecas.
//
// O HTML marca o que é interativo com atributos:
//   data-on-click / data-on-enter / data-on-focus = "nomeDaAcao"   → chama ACOES[nomeDaAcao]
//   data-k-pj / data-k-c / data-k-s / data-k-ex / data-k-g = "n"   → elementos ligados ao índice n
// Cada secção tem a sua função init… mais abaixo.

type Acao = (el: HTMLElement, ev: Event) => void;

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];
const telemovel = window.matchMedia('(max-width: 699px)');
const semAnimacao = window.matchMedia('(prefers-reduced-motion: reduce)');

const ACOES: Record<string, Acao> = {};

// ------------------------------------------------------------------ menu (telemóvel)
const nav = $('.k-nav');
function menu(aberto: boolean) {
  if (!nav) return;
  nav.classList.toggle('mopen', aberto);
  $('.k-mb', nav)?.setAttribute('aria-expanded', String(aberto));
}
ACOES.toggleMenu = () => menu(!nav?.classList.contains('mopen'));

// ------------------------------------------------------------------ seletor de língua
const emIngles = document.documentElement.lang.startsWith('en');
const lingua = $('.k-lang');
function menuLinguas(aberto: boolean) {
  if (!lingua) return;
  lingua.classList.toggle('open', aberto);
  $('.k-langb', lingua)?.setAttribute('aria-expanded', String(aberto));
}
ACOES.toggleLang = () => menuLinguas(!lingua?.classList.contains('open'));
document.addEventListener('click', (e) => {
  if (lingua?.classList.contains('open') && !(e.target as Element).closest('.k-lang')) menuLinguas(false);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') menuLinguas(false); });
// ------------------------------------------------------------------ menu «Serviços» (computador)
// Abre com um clique ou com o teclado (o rato por cima é tratado no CSS). Fecha com Esc (o foco volta
// ao botão), com um clique fora ou quando o foco sai do menu.
const servicos = $('.k-srv');
function menuServicos(aberto: boolean) {
  if (!servicos) return;
  servicos.classList.toggle('open', aberto);
  $('.k-srvb', servicos)?.setAttribute('aria-expanded', String(aberto));
}
ACOES.toggleServicos = () => menuServicos(!servicos?.classList.contains('open'));
document.addEventListener('click', (e) => {
  if (servicos?.classList.contains('open') && !(e.target as Element).closest('.k-srv')) menuServicos(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !servicos?.classList.contains('open')) return;
  const dentro = servicos.contains(document.activeElement);
  menuServicos(false);
  if (dentro) $('.k-srvb', servicos)?.focus();
});
servicos?.addEventListener('focusout', (e) => {
  if (!servicos.contains(e.relatedTarget as Node | null)) menuServicos(false);
});
ACOES.closeMenu = () => menu(false);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') menu(false); });
telemovel.addEventListener('change', () => menu(false));

// ------------------------------------------------------------------ projetos: o painel ativo
for (let i = 0; i < 3; i++) {
  ACOES['pickPj' + i] = (el) => {
    const sec = el.closest('section') ?? document;
    $$('.pb[data-k-pj]', sec).forEach((p) => p.classList.toggle('on', p.dataset.kPj === String(i)));
  };
}

// ------------------------------------------------------------------ em sintonia
// A lista "hoje → com a KOOKA" risca-se uma vez, quando a secção inteira está à vista
// (ou, se for mais alta que o ecrã, quando a lista inteira está à vista). As janelas só
// mudam quando se carrega no interruptor.
function initSintonia() {
  const lista = $('.k-dp');
  if (!lista) return;
  const sec = lista.closest('section') ?? lista;
  lista.classList.add('arm');
  const verificar = () => {
    const vh = window.innerHeight;
    const topo = nav ? Math.max(0, nav.getBoundingClientRect().bottom) : 0;
    const espaco = vh - topo;
    const r0 = sec.getBoundingClientRect();
    const r = r0.height <= espaco ? r0 : lista.getBoundingClientRect();
    const visto = Math.min(r.bottom, vh) - Math.max(r.top, topo);
    // «r.top < topo - 2»: quem salta por cima desse momento (roda do rato aos saltos, Page Down, uma âncora)
    // já o passou; sem isto a lista ficava por riscar e as frases novas nunca apareciam.
    if (visto >= Math.min(r.height, espaco) - 2 || r.top < topo - 2) {
      lista.classList.add('on');
      document.removeEventListener('scroll', verificar);
      window.removeEventListener('resize', verificar);
    }
  };
  document.addEventListener('scroll', verificar, { passive: true });
  window.addEventListener('resize', verificar);
  verificar();
}
function janelas(kooka: boolean, el: HTMLElement) {
  const sec = el.closest('section') ?? document;
  $('.k-mess', sec)?.classList.toggle('tidy', kooka);
  const [a, k] = $$('.k-seg', sec);
  a?.classList.toggle('on', !kooka);
  k?.classList.toggle('on', kooka);
  a?.setAttribute('aria-pressed', String(!kooka));
  k?.setAttribute('aria-pressed', String(kooka));
}
ACOES.pickAntes = (el) => janelas(false, el);
ACOES.pickKooka = (el) => janelas(true, el);

// ------------------------------------------------------------------ página de websites: planos por mês ou por ano
// O botão põe a classe .ano na secção e o CSS troca o valor que se vê (os dois estão sempre no HTML).
function periodo(ano: boolean, el: HTMLElement) {
  const sec = el.closest('section');
  if (!sec) return;
  sec.classList.toggle('ano', ano);
  const [m, a] = $$('.k-seg', sec);
  m?.classList.toggle('on', !ano);
  a?.classList.toggle('on', ano);
  m?.setAttribute('aria-pressed', String(!ano));
  a?.setAttribute('aria-pressed', String(ano));
}
ACOES.pickMes = (el) => periodo(false, el);
ACOES.pickAno = (el) => periodo(true, el);

// ------------------------------------------------------------------ página de websites: o que entra em cada pacote
// O interruptor põe a classe p0 / p1 / p2 na secção e o CSS mostra o estado de cada peça nesse pacote
// (os três estados estão sempre no HTML).
ACOES.pickPacote = (el) => {
  const sec = el.closest('section');
  if (!sec) return;
  const botoes = $$('.k-seg', sec);
  const escolhido = botoes.indexOf(el);
  if (escolhido < 0) return;
  botoes.forEach((b, i) => {
    b.classList.toggle('on', i === escolhido);
    b.setAttribute('aria-pressed', String(i === escolhido));
    sec.classList.toggle(`p${i}`, i === escolhido);
  });
};

// ------------------------------------------------------------------ peça a peça
// A secção fica presa ao topo enquanto se faz scroll por ela. Primeiro gesto (>40px): o título
// sai e a Estratégia entra em foco. Depois, uma peça por cada 260px; oito estados (sete peças e o
// extra das automações). No computador os desenhos ficam no palco à direita; no telemóvel,
// cada desenho vai para dentro do seu item.
const PP_PRIMEIRO = 40;
const PP_PASSO = 260;
function initPecas() {
  const pp = $('.pp:not(.pp-ac)'); // a página de websites tem a mesma secção em acordeão: initPecasPacote
  if (!pp) return;
  const casa = $('[data-pp-home]', pp);
  const desenhos = $$('.kk-as[data-k-c]', pp).sort((a, b) => Number(a.dataset.kC) - Number(b.dataset.kC));
  const itens = $$('.pp-it[data-k-c]', pp);
  const arrumar = () => {
    desenhos.forEach((d) => {
      if (telemovel.matches) {
        const pan = $('.pp-pan', itens.find((it) => it.dataset.kC === d.dataset.kC) ?? pp);
        if (pan && d.parentElement !== pan) pan.appendChild(d);
      } else if (casa) {
        casa.before(d);
      }
    });
  };
  arrumar();
  telemovel.addEventListener('change', arrumar);

  let atual = -2;
  let gesto: 'nada' | 'nosso' | 'nativo' = 'nada'; // gesto de toque em curso (telemóvel)
  let alvo = -2;
  let cadencia = 0;
  let jaSaiu = false;
  // Telemóvel: a peça aberta (com a ilustração) tem de caber no ecrã. Calculamos onde vai ficar
  // quando as transições acabarem e, se passar do fundo, subimos a lista o necessário,
  // sem deixar o título da peça ir para baixo da barra de navegação.
  const grelha = $('.pp-g', pp);
  const titulo = $('.pp-t', pp);
  const encaixar = (i: number) => {
    if (!grelha || !titulo) return;
    if (!telemovel.matches || i < 0) { grelha.style.setProperty('--pp-sobe', '0px'); return; }
    const aberto = $(`.pp-it[data-k-c="${i}"]`, pp);
    const lista = aberto?.parentElement;
    const moldura = $('.pp-frame', pp);
    if (!aberto || !lista || !moldura) return;
    const estilo = getComputedStyle(moldura);
    const topo = parseFloat(estilo.paddingTop) || 0;
    const tituloAgora = titulo.offsetHeight + (parseFloat(getComputedStyle(titulo).marginBottom) || 0);
    let y = topo + (lista.getBoundingClientRect().top - grelha.getBoundingClientRect().top - tituloAgora);
    let cimaAberto = 0;
    let fundo = 0;
    for (const filho of Array.from(lista.children) as HTMLElement[]) {
      const d = filho.querySelector<HTMLElement>('.kk-inc-d');
      let h = filho.offsetHeight;
      if (d) {
        const pan = d.firstElementChild as HTMLElement | null;
        h -= d.offsetHeight + (parseFloat(getComputedStyle(d).marginTop) || 0);
        if (filho === aberto) h += (pan?.scrollHeight ?? 0) + 6 + 6;
      }
      if (filho === aberto) cimaAberto = y;
      y += h;
      if (filho === aberto) fundo = y;
      // a última peça leva o link "Ver o que automatizamos" logo a seguir
      if (filho.classList.contains('pp-xl') && i === 7) fundo = y;
    }
    const sobe = Math.max(0, Math.min(fundo - (moldura.clientHeight - 24), cimaAberto - topo - 8));
    grelha.style.setProperty('--pp-sobe', `${Math.round(sobe)}px`);
  };
  const aplicar = (i: number) => {
    if (i === atual) return;
    atual = i;
    pp.classList.add('in');
    pp.classList.toggle('gone', i >= 0);
    if (i >= 0) jaSaiu = true;
    pp.classList.toggle('was', jaSaiu);
    $$('[data-k-c]', pp).forEach((el) => el.classList.toggle('on', el.dataset.kC === String(i)));
    encaixar(i);
  };
  // As peças passam sempre uma a uma, mesmo num scroll grande: o índice mostrado
  // aproxima-se do alvo um passo de cada vez, com uma pausa entre passos.
  const seguir = () => {
    if (atual === alvo) { cadencia = 0; return; }
    aplicar(atual + Math.sign(alvo - atual));
    cadencia = window.setTimeout(seguir, 280);
  };
  const mostrar = (i: number, direto = false) => {
    alvo = i;
    if (direto || semAnimacao.matches) {
      if (cadencia) { clearTimeout(cadencia); cadencia = 0; }
      aplicar(i);
      return;
    }
    if (!cadencia) seguir();
  };
  const posicao = () => -pp.getBoundingClientRect().top;
  const atualizar = () => {
    if (telemovel.matches && gesto === 'nosso') return;
    const p = posicao();
    mostrar(p > PP_PRIMEIRO ? Math.min(7, Math.floor((p - PP_PRIMEIRO) / PP_PASSO)) : -1);
  };
  let raf = 0;
  const pedir = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; atualizar(); }); };
  document.addEventListener('scroll', pedir, { passive: true });
  window.addEventListener('resize', pedir);

  // o título entra quando a moldura chega ao ecrã
  const moldura = $('.pp-frame', pp) ?? pp;
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((e) => {
      if (e.some((x) => x.isIntersecting && x.intersectionRatio >= 0.35)) { pp.classList.add('in'); io.disconnect(); }
    }, { threshold: [0.35] });
    io.observe(moldura);
  } else pp.classList.add('in');
  atualizar();

  for (let i = 0; i < 8; i++) {
    ACOES['go' + i] = () => {
      mostrar(i, true);
      const alvo = PP_PRIMEIRO + i * PP_PASSO + PP_PASSO / 2;
      window.scrollBy({ top: alvo - posicao(), behavior: semAnimacao.matches ? 'auto' : 'smooth' });
    };
  }
  // Telemóvel: cada gesto avança (ou recua) uma peça, seja curto ou longo.
  // Enquanto a secção está presa no ecrã, a página fica trancada (overflow hidden no html): não há
  // scroll nativo nem embalo, e somos nós a deslizar de peça em peça. Trancar é também o que corta
  // o embalo no Safari do iPhone, que ignora o scrollTo a meio de um gesto longo. Nos extremos
  // (título ou última peça), o gesto para fora destranca e leva a página para fora da secção.
  const moldura2 = $('.pp-frame', pp) ?? pp;
  const fim = () => pp.offsetHeight - moldura2.offsetHeight;
  const posDe = (i: number) => (i < 0 ? 0 : Math.min(fim(), PP_PRIMEIRO + i * PP_PASSO + PP_PASSO / 2));
  const html = document.documentElement;
  let nosso = 0;
  // 'instant' e não 'auto': o html tem scroll-behavior:smooth, e 'auto' seguiria esse suave
  const irPara = (top: number, suave: boolean) => {
    clearTimeout(nosso);
    nosso = window.setTimeout(() => { nosso = 0; }, suave ? 700 : 80);
    window.scrollBy({ top: top - posicao(), behavior: suave && !semAnimacao.matches ? 'smooth' : 'instant' });
  };
  const trancado = () => html.classList.contains('pp-trava');
  const trancar = () => html.classList.add('pp-trava');
  const destrancar = () => html.classList.remove('pp-trava');
  const naSeccao = (p = posicao()) => p >= -2 && p <= fim() + 2;
  let y0 = 0;
  pp.addEventListener('touchstart', (e) => {
    if (!telemovel.matches || e.touches.length !== 1) { gesto = 'nativo'; return; }
    y0 = e.touches[0].clientY;
    gesto = naSeccao() ? 'nosso' : 'nativo';
    if (gesto === 'nosso') trancar();
  }, { passive: true });
  pp.addEventListener('touchmove', (e) => {
    if (gesto === 'nosso' && e.cancelable) e.preventDefault();
  }, { passive: false });
  pp.addEventListener('touchend', (e) => {
    if (gesto !== 'nosso') { gesto = 'nada'; return; }
    gesto = 'nada';
    const dy = y0 - (e.changedTouches[0]?.clientY ?? y0); // > 0: dedo subiu, ir para baixo
    if (Math.abs(dy) < 30) return;
    const i = atual + Math.sign(dy);
    if (i < -1 || i > 7) {
      // sair da secção: destrancar e levar a página um bocado para cima ou para baixo
      destrancar();
      const salto = Math.round(window.innerHeight * 0.6);
      irPara(i < -1 ? -salto : fim() + salto, true);
      return;
    }
    mostrar(i, true);
    irPara(posDe(i), true);
  });
  // Um gesto feito fora da secção cujo embalo a atravessa: trancamos à entrada (título ao vir de
  // cima, última peça ao vir de baixo). Só scroll feito com o dedo; links e cliques passam livres.
  let antes = posicao();
  let dedo = false;
  let ultimoToque = 0;
  document.addEventListener('touchstart', () => { dedo = true; }, { passive: true });
  document.addEventListener('touchend', () => { dedo = false; ultimoToque = Date.now(); }, { passive: true });
  document.addEventListener('scroll', () => {
    const p = posicao();
    if (!telemovel.matches) { antes = p; return; }
    // segurança: fora da secção a página nunca fica trancada (ex.: link do menu)
    if (trancado() && !nosso && !naSeccao(p)) destrancar();
    const toque = dedo || Date.now() - ultimoToque < 1500;
    if (toque && !nosso && !trancado()) {
      const f = fim();
      if (antes < 0 && p > 0) { trancar(); mostrar(-1, true); irPara(0, false); antes = 0; return; }
      if (antes > f && p < f) { trancar(); mostrar(7, true); irPara(f, false); antes = f; return; }
    }
    antes = p;
  }, { passive: true });
  telemovel.addEventListener('change', destrancar);

  // os itens são div role="button": Enter e espaço também os ativam
  itens.forEach((it) => it.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); it.click(); }
  }));
}

// ------------------------------------------------------------------ IA: cada linha corre uma vez
// quando chega à altura dos olhos (o centro da linha passa ~45% do ecrã, a contar de cima).
function initIA() {
  const linhas = $$('.k-ex[data-k-ex]');
  if (!linhas.length) return;
  const verificar = () => {
    let faltam = 0;
    linhas.forEach((l) => {
      if (l.classList.contains('go')) return;
      const b = l.getBoundingClientRect();
      if (b.top + b.height / 2 <= window.innerHeight * 0.45) l.classList.add('go');
      else faltam++;
    });
    if (!faltam) { document.removeEventListener('scroll', verificar); window.removeEventListener('resize', verificar); }
  };
  document.addEventListener('scroll', verificar, { passive: true });
  window.addEventListener('resize', verificar);
  verificar();
}

// ------------------------------------------------------------------ automações: o percurso do «Como funciona»
// O impulso percorre cada linha uma vez, quando ela entra no ecrã. No computador as três linhas entram juntas
// e o CSS dá-lhes o atraso em sequência; no telemóvel (percurso na vertical) cada uma arranca quando aparece.
// Sem movimento (prefers-reduced-motion), o CSS desliga a animação.
function initFluxo() {
  const linhas = $$('.af-ln');
  if (!linhas.length || !('IntersectionObserver' in window)) return;
  const obs = new IntersectionObserver(
    (entradas) => entradas.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('go');
      obs.unobserve(e.target);
    }),
    { rootMargin: '0px 0px -22% 0px' },
  );
  linhas.forEach((l) => obs.observe(l));
}

// ------------------------------------------------------------------ cinco passos
for (let i = 0; i < 5; i++) {
  ACOES['pickStep' + i] = (el) => {
    const sec = el.closest('section') ?? document;
    $$('[data-k-s]', sec).forEach((x) => {
      const n = Number(x.dataset.kS);
      x.classList.toggle('on', n === i);
      x.classList.toggle('done', n < i);
    });
    const wrap = $('.pr-wrap', sec);
    if (wrap) wrap.className = wrap.className.replace(/\bp\d\b/, 'p' + i);
  };
}

// ------------------------------------------------------------------ níveis de controlo (automações)
// Três separadores: o rato por cima, o clique, o toque e o foco escolhem o nível; as setas mudam de nível.
// O marcador desliza para o nível escolhido: --kx/--ky dizem onde está o botão desse nível dentro da lista
// (lado a lado no computador, uns por baixo dos outros no telemóvel). O exemplo ao lado muda só com CSS,
// pela classe n0/n1/n2 da caixa.
function initNiveis() {
  const caixa = $('.au-nv');
  const marcador = caixa && $('.au-nv-m', caixa);
  if (!caixa || !marcador) return;
  const niveis = $$<HTMLButtonElement>('[role=tab]', caixa);
  const paineis = $$('[role=tabpanel]', caixa);
  let atual = Math.max(0, niveis.findIndex((n) => n.classList.contains('on')));
  const colocar = (animado: boolean) => {
    if (!animado) marcador.style.transition = 'none';
    // de pé (níveis uns por baixo dos outros), a explicação aberta fica sempre depois do nível escolhido:
    // a posição final do nível é a soma das alturas dos níveis que estão antes dele
    const dePe = getComputedStyle(niveis[0].parentElement!).display === 'contents';
    const y = niveis.slice(0, atual).reduce((soma, n) => soma + n.offsetHeight, 0);
    marcador.style.setProperty('--kx', (dePe ? 0 : niveis[atual].offsetLeft) + 'px');
    marcador.style.setProperty('--ky', (dePe ? y : 0) + 'px');
    if (!animado) { void marcador.offsetWidth; marcador.style.transition = ''; }
  };
  const escolher = (i: number) => {
    if (i === atual) return;
    atual = i;
    niveis.forEach((n, j) => {
      n.classList.toggle('on', j === i);
      n.setAttribute('aria-selected', String(j === i));
      n.tabIndex = j === i ? 0 : -1;
    });
    paineis.forEach((p, j) => p.classList.toggle('on', j === i));
    caixa.className = caixa.className.replace(/\bn\d\b/, 'n' + i);
    colocar(true);
  };
  const comRato = window.matchMedia('(hover: hover)');
  niveis.forEach((n, i) => {
    n.addEventListener('click', () => escolher(i));
    n.addEventListener('focus', () => escolher(i));
    n.addEventListener('mouseenter', () => { if (comRato.matches) escolher(i); });
    n.addEventListener('keydown', (e) => {
      const para = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: niveis.length - 1 }[e.key];
      if (para === undefined) return;
      e.preventDefault();
      niveis[(para + niveis.length) % niveis.length].focus();
    });
  });
  colocar(false);
  window.addEventListener('resize', () => colocar(false));
  document.fonts?.ready.then(() => colocar(false));
}

// ------------------------------------------------------------------ quem somos
function aplicarVista(sb: HTMLElement, v: 'duo' | 'd' | 'f') {
  sb.className = sb.className.replace(/\bv-(duo|d|f)\b/, 'v-' + v);
  // No telemóvel, as vistas de cada pessoa são modais: enquanto uma está aberta,
  // a página por trás não faz scroll.
  document.documentElement.style.overflow = telemovel.matches && v !== 'duo' ? 'hidden' : '';
  if (telemovel.matches && v !== 'duo') {
    const folha = $<HTMLElement>(`.sb-t-${v}`, sb);
    if (folha) { folha.scrollTop = 0; requestAnimationFrame(() => fotoNoFundo(folha)); }
  }
}
// No modal do telemóvel, a foto flutua no fim do texto (o texto contorna-a) e assenta no fundo
// da folha: um espaçador invisível antes dela empurra-a para baixo. Acerta-se em poucas passagens,
// porque a altura do texto depende da largura que a foto lhe deixa.
const FOLGA_FUNDO = 32;
function fotoNoFundo(folha: HTMLElement) {
  const esp = $<HTMLElement>('.sb-mesp', folha);
  const foto = $<HTMLElement>('.sb-mfoto', folha);
  if (!esp || !foto) return;
  const texto = [...folha.children].filter((c) => c !== esp && c !== foto) as HTMLElement[];
  const topo = parseFloat(getComputedStyle(folha).paddingTop) || 0;
  let altura = 0;
  for (let i = 0; i < 12; i++) {
    folha.style.setProperty('--sb-esp', `${altura}px`);
    const fimTexto = Math.max(...texto.map((c) => c.offsetTop + c.offsetHeight));
    // folga depois dos links; só sobe, para não oscilar (o texto muda de largura conforme a foto desce)
    const nova = Math.max(0, Math.max(folha.clientHeight, fimTexto + FOLGA_FUNDO) - topo - foto.offsetHeight);
    if (nova - altura < 1) break;
    altura = nova;
  }
  // acerto final: o fundo da foto coincide com o fim do scroll da folha
  const sobra = folha.scrollHeight - (foto.offsetTop + foto.offsetHeight);
  if (sobra > 0) folha.style.setProperty('--sb-esp', `${altura + sobra}px`);
}
const vista = (v: 'duo' | 'd' | 'f'): Acao => (el) => {
  const sb = el.closest<HTMLElement>('.sb');
  if (sb) aplicarVista(sb, v);
};
ACOES.sbDuo = vista('duo');
ACOES.sbPickD = vista('d');
ACOES.sbPickF = vista('f');
// Fechar o modal com Escape ou tocando no fundo escurecido.
function initQuemSomos() {
  const sb = $('.sbs');
  if (!sb) return;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && telemovel.matches) aplicarVista(sb, 'duo');
  });
  sb.addEventListener('click', (e) => {
    if (telemovel.matches && e.target === sb) aplicarVista(sb, 'duo');
  });
  telemovel.addEventListener('change', () => { document.documentElement.style.overflow = ''; });
  const reajustar = () => {
    if (!telemovel.matches) return;
    const aberta = $<HTMLElement>('.sbs.v-d .sb-t-d, .sbs.v-f .sb-t-f');
    if (aberta) fotoNoFundo(aberta);
  };
  window.addEventListener('resize', reajustar);
  document.fonts?.ready.then(reajustar);
}

// ------------------------------------------------------------------ formulário do diagnóstico
function initFormulario() {
  const caixa = $('.fd');
  const form = $<HTMLFormElement>('form[data-form="diagnostico"]');
  if (!caixa || !form) return;
  form.noValidate = true;
  const campo = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  const erro = $('.fd-err', form);
  // O mesmo formulário serve o diagnóstico e o pedido de proposta (components/Formulario.astro).
  const proposta = caixa.dataset.modo === 'proposta';
  // Os passos são 0, 1 e 2. No pedido de proposta sem pacote no endereço há um passo antes, o -1:
  // a escolha do pacote (no HTML, a classe «fsp» e o passo .fd-sp).
  let passo = 0;
  let primeiro = 0; // até onde o «Voltar» recua
  // Anti-robôs: quanto tempo passou desde que a página abriu (o worker ignora envios em menos de 3 s)
  // e um token novo do Turnstile depois de cada tentativa (cada token só serve uma vez).
  const inicio = performance.now();
  const novoTurnstile = () => (window as unknown as { turnstile?: { reset(): void } }).turnstile?.reset();

  const irPara = (n: number) => {
    passo = n;
    caixa.className = caixa.className.replace(/\bfs[\dp]\b/, n < 0 ? 'fsp' : 'fs' + n);
    caixa.scrollIntoView({ block: 'start', behavior: semAnimacao.matches ? 'auto' : 'smooth' });
    // o foco vai para o primeiro campo à vista (no pedido de proposta, há campos que só aparecem nas automações)
    $$<HTMLElement>('.fd-s' + n + ' .fd-in', form).find((c) => c.offsetParent !== null)?.focus({ preventScroll: true });
  };

  // ---- pedido de proposta: o pacote
  // Cada pacote é um botão de escolha (name="pacote") no passo da escolha. O que está escolhido decide:
  // a linha «Pacote: …» por cima do formulário, e o que o passo 2 pede: a tarefa a automatizar (automações),
  // o que o software deve fazer (software) ou só as notas (websites).
  const pacotes = $$<HTMLInputElement>('input[name="pacote"]', form);
  const pacoteEscolhido = () => pacotes.find((r) => r.checked);
  const mostrarPacote = () => {
    const r = pacoteEscolhido();
    const servico = r?.dataset.servico;
    caixa.classList.toggle('pk', !!r);
    caixa.classList.toggle('sv-web', servico === 'websites');
    caixa.classList.toggle('sv-auto', servico === 'automacoes');
    caixa.classList.toggle('sv-soft', servico === 'software');
    // nas automações e no software, a pergunta do que se quer é obrigatória; o exemplo dentro do campo
    // e o seu nome (para leitores de ecrã) são os do serviço, já na língua da página
    const tarefa = campo('tarefa');
    tarefa.required = servico === 'automacoes' || servico === 'software';
    const exemplo = $(`[data-ex="${servico}"]`, form)?.textContent;
    const pergunta = $(servico === 'software' ? '.fd-q.fd-so-soft' : '.fd-q.fd-so-auto', form)?.textContent;
    if (exemplo) tarefa.placeholder = exemplo;
    if (pergunta) tarefa.setAttribute('aria-label', pergunta);
    const cartao = r?.closest('label');
    if (!r || !cartao) return;
    // o nome e o investimento vêm do próprio cartão, que já está na língua da página
    $('[data-pk-nome]', caixa)!.textContent = $('.fd-pko-c', cartao)!.textContent;
    $('[data-pk-inv]', caixa)!.textContent = $('.fd-pko-i', cartao)!.textContent;
    $<HTMLAnchorElement>('[data-pk-trocar]', caixa)!.href = (emIngles ? '/en' : '') + r.dataset.trocar;
  };
  // /proposta/?pacote=<id>: se o id for de um pacote que existe, fica escolhido
  const pacoteDoEndereco = () => {
    const id = new URLSearchParams(location.search).get('pacote');
    const r = pacotes.find((x) => x.value === id);
    if (r) r.checked = true;
    mostrarPacote();
    return !!r;
  };
  if (proposta) {
    pacotes.forEach((r) => r.addEventListener('change', () => {
      mostrarPacote();
      // o endereço acompanha a escolha: quem recarregar ou partilhar a página fica no mesmo pacote
      history.replaceState(null, '', '?pacote=' + r.value);
    }));
    if (pacoteDoEndereco()) {
      caixa.className = caixa.className.replace(/\bfs[\dp]\b/, 'fs0');
    } else {
      passo = primeiro = -1;
      caixa.classList.add('esc'); // veio pela escolha: o primeiro passo ganha um «Voltar»
    }
  }

  // valida só os campos visíveis do passo atual
  const passoValido = () => {
    if (passo < 0) {
      if (pacoteEscolhido()) return true;
      pacotes[0]?.focus();
      pacotes[0]?.reportValidity();
      return false;
    }
    const campos = $$<HTMLInputElement | HTMLTextAreaElement>('.fd-s' + passo + ' .fd-in', form)
      .filter((c) => c.offsetParent !== null);
    for (const c of campos) {
      c.value = c.value.trim();
      if (c.name === 'telemovel' && caixa.classList.contains('call') && !c.value) {
        c.focus(); // primeiro o foco (ao focar, o erro limpa-se), depois o erro
        caixa.classList.add('telerr');
        return false;
      }
      if (!c.checkValidity()) { c.reportValidity(); return false; }
    }
    return true;
  };

  ACOES.next = () => { if (passoValido()) irPara(Math.min(2, passo + 1)); };
  ACOES.back = () => irPara(Math.max(primeiro, passo - 1));

  ACOES.toggleSite = (el) => {
    const sem = !caixa.classList.contains('nosite');
    caixa.classList.toggle('nosite', sem);
    el.setAttribute('aria-checked', String(sem));
    campo('sem_site').value = sem ? 'sim' : 'nao';
    campo('website').required = !sem;
    campo('atividade').required = sem;
  };
  ACOES.toggleCall = (el) => {
    const ligar = !caixa.classList.contains('call');
    caixa.classList.toggle('call', ligar);
    caixa.classList.remove('telerr');
    el.setAttribute('aria-checked', String(ligar));
    campo('ligar').value = ligar ? 'sim' : 'nao';
    campo('telemovel').required = ligar;
  };
  ACOES.telFocus = () => caixa.classList.remove('telerr');
  campo('telemovel').addEventListener('input', () => caixa.classList.remove('telerr'));
  for (let i = 0; i < 12; i++) {
    ACOES['tg' + i] = (el) => {
      const on = !el.classList.contains('on');
      el.classList.toggle('on', on);
      el.setAttribute('aria-pressed', String(on));
    };
  }
  ACOES.again = () => {
    form.reset();
    $$('.fd-chip', form).forEach((c) => { c.classList.remove('on'); c.setAttribute('aria-pressed', 'false'); });
    caixa.classList.remove('sent', 'telerr', 'senderr', 'nosite');
    caixa.classList.add('call');
    $('.fd-ck', form)?.setAttribute('aria-checked', 'false');
    $('.fd-call', form)?.setAttribute('aria-checked', 'true');
    campo('website').required = true;
    campo('atividade').required = false;
    campo('telemovel').required = true;
    novoTurnstile();
    // no pedido de proposta, o pacote volta a ser o do endereço (limpar o formulário desmarcou-o)
    irPara(proposta && !pacoteDoEndereco() ? -1 : 0);
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    // Enter num campo antes do último passo: avança, em vez de enviar o formulário a meio
    if (passo < 2) { ACOES.next(form, e); return; }
    if (caixa.classList.contains('busy') || !passoValido()) return;
    const dados = Object.fromEntries(new FormData(form)) as Record<string, unknown>;
    dados.objetivos = $$<HTMLButtonElement>('.fd-chip.on', form).map((c) => c.value);
    // pedido de proposta de um website: a tarefa a automatizar não se pede, por isso não segue
    if (proposta && caixa.classList.contains('sv-web')) dados.tarefa = '';
    dados.tempo = Math.round(performance.now() - inicio);
    caixa.classList.add('busy');
    caixa.classList.remove('senderr');
    try {
      const r = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(dados),
      });
      const corpo = await r.json().catch(() => ({}));
      if (!r.ok || !corpo.ok) {
        const msgs = [corpo.mensagem, ...Object.values(corpo.erros ?? {})].filter(Boolean);
        throw new Error(msgs.join(' ') || (emIngles
          ? "We couldn't send your request. Please try again in a moment."
          : 'Não conseguimos enviar o pedido. Tenta outra vez daqui a pouco.'));
      }
      caixa.classList.add('sent');
      caixa.scrollIntoView({ block: 'start', behavior: semAnimacao.matches ? 'auto' : 'smooth' });
    } catch (err) {
      if (erro) erro.textContent = err instanceof TypeError
        ? (emIngles
          ? "No internet connection? We couldn't send your request. Please try again."
          : 'Sem ligação à internet? Não conseguimos enviar o pedido. Tenta outra vez.')
        : (err as Error).message;
      caixa.classList.add('senderr');
      novoTurnstile();
    } finally {
      caixa.classList.remove('busy');
    }
  });
}

// ------------------------------------------------------------------ ligar as ações ao HTML
document.addEventListener('click', (e) => {
  const el = (e.target as Element).closest<HTMLElement>('[data-on-click]');
  if (el) ACOES[el.dataset.onClick!]?.(el, e);
});
document.addEventListener('focusin', (e) => {
  const el = (e.target as Element).closest<HTMLElement>('[data-on-focus]');
  if (el && el === e.target) ACOES[el.dataset.onFocus!]?.(el, e);
});
$$('[data-on-enter]').forEach((el) => el.addEventListener('mouseenter', (e) => ACOES[el.dataset.onEnter!]?.(el, e)));

// ------------------------------------------------------------------ acordeões
// Os <details> (perguntas frequentes e «O que inclui» dos pacotes) abrem e fecham com uma
// transição de altura. Sem JavaScript, ou com movimento reduzido, abrem e fecham como sempre.
// Regra do site: tudo o que abre e fecha usa esta mesma transição (280 ms, cubic-bezier(.2,.7,.2,1)).
function initPerguntas() {
  const DURACAO = 280;
  const CURVA = 'cubic-bezier(.2,.7,.2,1)';
  $$<HTMLDetailsElement>('.k-faq details, details.ws-inc').forEach((d) => {
    const resumo = $<HTMLElement>('summary', d);
    if (!resumo) return;
    let anim: Animation | null = null;
    resumo.addEventListener('click', (e) => {
      if (semAnimacao.matches) return;
      e.preventDefault();
      // As alturas medem-se com frações de píxel, e a de chegada é exatamente aquela em que o elemento vai
      // ficar parado. Com números redondos (offsetHeight, scrollHeight) ou sem contar a borda do próprio
      // <details>, a animação acabava a 1 px do sítio e tudo o que está por baixo dava um salto no fim.
      const altura = () => d.getBoundingClientRect().height;
      const inicio = altura();
      const abrir = !d.open || d.dataset.aFechar === '1';
      anim?.cancel();
      d.style.overflow = '';
      let fim: number;
      if (abrir) {
        delete d.dataset.aFechar;
        d.open = true;
        fim = altura(); // aberto e sem animação: a altura final verdadeira
      } else {
        d.dataset.aFechar = '1';
        // fechado, fica do topo do <details> até ao fim do resumo, mais o espaço e a borda de baixo
        const cs = getComputedStyle(d);
        fim = resumo.getBoundingClientRect().bottom - d.getBoundingClientRect().top
          + parseFloat(cs.paddingBottom) + parseFloat(cs.borderBottomWidth);
      }
      d.style.overflow = 'hidden';
      anim = d.animate({ height: [`${inicio}px`, `${fim}px`] }, { duration: DURACAO, easing: CURVA });
      anim.onfinish = () => {
        if (!abrir) d.open = false;
        delete d.dataset.aFechar;
        d.style.overflow = '';
        anim = null;
      };
    });
  });
}

// ------------------------------------------------------------------ página de websites: as peças em acordeão
// A secção da página inicial sem o scroll preso: abre-se uma peça com um clique (ou Enter / espaço no nome).
// Há sempre uma aberta enquanto o desenho está ao lado; quando o desenho abre dentro da peça (ecrãs
// estreitos), carregar na peça aberta fecha-a.
function initPecasPacote() {
  const sec = $('.pp-ac');
  if (!sec) return;
  const estreito = window.matchMedia('(max-width: 1099px)');
  const casa = $('[data-pp-home]', sec);
  const itens = $$('.kk-inc[data-k-c]', sec);
  const desenhos = $$('.kk-as[data-k-c]', sec);
  const arrumar = () => {
    desenhos.forEach((d) => {
      if (estreito.matches) {
        const pan = $('.pp-pan', itens.find((it) => it.dataset.kC === d.dataset.kC) ?? sec);
        if (pan && d.parentElement !== pan) pan.appendChild(d);
      } else if (casa && d.parentElement !== casa.parentElement) casa.before(d);
    });
  };
  const abrir = (i: number) => {
    [...itens, ...desenhos].forEach((el) => el.classList.toggle('on', el.dataset.kC === String(i)));
    itens.forEach((it) => $('.wq-b', it)?.setAttribute('aria-expanded', String(it.dataset.kC === String(i))));
  };
  arrumar();
  abrir(0);
  estreito.addEventListener('change', () => {
    arrumar();
    if (!estreito.matches && !itens.some((it) => it.classList.contains('on'))) abrir(0);
  });
  itens.forEach((it) => it.addEventListener('click', () => {
    const aberta = it.classList.contains('on');
    if (aberta && !estreito.matches) return;
    abrir(aberta ? -1 : Number(it.dataset.kC));
  }));
}

// ------------------------------------------------------------------ pacotes (/websites/)
// Com tudo fechado, os cartões de cada linha têm a mesma altura. Para que nada mude de sítio quando
// se abre o «O que inclui» de um deles (nem nesse, nem nos outros), cada cartão guarda a folga que
// lhe falta para chegar ao mais alto da linha (--ws-folga, usada no CSS por baixo da frase «para quem é»).
function initPacotes() {
  const lista = $<HTMLElement>('.ws-pcs');
  if (!lista) return;
  const cartoes = $$<HTMLElement>('.ws-pc', lista);
  const igualar = () => {
    cartoes.forEach((c) => c.style.removeProperty('--ws-folga'));
    lista.style.alignItems = 'start'; // para medir a altura que cada cartão tem por si
    const linhas = new Map<number, { cartao: HTMLElement; altura: number }[]>();
    cartoes.forEach((cartao) => {
      // a altura do cartão fechado: se o «O que inclui» estiver aberto, desconta-se a parte aberta
      const d = $<HTMLDetailsElement>('details', cartao);
      const resumo = d && $<HTMLElement>('summary', d);
      const aberto = d && resumo && d.open ? d.getBoundingClientRect().height - resumo.getBoundingClientRect().height : 0;
      const caixa = cartao.getBoundingClientRect();
      const topo = Math.round(caixa.top + window.scrollY);
      if (!linhas.has(topo)) linhas.set(topo, []);
      linhas.get(topo)!.push({ cartao, altura: caixa.height - aberto });
    });
    lista.style.alignItems = '';
    linhas.forEach((linha) => {
      const maxima = Math.max(...linha.map((x) => x.altura));
      linha.forEach((x) => x.cartao.style.setProperty('--ws-folga', `${Math.max(0, maxima - x.altura)}px`));
    });
  };
  igualar();
  let largura = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth === largura) return;
    largura = window.innerWidth;
    igualar();
  });
  document.fonts?.ready.then(igualar);
}

initSintonia();
initPecas();
initQuemSomos();
initIA();
initFluxo();
initFormulario();
initPerguntas();
initPacotes();
initPecasPacote();
initNiveis();
