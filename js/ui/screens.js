// Telas do estúdio: em vez de tudo numa página só, quatro abas. O painel de cima (Play, estilo, andamento, swing,
// volume e o visor SONS) fica sempre à vista; embaixo dele, uma tela por vez:
//   Batida  prateleira de instrumentos, partes e a grade de passos (onde a música é montada)
//   Mixer   os canais com todos os efeitos e os efeitos gerais (reverb, delay, velocidade, macro)
//   DJ      console DJ (filtro, Repeat, Tape stop), pads, gravação e loop (para tocar ao vivo)
//   Guia    como ler a grade e o que é cada som da mesa
// A aba aberta fica guardada no navegador. Trocar de tela avisa 'screen' (o Mixer só lê os medidores com a tela
// dele à vista) e manda um 'resize', para o que mede a própria largura (mesa, ondas do Sampler) se acertar.
import { emit } from '../state.js';

const KEY = 'beatlab.tela', IDS = ['batida', 'mixer', 'dj', 'guia'];
let cur = 'batida';
export const screenNow = () => cur;
const tab = id => document.getElementById('tab-' + id);

export function showScreen(id, focus = false) {
  if (!IDS.includes(id)) id = 'batida';
  cur = id;
  IDS.forEach(x => {
    const on = x === id, t = tab(x);
    document.getElementById('scr-' + x).hidden = !on;
    t.setAttribute('aria-selected', on);
    t.tabIndex = on ? 0 : -1;
  });
  if (focus) tab(id).focus();
  try { localStorage.setItem(KEY, id); } catch { /* sem guardar: abre na Batida da próxima vez */ }
  emit('screen', id);
  requestAnimationFrame(() => dispatchEvent(new Event('resize')));
}

export function initScreens() {
  const bar = document.querySelector('.screens');
  bar.addEventListener('click', e => { const b = e.target.closest('[data-scr]'); if (b) showScreen(b.dataset.scr); });
  // Setas, Home e End andam entre as abas (padrão de abas do WAI-ARIA); a tela troca junto.
  bar.addEventListener('keydown', e => {
    const i = IDS.indexOf(cur), go = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: IDS.length - 1 }[e.key];
    if (go === undefined) return;
    e.preventDefault();
    showScreen(IDS[(go + IDS.length) % IDS.length], true);
  });
  // Na tela Mixer, o Mixer fica sempre aberto (o título não recolhe mais).
  const sum = document.querySelector('#scr-mixer .mixer > summary');
  sum?.addEventListener('click', e => e.preventDefault());
  if (sum) sum.tabIndex = -1;
  let saved = 'batida';
  try { saved = localStorage.getItem(KEY) || 'batida'; } catch { /* ignora */ }
  showScreen(saved);
}
