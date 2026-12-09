// A mesa: uma linha por instrumento, com os passos. Desenha, responde a cliques e acende a coluna que toca.
import { style, song, pattern, steps, setSteps, isOn, on, emit, removeTrack, clearTrack, placeTrack, hasLow, STEP_OPTIONS, MAX_STEPS, SOFT,
  autoOf, setAuto, canHold, isCut, setCut, sourceOf, played, REPEATS, rateOf, artAt, ARTS, ART_MARK, introOf, forgetNote, lenAt, setLen, heldLen, sizable, setIntro, INTRO_OPTIONS, songMode, canSyn,
  tuneOf, stepTuneAt, setStepTune, hasStepTune, STEP_TUNE_MAX } from '../state.js';
import { rowOf, noteName, midiOf, noteMax, noteMin } from '../data/rows.js';
import { chordsOf } from '../data/chords.js';
import { nameOf } from '../data/names.js';
import { audition, isPlaying } from '../audio/sequencer.js';
import { panelHTML, isOpen, togglePanel } from './lane.js';
import { isTuned, refHz } from './tune.js';
import { armDrag } from './drag.js';
import { sampleOf } from '../audio/sampler.js';
import { synEdited, synTitle } from './synth.js';
import { iconOf } from './icons.js';
import { inSel, selStart, markSpan } from './trecho.js';

const seq = document.getElementById('seq');
let cols = [], shown = -1;

// Notas nos sons de batida (bumbo, tom, conga...): cada passo pode ter a sua altura (a afinação do passo, em
// semitons). Quando a linha tem alguma nota mudada, os passos acesos mostram o nome da nota.
const canNote = r => !r.mel && r.k !== 'sidechain' && refHz(r.k) > 0;
const stepNote = (k, s) => noteName(Math.round(69 + 12 * Math.log2(refHz(k) / 440) + (tuneOf(k) + stepTuneAt(k, s)) / 100));
const showNotes = r => canNote(r) && hasStepTune(r.k);

function labelOf(r, v, s) {
  if (!isOn(r.k, v)) return '';
  if (r.mel === 'nota') return noteName(midiOf(r.k, style(), v));
  if (r.mel === 'acorde') return chordsOf(style())[v % chordsOf(style()).length].n;
  return (showNotes(r) ? stepNote(r.k, s) : '') + (r.roll && v > 1 ? '×' + v : '');
}

// O que o som contínuo faz num passo apagado: 'tail' = a nota segue, 'auto' = toca sozinho, 'cut' = silêncio marcado.
function ghostOf(k, s) {
  const mode = autoOf(k);
  if (isOn(k, pattern()[k][s])) return '';
  if (!mode) return heldBy(k, s) ? 'tail' : '';
  if (mode === 'hold') return isCut(k, s) ? 'cut' : sourceOf(k, s) !== null ? 'tail' : '';
  return s % mode ? '' : isCut(k, s) ? 'cut' : 'auto';
}
// Passo apagado que uma nota longa (duração do piano roll, ou a borda puxada num som de batida) ainda está segurando.
function heldBy(k, s) {
  if (!rowOf(k).hold && !sizable(k)) return false;
  for (let x = s - 1; x >= 0; x--) if (isOn(k, pattern()[k][x])) return lenAt(k, x) > s - x;
  return false;
}
const GHOST_SAY = { tail: ', som contínuo', auto: ', toca sozinho', cut: ', silêncio' };

