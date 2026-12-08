// Controles do envelope ADSR (Ataque, Decaimento, Sustentação, Soltura), usados pelos painéis do Meu synth e do
// Sampler, com um desenho da curva que acompanha os controles. Os tempos andam numa escala que dá mais precisão
// perto de zero (onde mora a diferença entre um ataque seco e um macio).
import { on, synOf, setSyn, smpOf, setSmp, SMP_ENV } from '../state.js';
import { SYN_LIMITS } from '../data/synths.js';
import { nameOf } from '../data/names.js';
import { audition, isPlaying } from '../audio/sequencer.js';

const seq = document.getElementById('seq');
const OWNER = { syn: { get: synOf, set: setSyn, lim: SYN_LIMITS }, smp: { get: smpOf, set: setSmp, lim: SMP_ENV } };
const KEYS = ['a', 'd', 's', 'r'];
const LABEL = { a: 'Ataque', d: 'Decaimento', s: 'Sustentação', r: 'Soltura' };
const TIP = {
  a: 'Quanto tempo o som leva para chegar ao máximo. Curto = batida seca; longo = som que “entra” devagar.',
  d: 'Quanto tempo leva para cair do máximo até o nível de sustentação.',
  s: 'O nível que fica enquanto a nota dura. 0 = o som some mesmo segurando (pluck).',
  r: 'Quanto tempo o som leva para sumir depois que a nota acaba.',
};
const CURVE = 2.5; // posição (0–1000) → tempo: max × (p/1000)^2,5
const toPos = (v, max) => Math.round((v / max) ** (1 / CURVE) * 1000);
const toVal = (p, max) => Math.round(max * (p / 1000) ** CURVE * 1000) / 1000;
const fmt = (key, v) => (key === 's' ? Math.round(v * 100) + '%' : v < 1 ? Math.round(v * 1000) + ' ms' : v.toFixed(2).replace('.', ',') + ' s');

// Desenho: subida, queda, platô (largura fixa: a nota segurada) e soltura. Os tempos ficam em escala de raiz, para
// um ataque de 5 ms e uma soltura de 3 s caberem no mesmo desenho.
function pathOf(o) {
  const W = 220, H = 64, pad = 3, sq = x => Math.sqrt(x + 0.002), hold = 0.35;
  const parts = [sq(o.a), sq(o.d), hold, sq(o.r)], k = (W - pad * 2) / parts.reduce((x, y) => x + y, 0);
  const x1 = pad + parts[0] * k, x2 = x1 + parts[1] * k, x3 = x2 + parts[2] * k, x4 = x3 + parts[3] * k, top = pad, bot = H - pad, sy = bot - (bot - top) * o.s;
  return { d: `M${pad} ${bot}L${x1.toFixed(1)} ${top}L${x2.toFixed(1)} ${sy.toFixed(1)}L${x3.toFixed(1)} ${sy.toFixed(1)}L${x4.toFixed(1)} ${bot}`, pts: [[x1, top], [x2, sy], [x3, sy]] };
}

export function adsrHTML(kind, k) {
  const o = OWNER[kind].get(k), lim = OWNER[kind].lim, { d, pts } = pathOf(o);
  return `<fieldset class="adsr" data-env-of="${kind}" data-env-k="${k}"><legend>Envelope (ADSR)</legend>
    <svg class="egraph" viewBox="0 0 220 64" aria-hidden="true"><path class="eline" d="${d}"/>${pts.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3"/>`).join('')}
      <text x="6" y="60">A</text><text x="${(pts[0][0] + 4).toFixed(0)}" y="14">D</text><text x="${((pts[1][0] + pts[2][0]) / 2).toFixed(0)}" y="${Math.max(12, pts[1][1] - 5).toFixed(0)}">S</text><text x="${(pts[2][0] + 6).toFixed(0)}" y="60">R</text></svg>
    <div class="srow">${KEYS.map(key => {
      const max = lim[key][1], v = o[key];
      return `<label class="sk" title="${TIP[key]}">${LABEL[key]} <output data-eo="${key}">${fmt(key, v)}</output>
        <input type="range" data-env="${key}" min="0" max="${key === 's' ? 100 : 1000}" step="1" value="${key === 's' ? Math.round(v * 100) : toPos(v, max)}"
          aria-label="${LABEL[key]} de ${nameOf(k)}" aria-valuetext="${fmt(key, v)}"></label>`;
    }).join('')}</div>
  </fieldset>`;
}

function sync(kind, k) {
  const box = seq.querySelector(`[data-env-of="${kind}"][data-env-k="${k}"]`);
  if (!box) return;
  const o = OWNER[kind].get(k), lim = OWNER[kind].lim, { d, pts } = pathOf(o);
  box.querySelector('.eline').setAttribute('d', d);
  box.querySelectorAll('circle').forEach((c, i) => { c.setAttribute('cx', pts[i][0].toFixed(1)); c.setAttribute('cy', pts[i][1].toFixed(1)); });
  KEYS.forEach(key => {
    const r = box.querySelector(`[data-env="${key}"]`);
    box.querySelector(`[data-eo="${key}"]`).textContent = fmt(key, o[key]);
    r.setAttribute('aria-valuetext', fmt(key, o[key]));
    if (document.activeElement !== r) r.value = key === 's' ? Math.round(o[key] * 100) : toPos(o[key], lim[key][1]);
  });
}

// Parado, toca uma nota um instante depois de soltar o controle, para ouvir a mudança.
let hearT = 0;
const hear = (kind, k) => { if (isPlaying()) return; clearTimeout(hearT); hearT = setTimeout(() => audition(k, 0), 160); };

export function initAdsr() {
  seq.addEventListener('input', e => {
    const key = e.target.dataset.env, box = e.target.closest('[data-env-of]');
    if (!key || !box) return;
    const { envOf: kind, envK: k } = box.dataset, own = OWNER[kind];
    own.set(k, { [key]: key === 's' ? e.target.value / 100 : toVal(+e.target.value, own.lim[key][1]) });
    hear(kind, k);
  });
  on('syn', k => sync('syn', k));
  on('smp', k => sync('smp', k));
}
