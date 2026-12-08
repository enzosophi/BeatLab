// Idioma da tela do estúdio. Os textos originais (no HTML e no código) são em português; com EN ligado, este módulo
// troca na hora os textos e as dicas que aparecem no estúdio, pelo dicionário de js/data/en.js. Voltando para PT,
// devolve os originais. O Guia, as Dicas e o café ainda ficam em português.
import { on } from '../state.js';
import { namesLang, EN } from '../data/names.js';
import { ROWS } from '../data/rows.js';
import { EXACT, RULES, SAME } from '../data/en.js';

const ROOTS = 'header.top, main, #skinDlg, #expDlg, #packDlg, #piano, #sleeve, .langfab, #site > footer, .wmark, .stepmenu';
const SKIP = '#scr-guia, #tips, #cafe, #aboutDlg, #credDlg, script, style, svg, [data-notr]';
const ATTRS = ['title', 'aria-label', 'placeholder', 'aria-valuetext'];

// ---- o dicionário: frases exatas e moldes com lacunas ({1}, {2}…), que são traduzidas também
const rules = RULES.map(([pt, en]) => [pt instanceof RegExp ? pt : new RegExp('^' + pt.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d\}/g, '(.+?)') + '$', 's'), en]);
const LETTERS = /\p{L}\p{L}/u;
const cache = new Map();
export const missed = new Set(); // o que apareceu sem tradução (para os testes)

// Nomes dos instrumentos em português que aparecem dentro de frases (o inglês vem de names.js).
const PT_NAMES = Object.fromEntries(ROWS.filter(r => EN[r.k] && EN[r.k] !== r.n).map(r => [r.n, EN[r.k]]));

