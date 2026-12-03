// Arrastar um bloco (da prateleira ou da própria mesa) até uma posição da mesa. Funciona com mouse, caneta e dedo.
import { song, placeTrack } from '../state.js';
import { nameOf } from '../data/names.js';

const deck = document.getElementById('deck'), seq = document.getElementById('seq');
const START = 6, EDGE = 70; // px para virar arraste; px da borda da tela que rola a página
let d = null;

const lines = () => [...seq.querySelectorAll('.row[data-k]')];

// Em que posição da mesa o ponteiro está (null = fora dela).
function slot(x, y) {
  const r = deck.getBoundingClientRect();
  if (x < r.left - 20 || x > r.right + 20 || y < r.top - 30 || y > r.bottom + 30) return null;
  const i = lines().findIndex(l => { const b = l.getBoundingClientRect(); return y < b.top + b.height / 2; });
  return i < 0 ? song().mesa.length : i;
}

function mark(at) {
  if (at === d.at) return;
  d.at = at;
  deck.classList.toggle('over', at !== null);
  d.line.hidden = at === null;
  if (at === null) return;
  const l = lines();
  if (at < l.length) l[at].before(d.line); else seq.append(d.line);
}

function begin() {
  d.on = true;
  d.ghost = document.createElement('div');
  d.ghost.className = 'ghost';
  d.ghost.textContent = nameOf(d.k);
  d.line = document.createElement('div');
  d.line.className = 'dropline';
  document.body.append(d.ghost);
  document.body.classList.add('dragging');
  requestAnimationFrame(roll);
}

// Perto da borda de cima ou de baixo, a página rola.
function roll() {
  if (!d?.on) return;
  const v = d.y < EDGE ? d.y - EDGE : d.y > innerHeight - EDGE ? d.y - innerHeight + EDGE : 0;
  if (v) { scrollBy(0, v / 5); mark(slot(d.x, d.y)); }
  requestAnimationFrame(roll);
}

function stop(drop) {
  if (!d) return;
  const { on, k, at, ghost, line, el, done } = d;
  d = null;
  if (!on) return;
  ghost.remove();
  line.remove();
  deck.classList.remove('over');
  document.body.classList.remove('dragging');
  // O clique que o navegador dispara depois do arraste não conta como clique.
  const eat = e => { e.stopPropagation(); e.preventDefault(); };
  el.addEventListener('click', eat, { capture: true, once: true });
  setTimeout(() => el.removeEventListener('click', eat, true), 50);
  if (drop && at !== null && at !== undefined) { placeTrack(k, at); done?.(k); }
}

// Prepara o arraste de `k` a partir do elemento clicado; `done` roda se cair na mesa.
export function armDrag(e, el, k, done) {
  if (e.button) return;
  stop(false);
  d = { k, el, done, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, id: e.pointerId };
}

addEventListener('pointermove', e => {
  if (!d || e.pointerId !== d.id) return;
  d.x = e.clientX; d.y = e.clientY;
  if (!d.on) { if (Math.hypot(d.x - d.x0, d.y - d.y0) < START) return; begin(); }
  d.ghost.style.transform = `translate(${d.x + 10}px,${d.y - 22}px)`;
  mark(slot(d.x, d.y));
});
addEventListener('pointerup', e => { if (d && e.pointerId === d.id) stop(true); });
addEventListener('pointercancel', () => stop(false));
addEventListener('keydown', e => { if (e.key === 'Escape' && d) stop(false); });
