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
    if (visto >= Math.min(r.height, espaco) - 2) {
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

// ------------------------------------------------------------------ peça a peça
// A secção fica presa ao topo enquanto se faz scroll por ela. Primeiro gesto (>40px): o título
// sai e a Estratégia entra em foco. Depois, uma peça por cada 260px; oito estados (sete peças e o
// extra das automações). No computador os desenhos ficam no palco à direita; no telemóvel,
// cada desenho vai para dentro do seu item.
const PP_PRIMEIRO = 40;
const PP_PASSO = 260;
function initPecas() {
  const pp = $('.pp');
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
  const aplicar = (i: number) => {
    if (i === atual) return;
    atual = i;
    pp.classList.add('in');
    pp.classList.toggle('gone', i >= 0);
    if (i >= 0) jaSaiu = true;
    pp.classList.toggle('was', jaSaiu);
    $$('[data-k-c]', pp).forEach((el) => el.classList.toggle('on', el.dataset.kC === String(i)));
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
      preso = null;
      mostrar(i, true);
      const alvo = PP_PRIMEIRO + i * PP_PASSO + PP_PASSO / 2;
      window.scrollBy({ top: alvo - posicao(), behavior: semAnimacao.matches ? 'auto' : 'smooth' });
    };
  }
  // Telemóvel: cada gesto avança (ou recua) uma peça, seja curto ou longo. Dentro da secção presa,
  // o scroll nativo fica parado e somos nós a deslizar até à peça seguinte; nos extremos (título
  // ou última peça), o gesto para fora da secção volta a ser scroll normal. Se o embalo de um
  // gesto feito fora da secção a atravessar, paramos à entrada (no título ou na última peça).
  const moldura2 = $('.pp-frame', pp) ?? pp;
  const fim = () => pp.offsetHeight - moldura2.offsetHeight;
  const posDe = (i: number) => (i < 0 ? 0 : Math.min(fim(), PP_PRIMEIRO + i * PP_PASSO + PP_PASSO / 2));
  let nosso = 0;
  const irPara = (top: number, suave: boolean) => {
    clearTimeout(nosso);
    nosso = window.setTimeout(() => { nosso = 0; }, suave ? 700 : 80);
    window.scrollBy({ top: top - posicao(), behavior: suave && !semAnimacao.matches ? 'smooth' : 'auto' });
  };
  let y0 = 0;
  let preso: number | null = null; // posição onde seguramos a página à entrada da secção
  let presoAte = 0;
  let dentro = false;
  pp.addEventListener('touchstart', (e) => {
    if (!telemovel.matches || e.touches.length !== 1) { gesto = 'nativo'; return; }
    y0 = e.touches[0].clientY;
    const p = posicao();
    dentro = p >= -2 && p <= fim() + 2;
    gesto = 'nada';
  }, { passive: true });
  pp.addEventListener('touchmove', (e) => {
    if (gesto === 'nativo' || !dentro) return;
    const dy = y0 - e.touches[0].clientY; // > 0: dedo sobe, a página quer descer
    if (gesto === 'nada') {
      if (Math.abs(dy) < 6) { if (e.cancelable) e.preventDefault(); return; }
      const sai = (dy < 0 && atual <= -1) || (dy > 0 && atual >= 7);
      gesto = sai ? 'nativo' : 'nosso';
    }
    if (gesto === 'nosso' && e.cancelable) e.preventDefault();
  }, { passive: false });
  pp.addEventListener('touchend', (e) => {
    if (gesto !== 'nosso') { gesto = 'nada'; return; }
    gesto = 'nada';
    const dy = y0 - (e.changedTouches[0]?.clientY ?? y0);
    if (Math.abs(dy) < 30) return;
    const i = Math.max(-1, Math.min(7, atual + Math.sign(dy)));
    preso = null;
    mostrar(i, true);
    irPara(posDe(i), true);
  });
  // Quando paramos um gesto à entrada, seguramos a página aí enquanto o dedo estiver no ecrã
  // e um pouco depois (o resto do embalo), para não saltar logo a primeira peça.
  let antes = posicao();
  let dedo = false;
  document.addEventListener('touchstart', () => { if (preso !== null && Date.now() >= presoAte) preso = null; dedo = true; }, { passive: true });
  let ultimoToque = 0;
  document.addEventListener('touchend', () => { dedo = false; ultimoToque = Date.now(); if (preso !== null) presoAte = Date.now() + 450; }, { passive: true });
  document.addEventListener('scroll', () => {
    const p = posicao();
    if (telemovel.matches && preso !== null) {
      if (dedo || Date.now() < presoAte) {
        if (Math.abs(p - preso) > 1) irPara(preso, false);
        antes = preso;
        return;
      }
      preso = null;
    }
    // só scroll feito com o dedo (ou o seu embalo); links e cliques nos itens passam livres
    const toque = dedo || Date.now() - ultimoToque < 1500;
    if (telemovel.matches && toque && !nosso && gesto !== 'nosso') {
      const f = fim();
      if (antes < 0 && p > 0) { mostrar(-1, true); preso = 0; presoAte = Date.now() + 450; irPara(0, false); antes = 0; return; }
      if (antes > f && p < f) { mostrar(7, true); preso = f; presoAte = Date.now() + 450; irPara(f, false); antes = f; return; }
    }
    antes = p;
  }, { passive: true });

  // os itens são div role="button": Enter e espaço também os ativam
  itens.forEach((it) => it.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); it.click(); }
  }));
}

