// Lista "Os sons na mesa": explica só os instrumentos em uso; clicar no disquinho toca o som.
import { KIT } from '../data/kit.js';
import { nameOf, namesLang } from '../data/names.js';
import { song, on } from '../state.js';
import { audition } from '../audio/sequencer.js';
import { sampleKit } from '../audio/samples.js';
import { sampleOf } from '../audio/sampler.js';

const box = document.getElementById('kit');

// Para linhas com sample já carregado, a explicação da síntese não vale: mostra de onde vem o som.
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const describe = k => (sampleOf(k.k) ? `Arquivo: ${esc(sampleOf(k.k).name)}.` : sampleKit(k.k) ? `Sample do kit ${sampleKit(k.k)}.` : k.s);

function render() {
  box.innerHTML = song().mesa.map(m => KIT.find(k => k.k === m)).map(k => `
    <li>
      <button class="hear" data-a="${k.k}" aria-label="Ouvir ${namesLang() === 'en' ? nameOf(k.k) : k.n}" title="Ouvir ${namesLang() === 'en' ? nameOf(k.k) : k.n}"></button>
      <div><h3>${namesLang() === 'en' ? nameOf(k.k) : k.n}</h3><p>${k.d}</p><p class="syn">${describe(k)}</p></div>
    </li>`).join('') || '<li><div><p>A mesa está vazia.</p></div></li>';
}

export function initKit() {
  box.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) audition(b.dataset.a); });
  on('style', render);
  on('pattern', render);
  on('bankstatus', render);
  on('kit', render);
  on('smp', render);
}
