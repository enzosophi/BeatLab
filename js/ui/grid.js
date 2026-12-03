// A mesa: uma linha por instrumento, com os passos. Desenha, responde a cliques e acende a coluna que toca.
import { style, song, pattern, steps, setSteps, isOn, on, emit, removeTrack, placeTrack, hasLow, STEP_OPTIONS, SOFT,
  autoOf, setAuto, canHold, isCut, setCut, sourceOf, played, REPEATS, rateOf, artAt, ARTS, ART_MARK, introOf, forgetNote, lenAt, setIntro, INTRO_OPTIONS, songMode, synOf } from '../state.js';
import { rowOf, noteName, midiOf, NOTE_MIN, NOTE_MAX } from '../data/rows.js';
import { chordsOf } from '../data/chords.js';
import { nameOf } from '../data/names.js';
import { audition, isPlaying } from '../audio/sequencer.js';
import { panelHTML, isOpen, togglePanel } from './lane.js';
import { isTuned } from './tune.js';
import { armDrag } from './drag.js';
import { sampleOf } from '../audio/sampler.js';
import { presetOf } from '../data/synths.js';
const synName = k => presetOf(synOf(k).preset)?.n || 'feito à mão';

const seq = document.getElementById('seq');
let cols = [], shown = -1;

function labelOf(r, v) {
  if (!isOn(r.k, v)) return '';
  if (r.mel === 'nota') return noteName(midiOf(r.k, style(), v));
  if (r.mel === 'acorde') return chordsOf(style())[v % chordsOf(style()).length].n;
  return r.roll && v > 1 ? '×' + v : '';
}

// O que o som contínuo faz num passo apagado: 'tail' = a nota segue, 'auto' = toca sozinho, 'cut' = silêncio marcado.
function ghostOf(k, s) {
  const mode = autoOf(k);
  if (isOn(k, pattern()[k][s])) return '';
  if (!mode) return heldBy(k, s) ? 'tail' : '';
  if (mode === 'hold') return isCut(k, s) ? 'cut' : sourceOf(k, s) !== null ? 'tail' : '';
  return s % mode ? '' : isCut(k, s) ? 'cut' : 'auto';
}
// Passo apagado que uma nota longa (duração do piano roll) ainda está segurando.
function heldBy(k, s) {
  if (!rowOf(k).hold) return false;
  for (let x = s - 1; x >= 0; x--) if (isOn(k, pattern()[k][x])) return lenAt(k, x) > s - x;
  return false;
}
const GHOST_SAY = { tail: ', som contínuo', auto: ', toca sozinho', cut: ', silêncio' };

function cellHTML(r, s, v) {
  const lit = isOn(r.k, v), soft = !r.mel && v === SOFT, ghost = ghostOf(r.k, s);
  const art = r.art && lit ? artAt(r.k, s) : ''; // bend, slide ou vibrato da Guitarra solo
  const label = (ghost === 'auto' && r.mel ? labelOf(r, played(r.k, s)) : labelOf(r, v)) + ART_MARK[art];
  const say = `${nameOf(r.k)}, passo ${s + 1}${soft ? ', fraco' : ''}${r.mel && label ? ', ' + label.replace(ART_MARK[art], '') : ''}${art ? ', ' + ARTS[art] : ''}${GHOST_SAY[ghost] || ''}`;
  const tip = r.mel ? (lit ? 'Clique para apagar. Para trocar, use o Teclado (ícone de piano)' : `Clique para pôr ${r.mel === 'nota' ? 'uma nota' : 'um acorde'}`) : '';
  return `<button class="st g${(s >> 2) % 2 + 1}${lit ? ' on' : ''}${soft ? ' soft' : ''} ${ghost}${r.mel ? ' mel ' + r.mel : ''}" data-r="${r.k}" data-s="${s}" aria-pressed="${lit}" aria-label="${say}"${tip ? ` title="${tip}"` : ''}>${label}</button>`;
}

const OPT = (val, text, now) => `<option value="${val}"${String(now) === String(val) ? ' selected' : ''}>${text}</option>`;
function autoHTML(r) {
  const m = autoOf(r.k);
  return `<select class="mini autosel${m ? ' edited' : ''}" data-auto="${r.k}" aria-label="Som contínuo: ${nameOf(r.k)}" title="Som contínuo: toca sem precisar acender todos os passos">
    ${OPT(0, 'Normal', m)}${canHold(r.k) ? OPT('hold', 'Contínuo', m) : ''}${REPEATS.map(n => OPT(n, n === 1 ? 'Todo passo' : `A cada ${n}`, m)).join('')}</select>`;
}

