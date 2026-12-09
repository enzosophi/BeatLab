// Instrumentos melódicos sintetizados (o 808 baixo fica em voices.js e o piano elétrico em keys.js).
// Notas recebem (t, s, semitons); acordes recebem (t, s, qual acorde do estilo).
import { A } from './context.js';
import { on, stepDur } from '../state.js';
import { midiOf } from '../data/rows.js';
import { chordsOf } from '../data/chords.js';
import { env, noise, osc, filter, gain, hz, mono, sustain } from './synth.js';

const one = { supersaw: mono(0.02), synthbass: mono(0.012), rbass: mono(0.006), eguitar: mono(0.025), upright: mono(0.02), organ: mono(0.015), pad: mono(0.12), synthpad: mono(0.2), flute: mono(0.03), lead: mono(0.015) };

// Contrabaixo acústico: corda dedilhada que perde brilho rápido, com o baque do dedo no começo.
function upright(t, s, semis) {
  const f = hz(midiOf('upright', s, semis)), g = gain(), lp = filter('lowpass', 1500, 0.8);
  lp.frequency.setValueAtTime(1500, t);
  lp.frequency.exponentialRampToValueAtTime(260, t + 0.25);
  osc('triangle', f, t, 1.1, lp);
  const oct = gain();
  oct.gain.value = 0.35;
  osc('sawtooth', f, t, 1.1, oct);
  oct.connect(lp).connect(g);
  env(g, t, 0.55, 0.95, 0.006);
  one.upright.next(t, g, A.ch.upright.in);
  const k = gain();
  noise(t, 0.05).connect(filter('lowpass', 700)).connect(k).connect(A.ch.upright.in);
  env(k, t, 0.2, 0.03, 0.001);
}

// Órgão: senoides nas alturas das barras do instrumento (fundamental, oitava, quinta, oitava).
function organ(t, s, i, len) {
  const c = chordsOf(s), g = gain(), dur = len || 0.34;
  c[i % c.length].m.forEach(m => [[1, 0.5], [2, 0.3], [3, 0.2], [4, 0.12]].forEach(([r, a]) => {
    const h = gain();
    h.gain.value = a * 0.16;
    osc('sine', hz(m) * r, t, dur + 0.2, h);
    h.connect(g);
  }));
  if (len) sustain(g.gain, t, 1, 0.75, len);
  else {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1, t + 0.006);
    g.gain.setValueAtTime(1, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  one.organ.next(t, g, A.ch.organ.in);
}

// Cordas: duas serras desafinadas por nota, filtradas, entrando devagar.
function pad(t, s, i, len) {
  const c = chordsOf(s), g = gain(), lp = filter('lowpass', 1300, 0.5), dur = len ? len + 0.4 : 2.2;
  c[i % c.length].m.forEach(m => [-7, 7].forEach(d => { osc('sawtooth', hz(m), t, dur + 0.1, lp).detune.value += d; }));
  lp.connect(g);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.045, t + 0.22);
  g.gain.setValueAtTime(0.045, t + Math.max(0.22, len || 1.3));
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  one.pad.next(t, g, A.ch.pad.in);
}

// Synth pad: três serras desafinadas por nota e uma quadrada uma oitava abaixo, num filtro que respira devagar.
// Mais largo e mais brilhante que as Cordas; com o Sidechain, faz o "bombear" do house e do eletro-pop.
function synthpad(t, s, i, len) {
  const c = chordsOf(s), g = gain(), lp = filter('lowpass', 2000, 0.9), dur = len ? len + 0.6 : 2.6, sub = gain();
  c[i % c.length].m.forEach((m, k) => {
    [-14, 0, 14].forEach(d => { osc('sawtooth', hz(m), t, dur + 0.1, lp).detune.value += d; });
    if (!k) osc('square', hz(m) / 2, t, dur + 0.1, sub); // só a nota de baixo ganha o reforço grave
  });
  sub.gain.value = 0.5;
  sub.connect(lp);
  const lfo = gain();
  lfo.gain.value = 700;
  osc('sine', 0.25, t, dur + 0.1, lfo);
  lfo.connect(lp.frequency);
  lp.frequency.setValueAtTime(900, t);
  lp.frequency.linearRampToValueAtTime(2200, t + 0.5);
  lp.connect(g);
  const G = g.gain, peak = 0.034, end = Math.max(0.5, len || 1.8);
  G.setValueAtTime(0.0001, t);
  G.linearRampToValueAtTime(peak, t + 0.35);
  G.setValueAtTime(peak, t + end);
  G.linearRampToValueAtTime(0.0001, t + dur);
  one.synthpad.next(t, g, A.ch.synthpad.in);
}

