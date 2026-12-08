// Painéis que abrem embaixo de um instrumento: "Grave" (uma barra de dB por passo), "Hz" (afinação e BPM do
// instrumento, e uma barra de afinação por passo) e "Teclado" (notas e acordes, em notepad.js). Só um fica aberto por vez; fecha no ×, no Esc ou com um
// clique fora dele. Nas barras, arrastar por cima pinta vários passos; cada barra também responde às setas.
import { steps, on, emit, style, lowAt, hasLow, setLow, LOW_MAX, isOn, pattern, played, tuneOf, stepTuneAt, hasStepTune,
  setStepTune, STEP_TUNE_MAX } from '../state.js';
import { rowOf, midiOf } from '../data/rows.js';
import { chordsOf } from '../data/chords.js';
import { nameOf } from '../data/names.js';
import { audition, isPlaying } from '../audio/sequencer.js';
import { tuneHTML, refHz, fmtHz } from './tune.js';
import { keysBody } from './notepad.js';
import { rollBody } from './roll.js';
import { smpBody } from './sampler.js';
import { synBody } from './synth.js';

const seq = document.getElementById('seq');

// ---- qual painel está aberto: { k: instrumento, kind: 'low' | 'hz' | 'keys' | 'roll' }
// Teclado e Piano roll são dois modos do mesmo botão (o do ícone de piano): ele reabre no último modo usado.
export let open = null;
const lastMode = {};
const group = kind => (kind === 'roll' ? 'keys' : kind);
export const isOpen = (k, kind) => open?.k === k && group(open.kind) === group(kind);
export function togglePanel(k, kind) {
  if (kind === 'keys') kind = lastMode[k] || 'keys';
  open = isOpen(k, kind) ? null : { k, kind };
  emit('panel');
}
function showMode(k, kind) {
  lastMode[k] = kind;
  open = { k, kind };
  emit('panel');
  seq.querySelector(`[data-kmode="${kind}"]`)?.focus({ preventScroll: true });
}
const BTN = { low: 'lane', hz: 'tune', keys: 'keys', roll: 'keys', smp: 'smp', syn: 'syn' }; // data-*-btn que abre cada painel
const NAME = { low: 'Grave', hz: 'Hz', keys: 'Teclado', roll: 'Piano roll', smp: 'Sample', syn: 'Synth' };
export function closePanel(focusBtn = false) {
  if (!open) return;
  const { k, kind } = open;
  open = null;
  emit('panel');
  if (focusBtn) seq.querySelector(`[data-${BTN[kind]}-btn="${k}"]`)?.focus({ preventScroll: true });
}

// ---- os dois tipos de barra
const hzOfMidi = m => 440 * 2 ** ((m - 69) / 12);
// Frequência do passo antes da afinação: a nota (ou a nota mais grave do acorde) que toca ali; sem nota, a de referência.
function baseHz(k, s) {
  const r = rowOf(k), v = played(k, s);
  if (r.mel === 'nota' && isOn(k, v)) return hzOfMidi(midiOf(k, style(), v));
  if (r.mel === 'acorde' && isOn(k, v)) { const c = chordsOf(style()); return hzOfMidi(c[v % c.length].m[0]); }
  return refHz(k);
}
export const stepHz = (k, s) => baseHz(k, s) * 2 ** ((tuneOf(k) + stepTuneAt(k, s)) / 1200);
const shortHz = f => (f >= 1000 ? (f / 1000).toFixed(1).replace('.', ',') + 'k' : String(Math.round(f)));
export const lowText = db => (db > 0 ? '+' : db < 0 ? '−' : '') + Math.abs(db) + ' dB';
export const stText = c => (c > 0 ? '+' : c < 0 ? '−' : '') + (Math.abs(c) % 100 ? (Math.abs(c) / 100).toFixed(1).replace('.', ',') : Math.abs(c) / 100) + ' st';

const KIND = {
  low: {
    max: LOW_MAX, unit: 1, fine: 1, get: lowAt, set: setLow,
    label: (k, s) => { const v = lowAt(k, s); return v ? (v > 0 ? '+' : '−') + Math.abs(v) : ''; },
    say: (k, s) => lowText(lowAt(k, s)), name: 'Grave',
  },
  hz: {
    max: STEP_TUNE_MAX, unit: 100, fine: 10, get: stepTuneAt, set: setStepTune,
    label: (k, s) => (k === 'sidechain' ? '' : shortHz(stepHz(k, s))),
    say: (k, s) => (k === 'sidechain' ? stText(stepTuneAt(k, s)) : `${fmtHz(stepHz(k, s))}, ${stText(stepTuneAt(k, s))}`), name: 'Hz',
  },
};
const sel = {}; // passo escolhido no painel Hz de cada instrumento (o campo de Hz edita esse)
const firstOn = k => Math.max(0, Array.from({ length: steps() }, (_, s) => s).find(s => isOn(k, played(k, s))) ?? 0);

