// Painel: nome do gênero, Play, controles, restaurar/limpar e atalho de teclado.
import { state, style, on, emit, resetPattern, clearPattern } from '../state.js';
import { toggle } from '../audio/sequencer.js';
import { dial } from './dials.js';

const $ = id => document.getElementById(id);

function syncKnobs() {
  $('bpm').value = state.bpm;
  $('bpmO').textContent = state.bpm + ' BPM';
  $('swing').value = state.swing;
  $('swingO').textContent = state.swing + '%';
  $('nowName').textContent = style().nome;
  dial($('bpm')); dial($('swing'));
}

export function initControls() {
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
    if (e.code === 'Space' && !e.target.closest('input,button,select,textarea,[role=slider]')) { e.preventDefault(); toggle(); }
  });

  on('style', syncKnobs);
  on('play', playing => {
    $('play').textContent = playing ? 'Parar' : 'Play';
    $('play').setAttribute('aria-pressed', playing);
  });
}
