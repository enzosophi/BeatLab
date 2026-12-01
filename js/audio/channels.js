// Um canal por instrumento: voz -> [saturação] -> grave (low shelf) -> master.
// O grave vem depois da saturação, senão ela achataria o aumento.
import { A } from './context.js';
import { on } from '../state.js';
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

// Devolve { instrumento: { in, drive, low } }. `in` = entrada limpa; `drive` = entrada com saturação.
export function buildChannels(ctx, dest) {
  return Object.fromEntries(ROWS.map(r => {
    const low = ctx.createBiquadFilter();
    low.type = 'lowshelf';
    low.frequency.value = r.low;
    low.connect(dest);
    return [r.k, { in: low, low, drive: r.drive ? driveInto(ctx, low) : low }];
  }));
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

const forget = k => { if (k) delete sent[k]; else sent = {}; };
on('low', forget);
on('style', () => forget());
