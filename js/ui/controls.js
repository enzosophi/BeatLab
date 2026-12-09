// Painel: nome do gênero, Play, controles, restaurar/limpar e atalho de teclado.
import { STYLES } from '../data/styles/index.js';
import { detectScale, scaleName, PT_NOTES } from '../data/scales.js';
import { state, style, on, emit, song, keyShift, setKey, setA4, resetPattern, clearPattern, setFx, speedRate, setFxParam, NOTE_BEATS, beatSec, setMacro, macroOn } from '../state.js';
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
  $('a4').value = state.a4;
  $('a4O').textContent = state.a4 + ' Hz';
  $('a4').setAttribute('aria-valuetext', `A4 = ${state.a4} Hz`); // igual nas duas línguas
  dial($('bpm')); dial($('swing')); dial($('a4'));
  syncKey();
}
// Tom: o tom da música (o detectado no estilo original, andado n semitons) e quantos semitons andou.
const semis = n => (n > 0 ? '+' : '−') + Math.abs(n);
function syncKey() {
  const n = keyShift(), sc = detectScale(STYLES[state.si], song()), name = scaleName({ ...sc, r: (sc.r + n + 12) % 12 });
  $('key').value = n;
  $('keyO').textContent = n ? `${name} (${semis(n)})` : name;
  $('key').setAttribute('aria-valuetext', n ? `${name}, ${semis(n)} semitons` : `${name}, tom original`);
  dial($('key'));
}

// ---- ajustes do reverb e do delay (a janelinha "Ajustes" do console de efeitos)
const NOTE_NAME = { 4: '1/4', 8: '1/8', '8d': '1/8 pontuado', 16: '1/16' };
const pctOf = v => Math.round(v * 100) + '%';
function showFxSet() {
  const f = state.fx, box = $('fxSet');
  box.querySelectorAll('[data-fxp]').forEach(i => {
    const k = i.dataset.fxp, v = f[k];
    if (document.activeElement !== i) i.value = Math.round(v * 100);
    i.setAttribute('aria-valuetext', pctOf(v));
    box.querySelector(`[data-fxo="${k}"]`).textContent = pctOf(v);
  });
  box.querySelectorAll('[data-fxc]').forEach(b => b.setAttribute('aria-pressed', String(f[b.dataset.fxc]) === b.dataset.v));
  box.querySelectorAll('[data-fxt]').forEach(b => b.setAttribute('aria-pressed', !!f[b.dataset.fxt]));
  const ms = Math.round(NOTE_BEATS[f.dlNote] * beatSec() * 1000);
  $('fxMs').textContent = `${NOTE_NAME[f.dlNote]} = ${ms} ms a ${Math.round(state.bpm * speedRate())} BPM`;
}
function initFxSet() {
  const box = $('fxSet');
  box.addEventListener('input', e => { const k = e.target.dataset.fxp; if (k) setFxParam(k, e.target.value / 100); });
  box.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b?.dataset.fxc) setFxParam(b.dataset.fxc, b.dataset.v);
    if (b?.dataset.fxt) setFxParam(b.dataset.fxt, !state.fx[b.dataset.fxt]);
  });
  // Fecha no Esc ou com um clique fora, como os outros painéis.
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && box.open) { box.open = false; box.querySelector('summary').focus(); } });
  document.addEventListener('pointerdown', e => { if (box.open && !box.contains(e.target)) box.open = false; });
  ['fxp', 'tempo', 'style'].forEach(evt => on(evt, showFxSet));
  showFxSet();
}

export function initControls() {
  $('play').addEventListener('click', toggle);
  $('bpm').addEventListener('input', e => { state.bpm = +e.target.value; emit('tempo'); }); // o delay segue o andamento
  $('swing').addEventListener('input', e => { state.swing = +e.target.value; syncKnobs(); });
  on('tempo', syncKnobs); // tap tempo
  $('a4').addEventListener('input', e => setA4(e.target.value));
  $('a4').addEventListener('dblclick', () => setA4(440));
  $('key').addEventListener('input', e => setKey(e.target.value));
  $('key').addEventListener('dblclick', () => setKey(0));
  on('key', syncKey);
  on('pattern', syncKey); // notas novas podem mudar o tom detectado
  on('a4', syncKnobs);
  $('vol').addEventListener('input', e => {
    state.vol = e.target.value / 100;
    $('volO').textContent = e.target.value + '%';
    emit('volume');
  });
  // Efeitos: o reverb liga junto com qualquer um; os três de velocidade são um de cada vez.
  const FX_NAME = { reverb: 'Reverb', delay: 'Delay', nightcore: 'Nightcore', slowed: 'Slowed', speedup: 'Speed up' };
  document.querySelectorAll('[data-fx]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.fx, now = k === 'reverb' || k === 'delay' ? !state.fx[k] : state.fx.speed !== k;
    setFx(k, now);
    $('fxSay').textContent = `${FX_NAME[k]} ${now ? 'ligado' : 'desligado'}`;
  }));
  on('fx', () => {
    document.querySelectorAll('[data-fx]').forEach(b =>
      b.setAttribute('aria-pressed', ['reverb', 'delay'].includes(b.dataset.fx) ? state.fx[b.dataset.fx] : state.fx.speed === b.dataset.fx));
    $('macro').setAttribute('aria-pressed', macroOn());
    syncKnobs();
    showFxSet();
  });
  $('macro').addEventListener('click', () => {
    setMacro(!macroOn());
    $('fxSay').textContent = `Slowed + Reverb ${macroOn() ? 'ligado' : 'desligado'}`;
  });
  initFxSet();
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
