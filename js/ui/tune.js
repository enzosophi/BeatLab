// Controles do painel "Hz" de um instrumento (o painel e as barras de cada passo ficam em lane.js): afinação do
// instrumento inteiro (mostrada em Hz) e andamento próprio.
import { state, style, bankOf, on, tuneOf, setTune, rateOf, setRate, hasStepTune, TUNE_MAX, RATE_MIN, RATE_MAX } from '../state.js';
import { rowOf, midiOf } from '../data/rows.js';
import { chordsOf } from '../data/chords.js';
import { audition, isPlaying } from '../audio/sequencer.js';
import { packHz } from '../audio/packrows.js';

const seq = document.getElementById('seq');
export const isTuned = k => !!tuneOf(k) || rateOf(k) !== 1 || hasStepTune(k);

const hzOfMidi = m => 440 * 2 ** ((m - 69) / 12);
// Frequência de referência: o bumbo usa a do estilo (ou do kit), notas a nota de baixo, acordes a nota mais grave.
export function refHz(k) {
  const r = rowOf(k), s = { ...style(), ...bankOf(k).syn };
  if (k === 'kick') return s.kp;
  if (r.mel === 'nota') return hzOfMidi(midiOf(k, s, 0));
  if (r.mel === 'acorde') return hzOfMidi(chordsOf(s)[0].m[0]);
  return (r.pack && packHz(k)) || r.hz || 0;
}
export const fmtHz = f => (f >= 1000 ? (f / 1000).toFixed(f >= 10000 ? 1 : 2).replace('.', ',') + ' kHz' : Math.round(f) + ' Hz');
const fmtSt = c => (c > 0 ? '+' : c < 0 ? '−' : '') + (Math.abs(c) / 100).toFixed(1).replace('.', ',') + ' st';
const RATIOS = [[0.5, '½×'], [0.75, '¾×'], [1, '1×'], [1.5, '1½×'], [2, '2×']];
const bpmOf = k => Math.round(state.bpm * rateOf(k));

export function tuneHTML(k) {
  const r = rowOf(k), c = tuneOf(k), ref = refHz(k), now = ref * 2 ** (c / 1200), rate = rateOf(k), mute = k === 'sidechain';
  return `<div class="tunebox" data-tune="${k}">
    ${mute ? '<p class="tnote">O Sidechain não tem som, então não tem afinação.</p>' : `<div class="tf">
      <label for="tuneR-${k}">Afinação do instrumento <output data-o="hz">${ref ? fmtHz(now) : fmtSt(c)}</output></label>
      <input type="range" id="tuneR-${k}" data-cents min="${-TUNE_MAX}" max="${TUNE_MAX}" step="10" value="${c}" aria-valuetext="${ref ? fmtHz(now) + ', ' : ''}${fmtSt(c)}">
      <div class="trow">
        ${ref ? `<label class="tnum"><input type="number" data-hz min="${Math.round(ref / 4)}" max="${Math.round(ref * 4)}" step="1" value="${Math.round(now)}" aria-label="Frequência de ${r.n} em Hz"> Hz</label>` : ''}
        <small data-o="st">${fmtSt(c)}${ref ? `, original ${fmtHz(ref)}` : ''}</small>
      </div>
    </div>`}
    <div class="tf">
      <label for="rateR-${k}">BPM deste instrumento <output data-o="bpm">${bpmOf(k)}</output></label>
      <input type="range" id="rateR-${k}" data-bpm min="${Math.ceil(state.bpm * RATE_MIN)}" max="${Math.floor(state.bpm * RATE_MAX)}" step="1" value="${bpmOf(k)}">
      <div class="trow">${RATIOS.map(([x, t]) => `<button class="mini tq${Math.abs(rate - x) < 0.002 ? ' on' : ''}" data-ratio="${x}" aria-label="${t} o BPM geral">${t}</button>`).join('')}
        <small>geral ${state.bpm}</small></div>
    </div>
    <button class="mini tzero" data-tunezero>Voltar ao original</button>
  </div>`;
}

// Atualiza os textos sem redesenhar (o arraste do controle não se perde).
function sync(k) {
  const box = seq.querySelector(`[data-tune="${k}"]`);
  seq.querySelector(`[data-tune-btn="${k}"]`)?.classList.toggle('edited', isTuned(k));
  if (!box) return;
  const c = tuneOf(k), ref = refHz(k), now = ref * 2 ** (c / 1200), q = s => box.querySelector(s);
  if (q('[data-cents]')) {
    q('[data-o="hz"]').textContent = ref ? fmtHz(now) : fmtSt(c);
    q('[data-o="st"]').textContent = fmtSt(c) + (ref ? `, original ${fmtHz(ref)}` : '');
    q('[data-cents]').setAttribute('aria-valuetext', (ref ? fmtHz(now) + ', ' : '') + fmtSt(c));
    if (document.activeElement !== q('[data-hz]') && q('[data-hz]')) q('[data-hz]').value = Math.round(now);
    if (document.activeElement !== q('[data-cents]')) q('[data-cents]').value = c;
  }
}

let hearT = 0;
const hear = k => { if (isPlaying()) return; clearTimeout(hearT); hearT = setTimeout(() => audition(k), 90); };

seq.addEventListener('input', e => {
  const box = e.target.closest('[data-tune]');
  if (!box) return;
  const k = box.dataset.tune, d = e.target.dataset;
  if ('cents' in d) { setTune(k, +e.target.value); hear(k); }
  if ('hz' in d && +e.target.value > 0) { setTune(k, 1200 * Math.log2(+e.target.value / refHz(k))); hear(k); }
  if ('bpm' in d) box.querySelector('[data-o="bpm"]').textContent = e.target.value; // o valor vale ao soltar
});
seq.addEventListener('change', e => {
  const box = e.target.closest('[data-tune]');
  if (box && 'bpm' in e.target.dataset) { setRate(box.dataset.tune, +e.target.value / state.bpm); refocus(box.dataset.tune, '[data-bpm]'); }
});
seq.addEventListener('click', e => {
  const b = e.target.closest('[data-tune] button');
  if (!b) return;
  const k = b.closest('[data-tune]').dataset.tune;
  if (b.dataset.ratio) { setRate(k, +b.dataset.ratio); return refocus(k, `[data-ratio="${b.dataset.ratio}"]`); }
  if ('tunezero' in b.dataset) { setTune(k, 0); setRate(k, 1); hear(k); refocus(k, '[data-tunezero]'); }
});
// Mudar o BPM redesenha a mesa (a linha passa a andar sozinha); o foco volta para o mesmo controle.
const refocus = (k, sel) => seq.querySelector(`[data-tune="${k}"] ${sel}`)?.focus({ preventScroll: true });

on('tune', sync);
on('bank', () => box() && sync(box().dataset.tune));
const box = () => seq.querySelector('[data-tune]');
