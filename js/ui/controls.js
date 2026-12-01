// Painel: visor, Play, knobs, botões de estilo, restaurar/limpar e atalho de teclado.
import { state, style, on, emit, selectStyle, resetPattern, clearPattern } from '../state.js';
import { STYLES } from '../data/styles/index.js';
import { toggle } from '../audio/sequencer.js';

const $ = id => document.getElementById(id);

function syncKnobs() {
  $('bpm').value = state.bpm;
  $('bpmO').textContent = state.bpm + ' BPM';
  $('swing').value = state.swing;
  $('swingO').textContent = state.swing + '%';
  $('lcdName').textContent = style().nome;
  $('lcdBpm').textContent = state.bpm + ' BPM';
}

function syncChips() {
  document.querySelectorAll('#styles .chip').forEach((c, i) => c.setAttribute('aria-selected', i === state.si));
}

export function initControls() {
  $('styles').innerHTML = STYLES.map((s, i) =>
    `<button class="chip" role="tab" id="st-${s.id}" data-i="${i}" aria-selected="false">${s.nome}</button>`).join('');
  $('styles').addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) selectStyle(+b.dataset.i); });

  $('play').addEventListener('click', toggle);
  $('bpm').addEventListener('input', e => { state.bpm = +e.target.value; syncKnobs(); });
  $('swing').addEventListener('input', e => { state.swing = +e.target.value; syncKnobs(); });
  $('vol').addEventListener('input', e => {
    state.vol = e.target.value / 100;
    $('volO').textContent = e.target.value + '%';
    emit('volume');
  });
  $('reset').addEventListener('click', resetPattern);
  $('clear').addEventListener('click', clearPattern);

  document.addEventListener('keydown', e => {
    if (e.code === 'Space' && !e.target.closest('input,button,textarea')) { e.preventDefault(); toggle(); }
  });

  on('style', () => { syncKnobs(); syncChips(); });
  on('play', playing => {
    $('play').textContent = playing ? 'Parar' : 'Play';
    $('play').setAttribute('aria-pressed', playing);
  });
}