// Violão: corda de Karplus-Strong (um estalo de ruído girando num laço que vai perdendo brilho).
// `secs` = duração do som guardado; `keep` = quanto a corda guarda a cada volta (mais perto de 1, soa mais tempo).
const strings = {};
export function pluck(midi, secs = 1.6, keep = 0.996) {
  return (strings[`${midi}|${secs}|${keep}|${A.ctx.sampleRate}`] ||= (() => {
    const sr = A.ctx.sampleRate, n = Math.round(sr * secs), buf = A.ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
    const period = sr / hz(midi) - 0.5, len = Math.floor(period), frac = period - len, ring = new Float32Array(len + 1);
    let soft = 0;
    for (let i = 0; i <= len; i++) { soft += 0.45 * (Math.random() * 2 - 1 - soft); ring[i] = soft; }
    let mean = ring.reduce((a, b) => a + b, 0) / ring.length, p = 0, prev = 0, peak = 0;
    for (let i = 0; i <= len; i++) ring[i] -= mean;
    for (let i = 0; i < n; i++) {
      // Atraso fracionário: sem ele a corda desafinaria nas notas agudas.
      const a = ring[p], b = ring[(p + 1) % (len + 1)], x = b + (a - b) * frac;
      d[i] = x;
      peak = Math.max(peak, Math.abs(x));
      ring[p] = keep * 0.5 * (x + prev);
      prev = x;
      p = (p + 1) % (len + 1);
    }
    for (let i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / (sr * 0.2)) / (peak || 1);
    return buf;
  })());
}
function guitar(t, s, semis) {
  const n = A.ctx.createBufferSource(), g = gain();
  n.buffer = pluck(midiOf('guitar', s, semis));
  g.gain.value = 0.34;
  n.connect(filter('lowpass', 5200, 0.5)).connect(g).connect(A.ch.guitar.in);
  n.start(t);
}

// Guitarra: power chord (nota, quinta e oitava) de cordas Karplus-Strong, com distorção e o filtro da caixa
// do amplificador. Uma nota abafa a anterior, como a mão na corda.
const fuzz = (() => {
  const c = new Float32Array(2048);
  for (let i = 0; i < 2048; i++) { const x = i / 1023.5 - 1; c[i] = Math.tanh(6 * x) / Math.tanh(6); }
  return c;
})();
function eguitar(t, s, semis) {
  const midi = midiOf('eguitar', s, semis), g = gain(), pre = gain(), drive = A.ctx.createWaveShaper();
  drive.curve = fuzz;
  const mid = filter('peaking', 1100, 1);
  mid.gain.value = 4; // o "meio" que faz a guitarra aparecer na mistura
  drive.oversample = '2x';
  pre.gain.value = 2.2;
  [[0, 1], [7, 0.8], [12, 0.6]].forEach(([d, a], k) => {
    const n = A.ctx.createBufferSource(), v = gain();
    n.buffer = pluck(midi + d);
    v.gain.value = a;
    n.connect(v).connect(pre);
    n.start(t + k * 0.006); // a palheta passa pelas cordas
  });
  pre.connect(filter('highpass', 90, 0.7)).connect(drive).connect(filter('lowpass', 3400, 0.9)).connect(mid).connect(g);
  g.gain.setValueAtTime(0.13, t);
  g.gain.setTargetAtTime(0.0001, t + 1.2, 0.12);
  one.eguitar.next(t, g, A.ch.eguitar.in);
}

// Vibrafone: FM suave com tremolo.
function vibes(t, s, semis) {
  const f = hz(midiOf('vibes', s, semis)), dur = 1.5, g = gain(), trem = gain(), car = osc('sine', f, t, dur + 0.1, g), m = gain(), d = gain();
  m.gain.setValueAtTime(f * 1.2, t);
  m.gain.exponentialRampToValueAtTime(f * 0.02, t + 0.35);
  osc('sine', f * 4, t, dur + 0.1, m);
  m.connect(car.frequency);
  d.gain.value = 0.22;
  trem.gain.value = 0.78;
  osc('sine', 5.2, t, dur + 0.1, d);
  d.connect(trem.gain);
  g.connect(trem).connect(A.ch.vibes.in);
  env(g, t, 0.3, dur, 0.003);
}

