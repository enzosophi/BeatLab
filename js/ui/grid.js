// A mesa: uma linha por instrumento, com os passos. Desenha, responde a cliques e acende a coluna que toca.
import { style, song, pattern, steps, setSteps, isOn, on, emit, removeTrack, placeTrack, hasLow, STEP_OPTIONS, SOFT,
  autoOf, setAuto, canHold, isCut, setCut, sourceOf, played, REPEATS, rateOf, artAt, ARTS, ART_MARK } from '../state.js';
import { rowOf, noteName, midiOf, NOTE_MIN, NOTE_MAX } from '../data/rows.js';
import { chordsOf } from '../data/chords.js';
import { audition, isPlaying } from '../audio/sequencer.js';
import { panelHTML, isOpen, togglePanel } from './lane.js';
import { isTuned } from './tune.js';
import { armDrag } from './drag.js';

const seq = document.getElementById('seq');
let cols = [], shown = -1;
const lastNote = {}; // última nota usada em cada instrumento: o próximo passo começa por ela

function labelOf(r, v) {
  if (!isOn(r.k, v)) return '';
  if (r.mel === 'nota') return noteName(midiOf(r.k, style(), v));
  if (r.mel === 'acorde') return chordsOf(style())[v % chordsOf(style()).length].n;
  return r.roll && v > 1 ? '×' + v : '';
}

// O que o som contínuo faz num passo apagado: 'tail' = a nota segue, 'auto' = toca sozinho, 'cut' = silêncio marcado.
function ghostOf(k, s) {
  const mode = autoOf(k);
  if (!mode || isOn(k, pattern()[k][s])) return '';
  if (mode === 'hold') return isCut(k, s) ? 'cut' : sourceOf(k, s) !== null ? 'tail' : '';
  return s % mode ? '' : isCut(k, s) ? 'cut' : 'auto';
}
const GHOST_SAY = { tail: ', som contínuo', auto: ', toca sozinho', cut: ', silêncio' };

function cellHTML(r, s, v) {
  const lit = isOn(r.k, v), soft = !r.mel && v === SOFT, ghost = ghostOf(r.k, s);
  const art = r.art && lit ? artAt(r.k, s) : ''; // bend, slide ou vibrato da Guitarra solo
  const label = (ghost === 'auto' && r.mel ? labelOf(r, played(r.k, s)) : labelOf(r, v)) + ART_MARK[art];
  const say = `${r.n}, passo ${s + 1}${soft ? ', fraco' : ''}${r.mel && label ? ', ' + label.replace(ART_MARK[art], '') : ''}${art ? ', ' + ARTS[art] : ''}${GHOST_SAY[ghost] || ''}`;
  return `<button class="st g${(s >> 2) % 2 + 1}${lit ? ' on' : ''}${soft ? ' soft' : ''} ${ghost}${r.mel ? ' mel ' + r.mel : ''}" data-r="${r.k}" data-s="${s}" aria-pressed="${lit}" aria-label="${say}">${label}</button>`;
}

const OPT = (val, text, now) => `<option value="${val}"${String(now) === String(val) ? ' selected' : ''}>${text}</option>`;
function autoHTML(r) {
  const m = autoOf(r.k);
  return `<select class="mini autosel${m ? ' edited' : ''}" data-auto="${r.k}" aria-label="Som contínuo: ${r.n}" title="Som contínuo: toca sem precisar acender todos os passos">
    ${OPT(0, 'Normal', m)}${canHold(r.k) ? OPT('hold', 'Contínuo', m) : ''}${REPEATS.map(n => OPT(n, n === 1 ? 'Todo passo' : `A cada ${n}`, m)).join('')}</select>`;
}

// Ícone do botão Teclado: três teclas brancas e duas pretas.
const KEYS_ICON = '<svg viewBox="0 0 18 12" width="18" height="12" aria-hidden="true"><rect x=".5" y=".5" width="17" height="11" rx="1.5" fill="none" stroke="currentColor"/><path d="M6.5 1v10M11.5 1v10" stroke="currentColor"/><rect x="4.6" y="1" width="3.2" height="6" fill="currentColor"/><rect x="10.2" y="1" width="3.2" height="6" fill="currentColor"/></svg>';

