// MP3: passa o áudio gravado para o worker do LAME (mp3-worker.js) e devolve o arquivo pronto.
// O MP3 só aceita 32, 44,1 ou 48 kHz: se o som do computador estiver em outra taxa (ex.: 96 kHz), o áudio é
// convertido para 48 kHz antes.
const WORKER = new URL('./mp3-worker.js', import.meta.url);
const RATES = [32000, 44100, 48000];

async function fitRate(buf) {
  if (RATES.includes(buf.sampleRate)) return buf;
  const c = new OfflineAudioContext(buf.numberOfChannels, Math.ceil(buf.duration * 48000), 48000);
  const s = new AudioBufferSourceNode(c, { buffer: buf });
  s.connect(c.destination);
  s.start();
  return c.startRendering();
}

export async function encodeMp3(buf, kbps = 320, onProgress) {
  buf = await fitRate(buf);
  // cópias: o worker fica com elas (transferidas), o AudioBuffer original não é mexido
  const chans = Array.from({ length: Math.min(2, buf.numberOfChannels) }, (_, c) => buf.getChannelData(c).slice());
  const w = new Worker(WORKER);
  try {
    const parts = await new Promise((res, rej) => {
      w.onmessage = ({ data }) => {
        if (data.error) rej(new Error(data.error));
        else if (data.parts) res(data.parts);
        else onProgress?.(data.progress);
      };
      w.onerror = e => { e.preventDefault(); rej(new Error('o codificador de MP3 não carregou')); };
      w.postMessage({ chans, sr: buf.sampleRate, kbps }, chans.map(c => c.buffer));
    });
    return new Blob(parts, { type: 'audio/mpeg' });
  } finally {
    w.terminate();
  }
}
