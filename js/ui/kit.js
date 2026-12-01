// Lista "Os sons na mesa": explica só os instrumentos em uso; clicar no disquinho toca o som.
import { KIT } from '../data/kit.js';
import { bank, song, on } from '../state.js';
import { audition } from '../audio/sequencer.js';

const box = document.getElementById('kit');
let sampled = []; // linhas que já tocam sample

// Para linhas com sample já carregado, a explicação da síntese não vale: mostra de onde vem o som.
const describe = k => (sampled.includes(k.k) ? `Sample do kit ${bank().nome}.` : k.s);

function render() {
  box.innerHTML = song().mesa.map(m => KIT.find(k => k.k === m)).map(k => `
    <li>
      <button class="hear" data-a="${k.k}" aria-label="Ouvir ${k.n}" title="Ouvir ${k.n}"></button>
      <div><h3>${k.n}</h3><p>${k.d}</p><p class="syn">${describe(k)}</p></div>
    </li>`).join('') || '<li><div><p>A mesa está vazia.</p></div></li>';
}

export function initKit() {
  box.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) audition(b.dataset.a); });
  on('style', render);
  on('pattern', render);
  on('bankstatus', ({ id, rows }) => {
    if (id !== bank().id) return;
    sampled = rows;
    render();
  });
}
