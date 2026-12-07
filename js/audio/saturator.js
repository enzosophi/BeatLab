// Saturação do Mixer (em cada canal e no master): fita, soft clip ou distorção.
// Caminho: entrada -> [atraso] -> seco ─┐
//          entrada -> drive -> curva -> molhado ─┴-> tom (passa-baixas) -> grave da cabeça -> [wow] -> saída
// Na fita, o "grave da cabeça" (head bump) reforça um pouco perto de 90 Hz, como a cabeça de gravação faz, e o Wow
// faz a velocidade da fita oscilar: devagar (wow, ~0,5 por segundo) e rápido (flutter, ~6,5 por segundo). O som
// passa por um atraso curto que um oscilador estica e encolhe, o que muda a afinação de leve, como num toca-fitas.
// O "Mix" mistura o som limpo com o saturado (saturação paralela). A curva roda em 2x ou 4x a taxa de amostragem
// (oversampling), senão os harmônicos altos dobram para baixo e soam ásperos; o navegador atrasa um pouco o som
// saturado para isso, e o lado limpo é atrasado igual, senão os dois se somariam fora de fase.

const R = 4, N = 4097; // a curva cobre de −4 a +4 (o drive leva o sinal até lá; acima disso fica no teto)
const curve = f => Float32Array.from({ length: N }, (_, i) => f((i / (N - 1) * 2 - 1) * R));
const dB = x => 10 ** (x / 20);

// comp: quanto do drive o volume do saturado desconta (0,5 = metade dos dB), para o som esquentar sem só ficar
// mais alto. O soft clip não desconta: subir o drive dele é deixar mais alto sem passar do teto.
export const SAT_MODES = {
  tape: { // fita: arredonda aos poucos (tanh) e abafa um pouco o agudo
    curve: curve(Math.tanh), os: '2x', tone: 9000, comp: 0.5,
  },
  clip: { // soft clip: limpo até perto do teto e arredonda só os picos (o oversampling deixa passar ~2 dB nos picos)
    curve: curve(x => { const a = Math.abs(x); return Math.sign(x) * (a >= 1.5 ? 1 : a - a ** 3 / 6.75); }), os: '2x', tone: 24000, comp: 0,
  },
  dist: { // distorção: corta os picos de vez (agressivo, muitos harmônicos)
    curve: curve(x => Math.max(-1, Math.min(1, x))), os: '4x', tone: 12000, comp: 0.5,
  },
};

// Atraso do oversampling, em amostras. Valores do Chrome; medidos de verdade logo abaixo, no navegador que roda.
const lat = { none: 0, '2x': 128, '4x': 192 };
(async () => {
  try {
    for (const os of ['2x', '4x']) {
      const c = new OfflineAudioContext(1, 1024, 48000), b = c.createBuffer(1, 1024, 48000), s = c.createBufferSource(), w = c.createWaveShaper();
      b.getChannelData(0)[100] = 0.5;
      s.buffer = b;
      w.curve = new Float32Array([-1, 0, 1]);
      w.oversample = os;
      s.connect(w).connect(c.destination);
      s.start();
      const x = (await c.startRendering()).getChannelData(0);
      let m = 0, at = 100;
      x.forEach((v, i) => { if (Math.abs(v) > m) { m = Math.abs(v); at = i; } });
      lat[os] = at - 100;
    }
  } catch { /* fica com os valores do Chrome */ }
})();

export function satUnit(ctx) {
  const u = {
    in: ctx.createGain(), delay: ctx.createDelay(0.05), dry: ctx.createGain(), pre: ctx.createGain(),
    shape: ctx.createWaveShaper(), wet: ctx.createGain(), tone: ctx.createBiquadFilter(), out: ctx.createGain(), mode: null,
  };
  u.tone.type = 'lowpass';
  u.tone.Q.value = 0.5;
  u.tone.detune.value = 0; // não herda a afinação de nenhuma nota
  u.in.connect(u.delay).connect(u.dry).connect(u.tone);
  u.in.connect(u.pre).connect(u.shape).connect(u.wet).connect(u.tone);
  u.bump = ctx.createBiquadFilter();
  u.bump.type = 'peaking';
  u.bump.frequency.value = 90;
  u.bump.Q.value = 0.9;
  u.bump.gain.value = 0;
  u.bump.detune.value = 0;
  u.direct = ctx.createGain();
  u.wowD = ctx.createDelay(0.05);
  u.wowD.delayTime.value = 0.004;
  u.wowOut = ctx.createGain();
  u.wowOut.gain.value = 0;
  u.tone.connect(u.bump);
  u.bump.connect(u.direct).connect(u.out);
  u.bump.connect(u.wowD).connect(u.wowOut).connect(u.out);
  u.lfo = [[0.55, 0], [6.5, 0]].map(([hz]) => { // [wow, flutter]
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = hz;
    g.gain.value = 0;
    o.connect(g).connect(u.wowD.delayTime);
    o.start();
    return g;
  });
  return u;
}

// s = { mode, drive (dB), mix (0 a 1), out (dB) }. smooth: desliza os valores (mexendo com o som tocando).
export function satParams(ctx, u, s, smooth) {
  const M = SAT_MODES[s.mode] || SAT_MODES.tape, now = ctx.currentTime;
  const put = (p, v) => (smooth ? p.setTargetAtTime(v, now, 0.02) : (p.value = v));
  if (u.mode !== s.mode) {
    u.shape.curve = M.curve;
    u.shape.oversample = M.os;
    u.delay.delayTime.value = lat[M.os] / ctx.sampleRate;
    u.mode = s.mode;
  }
  put(u.pre.gain, dB(s.drive) / R);
  put(u.wet.gain, s.mix * dB(-s.drive * M.comp));
  put(u.dry.gain, 1 - s.mix);
  put(u.tone.frequency, Math.min(M.tone, ctx.sampleRate / 2));
  put(u.out.gain, dB(s.out));
  const tape = s.mode === 'tape', wow = tape ? s.wow || 0 : 0;
  put(u.bump.gain, tape ? 2.5 : 0);
  put(u.lfo[0].gain, wow * 0.0018);  // wow: até ~10 cents de vai e vem
  put(u.lfo[1].gain, wow * 0.00012); // flutter: o tremidinho rápido
  // Sem wow o som passa direto (o atraso de 4 ms só entra quando a fita oscila).
  u.direct.gain.setTargetAtTime(wow ? 0 : 1, now, smooth ? 0.01 : 0.0001);
  u.wowOut.gain.setTargetAtTime(wow ? 1 : 0, now, smooth ? 0.01 : 0.0001);
}
