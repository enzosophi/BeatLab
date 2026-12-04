// WAV (PCM): gravar um AudioBuffer em arquivo e ler de volta. Usado na exportação (16 ou 24 bits) e no projeto
// salvo (os samples vão dentro do .json como WAV de 16 bits).

// bits: 16 ou 24. Em 16 bits entra um ruído de dither bem baixinho (TPDF), que troca o chiado áspero do
// arredondamento nas partes calmas (finais de reverb) por um chiado liso, quase inaudível.
export function encodeWav(buf, bits = 16) {
  const ch = buf.numberOfChannels, n = buf.length, bytes = bits / 8, size = n * ch * bytes;
  const out = new ArrayBuffer(44 + size), v = new DataView(out);
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + size, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * ch * bytes, true);
  v.setUint16(32, ch * bytes, true); v.setUint16(34, bits, true);
  str(36, 'data'); v.setUint32(40, size, true);
  const data = Array.from({ length: ch }, (_, c) => buf.getChannelData(c));
  const max = 2 ** (bits - 1) - 1, dither = bits === 16 ? 1 / max : 0;
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < ch; c++) {
      let x = data[c][i] + (Math.random() - Math.random()) * dither;
      x = Math.max(-1, Math.min(1, x));
      const s = Math.round(x * max);
      if (bits === 16) v.setInt16(o, s, true);
      else { v.setUint8(o, s & 255); v.setUint8(o + 1, (s >> 8) & 255); v.setUint8(o + 2, (s >> 16) & 255); }
      o += bytes;
    }
  }
  return out;
}

// Lê um WAV PCM de 16 ou 24 bits (ou float de 32) e devolve um AudioBuffer. Não precisa de contexto de áudio.
export function decodeWav(ab) {
  const v = new DataView(ab), tag = o => String.fromCharCode(...new Uint8Array(ab, o, 4));
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('não é um WAV');
  let o = 12, fmt = null;
  while (o + 8 <= ab.byteLength) {
    const id = tag(o), len = v.getUint32(o + 4, true), body = o + 8;
    if (id === 'fmt ') fmt = { type: v.getUint16(body, true), ch: v.getUint16(body + 2, true), sr: v.getUint32(body + 4, true), bits: v.getUint16(body + 14, true) };
    if (id === 'data' && fmt) {
      const bytes = fmt.bits / 8, n = Math.floor(Math.min(len, ab.byteLength - body) / (bytes * fmt.ch));
      const buf = new AudioBuffer({ numberOfChannels: fmt.ch, length: Math.max(1, n), sampleRate: fmt.sr });
      const chans = Array.from({ length: fmt.ch }, (_, c) => buf.getChannelData(c));
      for (let i = 0, p = body; i < n; i++) {
        for (let c = 0; c < fmt.ch; c++, p += bytes) {
          chans[c][i] = fmt.type === 3 ? v.getFloat32(p, true)
            : fmt.bits === 16 ? v.getInt16(p, true) / 32768
            : ((v.getUint8(p) | (v.getUint8(p + 1) << 8) | (v.getInt8(p + 2) << 16)) / 8388608);
        }
      }
      return buf;
    }
    o = body + len + (len & 1);
  }
  throw new Error('WAV sem áudio');
}
