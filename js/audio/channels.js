// Um canal por instrumento: voz -> [drive] -> grave (low shelf) -> [EQ: passa-altas, passa-baixas] -> [saturação] -> [bitcrusher] -> [compressor]
// -> [sidechain] -> [convolução] -> [reverb] -> [delay] -> volume do Mixer -> pan -> master. O que está entre colchetes só entra quando está ligado.
// Melodias e efeitos de fundo passam antes pelo "duck", o ganho que o Sidechain abaixa a cada batida.
// O grave vem depois da saturação, senão ela achataria o aumento. Depois do volume, uma parte de cada canal
// vai para o reverb (o `send`): bumbo e baixos quase nada, senão o grave embola e o reverb soa sujo.
import { A } from './context.js';
import { on, gainOf, panOf, song, eqOf, EQ_HP, EQ_LP, compOf, scOf, satOf, crushOf, dlyOf, convOf, rvbOf, toneOf, usesSyn } from '../state.js';
import { dlyUnit, dlyParams, convUnit, convParams, rvbUnit, rvbParams } from './space.js';
import { satUnit, satParams } from './saturator.js';
import { crushUnit, crushParams, crusherReady } from './crusher.js';
import { ROWS, rowOf } from '../data/rows.js';

const tanhCurve = new Float32Array(1024);
for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; tanhCurve[i] = Math.tanh(3 * x) / Math.tanh(3); }

// Saturação (tanh) para bumbo e 808: cria harmônicos que aparecem em caixas pequenas.
function driveInto(ctx, dest) {
  const drive = ctx.createWaveShaper(), out = ctx.createGain();
  drive.curve = tanhCurve;
  out.gain.value = 0.75;
  drive.connect(out).connect(dest);
  return drive;
}

// Quanto de cada instrumento vai para o reverb (1 = tudo; quem não está aqui manda tudo).
const SEND = {
  kick: 0, bass: 0, sidechain: 0, rbass: 0.08, rollbass: 0.15, synthbass: 0.2, housebass: 0.1, tekkbass: 0, upright: 0.25,
  ch: 0.45, oh: 0.6, ...Object.fromEntries(ROWS.filter(r => r.smp).map(r => [r.k, 0.5])), shaker: 0.5, ride: 0.6, crackle: 0.2, whitenoise: 0.6, tom: 0.7,
};

// Devolve { instrumento: { in, drive, low, vol, vel } }. `in` = entrada limpa; `drive` = entrada com saturação.
// `vel` são os ganhos de entrada que a força (velocity) de cada nota do piano roll ajusta.
// O canal do Sidechain guarda o `duck` (ele mesmo não faz som).
// Os instrumentos de pacote (rows.js, PACK_ROWS) não entram aqui: o canal de cada um nasce na primeira vez que ele
// toca (chan), no mesmo contexto. Um pacote de 500 sons não cria 500 canais à toa.
export function buildChannels(ctx, dest, send) {
  velSent = {};
  const duck = ctx.createGain();
  duck.connect(dest);
  const make = r => {
    const low = ctx.createBiquadFilter(), vol = ctx.createGain(), pan = ctx.createStereoPanner();
    low.type = 'lowshelf';
    low.frequency.value = r.low;
    vol.gain.value = gainOf(r.k);
    pan.pan.value = panOf(r.k);
    low.connect(vol).connect(pan).connect(r.g === 'mel' || r.pump ? duck : dest);
    const amt = r.send ?? SEND[r.k] ?? 1;
    if (send && amt) { const s = ctx.createGain(); s.gain.value = amt; pan.connect(s).connect(send); } // o reverb segue o pan
    if (r.mel !== 'nota') return { in: low, low, vol, pan, drive: r.drive ? driveInto(ctx, low) : low, eqShape: '' };
    const vin = ctx.createGain(), vdrive = ctx.createGain(); // a força entra antes da saturação, como tocar mais forte
    vin.connect(low);
    vdrive.connect(r.drive ? driveInto(ctx, low) : low);
    return { in: vin, low, vol, pan, drive: vdrive, vel: [vin.gain, vdrive.gain], eqShape: '' };
  };
  const ch = Object.fromEntries(ROWS.map(r => [r.k, make(r)]));
  ch.sidechain.duck = duck;
  ROWS.forEach(r => wireChain(ctx, ch[r.k], r.k));
  Object.defineProperty(ch, 'make', { value: k => { const c = make(rowOf(k)); wireChain(ctx, c, k); return c; } }); // fora do Object.keys
  return ch;
}
// O canal do instrumento (criado agora, se é de pacote e ainda não tocou neste contexto).
export function chan(k) {
  if (!A.ch) return null;
  return A.ch[k] || (rowOf(k) ? (A.ch[k] = A.ch.make(k)) : null);
}

