// Painel com a explicação do estilo atual.
import { style, on } from '../state.js';

const box = document.getElementById('info');

function render() {
  const s = style();
  box.innerHTML = `
    <h2>${s.nome}</h2>
    <dl class="meta">
      <div><dt>Origem</dt><dd>${s.origem}</dd></div>
      <div><dt>BPM típico</dt><dd>${s.faixa}</dd></div>
      <div><dt>Swing</dt><dd>${s.swing ? s.swing + '%' : 'reto'}</dd></div>
    </dl>
    <p class="desc">${s.desc}</p>
    <h3>Repare em</h3>
    <ul class="look">${s.rep.map(x => `<li>${x}</li>`).join('')}</ul>`;
}

export const initInfo = () => on('style', render);