function cellHTML(r, s, v) {
  const lit = isOn(r.k, v), soft = !r.mel && v === SOFT, ghost = ghostOf(r.k, s);
  const art = r.art && lit ? artAt(r.k, s) : ''; // bend, slide ou vibrato da Guitarra solo
  const label = (ghost === 'auto' && r.mel ? labelOf(r, played(r.k, s), s) : labelOf(r, v, s)) + ART_MARK[art];
  const sz = lit && sizable(r.k) && !(r.roll && v > 1), L = sz ? heldLen(r.k, s) : 0; // duração do som de batida
  const say = `${nameOf(r.k)}, passo ${s + 1}${soft ? ', fraco' : ''}${label ? ', ' + label.replace(ART_MARK[art], '') : ''}${art ? ', ' + ARTS[art] : ''}${L ? `, dura ${L} ${L === 1 ? 'passo' : 'passos'}` : ''}${GHOST_SAY[ghost] || ''}`;
  const tip = r.mel ? (lit ? 'Clique para apagar. Para trocar, use o Teclado (ícone de piano)' : `Clique para pôr ${r.mel === 'nota' ? 'uma nota' : 'um acorde'}`)
    : sizable(r.k) ? `Clique: liga, fraco, desliga. Puxe a borda direita do passo aceso para o som durar mais (ou menos). Botão direito (ou segure): ${r.roll ? '×2, ×3, ×4, ' : ''}${canNote(r) ? 'a nota, ' : ''}a duração` : '';
  return `<button class="st g${(s >> 2) % 2 + 1}${inSel(r.k, s) ? ' sel' : ''}${lit ? ' on' : ''}${soft ? ' soft' : ''}${sz ? ' sz' : ''}${L ? ' long' : ''} ${ghost}${r.mel ? ' mel ' + r.mel : ''}${!r.mel && label.length > 2 ? ' nt' : ''}" data-r="${r.k}" data-s="${s}" aria-pressed="${lit}" aria-label="${say}"${tip ? ` title="${tip}"` : ''}>${label}</button>`;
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

// Ícone do botão de apagar os passos da linha: uma borracha.
const ERASE_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M15.5 3.5l5 5L10 19H5l-2-2 12.5-13.5z"/><path d="M9 10l5 5M13 19h8"/></svg>';

function rowHTML(k) {
  const r = rowOf(k), p = pattern()[k], own = rateOf(k) !== 1 ? ' own' : ''; // own: anda no próprio BPM
  return `<div class="row${own}" data-k="${k}">
    <div class="rowhead${r.smp || canSyn(k) ? ' hassmp' : ''}">
      <button class="grip" data-grip="${k}" aria-label="Mover ${nameOf(r.k)} (setas para cima e para baixo)" title="Arraste para trocar a ordem"></button>
      <button class="lab" data-a="${k}" title="Ouvir ${nameOf(r.k)}">${iconOf(k)}<span>${nameOf(r.k)}</span></button>
      ${r.mel ? `<button class="mini keyb" data-keys-btn="${k}" aria-expanded="${isOpen(k, 'keys')}" aria-label="Teclado: escolher ${r.mel === 'nota' ? 'as notas' : 'os acordes'} de ${nameOf(r.k)}" title="Escolher ${r.mel === 'nota' ? 'as notas num teclado de piano' : 'os acordes'}">${KEYS_ICON}</button>` : ''}
      ${canSyn(k) ? `<button class="mini smpb synb${synEdited(k) ? ' edited' : ''}" data-syn-btn="${k}" aria-expanded="${isOpen(k, 'syn')}" aria-label="Synth de ${nameOf(r.k)}: preset, ondas, unison, glide e filtro" title="${synTitle(k)}">${KNOB_ICON}</button>` : ''}
      ${r.smp ? `<button class="mini smpb${sampleOf(k) ? ' edited' : ''}" data-smp-btn="${k}" aria-expanded="${isOpen(k, 'smp')}" aria-label="Sample de ${nameOf(r.k)}: carregar e cortar o áudio" title="${sampleOf(k) ? `Sample: ${sampleOf(k).name}` : 'Carregar um arquivo de áudio'}">${WAVE_ICON}</button>` : ''}
      <button class="mini out" data-out="${k}" aria-label="Tirar ${nameOf(r.k)} da mesa" title="Tirar da mesa">×</button>
      <button class="mini clr" data-clr="${k}" aria-label="Apagar os passos de ${nameOf(r.k)}" title="Apagar os passos deste instrumento">${ERASE_ICON}</button>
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
        <label>Passos <select id="steps" title="Quantos passos (semicolcheias) a parte tem: 16 = 1 compasso, até ${MAX_STEPS} = ${MAX_STEPS / 16} compassos">${opts.map(o => `<option${o === n ? ' selected' : ''}>${o}</option>`).join('')}<option value="outro">Outro…</option></select></label>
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
  if (autoOf(r.k) || song().len?.[r.k]?.some(Boolean)) repaintRow(r.k); else repaint(b); // a cauda das notas longas muda junto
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

// Clique num passo: desligado → forte → fraco → desligado. Nos que aceitam roll (bumbo, chimbal, shaker), Shift+clique
// passa por ×2, ×3 e ×4, e o menu do passo (botão direito, ou segurar o dedo) escolhe direto. Nas notas e nos acordes,
// o clique só acende (com a nota ou o acorde do passo aceso anterior) e apaga: a escolha da nota é no Teclado.
function nextValue(r, v, s, shift) {
  if (r.mel) return v === null ? prevValue(r.k, s) ?? 0 : null;
  if (shift && r.roll) return v >= 2 && v < 4 ? v + 1 : v === 4 ? 1 : 2;
  const cycle = [0, 1, SOFT];
  return cycle[(cycle.indexOf(v) + 1) % cycle.length] ?? 0;
}

seq.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (skipClick) { skipClick = false; return; } // o dedo segurou e abriu o menu do passo
  const d = b.dataset;
  if (d.a) return audition(d.a);
  if (d.out) return removeTrack(d.out);
  if (d.clr) return clearTrack(d.clr);
  const panel = d.tuneBtn ? ['tune', 'hz'] : d.laneBtn ? ['lane', 'low'] : d.keysBtn ? ['keys', 'keys'] : d.smpBtn ? ['smp', 'smp'] : d.synBtn ? ['syn', 'syn'] : null;
  if (panel) {
    const k = d[panel[0] + 'Btn'];
    togglePanel(k, panel[1]); // redesenha pelo evento 'panel'
    return seq.querySelector(`[data-${panel[0]}-btn="${k}"]`).focus({ preventScroll: true });
  }
  if (!d.r) return;
  const r = rowOf(d.r), s = +d.s, v = pattern()[r.k][s], ghost = ghostOf(r.k, s);
  if (ghost === 'cut') { setCut(r.k, s, false); return put(b, v); }       // silêncio → volta ao automático
  setStep(r, s, nextValue(r, v, s, e.shiftKey), b);
});

// Põe o valor v no passo s (apagar marca o silêncio do som contínuo e esquece a duração e a força da nota).
function setStep(r, s, v, b = cellAt(r.k, s)) {
  if (isOn(r.k, pattern()[r.k][s]) && !isOn(r.k, v)) erase(r, s);
  put(b, v);
}
const cellAt = (k, s) => seq.querySelector(`.st[data-r="${k}"][data-s="${s}"]`);
const repaintRow = k => seq.querySelectorAll(`.st[data-r="${k}"]`).forEach(repaint);

// Nota do passo, meio tom por vez (d = +1 ou -1; 0 volta à afinação do instrumento). Passo apagado acende.
function shiftNote(k, s, d) {
  const c = d ? Math.round(stepTuneAt(k, s) / 100) * 100 + d * 100 : 0;
  if (Math.abs(c) > STEP_TUNE_MAX) return;
  if (!isOn(k, pattern()[k][s])) pattern()[k][s] = 1;
  setStepTune(k, c, s, s);
  repaintRow(k); // o nome da nota aparece (ou some) em todos os passos da linha
  emit('edit');
  if (!isPlaying()) audition(k, pattern()[k][s], s);
}

// ---- duração dos sons de batida: puxar a borda direita do passo aceso (como esticar uma nota no piano roll),
// Shift + ← → no teclado ou o menu do passo. 0 = a duração natural do som. A nota vai no máximo até o próximo
// passo aceso, que corta a anterior.
function maxLen(k, s) {
  const p = pattern()[k], n = steps();
  for (let x = s + 1; x < n; x++) if (isOn(k, p[x])) return x - s;
  return n - s;
}
const lenWord = (k, s) => { const L = heldLen(k, s); return L ? `${L} ${L === 1 ? 'passo' : 'passos'}` : 'Natural'; };
function sizeStep(k, s, L, sound = true) {
  if (!isOn(k, pattern()[k][s])) return;
  setLen(k, s, L > 0 ? Math.min(L, maxLen(k, s)) : 0);
  repaintRow(k);
  emit('edit');
  if (sound && !isPlaying()) audition(k, pattern()[k][s], s);
}
let size = null; // arraste da borda: { k, s, L, moved, touch }
// Faixa da borda direita que pega o arraste: 9 px no mouse; no dedo, quase metade do passo (até 18 px).
const edgeOf = (b, touch) => (touch ? Math.min(18, b.getBoundingClientRect().width * 0.45) : 9);
const atEdge = (b, e, touch = e.pointerType === 'touch' || e.pointerType === 'pen') => b?.classList.contains('sz') && e.clientX > b.getBoundingClientRect().right - edgeOf(b, touch);
seq.addEventListener('pointerdown', e => {
  const b = e.target.closest?.('.st[data-r]');
  if (e.button || !atEdge(b, e)) return;
  e.preventDefault();
  clearTimeout(press?.timer);
  size = { k: b.dataset.r, s: +b.dataset.s, L: heldLen(b.dataset.r, +b.dataset.s) || 1, moved: false, touch: e.pointerType !== 'mouse' };
  try { b.setPointerCapture(e.pointerId); } catch { /* o dedo já saiu da tela */ }
});
// No dedo, o arraste na borda não pode rolar a mesa para o lado. Barrar o toque também barra o clique que viria
// depois, por isso o toque sem arraste vira clique em endSize.
seq.addEventListener('touchstart', e => {
  const t = e.touches[0], b = e.target.closest?.('.st[data-r]');
  if (e.touches.length === 1 && atEdge(b, t, true)) e.preventDefault();
}, { passive: false });
seq.addEventListener('pointermove', e => {
  const b = e.target.closest?.('.st[data-r]');
  seq.classList.toggle('sizing', !!size || atEdge(b, e)); // cursor de esticar perto da borda
  if (!size) return;
  const cells = [...seq.querySelectorAll(`.st[data-r="${size.k}"]`)];
  let at = cells.findIndex(c => e.clientX < c.getBoundingClientRect().right);
  if (at < 0) at = cells.length - 1;
  const L = Math.max(1, Math.min(at - size.s + 1, maxLen(size.k, size.s)));
  if (L === size.L && size.moved) return;
  if (L === size.L && !lenAt(size.k, size.s)) return; // ainda não saiu do passo: segue natural
  size.L = L;
  size.moved = true;
  setLen(size.k, size.s, L);
  repaintRow(size.k);
});
const endSize = () => {
  if (!size) return;
  const { k, s, moved, touch } = size;
  size = null;
  seq.classList.remove('sizing');
  if (!moved) { if (touch) cellAt(k, s)?.click(); return; } // só tocou perto da borda: vale como clique normal
  skipClick = true; setTimeout(() => { skipClick = false; }, 60); // o clique que vem depois do arraste não liga/desliga o passo
  emit('edit');
  if (!isPlaying()) audition(k, pattern()[k][s], s);
};
addEventListener('pointerup', endSize);
addEventListener('pointercancel', endSize);

// ---- menu do passo: botão direito (ou segurar o dedo) num passo de batida. Escolhe forte, fraco, ×2, ×3, ×4
// e, nos sons afinados, a nota.
const menu = Object.assign(document.createElement('div'), { className: 'stepmenu', hidden: true });
menu.setAttribute('role', 'dialog');
document.body.append(menu);
let menuAt = null, skipClick = false, press = null;

// ---- trecho com o mouse: Shift + arrastar de um passo a outro (pode descer por várias linhas). Shift + clique sem
// arrastar continua sendo o ×2, ×3, ×4. A barra do trecho fica em trecho.js.
let span = null; // { k, s, moved }
const stepAt = e => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.st[data-r]');
seq.addEventListener('pointerdown', e => {
  const b = e.target.closest?.('.st[data-r]');
  if (!b || !e.shiftKey || e.button || size || e.pointerType === 'touch') return;
  e.preventDefault(); // sem selecionar texto
  span = { k: b.dataset.r, s: +b.dataset.s, moved: false };
});
addEventListener('pointermove', e => {
  if (!span) return;
  const b = stepAt(e);
  if (!b || (!span.moved && b.dataset.r === span.k && +b.dataset.s === span.s)) return;
  span.moved = true;
  markSpan(span.k, span.s, b.dataset.r, +b.dataset.s);
});
addEventListener('pointerup', () => {
  if (!span) return;
  if (span.moved) { skipClick = true; setTimeout(() => { skipClick = false; }, 60); } // o clique depois do arraste não liga o passo
  span = null;
});

function menuHTML(k, s) {
  const r = rowOf(k), v = pattern()[k][s], lit = isOn(k, v);
  const opts = [[1, 'Forte'], [SOFT, 'Fraco'], ...(r.roll ? [[2, '×2'], [3, '×3'], [4, '×4']] : [])];
  const anchor = selStart(), ends = anchor && !(anchor.k === k && anchor.s === s); // o trecho já começou: pode terminar aqui
  return `<p class="smhead">${nameOf(k)} · passo ${s + 1}</p>
    ${r.mel ? '' : `<div class="smrow" role="group" aria-label="Batida">${opts.map(([x, t]) => `<button class="chip" data-sv="${x}" aria-pressed="${v === x}">${t}</button>`).join('')}
      <button class="chip smoff" data-sv="0"${lit ? '' : ' disabled'}>Apagar</button></div>`}
    ${canNote(r) ? `<div class="smrow smnote" role="group" aria-label="Nota do passo"><span>Nota</span>
      <button class="chip" data-nt="-1" aria-label="Meio tom abaixo">−</button><output aria-live="polite">${stepNote(k, s)}</output>
      <button class="chip" data-nt="1" aria-label="Meio tom acima">+</button>
      <button class="chip" data-nt="0"${stepTuneAt(k, s) ? '' : ' disabled'}>Original</button></div>` : ''}
    ${sizable(k) ? `<div class="smrow smnote" role="group" aria-label="Duração do som"><span>Duração</span>
      <button class="chip" data-ln="-1" aria-label="Um passo a menos"${lenAt(k, s) > 1 ? '' : ' disabled'}>−</button><output aria-live="polite">${lenWord(k, s)}</output>
      <button class="chip" data-ln="1" aria-label="Um passo a mais"${heldLen(k, s) < maxLen(k, s) || !lenAt(k, s) ? '' : ' disabled'}>+</button>
      <button class="chip" data-ln="0"${lenAt(k, s) ? '' : ' disabled'}>Natural</button></div>` : ''}
    <div class="smrow smnote" role="group" aria-label="Trecho"><span>Trecho</span>
      <button class="chip" data-tm="from" title="Começa a marcar um trecho neste passo">Marcar daqui</button>
      ${ends ? `<button class="chip" data-tm="to" title="Marca do passo ${anchor.s + 1} até este, para duplicar ou repetir">Até aqui</button>` : ''}</div>
    <p class="smhint">${r.mel ? 'Marque o começo do trecho aqui e o fim com o botão direito (ou segurando) no último passo. ' : ''}${r.roll ?'Atalho: Shift+clique passa por ×2, ×3 e ×4; no teclado, 1 a 4. ' : ''}${canNote(r) ? 'No passo aceso, as setas ↑ e ↓ mudam a nota. ' : ''}${sizable(k) ? 'Duração: puxe a borda direita do passo, ou Shift + ← →.' : ''}</p>`;
}
function openMenu(b, x, y) {
  const k = b.dataset.r, s = +b.dataset.s;
  menuAt = { k, s };
  menu.setAttribute('aria-label', `${nameOf(k)}, passo ${s + 1}`);
  menu.innerHTML = menuHTML(k, s);
  menu.hidden = false;
  const box = b.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
  if (!x && !y) { x = box.left; y = box.bottom; } // aberto pelo teclado (tecla de menu ou Shift+F10)
  menu.style.left = Math.max(8, Math.min(x, innerWidth - w - 8)) + 'px';
  menu.style.top = (y + 8 + h > innerHeight - 8 ? Math.max(8, box.top - h - 8) : y + 8) + 'px';
  (menu.querySelector('[aria-pressed="true"]') || menu.querySelector('button:not([disabled])')).focus({ preventScroll: true });
}
function closeMenu(back) {
  if (menu.hidden) return;
  menu.hidden = true;
  if (back && menuAt) cellAt(menuAt.k, menuAt.s)?.focus({ preventScroll: true });
  menuAt = null;
}
const menuRow = b => !!b; // todo passo tem pelo menos o Trecho

seq.addEventListener('contextmenu', e => {
  const b = e.target.closest?.('.st[data-r]');
  if (!menuRow(b)) return;
  e.preventDefault();
  clearTimeout(press?.timer);
  if (menuAt && menuAt.k === b.dataset.r && menuAt.s === +b.dataset.s) return; // o toque longo já abriu
  openMenu(b, e.clientX, e.clientY);
});
// Toque longo (no celular nem todo navegador manda o botão direito).
seq.addEventListener('pointerdown', e => {
  const b = e.target.closest?.('.st[data-r]');
  if (e.pointerType === 'mouse' || !menuRow(b) || size) return; // arrastando a borda da duração: sem menu
  press = { x: e.clientX, y: e.clientY, timer: setTimeout(() => { skipClick = true; openMenu(b, press.x, press.y); setTimeout(() => { skipClick = false; }, 700); }, 450) };
});
['pointerup', 'pointercancel'].forEach(t => seq.addEventListener(t, () => clearTimeout(press?.timer)));
seq.addEventListener('pointermove', e => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) clearTimeout(press.timer); });

menu.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || !menuAt) return;
  const { k, s } = menuAt;
  if (b.dataset.tm) { // trecho: o começo marca um passo só; "Até aqui" estica do começo até este
    const a = selStart();
    if (b.dataset.tm === 'from' || !a) markSpan(k, s); else markSpan(a.k, a.s, k, s);
    closeMenu(false);
    return document.querySelector('.trbar [data-tr="dup"]:not([disabled]), .trbar .trn')?.focus({ preventScroll: true });
  }
  if (b.dataset.sv !== undefined) {
    setStep(rowOf(k), s, +b.dataset.sv);
    return closeMenu(true);
  }
  const kind = b.dataset.ln !== undefined ? 'ln' : 'nt', keep = b.dataset[kind];
  if (kind === 'ln') sizeStep(k, s, +keep ? (heldLen(k, s) || 1) + +keep : 0);
  else shiftNote(k, s, +keep);
  menu.innerHTML = menuHTML(k, s); // o valor novo aparece; o foco fica no mesmo botão
  (menu.querySelector(`[data-${kind}="${keep}"]:not([disabled])`) || menu.querySelector(`[data-${kind}="1"]:not([disabled])`) || menu.querySelector('button:not([disabled])')).focus({ preventScroll: true });
});
menu.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); closeMenu(true); } });
document.addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target)) closeMenu(false); }, true);
addEventListener('resize', () => closeMenu(false));

// Apagar um passo aceso: no som contínuo, marca silêncio para a nota de antes não continuar por cima.
function erase(r, s) {
  const mode = autoOf(r.k);
  setCut(r.k, s, !!mode && (mode === 'hold' || s % mode === 0));
  forgetNote(r.k, s); // duração, força e efeito eram só dessa nota
}

// ---- teclado do computador num passo: Delete ou Backspace apagam; nas notas, setas para cima e para baixo
// mudam a altura (o mouse escolhe as notas pelo Teclado do instrumento).
const tune = (b, v) => {
  const k = b.dataset.r, n = Math.max(noteMin(k, style()), Math.min(noteMax(k, style()), v));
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
  if (cell && !rowOf(cell.dataset.r).mel && /^[1-4]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const r = rowOf(cell.dataset.r), v = +e.key; // 1 = forte; 2 a 4 = roll (nos que aceitam)
    if (v > 1 && !r.roll) return;
    e.preventDefault();
    return setStep(r, +cell.dataset.s, v, cell);
  }
  const side = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (side && e.shiftKey && cell?.classList.contains('sz')) { // duração do som de batida
    e.preventDefault();
    const k = cell.dataset.r, s = +cell.dataset.s, L = (heldLen(k, s) || 1) + side;
    return sizeStep(k, s, L < 1 ? 0 : L);
  }
  const dir = { ArrowUp: 1, ArrowDown: -1 }[e.key], c = noteCell(e), k = e.target.dataset?.grip;
  if (dir && cell?.classList.contains('on') && canNote(rowOf(cell.dataset.r))) { // nota do bumbo, tom...
    e.preventDefault();
    return shiftNote(cell.dataset.r, +cell.dataset.s, dir);
  }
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
seq.addEventListener('change', e => {
  if (e.target.id !== 'steps') return;
  if (e.target.value === 'outro') return askSteps(e.target);
  setSteps(+e.target.value);
  document.getElementById('steps').focus();
});

// "Outro…": o seletor vira uma caixa de número (1 a MAX_STEPS). Enter ou sair da caixa aplica; Esc desiste.
function askSteps(sel) {
  const box = document.createElement('input');
  Object.assign(box, { type: 'number', min: 1, max: MAX_STEPS, step: 1, value: steps(), id: 'stepsN', className: 'stepsn' });
  box.setAttribute('aria-label', `Quantos passos, de 1 a ${MAX_STEPS}`);
  box.title = `De 1 a ${MAX_STEPS} passos (16 = 1 compasso)`;
  sel.replaceWith(box);
  box.focus();
  box.select();
  let done = false;
  const finish = ok => {
    if (done) return;
    done = true;
    const v = Math.round(+box.value);
    if (ok && v >= 1) setSteps(Math.min(MAX_STEPS, v)); else render();
    document.getElementById('steps')?.focus();
  };
  box.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
  });
  box.addEventListener('blur', () => finish(true));
}
seq.addEventListener('change', e => { if (e.target.id === 'intro') { setIntro(+e.target.value); document.getElementById('intro').focus(); } });

export function initGrid() {
  on('style', render);
  on('pattern', render);
  ['style', 'pattern', 'part', 'panel'].forEach(ev => on(ev, () => closeMenu(false)));
  on('tune', k => { if (k && canNote(rowOf(k))) repaintRow(k); }); // notas mudadas no painel Hz aparecem nos passos
  on('arr', render); // o modo arranjo desliga a intro
  on('panel', render);
  on('step', highlight);
  // Passo de uma linha com BPM próprio.
  on('rowstep', ({ row, step }) => {
    seq.querySelectorAll(`.own[data-k="${row}"] .now, .own[data-lane="${row}"] .now`).forEach(c => c.classList.remove('now'));
    seq.querySelectorAll(`.own[data-k="${row}"] [data-s="${step}"], .own[data-lane="${row}"] [data-s="${step}"]`).forEach(c => c.classList.add('now'));
  });
}
