// Instrumentos de pacote (rows.js, PACK_ROWS): cada um toca um arquivo do pacote importado, inteiro, do começo
// do som (o silêncio antes do ataque é pulado) e com o volume acertado pelo pico. A afinação do instrumento vale
// (A.cents), a duração puxada na borda do passo também (A.hold: a cauda repete até o fim da nota, tail.js), e uma
// batida nova corta a anterior do mesmo instrumento, como um pad de sampler (os pratos deixam a cauda soar).
import { A } from './context.js';
import { rowOf } from '../data/rows.js';
import { on, song } from '../state.js';
import { longBuffer, pitchOf } from './tail.js';

// Pico de saída por categoria, perto dos sons sintetizados da mesma família.
const PEAK = { kick: 0.75, snare: 0.6, clap: 0.45, hat: 0.3, cym: 0.3, vox: 0.45 };
const ready = new WeakMap(), decoding = new WeakMap(); // arquivo (Blob) -> { buf, gain, off }
const lastOf = new WeakMap(); // contexto de áudio -> { instrumento: ganho da última batida }

function decode(r) {
  const b = r.blob;
  if (!decoding.has(b)) {
    decoding.set(b, b.arrayBuffer().then(ab => A.ctx.decodeAudioData(ab)).then(buf => {
      let peak = 0;
      for (let c = 0; c < buf.numberOfChannels; c++) for (const x of buf.getChannelData(c)) peak = Math.max(peak, Math.abs(x));
      const d = buf.getChannelData(0);
      let on = 0;
      while (on < d.length && Math.abs(d[on]) < peak * 0.05) on++;
      const smp = { buf, gain: (PEAK[r.cat] || 0.45) / (peak || 1), off: on < d.length ? Math.max(0, on / buf.sampleRate - 0.001) : 0 };
      // Nota da cauda (a referência do Hz na afinação). A medida acerta a cauda grave de bumbos e 808; nos outros
      // sons ela erra de oitava, então eles ficam com a referência da categoria.
      const m = r.cat === 'kick' || r.cat === 'bass' ? pitchOf(buf, smp.off) : null;
      smp.hz = m > 12 && m < 64 ? 440 * 2 ** ((m - 69) / 12) : 0;
      ready.set(b, smp);
      return smp;
    }).catch(e => { decoding.delete(b); throw e; }));
  }
  return decoding.get(b);
}

function play(k, r, smp, t, v, out, hold, cents) {
  const ctx = out.context, n = ctx.createBufferSource(), g = ctx.createGain();
  n.buffer = hold ? longBuffer(smp, hold * 2 ** (cents / 1200)) : smp.buf;
  n.detune.value = cents;
  g.gain.value = smp.gain * v;
  n.connect(g).connect(out);
  n.start(t, smp.off);
  if (hold) n.stop(t + hold + 0.1);
  if (r.cat === 'cym') return;
  const last = lastOf.get(ctx) || {};
  lastOf.set(ctx, last);
  last[k]?.gain.setTargetAtTime(0, t, 0.008);
  last[k] = g;
}

// Toca o instrumento k no tempo t. Devolve false se ele não é de pacote. Na primeira vez o arquivo ainda está sendo
// aberto: toca assim que ficar pronto. A saída, a duração e a afinação são guardadas antes de esperar, porque o
// sequenciador desfaz tudo isso logo depois de chamar.
export function playPack(k, t, v = 1) {
  const r = rowOf(k);
  if (!r?.pack) return false;
  const out = A.ch[k].in, hold = A.hold || 0, cents = A.cents || 0, smp = ready.get(r.blob);
  if (smp) play(k, r, smp, t, v, out, hold, cents);
  else decode(r).then(s => play(k, r, s, Math.max(t, out.context.currentTime), v, out, hold, cents)).catch(e => console.warn(`Som do pacote não abriu (${r.n}):`, e.message));
  return true;
}

// Frequência medida no arquivo do instrumento (0 enquanto não abriu ou sem nota clara).
export const packHz = k => ready.get(rowOf(k)?.blob)?.hz || 0;

// Abre os arquivos dos instrumentos de pacote antes de precisar deles (na mesa, e antes de exportar: o contexto
// offline não espera arquivo nenhum).
export function warmPacks(keys) {
  if (!A.ctx) return Promise.resolve();
  return Promise.all(keys.map(k => rowOf(k)).filter(r => r?.pack && !ready.has(r.blob)).map(r => decode(r).catch(() => null)));
}
on('pattern', () => { if (A.ctx) warmPacks(song().mesa); });
