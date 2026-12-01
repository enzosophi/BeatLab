// Estado global + um mini "event bus" para os módulos conversarem sem se importar entre si.
import { STYLES } from './data/styles/index.js';
import { ROWS, isMel } from './data/rows.js';
import { BANKS } from './data/banks.js';

export const state = { si: 0, bpm: 120, swing: 0, vol: 0.8, bank: 'auto', low: {}, edits: {} }; // low: grave por linha, em dB

const listeners = {};
export const on = (evt, fn) => (listeners[evt] ||= []).push(fn);
export const emit = (evt, data) => (listeners[evt] || []).forEach(fn => fn(data));

export const style = () => STYLES[state.si];
// 'auto' segue o kit indicado pelo estilo; escolher um kit à mão vale para todos os estilos.
export const bank = () => BANKS.find(b => b.id === (state.bank === 'auto' ? style().bank || 'synth' : state.bank));
export const stepDur = () => 60 / state.bpm / 4; // duração de uma semicolcheia em segundos
export const isOn = (row, v) => (isMel(row) ? v !== null : v > 0);

export const SOFT = 0.4; // volume da nota-fantasma

// Converte 'x..x' em array de 16 valores.
// Linhas normais: 0 = desligado, 1 = toca, SOFT = fraco, 2-4 = roll.
// Linhas melódicas: null = desligado, número = semitons (baixo) ou qual acorde (piano). a=0, b=1...; x=0.
export function parse(str = '', row) {
  return Array.from({ length: 16 }, (_, i) => {
    const c = str[i] || '.';
    if (c === '.') return isMel(row) ? null : 0;
    if (isMel(row)) return c === 'x' ? 0 : c.charCodeAt(0) - 97;
    return c === 'x' ? 1 : c === 'o' ? SOFT : +c;
  });
}

export const freshPattern = i => Object.fromEntries(ROWS.map(r => [r.k, parse(STYLES[i].p[r.k], r.k)]));
export const patternOf = i => (state.edits[STYLES[i].id] ||= freshPattern(i));
export const pattern = () => patternOf(state.si);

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
  ROWS.forEach(r => (p[r.k] = p[r.k].map(() => (r.mel ? null : 0))));
  emit('pattern');
}