function rowHTML(k) {
  const r = rowOf(k), p = pattern()[k], own = rateOf(k) !== 1 ? ' own' : ''; // own: anda no próprio BPM
  return `<div class="row${own}" data-k="${k}">
    <div class="rowhead">
      <button class="grip" data-grip="${k}" aria-label="Mover ${r.n} (setas para cima e para baixo)" title="Arraste para trocar a ordem"></button>
      <button class="lab" data-a="${k}" title="Ouvir ${r.n}">${r.n}</button>
      ${r.mel ? `<button class="mini keyb" data-keys-btn="${k}" aria-expanded="${isOpen(k, 'keys')}" aria-label="Teclado: escolher ${r.mel === 'nota' ? 'as notas' : 'os acordes'} de ${r.n}" title="Escolher ${r.mel === 'nota' ? 'as notas num teclado de piano' : 'os acordes'}">${KEYS_ICON}</button>` : ''}
      <button class="mini out" data-out="${k}" aria-label="Tirar ${r.n} da mesa" title="Tirar da mesa">×</button>
      <button class="mini lowb${hasLow(k) ? ' edited' : ''}" data-lane-btn="${k}" aria-expanded="${isOpen(k, 'low')}" title="Grave de cada passo">Grave</button>
      <button class="mini tuneb${isTuned(k) ? ' edited' : ''}" data-tune-btn="${k}" aria-expanded="${isOpen(k, 'hz')}" aria-label="Hz e BPM de ${r.n}" title="Afinação (Hz) do instrumento e de cada passo, e BPM só deste instrumento">Hz</button>
      ${autoHTML(r)}
    </div>
    ${Array.from({ length: steps() }, (_, s) => cellHTML(r, s, p[s])).join('')}
  </div>${panelHTML(k, own)}`;
}

// A coluna que acende junto: tudo do passo s, menos as linhas que andam no próprio BPM (elas acendem sozinhas).
const collect = s => [...seq.querySelectorAll(`[data-s="${s}"]`)].filter(c => !c.closest('.own'));

function render() {
  const n = steps(), mesa = song().mesa, opts = [...new Set([...STEP_OPTIONS, n])].sort((a, b) => a - b);
  seq.style.setProperty('--n', n);
  seq.innerHTML = `<div class="row top-row">
      <label class="steps">Passos <select id="steps">${opts.map(o => `<option${o === n ? ' selected' : ''}>${o}</option>`).join('')}</select></label>
      ${Array.from({ length: n }, (_, s) => `<div class="led" data-s="${s}">${s + 1}</div>`).join('')}
    </div>` + (mesa.map(rowHTML).join('') || '<p class="empty">A mesa está vazia. Arraste um instrumento da prateleira para cá.</p>');
  cols = Array.from({ length: n }, (_, s) => collect(s));
  if (cols[shown]) cols[shown].forEach(c => c.classList.add('now'));
}

function highlight(s) {
  if (s < 0) seq.querySelectorAll('.own .now').forEach(c => c.classList.remove('now'));
  cols[shown]?.forEach(c => c.classList.remove('now'));
  shown = s;
  cols[s]?.forEach(c => c.classList.add('now'));
}

// Redesenha um passo no lugar, para não perder o foco nem o gesto.
const tmp = document.createElement('div');
function repaint(b) {
  const r = rowOf(b.dataset.r), s = +b.dataset.s;
  tmp.innerHTML = cellHTML(r, s, pattern()[r.k][s]);
  const nb = tmp.firstChild;
  b.className = nb.className + (shown === s ? ' now' : '');
  b.textContent = nb.textContent;
  ['aria-pressed', 'aria-label'].forEach(a => b.setAttribute(a, nb.getAttribute(a)));
}

// Troca o valor de um passo. No som contínuo, isso muda também os passos vizinhos.
function put(b, v, sound = true) {
  const r = rowOf(b.dataset.r), s = +b.dataset.s;
  pattern()[r.k][s] = v;
  if (autoOf(r.k)) seq.querySelectorAll(`.st[data-r="${r.k}"]`).forEach(repaint); else repaint(b);
  emit('edit'); // a capa do disco é desenhada pela batida
  if (sound && !isPlaying() && isOn(r.k, v)) audition(r.k, v, s);
  return b;
}

// Clique num passo: desligado → forte → fraco (chimbal e shaker passam por ×2, ×3 e ×4); acordes passam um por um.
function nextValue(r, v) {
  if (r.mel === 'nota') return v === null ? lastNote[r.k] ?? 0 : null;
  if (r.mel === 'acorde') { const n = v === null ? 0 : v + 1; return n < chordsOf(style()).length ? n : null; }
  const cycle = r.roll ? [0, 1, 2, 3, 4, SOFT] : [0, 1, SOFT];
  return cycle[(cycle.indexOf(v) + 1) % cycle.length];
}

