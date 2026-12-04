// Prateleira de instrumentos: blocos para arrastar até a mesa. A primeira aba mostra o que combina com o
// estilo escolhido; as outras separam os sons pelo papel na música (bateria, percussão, baixos, acordes,
// melodias, efeitos). A busca procura em todas, por nome, apelido (hi-hat, rhodes…) ou descrição.
// Clicar no bloco (ou Enter) põe no fim da mesa; se já está lá, só toca o som.
import { on, onMesa, placeTrack, style } from '../state.js';
import { ROWS } from '../data/rows.js';
import { KIT } from '../data/kit.js';
import { SHELF, SUGGEST, ALIAS, shelfOf } from '../data/shelf.js';
import { EN, nameOf, otherName, namesLang, setNamesLang } from '../data/names.js';
import { audition } from '../audio/sequencer.js';
import { shown } from '../audio/mine.js';
import { armDrag } from './drag.js';

const tabs = document.getElementById('groups'), box = document.getElementById('blocks');
const hint = document.getElementById('palHint'), q = document.getElementById('palQ'), langs = document.getElementById('palLang');
let group = 'sug';

const rowOf = k => ROWS.find(r => r.k === k);
// Samplers: aparecem os que estão na mesa e só o próximo livre (são 12; mostrar todos encheria a aba).
const spare = () => ROWS.find(r => r.smp && !onMesa(r.k))?.k;
const visible = k => shown(k) && (!rowOf(k).smp || onMesa(k) || k === spare());
const about = k => KIT.find(x => x.k === k)?.d || '';
const plain = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const words = Object.fromEntries(ROWS.map(r => [r.k, plain([r.n, EN[r.k] || '', r.k, ALIAS[r.k] || '', shelfOf(r.k).n, about(r.k)].join(' '))]));

// O que o estilo já traz (na ordem da mesa) e o que vale a pena experimentar com ele.
function suggested() {
  const s = style(), own = ROWS.filter(r => /[^.]/.test(s.p[r.k] || '')).map(r => r.k);
  return { own, more: (SUGGEST[s.id] || []).filter(k => !own.includes(k) && rowOf(k) && shown(k)) };
}

function found(text) {
  const need = plain(text).split(/\s+/).filter(Boolean);
  return ROWS.filter(r => visible(r.k) && need.every(w => words[r.k].includes(w))).map(r => r.k);
}

const block = k => {
  const r = rowOf(k), used = onMesa(k);
  return `<button class="block ${r.g}${used ? ' used' : ''}" data-k="${k}" aria-describedby="palHint"
    title="${used ? 'Já está na mesa. Clique para ouvir' : 'Arraste para a mesa, ou clique para pôr no fim'}">${nameOf(k)}${used ? '<small>na mesa</small>' : ''}</button>`;
};
const section = (label, ks) => ks.length ? `<span class="plabel">${label}</span>${ks.map(block).join('')}` : '';

// Frase que fica embaixo dos blocos quando o mouse (ou o foco) não está em nenhum.
function restText() {
  const text = q.value.trim();
  if (text) {
    const n = found(text).length;
    return n ? `${n} ${n === 1 ? 'som encontrado' : 'sons encontrados'}. Enter põe o primeiro na mesa; Esc limpa a busca.` : '';
  }
  if (group === 'sug') return `Comece pelos sons que o ${style().nome} já usa e depois experimente os outros. Passe o mouse num bloco para saber o que ele faz.`;
  return SHELF.find(t => t.id === group).d;
}
const rest = () => { hint.textContent = restText(); };

function render() {
  const text = q.value.trim();
  langs.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === namesLang()));
  tabs.innerHTML = [{ id: 'sug', n: `Para ${style().nome}` }, ...SHELF].map(t =>
    `<button class="chip${t.id === 'sug' ? ' sug' : ''}" data-g="${t.id}" aria-pressed="${!text && t.id === group}">${t.id === 'sug' ? '<i aria-hidden="true">★</i> ' : ''}${t.n}</button>`).join('');
  if (text) {
    const ks = found(text);
    box.innerHTML = ks.length
      ? SHELF.map(t => section(t.n, ks.filter(k => t.has(rowOf(k))))).join('')
      : `<p class="pnone">Nenhum som com “${text.replace(/[<&"]/g, '')}”. Tente baixo, piano, chimbal, guitarra ou efeito.</p>`;
  } else if (group === 'sug') {
    const { own, more } = suggested();
    box.innerHTML = section(`Já vêm no ${style().nome}`, own) + section('Combinam também', more);
  } else {
    box.innerHTML = ROWS.filter(r => visible(r.k) && SHELF.find(t => t.id === group).has(r)).map(r => block(r.k)).join('');
  }
  rest();
}

// Depois de redesenhar, devolve o foco de teclado ao mesmo bloco.
function refresh() {
  const k = box.contains(document.activeElement) && document.activeElement.dataset.k;
  render();
  if (k) box.querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true });
}

function add(k) {
  if (!onMesa(k)) placeTrack(k);
  audition(k);
}

// Descrição do bloco apontado ou focado, na linha de dica.
function tell(e) {
  const b = e.target.closest?.('.block');
  if (!b) return;
  const k = b.dataset.k;
  const other = otherName(k);
  hint.innerHTML = `<b>${nameOf(k)}</b>${other ? ` <i>(${other})</i>` : ''} <span class="ptag">${shelfOf(k).n}</span> ${about(k)}`;
}

export function initPalette() {
  render();
  tabs.addEventListener('click', e => {
    const b = e.target.closest('[data-g]');
    if (!b) return;
    group = b.dataset.g;
    q.value = '';
    render();
    tabs.querySelector(`[data-g="${group}"]`).focus();
  });
  q.addEventListener('input', render);
  langs.addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (b) { setNamesLang(b.dataset.lang); b.focus(); } });
  q.addEventListener('keydown', e => {
    if (e.key === 'Escape' && q.value) { e.preventDefault(); e.stopPropagation(); q.value = ''; render(); }
    if (e.key === 'Enter') { const k = found(q.value.trim())[0]; if (q.value.trim() && k) { e.preventDefault(); add(k); } }
  });
  box.addEventListener('pointerover', tell);
  box.addEventListener('focusin', tell);
  box.addEventListener('pointerleave', () => { if (!box.contains(document.activeElement)) rest(); });
  box.addEventListener('focusout', e => { if (!box.contains(e.relatedTarget)) rest(); });
  box.addEventListener('pointerdown', e => {
    const b = e.target.closest('.block');
    if (b && !onMesa(b.dataset.k)) armDrag(e, b, b.dataset.k, audition);
  });
  box.addEventListener('click', e => {
    const b = e.target.closest('.block');
    if (b) add(b.dataset.k);
  });
  on('style', refresh);
  on('pattern', refresh);
}
