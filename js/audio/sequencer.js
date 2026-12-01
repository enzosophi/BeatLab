// Relógio do sequenciador. Agenda as notas ~120 ms à frente com o relógio do áudio
// (preciso), e avisa a interface qual passo está tocando com o evento 'step'.
import { A, initAudio } from './context.js';
import { VOICES, resetBass } from './voices.js';
import { resetKeys } from './keys.js';
import { playSample } from './samples.js';
import { state, style, bank, pattern, isOn, stepDur, emit } from '../state.js';
import { ROWS, isMel } from '../data/rows.js';

const LOOKAHEAD = 0.12; // segundos agendados à frente
const TICK_MS = 25;     // de quanto em quanto tempo o agendador roda

let playing = false, cur = 0, nextT = 0, timer = null, queue = [];
export const isPlaying = () => playing;

// Usa o sample do banco escolhido; se não houver (ou ainda não carregou), sintetiza.
function voice(row, t, s, v) {
  if (!playSample(row, t, s, v)) VOICES[row](t, s, v);
}

// Toca uma linha no tempo t. No chimbal, v = 2, 3 ou 4 divide o passo em rolls.
export function trigger(row, t, v) {
  const s = { ...style(), ...bank().syn };
  t += s.lag?.[row] || 0;
  if (row === 'ch' && v > 1) {
    const d = stepDur() / v;
    for (let i = 0; i < v; i++) voice('ch', t + i * d, s, i ? 0.75 : 1);
  } else {
    voice(row, t, s, v);
  }
}

// Toca um som avulso (cards do kit, nome da linha, clique num passo parado).
export function audition(row, v = isMel(row) ? 0 : 1) {
  initAudio();
  resetBass();
  if (row === 'keys') resetKeys();
  trigger(row, A.ctx.currentTime + 0.02, v);
}

function schedule() {
  while (nextT < A.ctx.currentTime + LOOKAHEAD) {
    const swingDelay = cur % 2 ? (state.swing / 100) * stepDur() : 0;
    const t = nextT + swingDelay, p = pattern();
    ROWS.forEach(r => { const v = p[r.k][cur]; if (isOn(r.k, v)) trigger(r.k, t, v); });
    queue.push({ step: cur, t });
    nextT += stepDur();
    cur = (cur + 1) % 16;
  }
}

function frame() {
  if (!playing) return;
  while (queue.length && queue[0].t <= A.ctx.currentTime) emit('step', queue.shift().step);
  requestAnimationFrame(frame);
}

export function start() {
  initAudio();
  resetBass();
  resetKeys();
  playing = true; cur = 0; queue = [];
  nextT = A.ctx.currentTime + 0.06;
  schedule();
  timer = setInterval(schedule, TICK_MS);
  requestAnimationFrame(frame);
  emit('play', true);
}

export function stop() {
  playing = false;
  clearInterval(timer);
  queue = [];
  emit('step', -1);
  emit('play', false);
}

export const toggle = () => (playing ? stop() : start());
