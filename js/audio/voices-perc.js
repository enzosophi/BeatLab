// Percussão e efeitos sintetizados. Cada voz recebe (t, s, lvl): hora, estilo e força do passo.
import { A } from './context.js';
import { env, noise, osc, filter, gain, mono, stretch } from './synth.js';
import { stepDur, on, SOFT } from '../state.js';

const one = { crackle: mono(0.03), riser: mono(0.02), snareroll: mono(0.02), whitenoise: mono(0.04) };

const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800]; // as mesmas quadradas desafinadas do chimbal

function metal(t, k, lvl, dur, hp, bpf, mult = 1) {
  const g = gain(), bp = filter('bandpass', bpf, 0.6);
  METAL.forEach(f => osc('square', f * mult, t, dur + 0.1, bp));
  bp.connect(filter('highpass', hp)).connect(g).connect(A.ch[k].in);
  env(g, t, lvl, dur);
}
function burst(t, k, type, freq, q, lvl, dec, att) {
  const g = gain();
  noise(t, dec + 0.1).connect(filter(type, freq, q)).connect(g).connect(A.ch[k].in);
  env(g, t, lvl, dec, att);
}
// Tambor: senoide que cai de f0 para f1.
function drum(t, k, f0, f1, lvl, dec, fall = 0.06) {
  const g = gain(), o = osc('sine', f0, t, dec + 0.1, g);
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + fall);
  g.connect(A.ch[k].in);
  env(g, t, lvl, dec);
}

function rim(t, s, lvl = 1) {
  const g = gain(), f = filter('bandpass', 1600, 1.4);
  osc('triangle', 1700, t, 0.1, f); osc('square', 820, t, 0.1, f);
  f.connect(g).connect(A.ch.rim.in);
  env(g, t, 0.36 * lvl, 0.04, 0.001);
}

function tom(t, s, lvl = 1) {
  drum(t, 'tom', 190, 92, 0.6 * lvl, 0.38, 0.09);
  burst(t, 'tom', 'bandpass', 900, 0.8, 0.1 * lvl, 0.04);
}

const ride = (t, s, lvl = 1) => {
  metal(t, 'ride', 0.09 * lvl, 0.75, 5200, 7200, 1.31);
  const g = gain();
  osc('sine', 3180, t, 0.4, g);
  g.connect(A.ch.ride.in);
  env(g, t, 0.045 * lvl, 0.22);
};

function crash(t, s, lvl = 1) {
  burst(t, 'crash', 'highpass', 4200, 0.7, 0.2 * lvl, 1.5, 0.003);
  metal(t, 'crash', 0.08 * lvl, 1.1, 5000, 8200, 1.17);
}

const shaker = (t, s, lvl = 1) => burst(t, 'shaker', 'bandpass', 6800, 1.3, 0.3 * lvl, 0.07, 0.018);

function conga(t, s, lvl = 1) {
  drum(t, 'conga', 250, 205, 0.5 * lvl, 0.24, 0.03);
  burst(t, 'conga', 'bandpass', 1800, 0.9, 0.16 * lvl, 0.025, 0.001);
}

function clave(t, s, lvl = 1) {
  const g = gain();
  osc('sine', 2480, t, 0.12, g);
  g.connect(A.ch.clave.in);
  env(g, t, 0.34 * lvl, 0.06, 0.001);
}

function pand(t, s, lvl = 1) {
  drum(t, 'pand', 230, 150, 0.34 * lvl, 0.11, 0.03);
  metal(t, 'pand', 0.16 * lvl, 0.13, 6500, 9000, 1.6);
}

function agogo(t, s, lvl = 1) {
  const g = gain(), f = filter('bandpass', 1500, 0.9);
  [1, 1.505, 2.76].forEach((m, i) => osc(i ? 'sine' : 'triangle', 905 * m, t, 0.5, f));
  f.connect(g).connect(A.ch.agogo.in);
  env(g, t, 0.26 * lvl, 0.3);
}

