// O card do gênero: capa de vinil que entra na tela, solta o disco e, ao sair, guarda o disco e some.
import { state, style, on } from '../state.js';
import { coverSVG } from './covers.js';
import { toggle } from '../audio/sequencer.js';

const $ = id => document.getElementById(id);
const box = $('sleeve');
const OUT = 900; // ms até a capa sair da tela (ver as transições em css/sleeve.css)
let timer;

function render() {
  const s = style();
  // A letra estica ou aperta para o nome ocupar a largura da capa.
  const wd = Math.max(62, Math.min(150, Math.round(1180 / s.nome.length)));
  box.querySelector('.front').innerHTML = `<h2 id="slName" style="--wd:${wd}%">${s.nome}</h2>${coverSVG(state.si, s)}`;
  box.querySelector('.label').innerHTML = `<span>${s.nome}</span><span>${state.bpm} BPM</span>`;
  box.querySelector('.txt').innerHTML = `
    <p>${s.desc}</p>
    <dl>
      <dt>Origem</dt><dd>${s.origem}</dd>
      <dt>BPM típico</dt><dd>${s.faixa}</dd>
      <dt>Swing</dt><dd>${s.swing ? s.swing + '%' : 'reto'}</dd>
    </dl>
    <div><h3>Repare em</h3><ul>${s.rep.map(x => `<li>${x}</li>`).join('')}</ul></div>`;
}

export function openSleeve() {
  clearTimeout(timer);
  if (!box.open) {
    render();
    box.showModal();
    box.scrollTop = 0;
    box.offsetWidth; // desenha fora da tela antes de animar
  }
  box.classList.add('in');
}

export function closeSleeve() {
  if (!box.classList.contains('in')) return;
  box.classList.remove('in');
  clearTimeout(timer);
  timer = setTimeout(() => box.close(), matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : OUT);
}

export function initSleeve() {
  $('open').addEventListener('click', openSleeve);
  $('slPlay').addEventListener('click', toggle);
  $('slClose').addEventListener('click', closeSleeve);
  // Clicar em qualquer lugar fora do texto (a capa, o disco ou o fundo) também guarda o disco.
  box.addEventListener('click', e => { if (!e.target.closest('.notes')) closeSleeve(); });
  box.addEventListener('cancel', e => { e.preventDefault(); closeSleeve(); }); // Esc
  box.addEventListener('close', () => { clearTimeout(timer); box.classList.remove('in'); });
  on('play', playing => {
    box.classList.toggle('playing', playing);
    $('slPlay').textContent = playing ? 'Parar' : 'Play';
  });
}