function barHTML(k, kind, s) {
  const K = KIND[kind], v = K.get(k, s), off = kind === 'hz' && !isOn(k, played(k, s));
  return `<i class="bar g${(s >> 2) % 2 + 1}${v ? ' set' : ''}${off ? ' off' : ''}${kind === 'hz' && sel[k] === s ? ' pick' : ''}" data-s="${s}" data-bar="${s}"
    style="--v:${v / K.max}" tabindex="0" role="slider" aria-orientation="vertical" aria-label="${K.name} de ${nameOf(k)}, passo ${s + 1}"
    aria-valuemin="${-K.max}" aria-valuemax="${K.max}" aria-valuenow="${v}" aria-valuetext="${K.say(k, s)}" title="Passo ${s + 1}: ${K.say(k, s)}"></i>`;
}
const valsHTML = (k, kind) => Array.from({ length: steps() }, (_, s) => `<small class="bv" data-bv="${s}">${KIND[kind].label(k, s)}</small>`).join('');

function lowHead(k) {
  const all = lowAt(k, 0), same = Array.from({ length: steps() }, (_, s) => lowAt(k, s)).every(v => v === all);
  return `<div class="lanehead">
      <label>Faixa toda <output data-o="all">${same ? lowText(all) : 'variado'}</output>
        <input type="range" data-lowall min="${-LOW_MAX}" max="${LOW_MAX}" value="${same ? all : 0}" aria-label="Grave de ${nameOf(k)} na faixa toda"></label>
      <button class="mini lz" data-lanezero>Zerar grave</button>
    </div>`;
}
function hzHead(k) {
  const s = (sel[k] ??= firstOn(k)), f = stepHz(k, s), mute = k === 'sidechain';
  return `<div class="lanehead">
      <label class="pickl" for="stepHz-${k}">Passo <output data-o="pick">${s + 1}</output> <small data-o="st">${stText(stepTuneAt(k, s))}</small></label>
      ${mute ? '' : `<span class="tnum"><input type="number" id="stepHz-${k}" data-stephz min="${Math.round(f / 2 ** (stepTuneAt(k, s) / 1200) / 2)}"
        max="${Math.round(f / 2 ** (stepTuneAt(k, s) / 1200) * 2)}" step="1" value="${Math.round(f)}" aria-label="Hz do passo ${s + 1}"> Hz</span>`}
      <button class="mini lz" data-lanezero>Zerar notas</button>
    </div>`;
}

const HINT = {
  low: 'Arraste por cima das barras para subir ou baixar o grave de cada passo. Duplo clique zera um passo.',
  hz: 'Em cima, a afinação e o BPM do instrumento inteiro. Embaixo, o Hz de cada passo: arraste a barra (com Shift, ajuste fino), use as setas ou digite o Hz do passo escolhido.',
  nota: 'Escolha o passo na faixa e toque uma tecla: a nota entra nele e a seleção anda para o próximo. No teclado do computador, Z S X D C… tocam a partir do tom (Q 2 W 3… uma oitava acima). Para apagar, clique na tecla acesa ou aperte Delete.',
  roll: 'Cada linha é uma nota e cada coluna um passo, alinhados com a mesa. Clique num lugar vazio para pôr a nota (arrastando para a direita já escolhe a duração), clique na nota para apagar e arraste para mudar a altura ou o passo. As linhas claras são as notas da escala; embaixo, a força de cada nota.',
  smp: 'Carregue um arquivo de áudio (ou solte aqui). Arraste as bordas na onda para escolher o trecho; One-shot toca o trecho uma vez, Loop repete enquanto a nota durar. As notas da linha mudam a altura do sample.',
  syn: 'Comece por um preset e mexa à vontade: as ondas dos dois osciladores, o unison (vozes desafinadas e abertas, som largo), o glide (a nota escorrega da anterior) e o filtro. Duplo clique num controle volta ao valor do preset.',
  acorde: 'Escolha o passo na faixa, o tipo do acorde e toque a tecla da tônica (no teclado do computador, Z S X D C… a partir do dó): o acorde entra no passo e a seleção anda para o próximo. Os acordes já usados ficam embaixo (1, 2, 3…). Para apagar, clique na tecla acesa ou aperte Delete.',
  rollc: 'Cada linha é uma tônica e cada coluna um passo, alinhados com a mesa. Clique num lugar vazio para pôr um acorde do tipo escolhido (arrastando para a direita já escolhe a duração), clique no acorde para apagar e arraste para mudar a tônica ou o passo. As linhas claras são as notas da escala; embaixo, a força de cada acorde.',
};
export function panelHTML(k, own) {
  if (!open || open.k !== k) return '';
  const { kind } = open, r = rowOf(k);
  return `<section class="drawer ${kind}" data-drawer="${k}" aria-label="${NAME[kind]} de ${nameOf(k)}">
    <div class="dhead">
      <b>${NAME[kind]} · ${nameOf(k)}</b>
      ${r.mel && group(kind) === 'keys' ? `<div class="kmode" role="group" aria-label="Modo de escrever as notas">
        <button class="chip" data-kmode="keys" aria-pressed="${kind === 'keys'}">Teclado</button><button class="chip" data-kmode="roll" aria-pressed="${kind === 'roll'}">Piano roll</button></div>` : ''}
      <span>${HINT[kind === 'keys' ? r.mel : kind === 'roll' && r.mel === 'acorde' ? 'rollc' : kind]}</span>
      <button class="dclose" data-close aria-label="Fechar o painel ${NAME[kind]} de ${nameOf(k)}" title="Fechar (Esc)">×</button>
    </div>
    ${kind === 'keys' ? keysBody(k, own) : kind === 'roll' ? rollBody(k, own) : kind === 'smp' ? smpBody(k) : kind === 'syn' ? synBody(k) : barsHTML(k, kind, own)}
  </section>`;
}
function barsHTML(k, kind, own) {
  return `${kind === 'hz' ? tuneHTML(k) : ''}
    <div class="lane${own}" data-lane="${k}" data-kind="${kind}">
      ${kind === 'low' ? lowHead(k) : hzHead(k)}
      ${Array.from({ length: steps() }, (_, s) => barHTML(k, kind, s)).join('')}
      ${valsHTML(k, kind)}
    </div>`;
}

