// Liga o bitcrusher (crusher-worklet.js) a um contexto de áudio. O processador é carregado uma vez por contexto,
// em segundo plano; até lá (alguns milissegundos) os canais tocam sem ele e são religados quando ele chega.
// AudioWorklet só existe em página segura (https ou localhost): fora disso o bitcrusher fica indisponível.
const URL_ = new URL('./crusher-worklet.js', import.meta.url);
const loading = new WeakMap(), ready = new WeakSet();

export const crusherSupported = () => typeof AudioWorkletNode !== 'undefined' && !!globalThis.isSecureContext;

export function loadCrusher(ctx) {
  if (!loading.has(ctx)) {
    const p = ctx.audioWorklet
      ? ctx.audioWorklet.addModule(URL_).then(() => { ready.add(ctx); return true; }, () => false)
      : Promise.resolve(false);
    loading.set(ctx, p);
  }
  return loading.get(ctx);
}
export const crusherReady = ctx => ready.has(ctx);

export const crushUnit = ctx => new AudioWorkletNode(ctx, 'crusher', { numberOfInputs: 1, numberOfOutputs: 1 });

// s = { bits, rate (Hz), mix }
export function crushParams(ctx, n, s, smooth) {
  const now = ctx.currentTime, put = (name, v) => { const p = n.parameters.get(name); if (smooth) p.setTargetAtTime(v, now, 0.02); else p.value = v; };
  put('bits', s.bits);
  put('rate', s.rate);
  put('mix', s.mix);
}