// Cuíca: o gemido que sobe, com o timbre fanho de um filtro estreito.
function cuica(t, s, lvl = 1) {
  const g = gain(), f = filter('bandpass', 900, 2.2), o = osc('sawtooth', 330, t, 0.4, f);
  o.frequency.setValueAtTime(330, t);
  o.frequency.exponentialRampToValueAtTime(720, t + 0.11);
  o.frequency.exponentialRampToValueAtTime(560, t + 0.24);
  f.frequency.setValueAtTime(600, t);
  f.frequency.exponentialRampToValueAtTime(1300, t + 0.12);
  f.connect(g).connect(A.ch.cuica.in);
  env(g, t, 0.62 * lvl, 0.24, 0.02);
}

// Scratch: a agulha vai e volta, então o filtro sobe e desce com dois empurrões de volume.
function scratch(t, s, lvl = 1) {
  const f = filter('bandpass', 700, 2.4), g = gain(), G = g.gain;
  noise(t, 0.3).connect(f);
  const o = osc('sawtooth', 180, t, 0.3, f), P = o.frequency, F = f.frequency;
  P.setValueAtTime(140, t); P.exponentialRampToValueAtTime(620, t + 0.09); P.exponentialRampToValueAtTime(150, t + 0.22);
  F.setValueAtTime(600, t); F.exponentialRampToValueAtTime(3000, t + 0.09); F.exponentialRampToValueAtTime(650, t + 0.22);
  G.setValueAtTime(0.0001, t);
  G.exponentialRampToValueAtTime(0.5 * lvl, t + 0.03);
  G.exponentialRampToValueAtTime(0.05, t + 0.105);
  G.exponentialRampToValueAtTime(0.42 * lvl, t + 0.135);
  G.exponentialRampToValueAtTime(0.0001, t + stretch(0.24));
  f.connect(g).connect(A.ch.scratch.in);
}

// Voz: serra passando por três formantes que vão do "e" para o "i".
function vox(t, s, lvl = 1) {
  const src = gain(), g = gain(), o = osc('sawtooth', 196, t, 0.4, src);
  o.frequency.setValueAtTime(220, t);
  o.frequency.exponentialRampToValueAtTime(174, t + 0.28);
  [[560, 320, 1], [1850, 2250, 0.5], [2600, 3000, 0.3]].forEach(([a, b, k]) => {
    const f = filter('bandpass', a, 8), h = gain();
    f.frequency.setValueAtTime(a, t);
    f.frequency.exponentialRampToValueAtTime(b, t + 0.22);
    h.gain.value = k;
    src.connect(f).connect(h).connect(g);
  });
  g.connect(A.ch.vox.in);
  env(g, t, 1.9 * lvl, 0.3, 0.015);
}

// Chiado de vinil: estalinhos espalhados, sorteados uma vez só.
let dust = null;
function crackle(t, s, lvl = 1, len = 0) {
  if (!dust) {
    dust = A.ctx.createBuffer(1, A.ctx.sampleRate * 2, A.ctx.sampleRate);
    const d = dust.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (Math.random() - 0.5) * 0.03;
      if (Math.random() < 0.0006) for (let k = 0, a = Math.random() ** 2; k < 18 && i + k < d.length; k++) d[i + k] += a * (Math.random() * 2 - 1) * Math.exp(-k / 5);
    }
  }
  const n = A.ctx.createBufferSource(), g = gain();
  n.buffer = dust;
  n.loop = true;
  n.start(t, Math.random() * 1.2);
  const end = len || 0.4;
  n.stop(t + end + 0.2);
  n.connect(filter('bandpass', 2600, 0.5)).connect(g);
  one.crackle.next(t, g, A.ch.crackle.in);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.65 * lvl, t + 0.02);
  g.gain.setValueAtTime(0.65 * lvl, t + end);
  g.gain.linearRampToValueAtTime(0, t + end + 0.18);
}

