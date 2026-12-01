// Lista "Os sons do kit": clicar no disquinho toca o som.
import { KIT } from '../data/kit.js';
import { bank, on } from '../state.js';
import { audition } from '../audio/sequencer.js';

// Para linhas com sample já carregado, a explicação da síntese não vale: mostra de onde vem o som.
function describe(k, rows) {
  const b = bank();
  return rows.includes(k.k) ? `Sample do kit ${b.nome}.` : k.s;
}

export function initKit() {
  const box = document.getElementById('kit');
  box.innerHTML = KIT.map(k => `
    <li>
      <button class="hear" data-a="${k.k}" aria-label="Ouvir ${k.n}" title="Ouvir ${k.n}"></button>
      <div><h3>${k.n}</h3><p>${k.d}</p><p class="syn">${k.s}</p></div>
    </li>`).join('');
  box.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) audition(b.dataset.a); });
  on('bankstatus', ({ id, rows }) => {
    if (id !== bank().id) return;
    box.querySelectorAll('.syn').forEach((p, i) => (p.textContent = describe(KIT[i], rows)));
  });
}
