// Codifica MP3 fora da página (a tela não trava enquanto isso) com o LAME, via lamejs.
// Recebe { chans: [Float32Array, Float32Array], sr, kbps } e devolve { parts: [Int8Array, ...] }, com avisos
// { progress: 0..1 } no caminho.
importScripts('../vendor/lamejs/lame.min.js');

const CHUNK = 1152 * 32; // múltiplo do quadro do MP3

function toI16(f, a, b) {
  const o = new Int16Array(b - a);
  for (let i = a; i < b; i++) {
    const x = f[i] > 1 ? 1 : f[i] < -1 ? -1 : f[i];
    o[i - a] = x < 0 ? x * 32768 : x * 32767;
  }
  return o;
}

onmessage = ({ data: { chans, sr, kbps } }) => {
  try {
    const enc = new lamejs.Mp3Encoder(chans.length, sr, kbps), n = chans[0].length, parts = [];
    for (let a = 0, k = 0; a < n; a += CHUNK, k++) {
      const b = Math.min(n, a + CHUNK);
      const out = enc.encodeBuffer(toI16(chans[0], a, b), chans[1] ? toI16(chans[1], a, b) : undefined);
      if (out.length) parts.push(out);
      if (k % 8 === 0) postMessage({ progress: b / n });
    }
    const end = enc.flush();
    if (end.length) parts.push(end);
    postMessage({ parts }, parts.map(p => p.buffer));
  } catch (e) {
    postMessage({ error: String(e?.message || e) });
  }
};
