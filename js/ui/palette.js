// Prateleira de instrumentos: blocos para arrastar até a mesa. A primeira aba mostra o que combina com o
// estilo escolhido; as outras separam os sons pelo papel na música (bateria, percussão, baixos, acordes,
// melodias, efeitos). A busca procura em todas, por nome, apelido (hi-hat, rhodes…) ou descrição.
// Clicar no bloco (ou Enter) põe no fim da mesa; se já está lá, só toca o som.
// Cada pacote de sons importado ganha uma aba própria (só aparece quando há pacote), com um instrumento por som,
// separados por categoria. Nela, o botão Renomear troca o nome e a categoria de cada som.
import { on, onMesa, placeTrack, style } from '../state.js';
import { ROWS, PACK_ROWS, rowOf } from '../data/rows.js';
import { allPacks, packOf, packRows, CATS, catBy, renameSound, MAX_NAME } from '../audio/packs.js';
import { KIT } from '../data/kit.js';
import { SHELF, SUGGEST, ALIAS, shelfOf } from '../data/shelf.js';
import { EN, nameOf, otherName, namesLang, setNamesLang } from '../data/names.js';
import { audition } from '../audio/sequencer.js';
import { shown } from '../audio/mine.js';
import { armDrag } from './drag.js';
import { iconOf } from './icons.js';

const tabs = document.getElementById('groups'), box = document.getElementById('blocks');
const hint = document.getElementById('palHint'), q = document.getElementById('palQ'), langs = document.getElementById('palLang');
let group = 'sug';
let naming = false;          // aba de pacote no modo Renomear
const more = new Set();      // categorias abertas por inteiro ("pacote:categoria")
const PER_CAT = 40;          // sons à vista por categoria antes do "mostrar todos"
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const packTab = () => (group.startsWith('pk:') ? packOf(group.slice(3)) : null);
// Samplers: aparecem os que estão na mesa e só o próximo livre (são 12; mostrar todos encheria a aba).
const spare = () => ROWS.find(r => r.smp && !onMesa(r.k))?.k;
const visible = k => shown(k) && (!rowOf(k).smp || onMesa(k) || k === spare());
const about = k => (rowOf(k)?.pack ? `Som do pacote ${packOf(rowOf(k).pack)?.nome || ''}: ${rowOf(k).path}` : KIT.find(x => x.k === k)?.d || '');
const plain = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const words = Object.fromEntries(ROWS.map(r => [r.k, plain([r.n, EN[r.k] || '', r.k, ALIAS[r.k] || '', shelfOf(r.k).n, about(r.k)].join(' '))]));
// Os de pacote mudam de nome: as palavras deles são montadas na hora.
const wordsOf = r => words[r.k] ?? plain([r.n, catBy(r.cat).n, packOf(r.pack)?.nome || '', r.path].join(' '));
const groupName = k => (rowOf(k).pack ? `${catBy(rowOf(k).cat).n} · ${packOf(rowOf(k).pack)?.nome || ''}` : shelfOf(k).n);

// O que o estilo já traz (na ordem da mesa) e o que vale a pena experimentar com ele.
function suggested() {
  const s = style(), own = ROWS.filter(r => (s.mesa ? s.mesa.includes(r.k) : /[^.]/.test(s.p[r.k] || ''))).map(r => r.k);
  return { own, more: (SUGGEST[s.id] || []).filter(k => !own.includes(k) && rowOf(k) && shown(k)) };
}

function found(text) {
  const need = plain(text).split(/\s+/).filter(Boolean);
  return [...ROWS, ...PACK_ROWS].filter(r => visible(r.k) && need.every(w => wordsOf(r).includes(w))).map(r => r.k);
}

const block = k => {
  const r = rowOf(k), used = onMesa(k);
  return `<button class="block ${r.g}${used ? ' used' : ''}" data-k="${k}" aria-describedby="palHint"
    title="${used ? 'Já está na mesa. Clique para ouvir' : 'Arraste para a mesa, ou clique para pôr no fim'}">${iconOf(k)}<span>${nameOf(k)}${used ? '<small>na mesa</small>' : ''}</span></button>`;
};
const section = (label, ks) => ks.length ? `<span class="plabel">${label}</span>${ks.map(block).join('')}` : '';

// Aba de um pacote: os sons por categoria. No modo Renomear, cada som vira um campo de nome e uma escolha de categoria.
const field = r => `<span class="pkedit ${r.g}"><input data-rn="${r.k}" value="${esc(r.n)}" maxlength="${MAX_NAME}" aria-label="Nome de ${esc(r.path)}" title="${esc(r.path)}" spellcheck="false">
  <select data-rc="${r.k}" aria-label="Categoria de ${esc(r.n)}">${CATS.map(c => `<option value="${c.id}"${c.id === r.cat ? ' selected' : ''}>${c.n}</option>`).join('')}</select></span>`;
function packHTML(p) {
  const rows = packRows(p.id);
  const bar = `<div class="packhead"><b>${esc(p.nome)}</b><small>${rows.length} ${rows.length === 1 ? 'instrumento' : 'instrumentos'}</small>
    <button class="chip pkbtn${naming ? ' on' : ''}" data-naming aria-pressed="${naming}">${naming ? 'Pronto' : 'Renomear'}</button></div>`;
  return bar + CATS.map(c => {
    const ks = rows.filter(r => r.cat === c.id), id = `${p.id}:${c.id}`, all = naming || more.has(id) || ks.length <= PER_CAT + 4;
    if (!ks.length) return '';
    const shown = all ? ks : ks.slice(0, PER_CAT);
    return `<span class="plabel">${c.n} <small>${ks.length}</small></span>${shown.map(r => (naming ? field(r) : block(r.k))).join('')}`
      + (all ? '' : `<button class="chip pkbtn" data-more="${id}">Mostrar todos (${ks.length})</button>`);
  }).join('');
}