// Flauta: senoide com um pouco da oitava, vibrato que entra aos poucos e sopro.
function flute(t, s, semis, len) {
  const f = hz(midiOf('flute', s, semis)), dur = len ? len + 0.1 : 0.75, g = gain(), vib = gain(), o = osc('sine', f, t, dur + 0.1, g), h = gain();
  h.gain.value = 0.18;
  const o2 = osc('sine', f * 2, t, dur + 0.1, h);
  h.connect(g);
  vib.gain.setValueAtTime(0, t);
  vib.gain.linearRampToValueAtTime(f * 0.008, t + 0.4);
  osc('sine', 5, t, dur + 0.1, vib);
  vib.connect(o.frequency);
  vib.connect(o2.frequency);
  const air = gain();
  air.gain.value = 0.12;
  noise(t, dur).connect(filter('bandpass', f * 2, 1.5)).connect(air).connect(g);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.26, t + 0.05);
  g.gain.setValueAtTime(0.26, t + Math.max(0.05, len || dur * 0.5));
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  one.flute.next(t, g, A.ch.flute.in);
}

// Synth lead: serra e quadrada com o filtro fechando.
function lead(t, s, semis, len) {
  const f = hz(midiOf('lead', s, semis)), dur = len ? len + 0.1 : 0.42, g = gain(), lp = filter('lowpass', 3200, 5);
  lp.frequency.setValueAtTime(3400, t);
  lp.frequency.exponentialRampToValueAtTime(700, t + 0.3);
  osc('sawtooth', f, t, dur + 0.1, lp).detune.value -= 6; // += e -=: a afinação do instrumento já está no detune
  osc('square', f, t, dur + 0.1, lp).detune.value += 6;
  lp.connect(g);
  if (len) sustain(g.gain, t, 0.16, 0.11, len); else env(g, t, 0.16, dur, 0.006);
  one.lead.next(t, g, A.ch.lead.in);
}

// Supersaw: sete serras desafinadas em leque, o lead largo do hardstyle e do trance.
const SPREAD = [-26, -17, -8, 0, 8, 17, 26];
function supersaw(t, s, semis, len) {
  const f = hz(midiOf('supersaw', s, semis)), dur = len ? len + 0.15 : 0.5, g = gain(), lp = filter('lowpass', 5200, 0.7);
  SPREAD.forEach(d => { osc('sawtooth', f, t, dur + 0.1, lp).detune.value += d; });
  const sub = gain();
  sub.gain.value = 0.35;
  osc('sine', f / 2, t, dur + 0.1, sub);
  sub.connect(lp);
  lp.connect(g);
  if (len) sustain(g.gain, t, 0.075, 0.06, len, 0.008, 0.12); else env(g, t, 0.075, dur, 0.008);
  one.supersaw.next(t, g, A.ch.supersaw.in);
}

// Synth baixo: serra e quadrada num filtro ressonante que fecha rápido, o baixo pulsante do synthwave.
function synthbass(t, s, semis, len) {
  const f = hz(midiOf('synthbass', s, semis)), dur = len ? len + 0.05 : 0.22, g = gain(), lp = filter('lowpass', 1800, 4);
  lp.frequency.setValueAtTime(2400, t);
  lp.frequency.exponentialRampToValueAtTime(320, t + Math.min(0.18, dur));
  osc('sawtooth', f, t, dur + 0.1, lp);
  osc('square', f, t, dur + 0.1, lp).detune.value -= 7;
  lp.connect(g);
  if (len) sustain(g.gain, t, 0.24, 0.17, len, 0.003, 0.05); else env(g, t, 0.24, dur, 0.003);
  one.synthbass.next(t, g, A.ch.synthbass.in);
}

// Baixo reverso: o volume CRESCE até a próxima batida e corta seco nela (o "reverse bass" do hardstyle
// e do jumpstyle, entre um bumbo e outro). Serra e senoide distorcidas pela saturação do canal.
function rbass(t, s, semis, len) {
  const f = hz(midiOf('rbass', s, semis)), dur = len || stepDur() * 2, g = gain(), lp = filter('lowpass', 900, 1.2);
  osc('sawtooth', f, t, dur + 0.05, lp);
  osc('sine', f, t, dur + 0.05, g);
  lp.connect(g);
  g.gain.setValueAtTime(0.02, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + dur * 0.92);
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  one.rbass.next(t, g, A.ch.rbass.drive);
}

// Pluck: duas serras e uma quadrada uma oitava abaixo, num filtro que fecha muito rápido: o "plim" curto do
// house, do future bass e do trap melódico. Sem sustentação: some sozinho.
function plucksyn(t, s, semis) {
  const f = hz(midiOf('pluck', s, semis)), dur = 0.42, g = gain(), lp = filter('lowpass', 6000, 3), sq = gain();
  lp.frequency.setValueAtTime(Math.min(9000, f * 14), t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(180, f * 1.1), t + 0.16);
  osc('sawtooth', f, t, dur + 0.05, lp).detune.value -= 9;
  osc('sawtooth', f, t, dur + 0.05, lp).detune.value += 9;
  sq.gain.value = 0.45;
  osc('square', f / 2, t, dur + 0.05, sq);
  sq.connect(lp);
  lp.connect(g).connect(A.ch.pluck.in);
  env(g, t, 0.2, dur, 0.002);
}

