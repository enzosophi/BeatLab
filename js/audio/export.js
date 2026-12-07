// Exportar a música: monta a mesma cadeia de áudio num contexto offline (canais, EQ, compressor, saturação,
// bitcrusher, reverb, delay, filtro de DJ e o master com limitador), toca a música do começo nele e devolve o
// áudio pronto. O som de verdade fica parado enquanto isso (alguns segundos).
// O que entra: no modo arranjo, o arranjo inteiro; senão, a parte aberta repetida `loops` vezes (a intro uma vez).
// No fim, uma cauda para o reverb e os ecos terminarem. O loop gravado e o microfone não entram.
import { A, initAudio, buildGraph } from './context.js';
import { state, style, song, songMode, arrOf, blockSteps, introOf, steps, stepDur, emit } from '../state.js';
import { renderSteps, isPlaying, stop } from './sequencer.js';
import { loadCrusher } from './crusher.js';
import { adoptFx } from './fx.js';
import { adoptPerf } from './perf.js';
import { resetVel } from './channels.js';
import { warmPacks } from './packrows.js';

export function plan(loops = 4) {
  const total = songMode() ? arrOf().reduce((n, b) => n + blockSteps(b), 0) : introOf() + loops * (steps() - introOf());
  const f = state.fx, tail = f.reverb ? (f.hall ? 5 : 3) : f.delay ? 2.5 : 1.2;
  return { total, music: total * stepDur(), tail, secs: total * stepDur() + 0.05 + tail };
}

let busy = false;
export const exporting = () => busy;

export async function renderSong(loops = 4, onProgress) {
  if (busy) throw new Error('já está exportando');
  busy = true;
  initAudio();
  if (isPlaying()) stop();
  const live = { ...A }, { total, secs } = plan(loops), sr = A.ctx.sampleRate;
  try {
    await warmPacks(song().mesa); // os sons dos pacotes precisam estar abertos antes de tocar offline
    const c = new OfflineAudioContext(2, Math.ceil(secs * sr), sr);
    await loadCrusher(c);
    A.rendering = true;
    buildGraph(c, c.destination);
    emit('low'); // o grave de cada canal é mandado de novo (os filtros novos começam do zero)
    return await renderSteps(c, total, onProgress);
  } finally {
    Object.assign(A, live, { rendering: false });
    adoptFx(live.fx);
    adoptPerf(live.perf);
    emit('low');
    resetVel();
    busy = false;
  }
}

// Nome do arquivo: estilo, andamento e data, sem acentos nem espaços.
export function fileName(ext) {
  const name = style().nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const d = new Date(), day = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `beatlab-${name}-${state.bpm}bpm-${day}.${ext}`;
}