// ------------------------------------------------------------------ IA: cada linha corre uma vez
// quando chega à altura dos olhos (o centro da linha passa ~45% do ecrã, a contar de cima).
function initIA() {
  const linhas = $$('article.k-ex');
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
  let passo = 0;
  // Anti-robôs: quanto tempo passou desde que a página abriu (o worker ignora envios em menos de 3 s)
  // e um token novo do Turnstile depois de cada tentativa (cada token só serve uma vez).
  const inicio = performance.now();
  const novoTurnstile = () => (window as unknown as { turnstile?: { reset(): void } }).turnstile?.reset();

  const irPara = (n: number) => {
    passo = n;
    caixa.className = caixa.className.replace(/\bfs\d\b/, 'fs' + n);
    caixa.scrollIntoView({ block: 'start', behavior: semAnimacao.matches ? 'auto' : 'smooth' });
    $<HTMLElement>('.fd-s' + n + ' .fd-in', form)?.focus({ preventScroll: true });
  };
  // valida só os campos visíveis do passo atual
  const passoValido = () => {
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
  ACOES.back = () => irPara(Math.max(0, passo - 1));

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
    irPara(0);
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (caixa.classList.contains('busy') || !passoValido()) return;
    const dados = Object.fromEntries(new FormData(form)) as Record<string, unknown>;
    dados.objetivos = $$<HTMLButtonElement>('.fd-chip.on', form).map((c) => c.value);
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

// ------------------------------------------------------------------ perguntas
// Os <details> abrem e fecham com uma transição de altura. Sem JavaScript, ou com
// movimento reduzido, abrem e fecham como sempre.
function initPerguntas() {
  const DURACAO = 280;
  const CURVA = 'cubic-bezier(.2,.7,.2,1)';
  $$<HTMLDetailsElement>('.k-faq details').forEach((d) => {
    const resumo = $<HTMLElement>('summary', d);
    if (!resumo) return;
    let anim: Animation | null = null;
    resumo.addEventListener('click', (e) => {
      if (semAnimacao.matches) return;
      e.preventDefault();
      const inicio = d.offsetHeight;
      const abrir = !d.open || d.dataset.aFechar === '1';
      anim?.cancel();
      d.style.overflow = 'hidden';
      if (abrir) {
        delete d.dataset.aFechar;
        d.open = true;
      } else {
        d.dataset.aFechar = '1';
      }
      const fim = abrir ? d.scrollHeight : resumo.offsetHeight;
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

initSintonia();
initPecas();
initQuemSomos();
initIA();
initFormulario();
initPerguntas();