// Ícone do botão Synth: um knob.
const KNOB_ICON = '<svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5.6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M7 7L3.6 3.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
// Ícone do botão Sample: uma onda.
const WAVE_ICON = '<svg viewBox="0 0 18 12" width="18" height="12" aria-hidden="true"><path d="M1 6h2l1.5-4 2 8 2-10 2 12 2-9 1.5 5 1-2h2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
// Ícone do botão Teclado: três teclas brancas e duas pretas.
const KEYS_ICON = '<svg viewBox="0 0 18 12" width="18" height="12" aria-hidden="true"><rect x=".5" y=".5" width="17" height="11" rx="1.5" fill="none" stroke="currentColor"/><path d="M6.5 1v10M11.5 1v10" stroke="currentColor"/><rect x="4.6" y="1" width="3.2" height="6" fill="currentColor"/><rect x="10.2" y="1" width="3.2" height="6" fill="currentColor"/></svg>';

function rowHTML(k) {
  const r = rowOf(k), p = pattern()[k], own = rateOf(k) !== 1 ? ' own' : ''; // own: anda no próprio BPM
  return `<div class="row${own}" data-k="${k}">
    <div class="rowhead${r.smp || r.syn ? ' hassmp' : ''}">
      <button class="grip" data-grip="${k}" aria-label="Mover ${nameOf(r.k)} (setas para cima e para baixo)" title="Arraste para trocar a ordem"></button>
      <button class="lab" data-a="${k}" title="Ouvir ${nameOf(r.k)}">${nameOf(r.k)}</button>
      ${r.mel ? `<button class="mini keyb" data-keys-btn="${k}" aria-expanded="${isOpen(k, 'keys')}" aria-label="Teclado: escolher ${r.mel === 'nota' ? 'as notas' : 'os acordes'} de ${nameOf(r.k)}" title="Escolher ${r.mel === 'nota' ? 'as notas num teclado de piano' : 'os acordes'}">${KEYS_ICON}</button>` : ''}
      ${r.syn ? `<button class="mini smpb synb${synOf(k).preset === 'custom' ? ' edited' : ''}" data-syn-btn="${k}" aria-expanded="${isOpen(k, 'syn')}" aria-label="Synth de ${nameOf(r.k)}: preset, ondas, unison, glide e filtro" title="Montar o som: ${synName(k)}">${KNOB_ICON}</button>` : ''}
      ${r.smp ? `<button class="mini smpb${sampleOf(k) ? ' edited' : ''}" data-smp-btn="${k}" aria-expanded="${isOpen(k, 'smp')}" aria-label="Sample de ${nameOf(r.k)}: carregar e cortar o áudio" title="${sampleOf(k) ? `Sample: ${sampleOf(k).name}` : 'Carregar um arquivo de áudio'}">${WAVE_ICON}</button>` : ''}
      <button class="mini out" data-out="${k}" aria-label="Tirar ${nameOf(r.k)} da mesa" title="Tirar da mesa">×</button>
      <button class="mini lowb${hasLow(k) ? ' edited' : ''}" data-lane-btn="${k}" aria-expanded="${isOpen(k, 'low')}" title="Grave de cada passo">Grave</button>
      <button class="mini tuneb${isTuned(k) ? ' edited' : ''}" data-tune-btn="${k}" aria-expanded="${isOpen(k, 'hz')}" aria-label="Hz e BPM de ${nameOf(r.k)}" title="Afinação (Hz) do instrumento e de cada passo, e BPM só deste instrumento">Hz</button>
      ${autoHTML(r)}
    </div>
    ${Array.from({ length: steps() }, (_, s) => cellHTML(r, s, p[s])).join('')}
  </div>${panelHTML(k, own)}`;
}

// A coluna que acende junto: tudo do passo s, menos as linhas que andam no próprio BPM (elas acendem sozinhas).
const collect = s => [...seq.querySelectorAll(`[data-s="${s}"]`)].filter(c => !c.closest('.own'));