// Atualiza barras, números e cabeçalho sem redesenhar (o arraste não se perde).
function sync(k) {
  seq.querySelector(`[data-lane-btn="${k}"]`)?.classList.toggle('edited', hasLow(k));
  const lane = seq.querySelector(`.lane[data-lane="${k}"]`);
  if (!lane) return;
  const kind = lane.dataset.kind, K = KIND[kind];
  lane.querySelectorAll('.bar').forEach((b, s) => {
    const v = K.get(k, s), say = K.say(k, s);
    b.style.setProperty('--v', v / K.max);
    b.classList.toggle('set', !!v);
    b.classList.toggle('pick', kind === 'hz' && sel[k] === s);
    b.setAttribute('aria-valuenow', v);
    b.setAttribute('aria-valuetext', say);
    b.title = `Passo ${s + 1}: ${say}`;
  });
  lane.querySelectorAll('.bv').forEach((el, s) => (el.textContent = K.label(k, s)));
  const q = x => lane.querySelector(x);
  if (kind === 'low') {
    const vals = Array.from({ length: steps() }, (_, s) => lowAt(k, s)), same = vals.every(v => v === vals[0]);
    q('[data-o="all"]').textContent = same ? lowText(vals[0]) : 'variado';
    if (document.activeElement !== q('[data-lowall]')) q('[data-lowall]').value = same ? vals[0] : 0;
  } else {
    const s = sel[k] ?? 0, inp = q('[data-stephz]');
    q('[data-o="pick"]').textContent = s + 1;
    q('[data-o="st"]').textContent = stText(stepTuneAt(k, s));
    if (inp) {
      const base = stepHz(k, s) / 2 ** (stepTuneAt(k, s) / 1200);
      inp.min = Math.round(base / 2);
      inp.max = Math.round(base * 2);
      inp.setAttribute('aria-label', `Hz do passo ${s + 1}`);
      if (document.activeElement !== inp) inp.value = Math.round(stepHz(k, s));
    }
  }
}
function pick(k, s) {
  if (sel[k] === s) return;
  sel[k] = s;
  sync(k);
}

// Que passo e que valor estão debaixo do ponteiro. Hz anda de semitom em semitom (com Shift, de 10 em 10 cents).
function read(lane, e) {
  const K = KIND[lane.dataset.kind], bars = [...lane.querySelectorAll('.bar')];
  let s = bars.findIndex(b => e.clientX < b.getBoundingClientRect().right + 2);
  if (s < 0) s = bars.length - 1;
  const r = bars[0].getBoundingClientRect(), raw = (0.5 - (e.clientY - r.top) / r.height) * 2 * K.max, step = e.shiftKey ? K.fine : K.unit;
  return { s, v: Math.abs(raw) < step * 0.6 ? 0 : Math.max(-K.max, Math.min(K.max, Math.round(raw / step) * step)) };
}