// Vocal chop: uma voz sintética picotada. Uma serra passa por três filtros nas formantes de uma vogal (a, é, i, ó, u),
// e cada nota da escala cai numa vogal, como os pedaços de voz cortados do house e do future bass. A nota entra
// um pouco acima e escorrega para o tom, e corta seco no fim, como um sample picado.
const VOWELS = [[800, 1150, 2900], [400, 1600, 2700], [350, 2000, 2800], [450, 800, 2830], [325, 700, 2700]];
function vocalchop(t, s, semis, len) {
  const f = hz(midiOf('vocalchop', s, semis)), dur = len ? len + 0.03 : 0.2, g = gain(), src = gain(), v = VOWELS[((Math.round(semis) % 5) + 5) % 5];
  const o = osc('sawtooth', f, t, dur + 0.05, src), vib = gain();
  o.frequency.setValueAtTime(f * 1.06, t);
  o.frequency.exponentialRampToValueAtTime(f, t + 0.045);
  vib.gain.value = f * 0.006;
  osc('sine', 5.5, t, dur + 0.05, vib);
  vib.connect(o.frequency);
  const air = gain();
  air.gain.value = 0.05;
  noise(t, dur).connect(air).connect(src);
  v.forEach((fr, i) => {
    const bp = filter('bandpass', fr, 9), lv = gain();
    lv.gain.value = [1, 0.55, 0.28][i];
    src.connect(bp).connect(lv).connect(g);
  });
  g.connect(A.ch.vocalchop.in);
  if (len) sustain(g.gain, t, 1.9, 1.6, len, 0.004, 0.025); else env(g, t, 1.9, dur, 0.004);
}

// Bell synth: sino de FM, com o modulador em 3,5 vezes a nota (parciais fora da série harmônica, como metal)
// e um segundo parcial em 2,76. O brilho do ataque cai logo e o corpo soa longo.
function bellsyn(t, s, semis) {
  const f = hz(midiOf('bellsyn', s, semis)), dur = 2.4, g = gain(), car = osc('sine', f, t, dur + 0.1, g), m = gain(), h = gain();
  m.gain.setValueAtTime(f * 2.4, t);
  m.gain.exponentialRampToValueAtTime(f * 0.15, t + 1.1);
  osc('sine', f * 3.5, t, dur + 0.1, m);
  m.connect(car.frequency);
  h.gain.setValueAtTime(0.3, t);
  h.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
  osc('sine', f * 2.76, t, dur + 0.1, h);
  h.connect(g);
  g.connect(A.ch.bellsyn.in);
  env(g, t, 0.2, dur, 0.002);
}

// ---- Timbres (js/data/timbres.js): o mesmo instrumento com outro som, escolhido no canal do Mixer. Usam o mesmo
// "um por vez" do instrumento original, então a nota seguinte corta a anterior do mesmo jeito.

// Chorus de dois atrasos que oscilam devagar, como o dos teclados Juno: alarga e faz o som "nadar".
function chorus(t, dur, into) {
  const inp = gain(), out = gain(), dry = gain();
  dry.gain.value = 0.7;
  inp.connect(dry).connect(out);
  [[0.0072, 0.51], [0.0111, 0.83]].forEach(([base, rate]) => {
    const d = A.ctx.createDelay(0.05), lfo = gain(), w = gain();
    d.delayTime.value = base;
    lfo.gain.value = 0.0024;
    osc('sine', rate, t, dur + 0.2, lfo);
    lfo.connect(d.delayTime);
    w.gain.value = 0.45;
    inp.connect(d).connect(w).connect(out);
  });
  into.connect(inp);
  return out;
}

// Organ bass (estilo M1): o baixo de órgão do house dos anos 90. Senoides nas barras do órgão, a "percussão"
// do terceiro harmônico que some logo e o clique da tecla, num filtro que tira o brilho.
function m1bass(t, s, semis, len) {
  const f = hz(midiOf('synthbass', s, semis)), dur = len ? len + 0.05 : 0.32, g = gain(), lp = filter('lowpass', 1500, 0.7);
  [[1, 0.6], [2, 0.34], [3, 0.1], [4, 0.07]].forEach(([r, a]) => {
    const h = gain();
    h.gain.value = a;
    osc('sine', f * r, t, dur + 0.1, h);
    h.connect(lp);
  });
  const pc = gain();
  osc('sine', f * 3, t, 0.2, pc);
  env(pc, t, 0.3, 0.09, 0.002);
  pc.connect(lp);
  const ck = gain();
  noise(t, 0.02).connect(filter('bandpass', 2600, 1)).connect(ck).connect(lp);
  env(ck, t, 0.12, 0.012, 0.0005);
  lp.connect(g);
  if (len) sustain(g.gain, t, 0.55, 0.34, len, 0.003, 0.04); else env(g, t, 0.55, dur, 0.003);
  one.synthbass.next(t, g, A.ch.synthbass.in);
}