// Volume e mudo do Mixer (cada estilo guarda os seus).
function applyMix(k) {
  if (!A.ch) return;
  (k ? [k] : Object.keys(A.ch)).forEach(x => A.ch[x]?.vol.gain.setTargetAtTime(gainOf(x), A.ctx.currentTime, 0.015));
}
on('mix', applyMix);
on('style', () => applyMix());
// Tirar da mesa um instrumento em solo (ou pôr outro) muda quem toca.
on('pattern', () => { if (Object.keys(song().solo || {}).length) applyMix(); });

// ---- EQ, compressor e sidechain do Mixer. Cada um só entra no caminho quando está ligado: desligados, o canal não
// tem nada a mais para processar. Mexer num ajuste desliza o valor, sem religar nada.
function biquad(ctx, type) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = Math.SQRT1_2; // 12 dB por oitava, sem ressonância
  f.detune.value = 0;       // não herda a afinação de nenhuma nota
  return f;
}
const dB = x => 10 ** (x / 20);
// O DynamicsCompressor do navegador já sobe o volume sozinho depois de comprimir (a norma manda: 0,6 do quanto
// um sinal no máximo seria abaixado). Aqui isso é desfeito, para o Ganho do Mixer ser o único ajuste de volume
// e o compressor só abaixar o que passa do limiar, como num compressor de estúdio.
const autoMakeup = cp => -0.6 * cp.th * (1 - 1 / cp.ratio);
function setParams(ctx, c, k, smooth) {
  const e = eqOf(k), cp = compOf(k), now = ctx.currentTime, tn = toneOf(k);
  const put = (p, v) => (smooth ? p.setTargetAtTime(v, now, 0.02) : (p.value = v));
  if (c.tone) { put(c.tone.frequency, tn.cut); put(c.tone.Q, Math.max(Math.SQRT1_2, tn.res)); } // cartão Som: ressonância 0 = sem pico
  if (c.eqHp) put(c.eqHp.frequency, e.hp);
  if (c.eqLp) put(c.eqLp.frequency, e.lp);
  if (c.sat) satParams(ctx, c.sat, satOf(k), smooth);
  if (c.crush) crushParams(ctx, c.crush, crushOf(k), smooth);
  if (c.conv) convParams(ctx, c.conv, convOf(k), smooth);
  if (c.rvb) rvbParams(ctx, c.rvb, rvbOf(k), smooth);
  if (c.dly) dlyParams(ctx, c.dly, dlyOf(k), smooth);
  if (c.comp) {
    put(c.comp.threshold, cp.th);
    put(c.comp.ratio, cp.ratio);
    c.comp.attack.value = cp.att;
    c.comp.release.value = cp.rel;
    put(c.make.gain, dB(cp.gain - autoMakeup(cp)));
  }
}
function wireChain(ctx, c, k) {
  const e = eqOf(k), hp = e.hp > EQ_HP[0], lp = e.lp < EQ_LP[1], cp = compOf(k).on, sc = scOf(k).on, st = satOf(k).on, bc = crushOf(k).on && crusherReady(ctx);
  const cv = convOf(k).on, rv = rvbOf(k).on, dl = dlyOf(k).on, tn = toneOf(k), to = tn.on && !usesSyn(k) && (tn.cut < 20000 || tn.res > 0);
  const shape = (to ? 'f' : '') + (hp ? 'h' : '') + (lp ? 'l' : '') + (st ? 't' : '') + (bc ? 'b' : '') + (cp ? 'c' : '') + (sc ? 's' : '') + (cv ? 'v' : '') + (rv ? 'r' : '') + (dl ? 'd' : '');
  if (c.eqShape === shape) return setParams(ctx, c, k, true);
  c.low.disconnect();
  [c.tone, c.eqHp, c.eqLp, c.sat?.out, c.crush, c.comp, c.make, c.sc, c.conv?.out, c.rvb?.out, c.dly?.out].forEach(n => n?.disconnect());
  let node = c.low;
  const add = n => { node.connect(n); node = n; };
  if (to) add((c.tone ||= biquad(ctx, 'lowpass')));
  if (hp) add((c.eqHp ||= biquad(ctx, 'highpass')));
  if (lp) add((c.eqLp ||= biquad(ctx, 'lowpass')));
  if (st) { c.sat ||= satUnit(ctx); node.connect(c.sat.in); node = c.sat.out; }
  if (bc) add((c.crush ||= crushUnit(ctx)));
  if (cp) {
    if (!c.comp) { c.comp = ctx.createDynamicsCompressor(); c.comp.knee.value = 6; c.make = ctx.createGain(); }
    add(c.comp); add(c.make);
  }
  if (sc) add((c.sc ||= ctx.createGain()));
  if (cv) { c.conv ||= convUnit(ctx); node.connect(c.conv.in); node = c.conv.out; }
  if (rv) { c.rvb ||= rvbUnit(ctx); node.connect(c.rvb.in); node = c.rvb.out; }
  if (dl) { c.dly ||= dlyUnit(ctx); node.connect(c.dly.in); node = c.dly.out; }
  node.connect(c.vol);
  c.eqShape = shape;
  setParams(ctx, c, k, false);
}
on('eq', k => { if (A.ch?.[k]) wireChain(A.ctx, A.ch[k], k); });
on('dyn', k => { if (A.ch?.[k]) wireChain(A.ctx, A.ch[k], k); });
on('sat', k => { if (k === 'master') wireMaster(); else if (A.ch?.[k]) wireChain(A.ctx, A.ch[k], k); });
on('space', k => { if (A.ch?.[k]) wireChain(A.ctx, A.ch[k], k); });
on('tone', k => { if (A.ch?.[k]) wireChain(A.ctx, A.ch[k], k); });
on('hand', k => { if (A.ch?.[k]) wireChain(A.ctx, A.ch[k], k); }); // montado à mão: o filtro do cartão Som sai do caminho
// O eco de cada canal segue o andamento e o modo de velocidade (nightcore, slowed...).
const retime = () => { if (A.ch) Object.keys(A.ch).forEach(k => { const c = A.ch[k]; if (c.dly && dlyOf(k).on) dlyParams(A.ctx, c.dly, dlyOf(k), true); }); };
on('tempo', retime);
on('fx', retime);
export function rewireAll() {
  if (A.ch) Object.keys(A.ch).forEach(k => wireChain(A.ctx, A.ch[k], k));
  wireMaster();
}
on('style', rewireAll);

