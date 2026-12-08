// Trecho marcado na mesa: alguns passos de uma ou mais linhas, para Duplicar (cola uma cópia logo depois, como o
// Ctrl+B do FL Studio) ou Repetir até o fim (cola de novo e de novo até o último passo). Marca com Shift + arrastar
// pelos passos, ou pelo menu do passo (botão direito, ou segurar o dedo): "Marcar daqui" e depois "Até aqui".
// A barra em cima da mesa também deixa digitar o primeiro e o último passo.
import { song, steps, emit, on, MAX_STEPS, copySpan, spanSnap, spanRestore } from '../state.js';
import { nameOf } from '../data/names.js';

const seq = document.getElementById('seq');
const bar = Object.assign(document.createElement('div'), { className: 'trbar', hidden: true });
bar.setAttribute('role', 'region');
bar.setAttribute('aria-label', 'Trecho marcado');
document.getElementById('deck').before(bar); // logo acima da mesa (embaixo ficam o rodapé e os botões de canto)

let sel = null;     // { rows: [k…] na ordem da mesa, a, b (passos de 0 em diante), from: { k, s } onde começou }
let undo = [];      // retratos antes de cada cópia; some quando a mesa muda por outro caminho
let busy = false;   // a mudança é nossa: não apaga o Desfazer

export const inSel = (k, s) => !!sel && s >= sel.a && s <= sel.b && sel.rows.includes(k);
export const selStart = () => sel?.from;

// Linhas entre k1 e k2 (inclusive), na ordem da mesa.
function rowsBetween(k1, k2) {
  const m = song().mesa, i = m.indexOf(k1), j = m.indexOf(k2);
  if (i < 0 || j < 0) return [k1];
  return m.slice(Math.min(i, j), Math.max(i, j) + 1);
}

// Marca do passo s1 da linha k1 até o passo s2 da linha k2.
export function markSpan(k1, s1, k2 = k1, s2 = s1) {
  sel = { rows: rowsBetween(k1, k2), a: Math.min(s1, s2), b: Math.max(s1, s2), from: { k: k1, s: s1 } };
  paint();
  show();
}
export function clearSel(focus) {
  if (!sel) return;
  sel = null;
  paint();
  bar.hidden = true;
  if (focus) seq.querySelector('.st[data-r]')?.focus({ preventScroll: true });
}

function paint() {
  seq.querySelectorAll('.st.sel').forEach(c => c.classList.remove('sel'));
  if (!sel) return;
  sel.rows.forEach(k => { for (let s = sel.a; s <= sel.b; s++) seq.querySelector(`.st[data-r="${k}"][data-s="${s}"]`)?.classList.add('sel'); });
}

const who = () => (sel.rows.length === 1 ? nameOf(sel.rows[0]) : `${sel.rows.length} linhas`);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
// msg: frases soltas (cada uma vira um pedaço, para a tradução achar uma por uma).
function show(msg = ['Shift + arrastar pelos passos marca outro trecho.']) {
  const n = steps(), L = sel.b - sel.a + 1, end = sel.b >= n - 1;
  bar.innerHTML = `<span class="trwho">${who()}</span>
    <label>do passo <input type="number" class="trn" data-tf="a" min="1" max="${n}" value="${sel.a + 1}" aria-label="Primeiro passo do trecho"></label>
    <label>ao <input type="number" class="trn" data-tf="b" min="1" max="${n}" value="${sel.b + 1}" aria-label="Último passo do trecho"></label>
    <span class="trlen">${plural(L, 'passo', 'passos')}</span>
    <button class="chip" data-tr="dup"${sel.b >= MAX_STEPS - 1 ? ' disabled' : ''} title="Cola uma cópia logo depois do trecho e marca a cópia (aumenta os passos da parte, se precisar)">Duplicar →</button>
    <button class="chip" data-tr="fill"${end ? ' disabled' : ''} title="${end ? 'O trecho já vai até o último passo: aumente os Passos primeiro' : `Copia o trecho em seguida, de novo e de novo, até o passo ${n}`}">Repetir até o fim</button>
    <button class="chip" data-tr="undo"${undo.length ? '' : ' disabled'} title="Volta como estava antes da última cópia">Desfazer</button>
    <button class="chip trx" data-tr="x" aria-label="Desmarcar o trecho" title="Desmarcar (Esc)">×</button>
    <p class="trmsg" role="status">${msg.map(t => `<span>${t}</span>`).join(' ')}</p>`;
  bar.hidden = false;
  const tabs = document.querySelector('.screens'); // as abas ficam presas no alto: a barra para logo embaixo delas
  bar.style.top = (tabs ? tabs.offsetHeight + 12 : 8) + 'px';
}

