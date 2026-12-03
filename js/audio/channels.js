// Um canal por instrumento: voz -> [saturação] -> grave (low shelf) -> volume do Mixer -> pan -> master.
// Melodias e efeitos de fundo passam antes pelo "duck", o ganho que o Sidechain abaixa a cada batida.
// O grave vem depois da saturação, senão ela achataria o aumento. Depois do volume, uma parte de cada canal
// vai para o reverb (o `send`): bumbo e baixos quase nada, senão o grave embola e o reverb soa sujo.
import { A } from './context.js';
import { on, gainOf, panOf, song } from '../state.js';
import { ROWS } from '../data/rows.js';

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
  kick: 0, bass: 0, sidechain: 0, rbass: 0.08, rollbass: 0.15, synthbass: 0.2, upright: 0.25,
  ch: 0.45, oh: 0.6, smp1: 0.5, smp2: 0.5, smp3: 0.5, smp4: 0.5, shaker: 0.5, ride: 0.6, crackle: 0.2, whitenoise: 0.6, tom: 0.7,
};

// Devolve { instrumento: { in, drive, low, vol, vel } }. `in` = entrada limpa; `drive` = entrada com saturação.
// `vel` são os ganhos de entrada que a força (velocity) de cada nota do piano roll ajusta.
// O canal do Sidechain guarda o `duck` (ele mesmo não faz som).
export function buildChannels(ctx, dest, send) {
  velSent = {};
  const duck = ctx.createGain();
  duck.connect(dest);
  const ch = Object.fromEntries(ROWS.map(r => {
    const low = ctx.createBiquadFilter(), vol = ctx.createGain(), pan = ctx.createStereoPanner();
    low.type = 'lowshelf';
    low.frequency.value = r.low;
    vol.gain.value = gainOf(r.k);
    pan.pan.value = panOf(r.k);
    low.connect(vol).connect(pan).connect(r.g === 'mel' || r.pump ? duck : dest);
    const amt = SEND[r.k] ?? 1;
    if (send && amt) { const s = ctx.createGain(); s.gain.value = amt; pan.connect(s).connect(send); } // o reverb segue o pan
    if (r.mel !== 'nota') return [r.k, { in: low, low, vol, pan, drive: r.drive ? driveInto(ctx, low) : low }];
    const vin = ctx.createGain(), vdrive = ctx.createGain(); // a força entra antes da saturação, como tocar mais forte
    vin.connect(low);
    vdrive.connect(r.drive ? driveInto(ctx, low) : low);
    return [r.k, { in: vin, low, vol, pan, drive: vdrive, vel: [vin.gain, vdrive.gain] }];
  }));
  ch.sidechain.duck = duck;
  return ch;
}

// Volume e mudo do Mixer (cada estilo guarda os seus).
function applyMix(k) {
  if (!A.ch) return;
  (k ? [k] : ROWS.map(r => r.k)).forEach(x => A.ch[x].vol.gain.setTargetAtTime(gainOf(x), A.ctx.currentTime, 0.015));
}
on('mix', applyMix);
on('style', () => applyMix());
// Tirar da mesa um instrumento em solo (ou pôr outro) muda quem toca.
on('pattern', () => { if (Object.keys(song().solo || {}).length) applyMix(); });

function applyPan(k) {
  if (!A.ch) return;
  (k ? [k] : ROWS.map(r => r.k)).forEach(x => A.ch[x].pan.pan.setTargetAtTime(panOf(x), A.ctx.currentTime, 0.015));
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
  meters.set(k, attach(k === 'master' ? A.out : A.ch[k].pan));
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
  A.ch[k].low.gain.setTargetAtTime(db, Math.max(A.ctx.currentTime, t - LEAD), 0.005);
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

const forget = k => { if (k) delete sent[k]; else sent = {}; };
on('low', forget);
on('style', () => forget());
