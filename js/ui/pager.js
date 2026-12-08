// Barra para rolar a mesa para os lados quando os passos não cabem na tela (até 512).
// Mostra quais passos estão à vista e, tocando, vira a página sozinha para acompanhar o passo que toca.
import { on, steps } from '../state.js';
import { isPlaying } from '../audio/sequencer.js';

const $ = id => document.getElementById(id);
const deck = $('deck'), bar = $('pager'), range = $('pageR'), say = $('pageSay'), follow = $('follow');
const smooth = () => (matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth');

// Onde começa a área dos passos (a coluna com os nomes fica presa à esquerda).
const headRight = () => deck.querySelector('.steps')?.getBoundingClientRect().right ?? deck.getBoundingClientRect().left;
// Quais passos estão à vista: mede só as duas primeiras luzinhas e faz a conta (medir as 512 a cada rolagem
// travava computadores fracos enquanto a música tocava).
function update() {
  const max = deck.scrollWidth - deck.clientWidth;
  bar.hidden = max < 4;
  if (bar.hidden) return;
  range.max = max;
  range.value = deck.scrollLeft;
  const all = deck.querySelectorAll('.led'), n = all.length || steps();
  let a = 1, b = n;
  if (all.length) {
    const left = headRight(), right = deck.getBoundingClientRect().right - 12, r0 = all[0].getBoundingClientRect();
    const pitch = all.length > 1 ? all[1].getBoundingClientRect().left - r0.left : r0.width || 1;
    a = Math.max(0, Math.floor((left + 4 - r0.right) / pitch) + 1) + 1;
    b = Math.min(n - 1, Math.ceil((right - 4 - r0.left) / pitch) - 1) + 1;
  }
  say.textContent = `Passos ${a}–${Math.max(a, b)} de ${steps()}`;
  range.setAttribute('aria-valuetext', say.textContent);
}
let queued = 0;
const later = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; update(); }); };

// Uma "página" é a largura da área dos passos.
const page = () => deck.getBoundingClientRect().right - headRight() - 24;
const go = x => deck.scrollTo({ left: Math.max(0, Math.min(deck.scrollWidth - deck.clientWidth, x)), behavior: smooth() });

// Tocando: quando o passo sai da vista, a mesa pula para deixá-lo logo depois dos nomes.
function chase(s) {
  if (!follow.checked || !isPlaying() || bar.hidden || s < 0) return;
  const led = deck.querySelector(`.led[data-s="${s}"]`);
  if (!led) return;
  const r = led.getBoundingClientRect(), left = headRight(), right = deck.getBoundingClientRect().right - 12;
  if (r.left >= left && r.right <= right) return;
  deck.scrollTo({ left: deck.scrollLeft + r.left - left - 6, behavior: s === 0 ? 'auto' : smooth() });
}

export function initPager() {
  range.addEventListener('input', () => { deck.scrollLeft = +range.value; });
  $('pageL').addEventListener('click', () => go(deck.scrollLeft - page()));
  $('pageN').addEventListener('click', () => go(deck.scrollLeft + page()));
  deck.addEventListener('scroll', later, { passive: true });
  new ResizeObserver(update).observe(deck);
  ['pattern', 'style'].forEach(e => on(e, () => requestAnimationFrame(update)));
  on('step', chase);
  requestAnimationFrame(update);
}
