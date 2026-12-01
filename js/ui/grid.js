// A grade de passos: desenha, responde a cliques e acende a coluna que está tocando.
import { style, pattern, isOn, on } from '../state.js';
import { ROWS, noteName } from '../data/rows.js';
import { audition, isPlaying } from '../audio/sequencer.js';

const seq = document.getElementById('seq');
let cols = [], shown = -1;

function cellHTML(r, s, v) {
  const lit = isOn(r.k, v);
  const label = r.k === 'bass' && lit ? noteName((style().root || 29) + v) : r.k === 'ch' && v > 1 ? '×' + v : '';
  return `<button class="st g${(s >> 2) + 1}${lit ? ' on' : ''}" data-r="${r.k}" data-s="${s}" aria-pressed="${lit}" aria-label="${r.n}, passo ${s + 1}">${label}</button>`;
}

const collect = s => [...seq.querySelectorAll(`[data-s="${s}"]`)];

function render() {
  const p = pattern();
  let h = '<div></div>' + Array.from({ length: 16 }, (_, s) => `<div class="led" data-s="${s}">${s + 1}</div>`).join('');
  ROWS.forEach(r => {
    h += `<button class="lab" data-a="${r.k}" title="Ouvir ${r.n}">${r.n}</button>`;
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

// Clique: nome da linha = ouvir; passo = ligar/desligar (chimbal cicla 0 → 1 → ×2 → ×3 → ×4).
seq.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.a) return audition(b.dataset.a);

  const r = ROWS.find(x => x.k === b.dataset.r), s = +b.dataset.s, row = pattern()[r.k];
  if (r.k === 'bass') row[s] = row[s] === null ? 0 : null;
  else if (r.k === 'ch') row[s] = (row[s] + 1) % 5;
  else row[s] = row[s] ? 0 : 1;

  const tmp = document.createElement('div');
  tmp.innerHTML = cellHTML(r, s, row[s]);
  const nb = tmp.firstChild;
  b.replaceWith(nb);
  nb.focus();
  cols[s] = collect(s);
  if (shown === s) nb.classList.add('now');
  if (!isPlaying() && isOn(r.k, row[s])) audition(r.k, row[s]);
});

export function initGrid() {
  on('style', render);
  on('pattern', render);
  on('step', highlight);
}