// Copia o trecho para os passos from..to de cada linha marcada (o retrato antes vai para o Desfazer).
function copy(from, to, grow) {
  undo.push(spanSnap(sel.rows));
  if (undo.length > 20) undo.shift();
  busy = true;
  if (grow) song().steps = grow;
  sel.rows.forEach(k => copySpan(k, sel.a, sel.b, from, to));
  emit('pattern');
  emit('edit');
  busy = false;
}

function duplicate() {
  const L = sel.b - sel.a + 1, from = sel.b + 1, to = Math.min(sel.b + L, MAX_STEPS - 1);
  if (from > MAX_STEPS - 1) return;
  const n = steps(), grow = to >= n ? to + 1 : 0;
  copy(from, to, grow);
  const cut = to - from + 1 < L;
  sel = { ...sel, a: from, b: to, from: { k: sel.rows[0], s: from } }; // marca a cópia: Duplicar de novo cola a próxima
  paint();
  show([`Cópia colada nos passos ${from + 1} a ${to + 1}.`, cut && `Cortada: o máximo é ${MAX_STEPS} passos.`, grow && `A parte agora tem ${grow} passos.`].filter(Boolean));
  focusBtn('dup');
}

function fill() {
  const n = steps(), L = sel.b - sel.a + 1, from = sel.b + 1, to = n - 1;
  if (from > to) return;
  copy(from, to, 0);
  const room = to - from + 1, full = Math.floor(room / L), part = room % L;
  paint();
  show([`Trecho repetido até o passo ${n}.`, full ? `${plural(full, 'cópia inteira', 'cópias inteiras')}${part ? ' e uma cortada no fim' : ''}.` : 'Só coube um pedaço do trecho.']);
  focusBtn('fill');
}

function back() {
  const snap = undo.pop();
  if (!snap) return;
  busy = true;
  const ok = spanRestore(snap);
  if (ok) {
    if (sel) sel.b = Math.min(sel.b, steps() - 1), sel.a = Math.min(sel.a, sel.b);
    emit('pattern');
    emit('edit');
  }
  busy = false;
  if (!sel) return;
  paint();
  show([ok ? 'Desfeito: voltou como estava.' : 'Não deu para desfazer: a parte aberta mudou.']);
  focusBtn('undo');
}

const focusBtn = t => (bar.querySelector(`[data-tr="${t}"]:not([disabled])`) || bar.querySelector('.trn'))?.focus({ preventScroll: true });

bar.addEventListener('click', e => {
  const t = e.target.closest('[data-tr]')?.dataset.tr;
  if (!t || !sel) return;
  if (t === 'dup') duplicate();
  else if (t === 'fill') fill();
  else if (t === 'undo') back();
  else clearSel(true);
});
bar.addEventListener('change', e => {
  const f = e.target.dataset.tf;
  if (!f || !sel) return;
  const n = steps(), v = Math.max(1, Math.min(n, Math.round(+e.target.value) || 1)) - 1;
  if (f === 'a') sel.a = v; else sel.b = v;
  if (sel.a > sel.b) [sel.a, sel.b] = [sel.b, sel.a];
  sel.from = { k: sel.rows[0], s: sel.a };
  paint();
  show();
  bar.querySelector(`[data-tf="${f}"]`).focus();
});
bar.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); clearSel(true); } });
seq.addEventListener('keydown', e => { if (e.key === 'Escape' && sel) clearSel(false); });

export function initTrecho() {
  // A mesa foi redesenhada: pinta de novo; linhas que saíram e passos que sumiram saem do trecho.
  on('pattern', () => {
    if (!busy) undo = [];
    if (!sel) return;
    const m = song().mesa, n = steps();
    sel.rows = sel.rows.filter(k => m.includes(k));
    if (!sel.rows.length || sel.a >= n) return clearSel(false);
    sel.b = Math.min(sel.b, n - 1);
    paint();
    if (!busy) show();
  });
  // Mexeu na mesa por outro caminho: o Desfazer voltaria essa mudança junto, então sai.
  on('edit', () => { if (!busy && undo.length) { undo = []; bar.querySelector('[data-tr="undo"]')?.setAttribute('disabled', ''); } });
  ['style', 'part'].forEach(ev => on(ev, () => { undo = []; clearSel(false); }));
}
