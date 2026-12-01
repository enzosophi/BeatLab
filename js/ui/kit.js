// Cards "Os sons do kit", cada um com botão Ouvir.
import { KIT } from '../data/kit.js';
import { audition } from '../audio/sequencer.js';

export function initKit() {
  const box = document.getElementById('kit');
  box.innerHTML = KIT.map(k => `
    <div class="card">
      <h3>${k.n}</h3>
      <p>${k.d}</p>
      <p class="syn">${k.s}</p>
      <button class="btn" data-a="${k.k}">Ouvir</button>
    </div>`).join('');
  box.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) audition(b.dataset.a); });
}
