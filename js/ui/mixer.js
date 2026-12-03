// Mixer: uma faixa por instrumento da mesa, com volume, mudo e o kit daquele instrumento. Trocar o kit de um
// instrumento só deixa misturar kits (o bumbo do Jump 2000 com as palmas do Hardstyle, por exemplo).
// Cada faixa também tem solo (S), pan (esquerda/direita) e um medidor de volume que anda enquanto a música toca.
import { song, bank, on, volOf, setVol, isMuted, setMute, kitOf, setKit, VOL_MAX, isSolo, setSolo, anySolo, isSilenced, panOf, setPan } from '../state.js';
import { rowOf } from '../data/rows.js';
import { BANKS } from '../data/banks.js';
import { nameOf } from '../data/names.js';
import { audition, isPlaying } from '../audio/sequencer.js';
import { meterOn, meterOff, meterPeak } from '../audio/channels.js';

const box = document.getElementById('mixer');
const status = {}; // id do kit -> 'loading' | 'ready' | 'partial' | 'error'
const SYN_ROWS = ['kick', 'snare', 'clap', 'ch', 'oh']; // os kits sem samples só mudam o timbre da bateria sintetizada

// Kits que têm este instrumento: o Sintetizado sempre; os outros, se trazem o sample (ou o timbre) dele.
const kitsFor = k => BANKS.filter(b => b.id === 'synth' || b.f?.[k] || (b.syn && !b.f && SYN_ROWS.includes(k)));
const pct = v => Math.round(v * 100) + '%';
const panText = v => (!v ? 'C' : (v < 0 ? 'E ' : 'D ') + Math.round(Math.abs(v) * 100));
const panSay = v => (!v ? 'no meio' : `${Math.round(Math.abs(v) * 100)}% para a ${v < 0 ? 'esquerda' : 'direita'}`);

function note(k) {
  const id = kitOf(k);
  if (!id) return '';
  return { loading: 'carregando…', error: 'não carregou: toca o sintetizado', partial: 'não carregou: toca o sintetizado' }[status[id]] || '';
}

function stripHTML(k) {
  const r = rowOf(k), v = volOf(k), m = isMuted(k), kit = kitOf(k), kits = kitsFor(k), so = isSolo(k), p = panOf(k);
  const general = `Kit geral (${bank().nome})`;
  return `<div class="strip${isSilenced(k) ? ' muted' : ''}${so ? ' soloed' : ''}${kit ? ' kitown' : ''}" data-k="${k}">
    <div class="shead">
      <button class="lab" data-mix-a="${k}" title="Ouvir ${nameOf(k)}">${nameOf(k)}</button>
      <button class="mini mute solo" data-solo="${k}" aria-pressed="${so}" aria-label="Solo: ${nameOf(k)}" title="Solo: com algum instrumento em solo, só os que estão em solo tocam">S</button>
      <button class="mini mute" data-mute="${k}" aria-pressed="${m}" aria-label="Mudo: ${nameOf(k)}" title="Mudo (silencia sem apagar os passos)">M</button>
    </div>
    <div class="vu" data-vu="${k}" aria-hidden="true"><i></i><b></b></div>
    <div class="fader">
      <span class="flab" aria-hidden="true">Vol</span>
      <input type="range" min="0" max="${VOL_MAX * 100}" step="1" value="${Math.round(v * 100)}" data-vol="${k}" aria-label="Volume de ${nameOf(k)}" aria-valuetext="${pct(v)}" title="Volume (duplo clique volta a 100%)">
      <output data-volo="${k}">${pct(v)}</output>
    </div>
    <div class="fader panf">
      <span class="flab" aria-hidden="true">Pan</span>
      <input type="range" min="-100" max="100" step="5" value="${Math.round(p * 100)}" data-pan="${k}" aria-label="Pan de ${nameOf(k)}" aria-valuetext="${panSay(p)}" title="Pan: esquerda ou direita (duplo clique volta ao meio)">
      <output data-pano="${k}">${panText(p)}</output>
    </div>
    ${kits.length > 1
      ? `<select class="kitsel" data-kit="${k}" aria-label="Kit de ${nameOf(k)}" title="De qual kit vem o som deste instrumento">
          <option value="">${general}</option>${kits.map(b => `<option value="${b.id}"${b.id === kit ? ' selected' : ''}>${b.nome}</option>`).join('')}</select>`
      : `<span class="kitsel only" title="Este instrumento só existe sintetizado">Sintetizado</span>`}
    <small class="knote" data-knote="${k}">${note(k)}</small>
  </div>`;
}