// Subida: ruído que abre e prepara a virada. No contínuo, sobe durante todo o trecho.
function riser(t, s, lvl = 1, len = 0) {
  const f = filter('bandpass', 300, 1.6), g = gain(), dur = len || 0.9;
  noise(t, dur + 0.1).connect(f).connect(g);
  one.riser.next(t, g, A.ch.riser.in);
  f.frequency.setValueAtTime(300, t);
  f.frequency.exponentialRampToValueAtTime(7500, t + dur);
  g.gain.setValueAtTime(0.004, t);
  g.gain.exponentialRampToValueAtTime(0.3 * lvl, t + dur * 0.92);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

// Snare roll: a caixa repetindo cada vez mais rápido e mais forte, a virada antes do drop.
// Num passo, rola por um tempo (4 passos); no contínuo, acelera durante todo o trecho, de semicolcheias a fusas.
function snareHit(t, lvl, semis, dest, st) {
  const n = gain(), o = gain(), f = 210 * 2 ** (semis / 12);
  noise(t, 0.16).connect(filter('highpass', st || 1600)).connect(n).connect(dest);
  env(n, t, 0.42 * lvl, 0.1);
  const tri = osc('triangle', f, t, 0.1, o);
  tri.frequency.setValueAtTime(f, t);
  tri.frequency.exponentialRampToValueAtTime(f * 0.8, t + 0.06);
  env(o, t, 0.3 * lvl, 0.06);
  o.connect(dest);
}
function snareroll(t, s, lvl = 1, len = 0) {
  const sd = stepDur(), dur = len || sd * 4, g = gain();
  g.gain.value = 1;
  for (let x = 0; x < dur - 0.01;) {
    const p = x / dur;
    snareHit(t + x, lvl * (0.25 + 0.75 * p * p), p * 5, g, s.st);
    x += Math.max(0.03, len ? sd * (1 - 0.75 * p) : sd * (0.5 - 0.25 * p));
  }
  one.snareroll.next(t, g, A.ch.snareroll.in);
}

// Ruído branco: num passo, o "chuá" que estoura e vai sumindo para o agudo (o impacto depois da virada);
// no contínuo, uma parede de ruído que cresce e vai ficando mais encorpada até o fim do trecho.
function whitenoise(t, s, lvl = 1, len = 0) {
  const g = gain(), hp = filter('highpass', 200, 0.7), G = g.gain;
  if (len) {
    noise(t, len + 0.1).connect(hp).connect(g);
    hp.frequency.setValueAtTime(5000, t);
    hp.frequency.exponentialRampToValueAtTime(250, t + len);
    G.setValueAtTime(0.003, t);
    G.exponentialRampToValueAtTime(0.22 * lvl, t + len * 0.97);
    G.exponentialRampToValueAtTime(0.0001, t + len + 0.05);
  } else {
    const dur = Math.max(1, stepDur() * 8);
    noise(t, dur + 0.1).connect(hp).connect(g);
    hp.frequency.setValueAtTime(150, t);
    hp.frequency.exponentialRampToValueAtTime(9000, t + dur);
    G.setValueAtTime(0.0001, t);
    G.exponentialRampToValueAtTime(0.3 * lvl, t + 0.006);
    G.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  one.whitenoise.next(t, g, A.ch.whitenoise.in);
}

// Sidechain: não toca nada; abaixa as melodias e os efeitos de fundo e solta devagar, o "bombear" do house.
// Forte abaixa quase tudo; fraco ('o') abaixa pela metade.
function sidechain(t, s, lvl = 1) {
  const G = A.ch.sidechain.duck.gain, low = lvl === SOFT ? 0.55 : 0.12;
  G.setTargetAtTime(low, t, 0.004);
  G.setTargetAtTime(1, t + 0.035, stepDur() * 0.9);
}
const unduck = (t = A.ctx?.currentTime) => {
  if (!A.ctx) return;
  const G = A.ch.sidechain.duck.gain;
  G.cancelScheduledValues(t);
  G.setTargetAtTime(1, t, 0.02);
};
on('play', playing => { if (!playing) unduck(); });
on('style', () => unduck());

export const PERC_RELEASE = { crackle: one.crackle.reset, riser: one.riser.reset, snareroll: one.snareroll.reset, whitenoise: one.whitenoise.reset };
export const PERC = { rim, tom, ride, crash, shaker, conga, clave, pand, agogo, cuica, scratch, vox, crackle, riser, snareroll, whitenoise, sidechain };