let paint = null;
seq.addEventListener('pointerdown', e => {
  const bar = e.target.closest('.bar');
  if (!bar || e.button) return;
  const lane = bar.closest('.lane'), k = lane.dataset.lane, kind = lane.dataset.kind, at = read(lane, e);
  e.preventDefault();
  bar.focus({ preventScroll: true });
  try { lane.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto: o arraste segue sem captura */ }
  paint = { lane, k, kind, last: at.s };
  if (kind === 'hz') sel[k] = at.s;
  KIND[kind].set(k, at.v, at.s, at.s);
});
seq.addEventListener('pointermove', e => {
  if (!paint) return;
  const { s, v } = read(paint.lane, e);
  // Ponteiro rápido pula passos: preenche o caminho.
  if (paint.kind === 'hz') sel[paint.k] = s;
  KIND[paint.kind].set(paint.k, v, Math.min(s, paint.last), Math.max(s, paint.last));
  paint.last = s;
});
const end = () => {
  if (!paint) return;
  const { k, last } = paint;
  paint = null;
  if (!isPlaying()) hear(k, last);
};
addEventListener('pointerup', end); // soltar fora da mesa também termina o arraste
addEventListener('pointercancel', end);

// Parado: toca a nota do passo (ou a mais próxima) para ouvir a mudança.
function hear(k, s) {
  const p = pattern()[k], near = [...p.keys()].slice(0, steps()).filter(i => isOn(k, p[i])).sort((a, b) => Math.abs(a - s) - Math.abs(b - s))[0];
  if (near === undefined) return audition(k, undefined, s);
  audition(k, p[near], open?.kind === 'hz' ? s : near);
}
let hearT = 0;
const hearSoon = (k, s) => { if (isPlaying()) return; clearTimeout(hearT); hearT = setTimeout(() => hear(k, s), 120); };

seq.addEventListener('dblclick', e => {
  const b = e.target.closest('.bar');
  if (b) { const lane = b.closest('.lane'); KIND[lane.dataset.kind].set(lane.dataset.lane, 0, +b.dataset.bar, +b.dataset.bar); }
});
seq.addEventListener('input', e => {
  const lane = e.target.closest('.lane');
  if (!lane) return;
  const k = lane.dataset.lane, d = e.target.dataset;
  if ('lowall' in d) setLow(k, +e.target.value);
  if ('stephz' in d && +e.target.value > 0) {
    const s = sel[k] ?? 0, base = stepHz(k, s) / 2 ** ((tuneOf(k) + stepTuneAt(k, s)) / 1200);
    setStepTune(k, 1200 * Math.log2(+e.target.value / base) - tuneOf(k), s, s);
    hearSoon(k, s);
  }
});
seq.addEventListener('change', e => { if ('lowall' in e.target.dataset && !isPlaying()) hear(e.target.closest('.lane').dataset.lane, 0); });
seq.addEventListener('click', e => {
  if (e.target.closest('[data-close]')) return closePanel(true);
  const m = e.target.closest('[data-kmode]');
  if (m && open) return showMode(open.k, m.dataset.kmode);
  const z = e.target.closest('[data-lanezero]');
  if (z) { const lane = z.closest('.lane'); KIND[lane.dataset.kind].set(lane.dataset.lane, 0); }
});
seq.addEventListener('focusin', e => {
  const b = e.target.closest?.('.bar'), lane = b?.closest('.lane');
  if (lane?.dataset.kind === 'hz') pick(lane.dataset.lane, +b.dataset.bar);
});
seq.addEventListener('keydown', e => {
  const b = e.target.closest('.bar');
  if (!b) return;
  const lane = b.closest('.lane'), k = lane.dataset.lane, K = KIND[lane.dataset.kind], s = +b.dataset.bar;
  const d = { ArrowUp: 1, ArrowDown: -1 }[e.key];
  if (d) { K.set(k, K.get(k, s) + d * (e.shiftKey ? K.fine : K.unit), s, s); hearSoon(k, s); }
  else if (e.key === 'Delete' || e.key === 'Home') K.set(k, 0, s, s);
  else if (e.key === 'ArrowRight') b.nextElementSibling?.classList.contains('bar') && b.nextElementSibling.focus();
  else if (e.key === 'ArrowLeft') b.previousElementSibling?.classList.contains('bar') && b.previousElementSibling.focus();
  else return;
  e.preventDefault();
});

// Fecha com Esc ou com um clique em qualquer lugar fora do painel (o botão que abre cuida de si).
addEventListener('keydown', e => { if (e.key === 'Escape' && open && !document.querySelector('dialog[open]')) closePanel(true); });
document.addEventListener('click', e => {
  if (!open || paint) return;
  if (e.target.closest?.('.drawer, [data-lane-btn], [data-tune-btn], [data-keys-btn], [data-smp-btn], [data-syn-btn]')) return;
  closePanel();
});

on('low', sync);
on('tune', k => { sync(k); seq.querySelector(`[data-tune-btn="${k}"]`)?.classList.toggle('edited', !!tuneOf(k) || hasStepTune(k)); });
