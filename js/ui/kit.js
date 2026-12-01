// Cards "Os sons do kit", cada um com botão Ouvir.
import { KIT } from '../data/kit.js';
import { state, bank, on } from '../state.js';
import { audition } from '../audio/sequencer.js';

// Com samples já carregados, a explicação da síntese não vale: mostra de onde vem o som.
function describe(k, ready) {
  const b = bank();
  return ready && b.f?.[k.k] ? `Sample da ${b.nome}.` : k.s;
}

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
  on('bankstatus', ({ id, status }) => {
    if (id !== state.bank) return;
    box.querySelectorAll('.syn').forEach((p, i) => (p.textContent = describe(KIT[i], status === 'ready')));
  });
}
