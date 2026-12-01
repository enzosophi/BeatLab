// Estado global + um mini "event bus" para os módulos conversarem sem se importar entre si.
import { STYLES } from './data/styles/index.js';
import { ROWS } from './data/rows.js';
import { BANKS } from './data/banks.js';

export const state = { si: 0, bpm: 120, swing: 0, vol: 0.8, bank: 'synth', low: {}, edits: {} }; // low: grave por linha, em dB

const listeners = {};
export const on = (evt, fn) => (listeners[evt] ||= []).push(fn);
export const emit = (evt, data) => (listeners[evt] || []).forEach(fn => fn(data));

export const style = () => STYLES[state.si];
export const bank = () => BANKS.find(b => b.id === state.bank);
export const stepDur = () => 60 / state.bpm / 4; // duração de uma semicolcheia em segundos
export const isOn = (row, v) => (row === 'bass' ? v !== null : v > 0);

// Converte 'x..x' em array de 16 valores.
// Linhas normais: 0 = desligado, 1 = toca, 2-4 = roll. Baixo: null = desligado, número = semitons (a=0, b=1...; x=0).
export function parse(str = '', row) {
  return Array.from({ length: 16 }, (_, i) => {
    const c = str[i] || '.';
    if (c === '.') return row === 'bass' ? null : 0;
    if (row === 'bass') return c === 'x' ? 0 : c.charCodeAt(0) - 97;
    return c === 'x' ? 1 : +c;
  });
}

export const freshPattern = i => Object.fromEntries(ROWS.map(r => [r.k, parse(STYLES[i].p[r.k], r.k)]));
export const pattern = () => (state.edits[style().id] ||= freshPattern(state.si));

export function selectStyle(i) {
  state.si = i;
  state.bpm = style().bpm;
  state.swing = style().swing;
  emit('style');
}

export function selectBank(id) {
  state.bank = id;
  emit('bank');
}

export const LOW_MAX = 12; // dB
export function setLow(row, db) {
  state.low[row] = Math.max(-LOW_MAX, Math.min(LOW_MAX, db));
  emit('low', row);
}

export function resetLows() {
  state.low = {};
  emit('low');
}

export function resetPattern() {
  state.edits[style().id] = freshPattern(state.si);
  state.bpm = style().bpm;
  state.swing = style().swing;
  emit('style');
}

export function clearPattern() {
  const p = pattern();
  ROWS.forEach(r => (p[r.k] = p[r.k].map(() => (r.k === 'bass' ? null : 0))));
  emit('pattern');
}
