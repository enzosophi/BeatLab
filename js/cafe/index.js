// A entrada do site: o café. Carrega o 3D, liga os botões, mergulha no disco ao entrar e volta quando pedirem.
// O endereço com #estudio pula o café (recarregar a página no estúdio não passa por ele de novo).
import { state, style, on, emit, selectStyle } from '../state.js';
import { STYLES } from '../data/styles/index.js';
import { isPlaying, start, toggle } from '../audio/sequencer.js';
import { loadThree } from './three.js';
import { dropRecord } from './record.js';
import { audition } from '../audio/sequencer.js';

const $ = id => document.getElementById(id);
const box = $('cafe'), site = $('site'), msg = $('cafeMsg');
let view = null, loading = null, opened = false, follow = true;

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

// Cartão da capa: título, referência, notas e "usar o andamento".
function showCard(c) {
  if (!c) return;
  $('ccKind').textContent = c.tipo === 'poster' ? 'Pôster' : 'Disco';
  $('ccTitle').textContent = c.tituloPreset;
  $('ccRef').textContent = c.artistaReferencia || '';
  $('ccNotes').textContent = c.notasDestaque || '';
  const b = $('ccBpm');
  b.hidden = !c.bpmPreset;
  b.textContent = c.bpmPreset ? `Usar ${c.bpmPreset} BPM` : '';
  b.onclick = () => { state.bpm = c.bpmPreset; emit('tempo'); b.textContent = `${c.bpmPreset} BPM ✓`; };
  $('cafeCard').hidden = false;
}

// A placa de vídeo, antes de baixar o 3D: 'ok'; 'lenta' quando o navegador desenha no processador (sem placa
// ou com ela bloqueada), em que o café leva uns 20 s para abrir e trava; ou 'nenhuma', sem WebGL.
// ?semplaca no endereço finge um computador sem placa (para testar o aviso).
function gpu() {
  if (new URLSearchParams(location.search).has('semplaca')) return 'lenta';
  const ctx = o => { const c = document.createElement('canvas'); return c.getContext('webgl2', o) || c.getContext('webgl', o); };
  const free = gl => gl?.getExtension('WEBGL_lose_context')?.loseContext();
  let gl = ctx({ failIfMajorPerformanceCaveat: true }); // só nasce com aceleração de verdade
  if (!gl) { gl = ctx(); free(gl); return gl ? 'lenta' : 'nenhuma'; }
  const info = gl.getExtension('WEBGL_debug_renderer_info'), name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
  free(gl);
  return /swiftshader|llvmpipe|basic render|software/i.test(name) ? 'lenta' : 'ok';
}
const CHOICE = 'beatlab.cafe3d'; // 'sim': a pessoa já quis ver o café mesmo sem placa
const remembered = () => { try { return localStorage.getItem(CHOICE) === 'sim'; } catch { return false; } };

// Pergunta se abre o café ou vai direto ao estúdio. Entrar pelo botão de baixo também conta como "estúdio".
let answer = null;
function ask() {
  const card = $('cafeAsk');
  card.hidden = false;
  $('cafeSkip').focus({ preventScroll: true });
  return new Promise(ok => {
    answer = v => { answer = null; card.hidden = true; ok(v); };
  });
}

async function load() {
  const g = gpu();
  if (g === 'nenhuma') {
    msg.textContent = 'O café 3D não abre neste navegador. O estúdio funciona normalmente: clique em Entrar.';
    return;
  }
  if (g === 'lenta' && !remembered()) {
    if (!(await ask())) return void enter();
    try { localStorage.setItem(CHOICE, 'sim'); } catch { /* pergunta de novo na próxima vez */ }
  }
  try {
    msg.textContent = g === 'lenta' ? 'Abrindo o café… sem placa de vídeo, pode levar uns 20 segundos.' : 'Abrindo o café…';
    await loadThree();
    const { createScene } = await import('./scene.js');
    view = createScene($('cafeView'), {
      onPick: pick,
      onHover: i => label(i ?? state.si),
      onDeck: toggle,
      // Capas: passar o mouse mostra o nome no lugar do disco; clicar abre o cartão.
      onCover: c => { if (c) { $('cafeName').textContent = c.tituloPreset; $('cafeInfo').textContent = [c.artistaReferencia, c.bpmPreset && `${c.bpmPreset} BPM`].filter(Boolean).join(', '); } },
      onCoverPick: showCard,
      onWalk: w => {
        // Perto do banco: botão Sentar; sentado: Levantar.
        const b = $('cafeSit');
        b.hidden = !w;
        b.firstChild.textContent = w === 'sentado' ? 'Levantar ' : 'Sentar ';
      },
    });
    view.setFollow(follow);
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
  answer?.(false); // o aviso da placa estava aberto: a escolha foi o estúdio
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
  // Câmera seguindo o mouse: botão "Mouse on/off" e tecla M (desligada, o ponteiro anda livre pela tela).
  const followBtn = $('cafeFollow');
  const setFollow = v => {
    follow = v;
    followBtn.setAttribute('aria-pressed', v);
    followBtn.querySelector('b').textContent = v ? 'on' : 'off';
    view?.setFollow(v);
  };
  followBtn.addEventListener('click', () => setFollow(!follow));
  document.addEventListener('keydown', e => {
    if (opened && !e.repeat && (e.key === 'm' || e.key === 'M') && !e.target.closest?.('input,select,textarea')) setFollow(!follow);
  });
  $('cafeSit').addEventListener('click', () => view?.seat());
  $('ccClose').addEventListener('click', () => ($('cafeCard').hidden = true));
  // (i): aviso de projeto artístico/educacional, sem fins lucrativos e sem afiliação.
  const about = $('aboutDlg');
  $('cafeAbout').addEventListener('click', () => about.showModal());
  $('aboutClose').addEventListener('click', () => about.close());
  about.addEventListener('click', e => { if (e.target === about || e.target.closest('[data-credits]')) about.close(); });
  $('cafeEnter').addEventListener('click', enter);
  $('cafeSkip').addEventListener('click', () => answer?.(false));
  $('cafeAnyway').addEventListener('click', () => answer?.(true));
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
