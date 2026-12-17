---
name: kooka-copy-portuguese-review
description: Reviews KOOKA's European Portuguese copy only (site pages, client emails, proposals) line by line before it ships. Use after drafting or changing any Portuguese text.
---

# KOOKA copy review: português europeu

This skill is strictly for Portuguese text. It does not review English or other languages; on the KOOKA site the English is reviewed separately.

Run it after a page, section, email or proposal in Portuguese has been written or changed, before showing it to Francisco or publishing. The goal: every line reads like a Portuguese business owner wrote it, says one clear thing, and is true.

The brain (repo `franciscopaisdigital-creator/kooka-cerebro`) has the living rules. Before reviewing, read `escrita/voz-e-tom.md` (and `marketing/persuasao.md` if the piece persuades) if you have access. If they say something different from this skill, the brain wins: it is newer.

## How to run it

1. **Collect every visible Portuguese string**, not just the obvious copy: headings, overlines, buttons, labels, list items, card facts, notes under sections, FAQ, form fields and placeholders, error and confirmation messages, emails the page triggers, image alt text, page title and meta description, and text inside mockups. On the KOOKA site most copy lives in `src/data/*.ts`; components hold the rest.
2. **Read it line by line** and ask of each one: would a Portuguese business owner say this, like this? Then go through the checklist below.
3. **Check the page as a whole:** the same thing has the same name everywhere; numbers, names and promises match the rest of the site; the order answers the reader's doubts.
4. **Report** as described at the end. Fix clear errors; flag judgement calls. Never change the idea or structure of a piece without asking.

## Fixed rules

- **European Portuguese, written from scratch.** Never Brazilian, never sounding translated.
- **"Tu" on the site and socials**, respectful (no slang). Prefer sentences without a pronoun when they read well ("Pedir diagnóstico").
- **Client emails, the diagnosis, proposals and contracts: formal third person.** Never "você".
- **"Investimento" or "valor", never "preço"**, for what clients pay KOOKA.
- **KOOKA** always in capitals.
- Avoid: "presença digital", "código próprio" (say "à medida"), "CMS" (say "uma área simples para editares textos e imagens"), and any technical term without saying what it does for the client.

## Checklist

**1. Brazilian Portuguese.** Common slips: digitar (escrever, passar à mão), você, tela (ecrã), celular (telemóvel), time (equipa), equipe (equipa), arquivo (ficheiro), usuário (utilizador), cadastro/cadastrar (registo/registar-se), contato (contacto), baixar (descarregar), aplicativo (aplicação, app), planilha (folha de cálculo), gerenciar (gerir), ônibus, gerúndio for ongoing action ("estou fazendo" → "estou a fazer"), "ter certeza" (ter a certeza), "em até" (no máximo).

**2. Anglicisms and calques** (English translated word for word). Seen in KOOKA copy: "ronda" (round) → just the number; "construtores" (builders) → "feito à medida"; "isca" (lead magnet) → "uma oferta ou um guia gratuito"; "investimento claro" (clear pricing); "gatilho" (trigger); "ganhar horas" (save hours) → "poupar tempo"; "mais probabilidade de" → "mais hipóteses de". Others to catch: aplicar para (candidatar-se), realizar (perceber), suportar (apoiar), endereçar (resolver, tratar de), customizar (personalizar), performance (desempenho), "no final do dia", "fazer a diferença" used as filler.

**3. Passive voice and stiff phrasing.** Turn it active and short. "Dois meses são oferecidos" → "Ao ano, pagas dez meses em vez de doze". "Começa a contar no dia em que o site é lançado" → "Começa no dia do lançamento".

**4. Who is doing what.** Every verb needs a clear subject. "Ou segue sozinha" → "Ou a resposta segue sozinha". Ambiguous pronouns: "Quando ela chega" (the message or the review?) → name it. Don't switch subject mid-sentence ("Segue sozinha e recebes um resumo" → "Faz tudo sozinha e manda-te um resumo"). A verb that needs an object gets one ("A IA trata" → "A IA trata de tudo"). Nouns made from adjectives often read oddly ("o rotineiro" → "o que é de rotina").

