// Faixa de grave de um instrumento: uma barra por passo. Arrastar por cima pinta um período;
// cada barra também é um controle de teclado (setas). Só uma faixa fica aberta por vez.
import { steps, on, lowAt, hasLow, setLow, LOW_MAX, isOn, pattern } from '../state.js';
import { rowOf } from '../data/rows.js';
import { audition, isPlaying } from '../audio/sequencer.js';

const seq = document.getElementById('seq');
export let openLane = null;
export const toggleLane = k => (openLane = openLane === k ? null : k);

export const lowText = db => (db > 0 ? '+' : db < 0 ? '−' : '') + Math.abs(db) + ' dB';

const barStyle = db => `--v:${db / LOW_MAX}`;
export function laneHTML(k) {
  const n = rowOf(k).n, all = lowAt(k, 0), same = Array.from({ length: steps() }, (_, s) => lowAt(k, s)).every(v => v === all);
  return `<div class="lane" data-lane="${k}">
    <div class="lanehead">
      <label>Faixa toda <output>${same ? lowText(all) : 'variado'}</output>
        <input type="range" data-lowall min="${-LOW_MAX}" max="${LOW_MAX}" value="${same ? all : 0}" aria-label="Grave de ${n} na faixa toda"></label>
      <button class="mini" data-lowzero>Zerar grave</button>
    </div>
    ${Array.from({ length: steps() }, (_, s) => { const db = lowAt(k, s); return `<i class="bar g${(s >> 2) % 2 + 1}" data-s="${s}" data-low="${s}" style="${barStyle(db)}" tabindex="0" role="slider" aria-orientation="vertical"
      aria-label="Grave de ${n}, passo ${s + 1}" aria-valuemin="${-LOW_MAX}" aria-valuemax="${LOW_MAX}" aria-valuenow="${db}" aria-valuetext="${lowText(db)}" title="Passo ${s + 1}: ${lowText(db)}"></i>`; }).join('')}
  </div>`;
}

// Atualiza as barras sem redesenhar a grade (para o arraste não se perder).
function sync(k) {
  const lane = seq.querySelector(`[data-lane="${k}"]`);
  seq.querySelector(`[data-lane-btn="${k}"]`)?.classList.toggle('edited', hasLow(k));
  if (!lane) return;
  const vals = [...lane.querySelectorAll('.bar')].map((b, s) => {
    const db = lowAt(k, s);
    b.style.setProperty('--v', db / LOW_MAX);
    b.setAttribute('aria-valuenow', db);
    b.setAttribute('aria-valuetext', lowText(db));
    b.title = `Passo ${s + 1}: ${lowText(db)}`;
    return db;
  });
  const same = vals.every(v => v === vals[0]);
  lane.querySelector('output').textContent = same ? lowText(vals[0]) : 'variado';
  lane.querySelector('input').value = same ? vals[0] : 0;
}

// Que passo e quantos dB estão debaixo do ponteiro.
function read(lane, e) {
  const bars = [...lane.querySelectorAll('.bar')];
  let s = bars.findIndex(b => e.clientX < b.getBoundingClientRect().right + 2);
  if (s < 0) s = bars.length - 1;
  const r = bars[0].getBoundingClientRect(), raw = (0.5 - (e.clientY - r.top) / r.height) * 2 * LOW_MAX;
  return { s, db: Math.abs(raw) < 1 ? 0 : Math.max(-LOW_MAX, Math.min(LOW_MAX, Math.round(raw))) };
}

let paint = null;
seq.addEventListener('pointerdown', e => {
  const bar = e.target.closest('.bar');
  if (!bar || e.button) return;
  const lane = bar.closest('.lane'), k = lane.dataset.lane, at = read(lane, e);
  e.preventDefault();
  bar.focus({ preventScroll: true });
  lane.setPointerCapture(e.pointerId);
  paint = { lane, k, last: at.s };
  setLow(k, at.db, at.s, at.s);
});
seq.addEventListener('pointermove', e => {
  if (!paint) return;
  const { s, db } = read(paint.lane, e);
  // Ponteiro rápido pula passos: preenche o caminho.
  setLow(paint.k, db, Math.min(s, paint.last), Math.max(s, paint.last));
  paint.last = s;
});
const end = () => {
  if (!paint) return;
  const { k, last } = paint;
  paint = null;
  if (!isPlaying()) hear(k, last);
};
seq.addEventListener('pointerup', end);
seq.addEventListener('pointercancel', end);

// Parado: toca a nota do passo (ou a mais próxima) para ouvir o grave novo.
function hear(k, s) {
  const p = pattern()[k], near = [...p.keys()].slice(0, steps()).filter(i => isOn(k, p[i])).sort((a, b) => Math.abs(a - s) - Math.abs(b - s))[0];
  audition(k, near === undefined ? undefined : p[near], s);
}

seq.addEventListener('dblclick', e => { const b = e.target.closest('.bar'); if (b) setLow(b.closest('.lane').dataset.lane, 0, +b.dataset.low, +b.dataset.low); });
seq.addEventListener('input', e => { if ('lowall' in e.target.dataset) setLow(e.target.closest('.lane').dataset.lane, +e.target.value); });
seq.addEventListener('change', e => { if ('lowall' in e.target.dataset && !isPlaying()) hear(e.target.closest('.lane').dataset.lane, 0); });
seq.addEventListener('click', e => { if (e.target.closest('[data-lowzero]')) setLow(e.target.closest('.lane').dataset.lane, 0); });
seq.addEventListener('keydown', e => {
  const b = e.target.closest('.bar');
  if (!b) return;
  const k = b.closest('.lane').dataset.lane, s = +b.dataset.low, d = { ArrowUp: 1, ArrowDown: -1 }[e.key];
  if (d) setLow(k, lowAt(k, s) + d, s, s);
  else if (e.key === 'Delete' || e.key === 'Home') setLow(k, 0, s, s);
  else if (e.key === 'ArrowRight') b.nextElementSibling?.focus();
  else if (e.key === 'ArrowLeft') b.previousElementSibling?.focus?.();
  else return;
  e.preventDefault();
});

on('low', sync);