function render() {
  const n = steps(), mesa = song().mesa, opts = [...new Set([...STEP_OPTIONS, n])].sort((a, b) => a - b), i0 = introOf();
  const intros = [...new Set([...INTRO_OPTIONS, i0])].filter(o => o > 0 && o < n).sort((a, b) => a - b);
  seq.style.setProperty('--n', n);
  seq.innerHTML = `<div class="row top-row">
      <div class="steps">
        <label>Passos <select id="steps">${opts.map(o => `<option${o === n ? ' selected' : ''}>${o}</option>`).join('')}</select></label>
        <label class="introl${i0 ? ' edited' : ''}" title="${songMode() ? 'No modo Tocar o arranjo não há intro: faça uma parte Intro e ponha no começo da linha do tempo.' : 'Intro: os primeiros passos tocam uma vez só, quando você aperta Play. Depois a música fica repetindo do passo seguinte em diante, até o próximo Play.'}">Intro
          <select id="intro"${songMode() ? ' disabled' : ''}>${OPT(0, 'Não', i0)}${intros.map(o => OPT(o, `${o} passos`, i0)).join('')}</select></label>
      </div>
      ${Array.from({ length: n }, (_, s) => `<div class="led${s < i0 ? ' intro' : ''}${i0 && s === i0 ? ' lstart' : ''}" data-s="${s}"${s < i0 ? ' title="Intro: toca uma vez"' : i0 && s === i0 ? ' title="O loop volta para cá"' : ''}>${s + 1}</div>`).join('')}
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
  ['aria-pressed', 'aria-label', 'title'].forEach(a => (nb.hasAttribute(a) ? b.setAttribute(a, nb.getAttribute(a)) : b.removeAttribute(a)));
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

// Nota ou acorde aceso antes do passo s (dando a volta), para um passo novo continuar de onde a linha estava.
function prevValue(k, s) {
  const p = pattern()[k], n = steps();
  for (let i = 1; i < n; i++) { const v = p[(s - i + n) % n]; if (isOn(k, v)) return v; }
  return null;
}

// Clique num passo: desligado → forte → fraco (chimbal e shaker passam por ×2, ×3 e ×4). Nas notas e nos acordes,
// o clique só acende (com a nota ou o acorde do passo aceso anterior) e apaga: a escolha da nota é no Teclado.
function nextValue(r, v, s) {
  if (r.mel) return v === null ? prevValue(r.k, s) ?? 0 : null;
  const cycle = r.roll ? [0, 1, 2, 3, 4, SOFT] : [0, 1, SOFT];
  return cycle[(cycle.indexOf(v) + 1) % cycle.length];
}

seq.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.a) return audition(d.a);
  if (d.out) return removeTrack(d.out);
  const panel = d.tuneBtn ? ['tune', 'hz'] : d.laneBtn ? ['lane', 'low'] : d.keysBtn ? ['keys', 'keys'] : d.smpBtn ? ['smp', 'smp'] : d.synBtn ? ['syn', 'syn'] : null;
  if (panel) {
    const k = d[panel[0] + 'Btn'];
    togglePanel(k, panel[1]); // redesenha pelo evento 'panel'
    return seq.querySelector(`[data-${panel[0]}-btn="${k}"]`).focus({ preventScroll: true });
  }
  if (!d.r) return;
  const r = rowOf(d.r), s = +d.s, v = pattern()[r.k][s], ghost = ghostOf(r.k, s);
  if (ghost === 'cut') { setCut(r.k, s, false); return put(b, v); }       // silêncio → volta ao automático
  const next = nextValue(r, v, s);
  if (isOn(r.k, v) && !isOn(r.k, next)) erase(r, s); // aceso → silêncio
  put(b, next);
});

// Apagar um passo aceso: no som contínuo, marca silêncio para a nota de antes não continuar por cima.
function erase(r, s) {
  const mode = autoOf(r.k);
  setCut(r.k, s, !!mode && (mode === 'hold' || s % mode === 0));
  forgetNote(r.k, s); // duração, força e efeito eram só dessa nota
}

// ---- teclado do computador num passo: Delete ou Backspace apagam; nas notas, setas para cima e para baixo
// mudam a altura (o mouse escolhe as notas pelo Teclado do instrumento).
const tune = (b, v) => {
  const k = b.dataset.r, n = Math.max(NOTE_MIN, Math.min(NOTE_MAX, v));
  if (n === pattern()[k][+b.dataset.s]) return b;
  return put(b, n);
};
const noteCell = e => { const b = e.target.closest?.('.st.nota.on'); return b && { b, v: pattern()[b.dataset.r][+b.dataset.s] }; };
seq.addEventListener('pointerdown', e => {
  const g = e.target.closest('[data-grip]');
  if (g) return armDrag(e, g, g.dataset.grip);
});
seq.addEventListener('keydown', e => {
  const cell = e.target.closest?.('.st[data-r]');
  if (cell && (e.key === 'Delete' || e.key === 'Backspace')) {
    const r = rowOf(cell.dataset.r), s = +cell.dataset.s;
    e.preventDefault();
    if (!isOn(r.k, pattern()[r.k][s])) return;
    erase(r, s);
    return put(cell, r.mel ? null : 0);
  }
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
seq.addEventListener('change', e => { if (e.target.id === 'intro') { setIntro(+e.target.value); document.getElementById('intro').focus(); } });

export function initGrid() {
  on('style', render);
  on('pattern', render);
  on('arr', render); // o modo arranjo desliga a intro
  on('panel', render);
  on('step', highlight);
  // Passo de uma linha com BPM próprio.
  on('rowstep', ({ row, step }) => {
    seq.querySelectorAll(`.own[data-k="${row}"] .now, .own[data-lane="${row}"] .now`).forEach(c => c.classList.remove('now'));
    seq.querySelectorAll(`.own[data-k="${row}"] [data-s="${step}"], .own[data-lane="${row}"] [data-s="${step}"]`).forEach(c => c.classList.add('now'));
  });
}