function find(t) {
  if (Object.hasOwn(EXACT, t)) return EXACT[t];
  if (Object.hasOwn(PT_NAMES, t)) return PT_NAMES[t];
  for (const [re, en] of rules) {
    const m = re.exec(t);
    if (m) return en.replace(/\{(\d)\}/g, (_, i) => core(m[i]));
  }
  // Visor LCD: maiúsculas com "!" no lugar dos espaços ("JAZZ!AO!VIVO"), do mesmo tamanho.
  if (/^[^a-zà-ú]*![^a-zà-ú]*$/.test(t)) {
    const words = t.replace(/!+$/, '').replace(/!/g, ' '), en = (UPPER ||= upper())[words];
    if (en) return (en.replace(/ /g, '!') + '!'.repeat(t.length)).slice(0, t.length);
  }
  // Listas (como o nome de cada passo, "Bumbo, passo 3, fraco", ou o swing, "20% · leve"): traduz pedaço por pedaço.
  for (const sep of [' · ', ', ']) {
    if (!t.includes(sep)) continue;
    const parts = t.split(sep), out = parts.map(find);
    if (out.some(o => o !== null) && out.every((o, i) => o !== null || same(parts[i]))) return out.map((o, i) => o ?? parts[i]).join(sep);
  }
  return null;
}
let UPPER = null;
// Como o visor escreve (js/ui/lcd.js): maiúsculas, sem acento, só letras, números e : . - +
const lcd = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9:.\-+ ]/g, '');
const upper = () => Object.fromEntries(Object.entries(EXACT).filter(([pt]) => pt.length <= 16).map(([pt, en]) => [lcd(pt), lcd(en)]));
// O que já é igual nas duas línguas: nomes em inglês dos instrumentos, notas e acordes (C4, Dm7, F#, add9), siglas,
// números com unidade (120 Hz, −3 dB) e listas só disso.
const KEEP = new Set([...Object.values(EN), ...SAME]);
// Nome de nota ou acorde: C4, F#, Dm7, Cmaj7, Gsus4, Cadd9, CmMaj7, C6/9, B°, G/B (e não palavras como "Forte").
const CHORD = /^[A-G][#b♯♭]?-?\d?(maj|min|dim|aug|sus|add|m|M|°|ø)?\d*((sus|add|maj|Maj)\d+|[#b♯♭+]\d+|\/9|\(\w+\))*(\/[A-G][#b♯♭]?)?$/;
const one = t => !LETTERS.test(t) || KEEP.has(t) || CHORD.test(t) || /^\d*(add|dim|maj|sus|m|mMaj|madd)\d*([#b]\d+)?$/.test(t)
  || /^[A-Z0-9 .&/+!-]+$/.test(t) || /^[-−+]?[\d.,]+( → [\d.,]+)?\s?(Hz|kHz|dB|ms|s|bits|st|cents|MB|BPM|px|%)$/.test(t);
const same = t => one(t) || t.split(/, | · /).every(one);
// Número com vírgula vira número com ponto ("0,5 s" → "0.5 s").
const dots = s => s.replace(/(\d),(\d)/g, '$1.$2');
function core(t) {
  let r = cache.get(t);
  if (r === undefined) {
    r = find(t);
    if (r === null) {
      if (!same(t) && missed.size < 3000) missed.add(t.replace(/\d+/g, '#'));
      r = t;
    }
    r = dots(r);
    if (cache.size > 30000) cache.clear();
    cache.set(t, r);
  }
  return r;
}
// Traduz um texto, mantendo os espaços das pontas.
export function tr(s) {
  if (namesLang() !== 'en' || !s) return s;
  const t = s.trim();
  if (!t || !/\p{L}|\d,\d/u.test(t)) return s;
  const k = t.replace(/\s+/g, ' '), r = core(k);
  return r === k ? s : s.replace(t, () => r);
}

// ---- a página: guarda o original de cada texto e de cada dica trocada, para devolver no português
const texts = new Map(), attrs = new Map();
const inScope = el => el && el.closest(ROOTS) && !el.closest(SKIP);

function doText(n) {
  const pt = texts.has(n) ? texts.get(n) : n.data, en = tr(pt);
  if (en === pt) return void texts.delete(n);
  texts.set(n, pt);
  if (n.data !== en) n.data = en;
}
function doAttr(el, a) {
  const v = el.getAttribute(a);
  if (v === null) return;
  const saved = attrs.get(el), pt = saved && a in saved ? saved[a] : v, en = tr(pt);
  if (en === pt) return;
  (saved || attrs.set(el, {}).get(el))[a] = pt;
  if (v !== en) el.setAttribute(a, en);
}
function doEl(el) {
  for (const a of ATTRS) if (el.hasAttribute(a)) doAttr(el, a);
}
function walk(root) {
  if (root.nodeType === 3) { if (inScope(root.parentElement)) doText(root); return; }
  if (root.nodeType !== 1 || !inScope(root)) return;
  doEl(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: n => (n.nodeType === 1 && n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? doText(n) : doEl(n);
}

// Mudanças feitas pelo próprio site com EN ligado: o texto novo é o novo original (em português).
const obs = new MutationObserver(list => {
  for (const r of list) {
    if (r.type === 'childList') r.addedNodes.forEach(walk);
    else if (r.type === 'characterData') { texts.delete(r.target); if (inScope(r.target.parentElement)) doText(r.target); }
    else {
      const saved = attrs.get(r.target);
      if (saved) delete saved[r.attributeName];
      if (inScope(r.target)) doAttr(r.target, r.attributeName);
    }
  }
  obs.takeRecords(); // as trocas feitas aqui mesmo
  if (texts.size > 40000) prune();
});
function prune() {
  texts.forEach((_, n) => { if (!n.isConnected) texts.delete(n); });
  attrs.forEach((_, el) => { if (!el.isConnected) attrs.delete(el); });
}

let now = 'pt';
function apply() {
  const want = namesLang();
  document.documentElement.lang = want === 'en' ? 'en' : 'pt-BR';
  if (want === now) return;
  now = want;
  if (want === 'en') {
    document.querySelectorAll(ROOTS).forEach(walk);
    obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  } else {
    obs.disconnect();
    texts.forEach((pt, n) => { if (n.isConnected) n.data = pt; });
    attrs.forEach((saved, el) => { if (el.isConnected) for (const a in saved) el.setAttribute(a, saved[a]); });
    texts.clear(); attrs.clear();
  }
}

export function initLang() {
  on('lang', apply);
  apply();
}
