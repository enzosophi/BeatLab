// Modo DJ: o console com o filtro de DJ, o Repeat (beat repeat) e o Tape stop, e os 8 pads que tocam
// instrumentos pelo teclado do computador. Cada pad pode trocar de instrumento e de tecla (Mapear teclas);
// as teclas ficam guardadas no navegador.
import { state, song, on, setDj, PAD_KEYS } from '../state.js';
import { initAudio } from '../audio/context.js';
import { audition } from '../audio/sequencer.js';
import { repeatOn, repeatOff, repeating, tapeOn, tapeOff, lpHz, hpHz, DJ_DEAD } from '../audio/perf.js';
import { nameOf } from '../data/names.js';

const $ = id => document.getElementById(id);
const N = 8, KEY_REP = 'j', KEY_TAPE = 'k', STORE = 'beatlab.padkeys';
const hz = f => (f >= 1000 ? (f / 1000).toFixed(f >= 10000 ? 0 : 1).replace('.', ',') + ' kHz' : Math.round(f) + ' Hz');
const fText = f => (f < -DJ_DEAD ? 'LP ' + hz(lpHz(f)) : f > DJ_DEAD ? 'HP ' + hz(hpHz(f)) : 'desl.');
const fSay = f => (f < -DJ_DEAD ? `passa-baixas em ${hz(lpHz(f))}` : f > DJ_DEAD ? `passa-altas em ${hz(hpHz(f))}` : 'desligado');

let mapping = false, waiting = -1;
const keys = (() => { try { const k = JSON.parse(localStorage.getItem(STORE)); if (Array.isArray(k) && k.length === N) return k; } catch { /* sem armazenamento */ } return [...PAD_KEYS]; })();
const saveKeys = () => { try { localStorage.setItem(STORE, JSON.stringify(keys)); } catch { /* ignora */ } };
const padK = i => state.dj.pads[i]?.k ?? song().mesa.filter(k => k !== 'sidechain')[i] ?? null;
const keyLabel = k => (k === ' ' ? 'Espaço' : k.toUpperCase());

function renderPads() {
  const box = $('pads');
  box.hidden = !state.dj.on;
  if (!state.dj.on) return;
  const mesa = song().mesa.filter(k => k !== 'sidechain');
  box.innerHTML = `<div class="padhd"><b>Pads</b>
      <button class="chip dtog" id="padMap" aria-pressed="${mapping}" title="Trocar a tecla de um pad: clique no pad e aperte a tecla nova">Mapear teclas</button>
      <small id="padSay">${mapping ? (waiting >= 0 ? `Aperte a tecla nova do pad ${waiting + 1} (Esc cancela)` : 'Clique no pad que vai mudar de tecla') : `Toque nas teclas ou clique. ${keyLabel(KEY_REP)} liga e desliga o Repeat (segurando, vale só enquanto segura); segure ${keyLabel(KEY_TAPE)} para o Tape stop.`}</small></div>
    <div class="padgrid">${Array.from({ length: N }, (_, i) => {
      const k = padK(i), opts = [...new Set([...(k ? [k] : []), ...mesa])];
      return `<div class="djpad${waiting === i ? ' wait' : ''}">
        <button class="padhit" data-pad="${i}" ${k || mapping ? '' : 'disabled'} aria-label="Pad ${i + 1}: ${k ? nameOf(k) : 'vazio'}, tecla ${keyLabel(keys[i])}">
          <kbd>${waiting === i ? '…' : keyLabel(keys[i])}</kbd><b>${k ? nameOf(k) : '—'}</b></button>
        <select data-padk="${i}" aria-label="Instrumento do pad ${i + 1}">${k ? '' : '<option value="" selected>Escolher…</option>'}${opts.map(x => `<option value="${x}"${x === k ? ' selected' : ''}>${nameOf(x)}</option>`).join('')}</select>
      </div>`;
    }).join('')}</div>`;
}

function hit(i) {
  const k = padK(i);
  if (!k) return;
  audition(k);
  const b = $('pads').querySelector(`[data-pad="${i}"]`);
  if (b) { b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); }
}

// Repeat: um toque liga e outro desliga (fica preso, como uma chave). Segurando por mais que um instante, ele vale
// só enquanto estiver segurado. Tape stop: só enquanto segura.
const HOLD = { rep: 'djRep', tape: 'djTape' }, LATCH_MS = 350;
let tapeDown = false, repDownAt = 0;
function setRep(on) {
  initAudio();
  if (on) repeatOn(); else repeatOff();
  $('djRep').setAttribute('aria-pressed', on);
  $('djSay').textContent = `Repeat ${on ? 'ligado' : 'desligado'}`;
}
function press(id, isDown) {
  if (id === 'tape') {
    if (isDown === tapeDown) return;
    initAudio();
    tapeDown = isDown;
    if (isDown) tapeOn(); else tapeOff();
    $('djTape').setAttribute('aria-pressed', isDown);
    $('djSay').textContent = `Tape stop ${isDown ? 'segurado' : 'solto'}`;
    return;
  }
  if (isDown) {
    if (repDownAt) return;
    if (repeating()) return setRep(false); // estava preso: este toque desliga
    repDownAt = performance.now();
    setRep(true);
  } else if (repDownAt) {
    const held = performance.now() - repDownAt > LATCH_MS;
    repDownAt = 0;
    if (held) setRep(false); // segurou: era só enquanto segurava
  }
}

