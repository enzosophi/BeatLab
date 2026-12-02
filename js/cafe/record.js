// A passagem do café para o estúdio: um vinil sai da jog girando e cresce até cobrir a tela; depois o selo do
// meio (na cor do disco, com o nome do gênero) se abre como um buraco e o estúdio aparece por ele.
// O selo tem a mesma cor de fundo do estúdio, então a troca não tem corte.
import { style, state } from '../state.js';
import { inks } from '../ui/covers.js';

const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));

// Monta o disco: sulcos, brilho em leque que gira junto e o selo com texto.
function build() {
  const s = style(), k = inks(s), el = document.createElement('div');
  el.className = 'needle';
  el.style.setProperty('--a', k.a);
  el.style.setProperty('--b', k.b);
  el.style.setProperty('--deep', k.deep);
  el.innerHTML = `<div class="vinyl"><div class="sheen"></div><div class="label"><b>${s.nome}</b><span>${state.bpm} BPM · lado A</span><i></i></div></div>`;
  return el;
}

// Roda a passagem. `reveal` é chamado quando o estúdio já pode aparecer por baixo do selo.
export async function dropRecord(host, reveal) {
  if (still()) { reveal(); return; }
  const el = build(), vinyl = el.firstChild, label = vinyl.querySelector('.label');
  host.append(el);
  // Diâmetro que cobre a tela inteira, a partir do centro.
  const cover = Math.hypot(innerWidth, innerHeight) * 1.05;
  vinyl.style.setProperty('--d', cover + 'px');
  const spin = vinyl.animate([{ rotate: '0deg' }, { rotate: '-1440deg' }], { duration: 2600, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' });
  // 1. O disco sai da jog (pequeno, no centro) e cresce até cobrir a tela.
  await vinyl.animate([{ scale: 0.06, opacity: 0 }, { scale: 0.12, opacity: 1, offset: 0.12 }, { scale: 1, opacity: 1 }],
    { duration: 1150, easing: 'cubic-bezier(.65,0,.25,1)', fill: 'forwards' }).finished;
  reveal(); // o estúdio já está atrás; o selo é que vai abrir
  await wait(180);
  // 2. O selo cresce até tomar a tela e o furo do meio se abre, mostrando o estúdio.
  label.animate([{ scale: 1 }, { scale: 3.4 }], { duration: 900, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' });
  await el.animate([{ '--hole': '0%' }, { '--hole': '0%', offset: 0.35 }, { '--hole': '75%' }],
    { duration: 900, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' }).finished;
  spin.cancel();
  el.remove();
}