let tuned = false; // o último gesto afinou uma nota: o clique que vem depois não vale
seq.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.a) return audition(d.a);
  if (d.out) return removeTrack(d.out);
  const panel = d.tuneBtn ? ['tune', 'hz'] : d.laneBtn ? ['lane', 'low'] : d.keysBtn ? ['keys', 'keys'] : null;
  if (panel) {
    const k = d[panel[0] + 'Btn'];
    togglePanel(k, panel[1]); // redesenha pelo evento 'panel'
    return seq.querySelector(`[data-${panel[0]}-btn="${k}"]`).focus({ preventScroll: true });
  }
  if (!d.r) return;
  if (tuned) return (tuned = false);
  const r = rowOf(d.r), s = +d.s, v = pattern()[r.k][s], ghost = ghostOf(r.k, s);
  if (ghost === 'cut') { setCut(r.k, s, false); return put(b, v); }       // silêncio → volta ao automático
  const next = nextValue(r, v);
  if (isOn(r.k, v) && !isOn(r.k, next)) setCut(r.k, s, !!autoOf(r.k) && (autoOf(r.k) === 'hold' || s % autoOf(r.k) === 0)); // aceso → silêncio
  put(b, next);
});

// ---- afinar uma nota: arrastar para cima/baixo, setas, ou roda do mouse com o passo selecionado
const tune = (b, v) => {
  const k = b.dataset.r, n = Math.max(NOTE_MIN, Math.min(NOTE_MAX, v));
  if (n === pattern()[k][+b.dataset.s]) return b;
  lastNote[k] = n;
  return put(b, n);
};
const noteCell = e => { const b = e.target.closest?.('.st.nota.on'); return b && { b, v: pattern()[b.dataset.r][+b.dataset.s] }; };
let pull = null;
seq.addEventListener('pointerdown', e => {
  const g = e.target.closest('[data-grip]');
  if (g) return armDrag(e, g, g.dataset.grip);
  tuned = false;
  const c = noteCell(e);
  if (c && !e.button) pull = { ...c, y: e.clientY, id: e.pointerId };
});
addEventListener('pointermove', e => {
  if (!pull || e.pointerId !== pull.id) return;
  const n = Math.round((pull.y - e.clientY) / 9);
  if (!n && !tuned) return;
  tuned = true;
  pull.b = tune(pull.b, pull.v + n);
});
['pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => {
  if (pull && tuned) setTimeout(() => (tuned = false), 50);
  pull = null;
}));
seq.addEventListener('wheel', e => {
  const c = noteCell(e);
  if (!c || c.b !== document.activeElement || !e.deltaY) return;
  e.preventDefault();
  tune(c.b, c.v - Math.sign(e.deltaY));
}, { passive: false });
seq.addEventListener('keydown', e => {
  const dir = { ArrowUp: 1, ArrowDown: -1 }[e.key], c = noteCell(e), k = e.target.dataset?.grip;
  if (!dir || (!c && !k)) return;
  e.preventDefault();
  if (c) return tune(c.b, c.v + dir);
  const at = song().mesa.indexOf(k) - dir;
  if (at < 0 || at >= song().mesa.length) return;
  placeTrack(k, dir > 0 ? at : at + 1);
  seq.querySelector(`[data-grip="${k}"]`).focus();
});
seq.addEventListener('change', e => {
  const k = e.target.dataset.auto, v = e.target.value; // (os controles do painel Hz têm o próprio ouvinte em tune.js)
  if (!k) return;
  setAuto(k, v === 'hold' ? v : +v);
  seq.querySelector(`[data-auto="${k}"]`).focus({ preventScroll: true });
});
seq.addEventListener('change', e => { if (e.target.id === 'steps') { setSteps(+e.target.value); document.getElementById('steps').focus(); } });

export function initGrid() {
  on('style', render);
  on('pattern', render);
  on('panel', render);
  on('step', highlight);
  // Passo de uma linha com BPM próprio.
  on('rowstep', ({ row, step }) => {
    seq.querySelectorAll(`.own[data-k="${row}"] .now, .own[data-lane="${row}"] .now`).forEach(c => c.classList.remove('now'));
    seq.querySelectorAll(`.own[data-k="${row}"] [data-s="${step}"], .own[data-lane="${row}"] [data-s="${step}"]`).forEach(c => c.classList.add('now'));
  });
}
