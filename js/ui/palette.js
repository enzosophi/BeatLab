// Prateleira de instrumentos: blocos para arrastar até a mesa, um grupo por vez.
// Clicar no bloco (ou Enter) põe no fim da mesa; se já está lá, só toca o som.
import { on, onMesa, placeTrack } from '../state.js';
import { ROWS, GROUPS } from '../data/rows.js';
import { audition } from '../audio/sequencer.js';
import { armDrag } from './drag.js';

const tabs = document.getElementById('groups'), box = document.getElementById('blocks');
let group = 'bat';

function render() {
  tabs.innerHTML = Object.entries(GROUPS).map(([g, n]) => `<button class="chip" data-g="${g}" aria-pressed="${g === group}">${n}</button>`).join('');
  box.innerHTML = ROWS.filter(r => r.g === group).map(r => {
    const used = onMesa(r.k);
    return `<button class="block ${r.g}${used ? ' used' : ''}" data-k="${r.k}" title="${used ? 'Já está na mesa. Clique para ouvir' : 'Arraste para a mesa, ou clique para pôr no fim'}">${r.n}${used ? '<small>na mesa</small>' : ''}</button>`;
  }).join('');
}

// Depois de redesenhar, devolve o foco de teclado ao mesmo bloco.
function refresh() {
  const k = box.contains(document.activeElement) && document.activeElement.dataset.k;
  render();
  if (k) box.querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true });
}

export function initPalette() {
  render();
  tabs.addEventListener('click', e => {
    const b = e.target.closest('[data-g]');
    if (!b) return;
    group = b.dataset.g;
    render();
    tabs.querySelector(`[data-g="${group}"]`).focus();
  });
  box.addEventListener('pointerdown', e => {
    const b = e.target.closest('.block');
    if (b && !onMesa(b.dataset.k)) armDrag(e, b, b.dataset.k, audition);
  });
  box.addEventListener('click', e => {
    const b = e.target.closest('.block');
    if (!b) return;
    const k = b.dataset.k;
    if (!onMesa(k)) placeTrack(k);
    audition(k);
  });
  on('style', refresh);
  on('pattern', refresh);
}