function render() {
  const f = document.activeElement, keep = box.contains(f) && [...f.attributes].find(a => /^data-(vol|mute|solo|pan|kit|mix-a)$/.test(a.name));
  box.innerHTML = song().mesa.map(stripHTML).join('') || '<p class="empty">Ponha instrumentos na mesa para mixar.</p>';
  if (keep) box.querySelector(`[${keep.name}="${keep.value}"]`)?.focus({ preventScroll: true });
  if (running) attachAll();
}

function showPan(k) {
  const v = panOf(k), o = box.querySelector(`[data-pano="${k}"]`), i = box.querySelector(`[data-pan="${k}"]`);
  if (o) o.textContent = panText(v);
  if (i) { i.value = Math.round(v * 100); i.setAttribute('aria-valuetext', panSay(v)); }
}

// ---- medidores: só leem o áudio com o Mixer aberto, a música tocando e a aba visível; ~30 vezes por segundo.
// A barra vai de −54 dB a 0 dB (o topo); o tracinho guarda o pico recente e a barra fica vermelha se estourar.
const details = box.closest('details');
let running = false, lastT = 0;
const shown = {}, held = {}, clipUntil = {};
const level = p => Math.max(0, Math.min(1, (20 * Math.log10(p || 1e-6) + 54) / 54));
const meterKeys = () => [...song().mesa, 'master'];
function attachAll() {
  const want = new Set(meterKeys());
  meterKeys().forEach(meterOn);
  Object.keys(shown).forEach(k => { if (!want.has(k)) { meterOff(k); delete shown[k]; delete held[k]; } });
}
function tick(ts) {
  if (!running) return;
  requestAnimationFrame(tick);
  if (ts - lastT < 33) return;
  const dt = Math.min(0.25, (ts - lastT) / 1000); // a barra desce pelo relógio, não pelo número de quadros
  lastT = ts;
  document.querySelectorAll('[data-vu]').forEach(el => {
    const k = el.dataset.vu, p = meterPeak(k);
    if (p === null) return;
    const l = level(p);
    shown[k] = Math.max(l, (shown[k] || 0) - dt * 1.2); // sobe na hora, desce em menos de 1 s
    held[k] = l >= (held[k] || 0) ? l : Math.max(0, held[k] - dt * 0.2);
    if (p >= 0.99) clipUntil[k] = ts + 1200;
    el.style.setProperty('--l', shown[k].toFixed(3));
    el.style.setProperty('--h', held[k].toFixed(3));
    el.classList.toggle('clip', (clipUntil[k] || 0) > ts);
  });
}
function meters() {
  const want = details.open && isPlaying() && !document.hidden;
  if (want === running) return;
  running = want;
  if (want) { attachAll(); requestAnimationFrame(tick); return; }
  meterKeys().concat(Object.keys(shown)).forEach(meterOff);
  Object.keys(shown).forEach(k => { delete shown[k]; delete held[k]; });
  document.querySelectorAll('[data-vu]').forEach(el => { el.style.setProperty('--l', 0); el.style.setProperty('--h', 0); el.classList.remove('clip'); });
}

function showVol(k) {
  const v = volOf(k), o = box.querySelector(`[data-volo="${k}"]`), i = box.querySelector(`[data-vol="${k}"]`);
  if (o) o.textContent = pct(v);
  if (i) { i.value = Math.round(v * 100); i.setAttribute('aria-valuetext', pct(v)); }
}

export function initMixer() {
  box.addEventListener('input', e => { const k = e.target.dataset.vol; if (k) { setVol(k, e.target.value / 100); showVol(k); } });
  box.addEventListener('input', e => { const k = e.target.dataset.pan; if (k) { setPan(k, e.target.value / 100); showPan(k); } });
  box.addEventListener('dblclick', e => {
    const d = e.target.dataset;
    if (d.vol) { setVol(d.vol, 1); showVol(d.vol); }
    if (d.pan) { setPan(d.pan, 0); showPan(d.pan); }
  });
  box.addEventListener('change', e => {
    const k = e.target.dataset.kit;
    if (k === undefined) return;
    setKit(k, e.target.value);
    render();
    audition(k);
  });
  box.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.mixA) return audition(b.dataset.mixA);
    if (b.dataset.solo) { setSolo(b.dataset.solo, !isSolo(b.dataset.solo)); return render(); }
    const k = b.dataset.mute;
    if (k) { setMute(k, !isMuted(k)); render(); }
  });
  on('bankstatus', ({ id, status: s }) => {
    status[id] = s;
    song().mesa.filter(k => kitOf(k) === id).forEach(k => { const n = box.querySelector(`[data-knote="${k}"]`); if (n) n.textContent = note(k); });
  });
  ['style', 'pattern', 'bank'].forEach(evt => on(evt, render));
  on('play', meters);
  details.addEventListener('toggle', meters);
  document.addEventListener('visibilitychange', meters);
  render();
}