**5. Repetition.** No word twice in the same line or phrase ("segurança e cópias de segurança" → "proteção e cópias de segurança"; "Lê o documento… uma linha por documento" → "Lê o PDF…"; "Antes de pôr a funcionar, pomos…" → "Antes de a pôr a funcionar, testamos…"). No two "ou" in a row. No subtitle repeating what the heading already says.

**6. Jargon.** First what it does for the client. In a service description a technical term may follow in parentheses: "Preparado para aparecer no Google e nas respostas de IA (SEO e GEO)". "Dados estruturados", "gatilho", "API" etc. never stand alone.

**7. One word per thing.** Same concept, same word across the page and the site (e.g. the AI control setting is "nível de controlo" everywhere). Watch words with two meanings: "ligar" means to phone, to connect tools and to switch on; use "pôr a funcionar" for switching on and keep "ligar" for connecting tools. Product and plan names must not collide (a package and a plan cannot both be "Crescimento" or "Essencial").

**8. Joined-up sentences.** Lists of fragments without a verb read like a spec sheet; join with "se", "e", "ou": "O valor sobe com páginas a mais, uma segunda língua…" → "O valor sobe se precisares de mais páginas, de uma segunda língua, de loja online ou de automações." No comma before "e" when the subject is the same ("Escolhes o nível e mudas quando quiseres").

**9. Cut what adds nothing.** A clause that repeats the line above, a subtitle the title already covers, a problem line that can be mistaken for what the product does. Shorter wins when nothing is lost.

**10. Clear over clever.** A double meaning is fine only if the literal reading works on its own ("Websites com um valor explícito": what they're worth and what they cost). Names say what you get ("Landing page · Website · Website completo"), not abstract tiers. Overlines say something about the idea, never just label the section ("O problema" ✗).

**11. True and deliverable.** Every claim must match its source and what KOOKA can actually do:
- Studies and numbers say exactly what the source says (HBR 2011: replying in the first hour gave nearly 7 times more chance of reaching a real conversation, not of "closing").
- Promises name their conditions where they matter: an automation can only update a spreadsheet in OneDrive or Google Sheets; a review request needs a trigger and the customer's contact; WhatsApp has its own costs; tools the client already pays for stay theirs.
- Platform rules are respected and can be shown as trust (Google: no asking only happy customers for reviews).
- Investment, deadlines, page counts and plan names match the cards, the FAQ, the homepage and the proposal flow. Illustrative content is marked "Exemplo". No invented numbers, testimonials or scarcity.

**12. Small things.** "1.000 €" (point for thousands, space before €); no "~" before a range ("3 a 4 semanas"); "2 dias úteis, no máximo"; dates as 12/12/2026; current spelling (ação, direção, contacto, facto); a period at the end of headings that are full sentences, as the site already does.

**13. Persuasion check** (when the piece sells). The client is the hero and KOOKA the guide; benefits before features; show what a button delivers before asking for the click; one main CTA per section; give the reason ("porque…"); fear only in moderation.

## Report

- One table per section: **Agora → Proposta → Porquê** (one short line each). Quote the exact current text so it can be found.
- After the tables, a short list of what reads well and stays, so the reader knows it was checked.
- Judgement calls and accuracy issues go separately, with a recommendation each.
- When presenting to Francisco in chat and an interactive form is available, give each line as a choice (Agora / Proposta) with an optional "Correção" box underneath, so he can pick and tweak without retyping.
- If he gives his own copy, apply it as given; suggestions of your own stay separate.
- On the KOOKA site, every changed Portuguese sentence needs its entry in `scripts/traducoes.json` or the build fails.
- If the review surfaces a new pattern worth keeping, propose adding it to `escrita/voz-e-tom.md` (a shared file: it changes only with Francisco's yes).
