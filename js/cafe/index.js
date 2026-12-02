// A entrada do site: o café. Carrega o 3D, liga os botões, mergulha no disco ao entrar e volta quando pedirem.
// O endereço com #estudio pula o café (recarregar a página no estúdio não passa por ele de novo).
import { state, style, on, selectStyle } from '../state.js';
import { STYLES } from '../data/styles/index.js';
import { isPlaying, start, toggle } from '../audio/sequencer.js';
import { loadThree } from './three.js';
import { dropRecord } from './record.js';
import { audition } from '../audio/sequencer.js';

const $ = id => document.getElementById(id);
const box = $('cafe'), site = $('site'), msg = $('cafeMsg');
let view = null, loading = null, opened = false;

function label(i = state.si) {
  $('cafeName').textContent = STYLES[i].nome;
  $('cafeInfo').textContent = `${STYLES[i].origem}, ${STYLES[i].bpm} BPM`;
}

// Troca o disco: ele sai da parede, pousa no prato e começa a tocar.
async function pick(i) {
  if (i !== state.si) selectStyle(i);
  const ok = view ? await view.play(i) : true;
  if (ok !== false && opened && !isPlaying()) start();
}

async function load() {
  try {
    msg.textContent = 'Abrindo o café…';
    await loadThree();
    const { createScene } = await import('./scene.js');
    view = createScene($('cafeView'), {
      onPick: pick,
      onHover: i => label(i ?? state.si),
      onDeck: toggle,
    });
    view.setRecord(state.si);
    await view.ready;
    msg.textContent = '';
  } catch (e) {
    console.warn('Café 3D:', e);
    msg.textContent = 'O café 3D não abriu neste navegador. O estúdio funciona normalmente: clique em Entrar.';
  }
}

export async function openCafe() {
  opened = true;
  box.hidden = false;
  box.classList.remove('leaving');
  site.inert = true;
  document.documentElement.classList.add('in-cafe');
  scrollTo(0, 0);
  label();
  await (loading ||= load());
  if (!view) { loading = null; return; } // deixa tentar de novo na próxima visita
  if (!opened) return;
  view.refresh(state.si);
  view.setRecord(state.si);
  view.run();
  box.classList.add('lit');
  view.arrive();
}

async function enter() {
  if (!opened || box.classList.contains('leaving')) return;
  opened = false;
  box.classList.add('leaving');
  // A câmera desce sobre a jog, que acelera; um scratch marca a troca, e o disco cresce até virar o estúdio.
  if (view && box.classList.contains('lit')) { view.spinUp(); audition('scratch'); await view.dive(); }
  await dropRecord(document.body, () => {
    view?.pause();
    box.hidden = true;
    box.classList.remove('leaving', 'lit');
  });
  site.inert = false;
  document.documentElement.classList.remove('in-cafe');
  history.replaceState(null, '', '#estudio');
  $('play').focus({ preventScroll: true });
}

export function initCafe() {
  const step = d => pick((state.si + d + STYLES.length) % STYLES.length);
  $('cafePrev').addEventListener('click', () => step(-1));
  $('cafeNext').addEventListener('click', () => step(1));
  $('cafePlay').addEventListener('click', toggle);
  // Troca de câmera: Ambiente, Balcão, Frente, Livre ou Cliente (andar pelo café). Tecla C passa para a próxima.
  const shots = [...document.querySelectorAll('[data-shot]')];
  const aim = name => {
    shots.forEach(b => b.setAttribute('aria-pressed', b.dataset.shot === name));
    view?.setShot(name);
    box.classList.toggle('walking', name === 'cliente');
  };
  shots.forEach(b => b.addEventListener('click', () => aim(b.dataset.shot)));
  document.addEventListener('keydown', e => {
    if (opened && (e.key === 'c' || e.key === 'C') && !e.target.closest?.('input,select,textarea')) { const k = shots.findIndex(b => b.dataset.shot === view?.shot()); aim(shots[(k + 1) % shots.length].dataset.shot); }
  });
  $('cafeEnter').addEventListener('click', enter);
  $('toCafe').addEventListener('click', () => { history.replaceState(null, '', location.pathname); openCafe(); });
  on('style', () => label());
  on('play', playing => ($('cafePlay').textContent = playing ? 'Parar' : 'Play'));
  document.addEventListener('keydown', e => {
    if (!opened || view?.shot() === 'cliente') return; // no modo cliente as setas andam
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
  if (!box.hidden) openCafe();
}

export const cafeView = () => view; // usado nos testes
