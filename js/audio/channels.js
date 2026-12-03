// Um canal por instrumento: voz -> [saturação] -> grave (low shelf) -> volume do Mixer -> master.
// Melodias e efeitos de fundo passam antes pelo "duck", o ganho que o Sidechain abaixa a cada batida.
// O grave vem depois da saturação, senão ela achataria o aumento. Depois do volume, uma parte de cada canal
// vai para o reverb (o `send`): bumbo e baixos quase nada, senão o grave embola e o reverb soa sujo.
import { A } from './context.js';
import { on, gainOf } from '../state.js';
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
  ch: 0.45, oh: 0.6, shaker: 0.5, ride: 0.6, crackle: 0.2, whitenoise: 0.6, tom: 0.7,
};

// Devolve { instrumento: { in, drive, low, vol } }. `in` = entrada limpa; `drive` = entrada com saturação.
// O canal do Sidechain guarda o `duck` (ele mesmo não faz som).
export function buildChannels(ctx, dest, send) {
  const duck = ctx.createGain();
  duck.connect(dest);
  const ch = Object.fromEntries(ROWS.map(r => {
    const low = ctx.createBiquadFilter(), vol = ctx.createGain();
    low.type = 'lowshelf';
    low.frequency.value = r.low;
    vol.gain.value = gainOf(r.k);
    low.connect(vol).connect(r.g === 'mel' || r.pump ? duck : dest);
    const amt = SEND[r.k] ?? 1;
    if (send && amt) { const s = ctx.createGain(); s.gain.value = amt; vol.connect(s).connect(send); }
    return [r.k, { in: low, low, vol, drive: r.drive ? driveInto(ctx, low) : low }];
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

// Grave por período: o sequenciador chama isto a cada passo. O filtro começa a mudar um instante antes
// da nota, para o ataque já sair com o grave novo, e devagar o bastante para não estalar.
let sent = {}; // último valor enviado a cada canal
const LEAD = 0.014;
export function lowTo(k, db, t) {
  if (sent[k] === db) return;
  sent[k] = db;
  A.ch[k].low.gain.setTargetAtTime(db, Math.max(A.ctx.currentTime, t - LEAD), 0.005);
}

const forget = k => { if (k) delete sent[k]; else sent = {}; };
on('low', forget);
on('style', () => forget());
