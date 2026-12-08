// A caixa de discos: escolher o gênero. Também passa as tintas da capa escolhida para o site inteiro.
import { state, style, on, selectStyle } from '../state.js';
import { STYLES } from '../data/styles/index.js';
import { coverSVG, inks } from './covers.js';
import { openSleeve } from './sleeve.js';
import { skinInks } from './skin.js';

const box = document.getElementById('styles');

function paint() {
  // A Aparência pode trocar o neon (--a e --b) por uma cor da pessoa.
  Object.entries({ ...inks(style()), ...skinInks() }).forEach(([k, v]) => document.documentElement.style.setProperty('--' + k, v));
  [...box.children].forEach((r, i) => r.setAttribute('aria-pressed', i === state.si));
}

function redraw() {
  const tmp = document.createElement('div');
  tmp.innerHTML = coverSVG(state.si, style());
  box.children[state.si].querySelector('svg').replaceWith(tmp.firstChild);
}

export function initCrate() {
  box.innerHTML = STYLES.map((s, i) =>
    `<button class="rec" id="st-${s.id}" data-i="${i}"><span class="case">${coverSVG(i, s)}</span><span class="nm">${s.nome}</span></button>`).join('');
  // Clicar numa capa troca o gênero; clicar na que já está escolhida abre o card dela.
  box.addEventListener('click', e => {
    const b = e.target.closest('.rec');
    if (!b) return;
    if (+b.dataset.i === state.si) return openSleeve();
    selectStyle(+b.dataset.i);
    b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  on('style', () => { paint(); redraw(); });
  on('skin', paint);
  on('pattern', redraw);
  on('edit', redraw);
}