// Frase que fica embaixo dos blocos quando o mouse (ou o foco) não está em nenhum.
function restText() {
  const text = q.value.trim();
  if (text) {
    const n = found(text).length;
    return n ? `${n} ${n === 1 ? 'som encontrado' : 'sons encontrados'}. Enter põe o primeiro na mesa; Esc limpa a busca.` : '';
  }
  if (group === 'sug') return style().prat?.hint ?? `Comece pelos sons que o ${style().nome} já usa e depois experimente os outros. Passe o mouse num bloco para saber o que ele faz.`;
  if (packTab()) return naming
    ? 'Troque o nome (vale na mesa, no Mixer e na busca) e a categoria de cada som. Apagar o nome todo volta ao nome do arquivo.'
    : 'Cada som do pacote é um instrumento, separado pelo que o Beat Lab descobriu no nome do arquivo. Arraste para a mesa ou clique; Renomear troca nome e categoria.';
  return SHELF.find(t => t.id === group).d;
}
const rest = () => { hint.textContent = restText(); };

function render() {
  const text = q.value.trim();
  langs.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === namesLang()));
  if (group.startsWith('pk:') && !packTab()) { group = 'sug'; naming = false; } // o pacote foi apagado
  const packTabs = allPacks().map(p => ({ id: 'pk:' + p.id, n: p.nome, pk: true }));
  tabs.innerHTML = [{ id: 'sug', n: style().prat?.tab ?? `Para ${style().nome}` }, ...SHELF, ...packTabs].map(t =>
    `<button class="chip${t.id === 'sug' ? ' sug' : ''}${t.pk ? ' pkt' : ''}" data-g="${t.id}" aria-pressed="${!text && t.id === group}"${t.pk ? ` title="Sons do pacote ${esc(t.n)}"` : ''}>${t.id === 'sug' ? '<i aria-hidden="true">★</i> ' : t.pk ? '<i aria-hidden="true">▦</i> ' : ''}${esc(t.n)}</button>`).join('');
  if (text) {
    const ks = found(text);
    box.innerHTML = ks.length
      ? SHELF.map(t => section(t.n, ks.filter(k => !rowOf(k).pack && t.has(rowOf(k))))).join('')
        + allPacks().map(p => section(esc(p.nome), ks.filter(k => rowOf(k).pack === p.id))).join('')
      : `<p class="pnone">Nenhum som com “${text.replace(/[<&"]/g, '')}”. Tente baixo, piano, chimbal, guitarra ou efeito.</p>`;
  } else if (packTab()) {
    box.innerHTML = packHTML(packTab());
  } else if (group === 'sug') {
    const { own, more } = suggested();
    box.innerHTML = section(style().prat?.own ?? `Já vêm no ${style().nome}`, own) + section('Combinam também', more);
  } else {
    box.innerHTML = ROWS.filter(r => visible(r.k) && SHELF.find(t => t.id === group).has(r)).map(r => block(r.k)).join('');
  }
  rest();
}

// Depois de redesenhar, devolve o foco de teclado ao mesmo bloco.
function refresh() {
  const a = box.contains(document.activeElement) ? document.activeElement : null;
  if (a?.matches('input,select')) return; // renomeando: não apaga o campo embaixo do cursor
  const k = a && a.dataset.k;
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
  hint.innerHTML = `<b>${esc(nameOf(k))}</b>${other ? ` <i>(${other})</i>` : ''} <span class="ptag">${esc(groupName(k))}</span> ${esc(about(k))}`;
}

export function initPalette() {
  render();
  tabs.addEventListener('click', e => {
    const b = e.target.closest('[data-g]');
    if (!b) return;
    if (group !== b.dataset.g) naming = false;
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
    if (b) return add(b.dataset.k);
    if (e.target.closest('[data-naming]')) {
      naming = !naming;
      render();
      return box.querySelector('[data-naming]')?.focus();
    }
    const m = e.target.closest('[data-more]');
    if (m) { more.add(m.dataset.more); render(); }
  });
  // Renomear: o nome entra ao sair do campo (ou com Enter); a categoria, na hora. Esc desfaz o que foi digitado.
  box.addEventListener('change', e => {
    const t = e.target, k = t.dataset.rn || t.dataset.rc, r = k && rowOf(k);
    if (!r?.pack) return;
    if (t.dataset.rc) {
      renameSound(r.pack, r.file, { cat: t.value });
      render();
      return box.querySelector(`[data-rc="${k}"]`)?.focus();
    }
    renameSound(r.pack, r.file, { n: t.value });
    t.value = rowOf(k).n;
  });
  box.addEventListener('keydown', e => {
    const t = e.target;
    if (!t.dataset?.rn) return;
    if (e.key === 'Enter') { e.preventDefault(); t.blur(); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); t.value = rowOf(t.dataset.rn).n; t.blur(); }
  });
  on('style', refresh);
  on('pattern', refresh);
  on('packs', refresh);
}