// Saturação e bitcrusher do master: entram depois do filtro geral e antes do compressor e do limitador finais.
export function wireMaster() {
  if (!A.mcomp) return;
  const s = satOf('master'), b = crushOf('master'), ctx = A.ctx, bc = b.on && crusherReady(ctx);
  const shape = (s.on ? 't' : '') + (bc ? 'b' : ''), rewire = shape !== A.mShape;
  if (rewire) {
    A.filt.disconnect();
    A.msat?.out.disconnect();
    A.mcrush?.disconnect();
    let node = A.filt;
    if (s.on) { A.msat ||= satUnit(ctx); node.connect(A.msat.in); node = A.msat.out; }
    if (bc) { A.mcrush ||= crushUnit(ctx); node.connect(A.mcrush); node = A.mcrush; }
    node.connect(A.mcomp);
    A.mShape = shape;
  }
  if (s.on) satParams(ctx, A.msat, s, !rewire); // logo depois de religar, o valor entra direto
  if (bc) crushParams(ctx, A.mcrush, b, !rewire);
}

// Quanto o compressor do canal está abaixando agora (dB, 0 ou negativo); null sem compressor.
export const compReduction = k => (A.ch?.[k]?.comp && compOf(k).on ? A.ch[k].comp.reduction : null);

// Sidechain: o sequenciador avisa cada batida (instrumento, hora, força). Os canais que usam aquele instrumento
// como gatilho abaixam na hora exata da batida e voltam devagar. Como as batidas chegam em ordem de tempo, cada
// uma só acrescenta eventos depois das anteriores. src = 'lfo' é o modo "No tempo": o sequenciador manda um pulso
// em cada tempo (a cada 4 passos), sem depender de instrumento nenhum.
export function duckFrom(src, t, v = 1) {
  if (!A.ch) return;
  const so = song();
  so.mesa.forEach(k => {
    if (k === src || !so.sc?.[k]?.on || so.sc[k].src !== src) return;
    const c = A.ch[k];
    if (!c?.sc) return;
    const s = so.sc[k], floor = 1 - s.depth * Math.min(1, v);
    c.sc.gain.setTargetAtTime(floor, t, 0.004);                  // abaixa em ~10 ms
    c.sc.gain.setTargetAtTime(1, t + 0.03, Math.max(0.01, s.rel / 4)); // volta em `rel` segundos
  });
}

