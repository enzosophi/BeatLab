// A grade de passos: desenha, responde a cliques e acende a coluna que está tocando.
import { state, style, pattern, isOn, on, emit, setLow, resetLows, LOW_MAX, SOFT } from '../state.js';
import { ROWS, noteName } from '../data/rows.js';
import { chordsOf } from '../data/chords.js';
import { audition, isPlaying } from '../audio/sequencer.js';

const seq = document.getElementById('seq');
let cols = [], shown = -1;

function cellHTML(r, s, v) {
  const lit = isOn(r.k, v);
  const soft = !r.mel && v === SOFT;
  let label = '';
  if (r.k === 'bass' && lit) label = noteName((style().root || 29) + v);
  else if (r.k === 'keys' && lit) label = chordsOf(style())[v].n;
  else if (r.k === 'ch' && v > 1) label = '×' + v;
  return `<button class="st g${(s >> 2) + 1}${lit ? ' on' : ''}${soft ? ' soft' : ''}${r.k === 'keys' ? ' chord' : ''}" data-r="${r.k}" data-s="${s}" aria-pressed="${lit}" aria-label="${r.n}, passo ${s + 1}${soft ? ', fraco' : ''}${r.mel && label ? ', ' + label : ''}">${label}</button>`;
}

const lowText = db => (db > 0 ? '+' : db < 0 ? '−' : '') + Math.abs(db) + ' dB';

// Nome da linha (ouvir) e o controle de grave dela.
function labelHTML(r) {
  const db = state.low[r.k] || 0;
  return `<div class="rowhead">
    <button class="lab" data-a="${r.k}" title="Ouvir ${r.n}">${r.n}</button>
    <output class="lowO">${lowText(db)}</output>
    <input class="low" type="range" min="${-LOW_MAX}" max="${LOW_MAX}" value="${db}" data-low="${r.k}"
      aria-label="Grave: ${r.n}" aria-valuetext="${lowText(db)}" title="Grave: ${r.n} (duplo clique zera)">
  </div>`;
}

function syncLow() {
  seq.querySelectorAll('.low').forEach(i => {
    const db = state.low[i.dataset.low] || 0;
    i.value = db;
    i.setAttribute('aria-valuetext', lowText(db));
    i.previousElementSibling.textContent = lowText(db);
  });
}

const collect = s => [...seq.querySelectorAll(`[data-s="${s}"]`)];

function render() {
  const p = pattern();
  let h = '<button class="lowReset" data-lowreset title="Voltar o grave de todos para 0 dB">Zerar graves</button>' + Array.from({ length: 16 }, (_, s) => `<div class="led" data-s="${s}">${s + 1}</div>`).join('');
  ROWS.forEach(r => {
    h += labelHTML(r);
    h += p[r.k].map((v, s) => cellHTML(r, s, v)).join('');
  });
  seq.innerHTML = h;
  cols = Array.from({ length: 16 }, (_, s) => collect(s));
  if (shown >= 0) cols[shown].forEach(c => c.classList.add('now'));
}

function highlight(s) {
  if (shown >= 0 && cols[shown]) cols[shown].forEach(c => c.classList.remove('now'));
  shown = s;
  if (s >= 0 && cols[s]) cols[s].forEach(c => c.classList.add('now'));
}

// Clique: nome da linha = ouvir; passo = desligado → forte → fraco (o chimbal passa por ×2, ×3 e ×4 antes do fraco).
seq.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.a) return audition(b.dataset.a);
  if ('lowreset' in b.dataset) return resetLows();

  const r = ROWS.find(x => x.k === b.dataset.r), s = +b.dataset.s, row = pattern()[r.k];
  if (r.k === 'bass') row[s] = row[s] === null ? 0 : null;
  else if (r.k === 'keys') { // passa por cada acorde do estilo e depois desliga
    const next = row[s] === null ? 0 : row[s] + 1;
    row[s] = next < chordsOf(style()).length ? next : null;
  }
  else {
    const cycle = r.k === 'ch' ? [0, 1, 2, 3, 4, SOFT] : [0, 1, SOFT];
    row[s] = cycle[(cycle.indexOf(row[s]) + 1) % cycle.length];
  }

  const tmp = document.createElement('div');
  tmp.innerHTML = cellHTML(r, s, row[s]);
  const nb = tmp.firstChild;
  b.replaceWith(nb);
  nb.focus();
  cols[s] = collect(s);
  if (shown === s) nb.classList.add('now');
  emit('edit'); // a capa do disco é desenhada pela batida
  if (!isPlaying() && isOn(r.k, row[s])) audition(r.k, row[s]);
});

// Grave: arrastar, setas do teclado ou a roda do mouse em cima do controle. Duplo clique zera.
seq.addEventListener('input', e => { const k = e.target.dataset.low; if (k) setLow(k, +e.target.value); });
seq.addEventListener('change', e => { const k = e.target.dataset.low; if (k && !isPlaying()) audition(k); });
seq.addEventListener('dblclick', e => { const k = e.target.dataset.low; if (k) setLow(k, 0); });
seq.addEventListener('wheel', e => {
  const k = e.target.dataset.low;
  if (!k || !e.deltaY) return;
  e.preventDefault(); // sem isto a página rolaria junto
  setLow(k, (state.low[k] || 0) - Math.sign(e.deltaY));
}, { passive: false });

export function initGrid() {
  on('style', render);
  on('pattern', render);
  on('step', highlight);
  on('low', syncLow);
}
