// Painel: nome do gênero, Play, controles, restaurar/limpar e atalho de teclado.
import { state, style, on, emit, resetPattern, clearPattern, setFx, speedRate } from '../state.js';
import { toggle } from '../audio/sequencer.js';
import { dial } from './dials.js';

const $ = id => document.getElementById(id);

// Nome do balanço: o atraso é a fração do passo que a semicolcheia do contratempo anda para frente.
// Um terço do passo põe a nota no lugar da tercina (o "shuffle"); passando disso, o balanço fica arrastado.
export function swingName(v) {
  if (!v) return 'reto';
  if (v < 26) return 'leve';
  if (v <= 40) return 'tercina';
  return 'pesado';
}

function syncKnobs() {
  $('bpm').value = state.bpm;
  const fast = speedRate() !== 1; // no nightcore / slowed a batida anda em outro andamento
  $('bpmO').textContent = state.bpm + (fast ? ` → ${Math.round(state.bpm * speedRate())}` : '') + ' BPM';
  $('swing').value = state.swing;
  $('swingO').textContent = `${state.swing}% · ${swingName(state.swing)}`;
  $('swing').setAttribute('aria-valuetext', $('swingO').textContent);
  $('nowName').textContent = style().nome;
  dial($('bpm')); dial($('swing'));
}

export function initControls() {
  $('play').addEventListener('click', toggle);
  $('bpm').addEventListener('input', e => { state.bpm = +e.target.value; syncKnobs(); });
  $('swing').addEventListener('input', e => { state.swing = +e.target.value; syncKnobs(); });
  on('tempo', syncKnobs); // tap tempo
  $('vol').addEventListener('input', e => {
    state.vol = e.target.value / 100;
    $('volO').textContent = e.target.value + '%';
    emit('volume');
  });
  // Efeitos: o reverb liga junto com qualquer um; os três de velocidade são um de cada vez.
  const FX_NAME = { reverb: 'Reverb', nightcore: 'Nightcore', slowed: 'Slowed', speedup: 'Speed up' };
  document.querySelectorAll('[data-fx]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.fx, now = k === 'reverb' ? !state.fx.reverb : state.fx.speed !== k;
    setFx(k, now);
    $('fxSay').textContent = `${FX_NAME[k]} ${now ? 'ligado' : 'desligado'}`;
  }));
  on('fx', () => {
    document.querySelectorAll('[data-fx]').forEach(b =>
      b.setAttribute('aria-pressed', b.dataset.fx === 'reverb' ? state.fx.reverb : state.fx.speed === b.dataset.fx));
    syncKnobs();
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