function showFilter() {
  const f = state.dj.filter, i = $('djFilter');
  if (document.activeElement !== i) i.value = Math.round(f * 100);
  i.setAttribute('aria-valuetext', fSay(f));
  $('djFo').textContent = fText(f);
}

// O teclado só toca os pads com o Modo DJ ligado e nenhum outro painel que use as letras aberto.
function keysFree(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return false;
  if (e.target.closest?.('input,select,textarea,[contenteditable]')) return false;
  if ($('piano')?.open || document.querySelector('.drawer.keys')) return false;
  return !!$('deck')?.offsetParent; // a máquina está na tela (não no café)
}

export function initDj() {
  $('djOn').addEventListener('click', () => {
    setDj('on', !state.dj.on);
    if (!state.dj.on) { mapping = false; waiting = -1; }
  });
  $('djFilter').addEventListener('input', e => setDj('filter', e.target.value / 100));
  $('djFilter').addEventListener('dblclick', () => setDj('filter', 0));
  document.querySelectorAll('[data-rep]').forEach(b => b.addEventListener('click', () => setDj('rep', b.dataset.rep)));
  Object.keys(HOLD).forEach(id => {
    const b = $(HOLD[id]);
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); press(id, true); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => b.addEventListener(t, () => press(id, false)));
    b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); e.stopPropagation(); press(id, true); } });
    b.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') press(id, false); });
  });
  addEventListener('blur', () => Object.keys(HOLD).forEach(id => press(id, false)));

  const box = $('pads');
  box.addEventListener('click', e => {
    if (e.target.id === 'padMap') { mapping = !mapping; waiting = -1; return renderPads(); }
    const b = e.target.closest('[data-pad]');
    if (!b) return;
    if (mapping) { waiting = +b.dataset.pad; renderPads(); return box.querySelector(`[data-pad="${waiting}"]`)?.focus(); }
    hit(+b.dataset.pad);
  });
  box.addEventListener('change', e => {
    const i = e.target.dataset.padk;
    if (i === undefined || !e.target.value) return;
    const pads = state.dj.pads;
    pads[i] = { ...pads[i], k: e.target.value };
    setDj('pads', pads);
    hit(+i);
  });

  addEventListener('keydown', e => {
    if (!state.dj.on) return;
    const key = e.key.toLowerCase();
    if (waiting >= 0) { // esperando a tecla nova de um pad
      e.preventDefault();
      if (e.key === 'Escape') { waiting = -1; return renderPads(); }
      if (key.length !== 1 || key === ' ') return;
      if (key === KEY_REP || key === KEY_TAPE) { $('padSay').textContent = `${keyLabel(key)} já é do ${key === KEY_REP ? 'Repeat' : 'Tape stop'}: escolha outra`; return; }
      const other = keys.indexOf(key);
      if (other >= 0) keys[other] = keys[waiting]; // a tecla já era de outro pad: os dois trocam
      keys[waiting] = key;
      saveKeys();
      waiting = -1;
      return renderPads();
    }
    if (e.repeat || !keysFree(e)) return;
    if (key === KEY_REP || key === KEY_TAPE) { e.preventDefault(); return press(key === KEY_REP ? 'rep' : 'tape', true); }
    const i = keys.indexOf(key);
    if (i >= 0) { e.preventDefault(); hit(i); }
  });
  addEventListener('keyup', e => {
    const key = e.key.toLowerCase();
    if (key === KEY_REP) press('rep', false);
    if (key === KEY_TAPE) press('tape', false);
  });

  on('play', playing => { if (!playing && repeating()) setRep(false); }); // a música parou: a repetição também

  on('dj', key => {
    if (key === 'on') { $('djOn').setAttribute('aria-pressed', state.dj.on); renderPads(); }
    if (key === 'filter') showFilter();
    if (key === 'rep') document.querySelectorAll('[data-rep]').forEach(b => b.setAttribute('aria-pressed', b.dataset.rep === state.dj.rep));
    if (key === 'pads') renderPads();
  });
  ['pattern', 'style'].forEach(evt => on(evt, renderPads));
  document.querySelectorAll('[data-rep]').forEach(b => b.setAttribute('aria-pressed', b.dataset.rep === state.dj.rep));
  showFilter();
  renderPads();
}
