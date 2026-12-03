// Mixer: uma faixa por instrumento da mesa, com volume, mudo e o kit daquele instrumento. Trocar o kit de um
// instrumento só deixa misturar kits (o bumbo do Jump 2000 com as palmas do Hardstyle, por exemplo).
import { song, bank, on, volOf, setVol, isMuted, setMute, kitOf, setKit, VOL_MAX } from '../state.js';
import { rowOf } from '../data/rows.js';
import { BANKS } from '../data/banks.js';
import { nameOf } from '../data/names.js';
import { audition } from '../audio/sequencer.js';

const box = document.getElementById('mixer');
const status = {}; // id do kit -> 'loading' | 'ready' | 'partial' | 'error'
const SYN_ROWS = ['kick', 'snare', 'clap', 'ch', 'oh']; // os kits sem samples só mudam o timbre da bateria sintetizada

// Kits que têm este instrumento: o Sintetizado sempre; os outros, se trazem o sample (ou o timbre) dele.
const kitsFor = k => BANKS.filter(b => b.id === 'synth' || b.f?.[k] || (b.syn && !b.f && SYN_ROWS.includes(k)));
const pct = v => Math.round(v * 100) + '%';

function note(k) {
  const id = kitOf(k);
  if (!id) return '';
  return { loading: 'carregando…', error: 'não carregou: toca o sintetizado', partial: 'não carregou: toca o sintetizado' }[status[id]] || '';
}

function stripHTML(k) {
  const r = rowOf(k), v = volOf(k), m = isMuted(k), kit = kitOf(k), kits = kitsFor(k);
  const general = `Kit geral (${bank().nome})`;
  return `<div class="strip${m ? ' muted' : ''}${kit ? ' kitown' : ''}" data-k="${k}">
    <div class="shead">
      <button class="lab" data-mix-a="${k}" title="Ouvir ${nameOf(k)}">${nameOf(k)}</button>
      <button class="mini mute" data-mute="${k}" aria-pressed="${m}" aria-label="Mudo: ${nameOf(k)}" title="Mudo (silencia sem apagar os passos)">M</button>
    </div>
    <div class="fader">
      <input type="range" min="0" max="${VOL_MAX * 100}" step="1" value="${Math.round(v * 100)}" data-vol="${k}" aria-label="Volume de ${nameOf(k)}" aria-valuetext="${pct(v)}" title="Volume (duplo clique volta a 100%)">
      <output data-volo="${k}">${pct(v)}</output>
    </div>
    ${kits.length > 1
      ? `<select class="kitsel" data-kit="${k}" aria-label="Kit de ${nameOf(k)}" title="De qual kit vem o som deste instrumento">
          <option value="">${general}</option>${kits.map(b => `<option value="${b.id}"${b.id === kit ? ' selected' : ''}>${b.nome}</option>`).join('')}</select>`
      : `<span class="kitsel only" title="Este instrumento só existe sintetizado">Sintetizado</span>`}
    <small class="knote" data-knote="${k}">${note(k)}</small>
  </div>`;
}

function render() {
  const f = document.activeElement, keep = box.contains(f) && [...f.attributes].find(a => /^data-(vol|mute|kit|mix-a)$/.test(a.name));
  box.innerHTML = song().mesa.map(stripHTML).join('') || '<p class="empty">Ponha instrumentos na mesa para mixar.</p>';
  if (keep) box.querySelector(`[${keep.name}="${keep.value}"]`)?.focus({ preventScroll: true });
}

function showVol(k) {
  const v = volOf(k), o = box.querySelector(`[data-volo="${k}"]`), i = box.querySelector(`[data-vol="${k}"]`);
  if (o) o.textContent = pct(v);
  if (i) { i.value = Math.round(v * 100); i.setAttribute('aria-valuetext', pct(v)); }
}

export function initMixer() {
  box.addEventListener('input', e => { const k = e.target.dataset.vol; if (k) { setVol(k, e.target.value / 100); showVol(k); } });
  box.addEventListener('dblclick', e => { const k = e.target.dataset.vol; if (k) { setVol(k, 1); showVol(k); } });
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
    const k = b.dataset.mute;
    if (k) { setMute(k, !isMuted(k)); render(); }
  });
  on('bankstatus', ({ id, status: s }) => {
    status[id] = s;
    song().mesa.filter(k => kitOf(k) === id).forEach(k => { const n = box.querySelector(`[data-knote="${k}"]`); if (n) n.textContent = note(k); });
  });
  ['style', 'pattern', 'bank'].forEach(evt => on(evt, render));
  render();
}