function applyPan(k) {
  if (!A.ch) return;
  (k ? [k] : Object.keys(A.ch)).forEach(x => A.ch[x]?.pan.pan.setTargetAtTime(panOf(x), A.ctx.currentTime, 0.015));
}
on('pan', applyPan);
on('style', () => applyPan());

// ---- medidores (VU): um analisador por canal, ligado só enquanto o Mixer mostra aquele canal. Fora disso o
// canal não tem analisador nenhum, então não custa nada.
const meters = new Map(); // k -> { an, buf }
const FFT = 512;
function attach(node) {
  const an = A.ctx.createAnalyser();
  an.fftSize = FFT;
  an.smoothingTimeConstant = 0;
  node.connect(an);
  return { an, buf: new Float32Array(FFT), node };
}
export function meterOn(k) {
  if (!A.ctx || meters.has(k)) return;
  const node = k === 'master' ? A.out : chan(k)?.pan;
  if (node) meters.set(k, attach(node));
}
export function meterOff(k) {
  const m = meters.get(k);
  if (!m) return;
  try { m.node.disconnect(m.an); } catch { /* já desligado */ }
  meters.delete(k);
}
// Pico do último pedaço de áudio (0 a 1+). null se o canal não tem medidor.
export function meterPeak(k) {
  const m = meters.get(k);
  if (!m) return null;
  m.an.getFloatTimeDomainData(m.buf);
  let p = 0;
  for (let i = 0; i < FFT; i++) { const v = Math.abs(m.buf[i]); if (v > p) p = v; }
  return p;
}

// Grave por período: o sequenciador chama isto a cada passo. O filtro começa a mudar um instante antes
// da nota, para o ataque já sair com o grave novo, e devagar o bastante para não estalar.
let sent = {}; // último valor enviado a cada canal
const LEAD = 0.014;
export function lowTo(k, db, t) {
  if (sent[k] === db) return;
  sent[k] = db;
  chan(k).low.gain.setTargetAtTime(db, Math.max(A.ctx.currentTime, t - LEAD), 0.005);
}

// Força da nota (0,05 a 1): o volume segue o quadrado, como na velocity MIDI (50% ≈ −12 dB). Só muda o ganho
// quando a força muda, um instante antes da nota, para não estalar a cauda da anterior.
let velSent = {};
export function velTo(k, v, t) {
  const p = A.ch[k]?.vel;
  const was = velSent[k] ?? 1; // as notas são agendadas à frente: parte da força anterior, não do valor de agora
  if (!p || was === v) return;
  velSent[k] = v;
  const at = Math.max(A.ctx.currentTime, t - 0.004);
  p.forEach(g => { g.setValueAtTime(was * was, at); g.linearRampToValueAtTime(v * v, at + 0.003); });
}
on('style', () => (velSent = {}));
// Depois de exportar: os ganhos de força dos canais de verdade voltam a 1, junto com a memória de quanto foi mandado.
export function resetVel() {
  velSent = {};
  if (A.ch) Object.values(A.ch).forEach(c => c.vel?.forEach(g => { g.cancelScheduledValues(0); g.value = 1; }));
}

const forget = k => { if (k) delete sent[k]; else sent = {}; };
on('low', forget);
on('style', () => forget());