// Pad Juno: serra e quadrada por nota, uma quadrada uma oitava abaixo na nota de baixo (o sub-oscilador), filtro
// que abre devagar e o chorus por cima.
function junopad(t, s, i, len) {
  const c = chordsOf(s), g = gain(), lp = filter('lowpass', 2400, 2), dur = len ? len + 0.7 : 2.8, sub = gain();
  c[i % c.length].m.forEach((m, k) => {
    osc('sawtooth', hz(m), t, dur + 0.1, lp);
    osc('square', hz(m), t, dur + 0.1, lp).detune.value += 6;
    if (!k) osc('square', hz(m) / 2, t, dur + 0.1, sub);
  });
  sub.gain.value = 0.45;
  sub.connect(lp);
  lp.frequency.setValueAtTime(600, t);
  lp.frequency.linearRampToValueAtTime(2600, t + 0.7);
  lp.connect(g);
  const G = g.gain, peak = 0.03, end = Math.max(0.6, len || 1.8);
  G.setValueAtTime(0.0001, t);
  G.linearRampToValueAtTime(peak, t + 0.3);
  G.setValueAtTime(peak, t + end);
  G.linearRampToValueAtTime(0.0001, t + dur);
  one.synthpad.next(t, chorus(t, dur, g), A.ch.synthpad.in);
}

// Lead Juno: duas quadradas quase iguais (o batimento lembra o PWM) e uma serra, filtro que fecha e chorus.
function junolead(t, s, semis, len) {
  const f = hz(midiOf('lead', s, semis)), dur = len ? len + 0.1 : 0.45, g = gain(), lp = filter('lowpass', 3000, 3);
  lp.frequency.setValueAtTime(3600, t);
  lp.frequency.exponentialRampToValueAtTime(1100, t + 0.35);
  osc('square', f, t, dur + 0.1, lp).detune.value -= 9;
  osc('square', f, t, dur + 0.1, lp).detune.value += 9;
  const sw = gain();
  sw.gain.value = 0.5;
  osc('sawtooth', f, t, dur + 0.1, sw);
  sw.connect(lp);
  lp.connect(g);
  if (len) sustain(g.gain, t, 0.13, 0.095, len); else env(g, t, 0.13, dur, 0.006);
  one.lead.next(t, chorus(t, dur, g), A.ch.lead.in);
}

// Jazz guitar (estilo JV-1080): uma corda só, limpa, com o captador do braço (sem agudo) e o corpo oco da
// guitarra semiacústica. Sem distorção.
function jazzgtr(t, s, semis) {
  const midi = midiOf('eguitar', s, semis), n = A.ctx.createBufferSource(), g = gain(), body = filter('peaking', 220, 1.2);
  body.gain.value = 5;
  n.buffer = pluck(midi, 1.6, 0.9975);
  n.connect(filter('lowpass', 1700, 0.6)).connect(body).connect(g);
  n.start(t);
  const th = gain();
  osc('sine', hz(midi), t, 0.5, th);
  env(th, t, 0.12, 0.35, 0.004);
  th.connect(g);
  g.gain.value = 0.7;
  one.eguitar.next(t, g, A.ch.eguitar.in);
}

export const MEL_TIMBRES = { synthbass: { m1: m1bass }, synthpad: { juno: junopad }, lead: { juno: junolead }, eguitar: { jazz: jazzgtr } };

export const MEL = { upright, organ, pad, synthpad, guitar, eguitar, vibes, flute, lead, supersaw, synthbass, rbass, pluck: plucksyn, vocalchop, bellsyn };
export const MEL_RELEASE = { organ: one.organ.reset, pad: one.pad.reset, synthpad: one.synthpad.reset, flute: one.flute.reset, lead: one.lead.reset, supersaw: one.supersaw.reset, synthbass: one.synthbass.reset };
export const resetMel = () => { if (A.ctx) Object.values(one).forEach(m => m.reset()); };

on('style', () => resetMel());
on('play', playing => { if (!playing) resetMel(); });
