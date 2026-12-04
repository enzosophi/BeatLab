// Bitcrusher / downsampler. Roda na thread de áudio do navegador (AudioWorklet), amostra por amostra.
// bits: quantos degraus de volume sobram (12 = sampler antigo; 4 = videogame); rate: quantas vezes por segundo
// o som é "fotografado" (o valor fica parado entre uma foto e outra, o que cria o chiado metálico); mix: quanto
// do som esmagado entra (o resto é o limpo).
class Crusher extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'bits', defaultValue: 12, minValue: 1, maxValue: 16, automationRate: 'k-rate' },
      { name: 'rate', defaultValue: 26000, minValue: 100, maxValue: 192000, automationRate: 'k-rate' },
      { name: 'mix', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }

  constructor() {
    super();
    this.acc = [];
    this.hold = [];
  }

  process(inputs, outputs, p) {
    const inp = inputs[0], out = outputs[0];
    if (!inp.length) return true; // sem nada entrando: sai silêncio, quase sem custo
    const q = 2 ** (p.bits[0] - 1), step = Math.min(1, p.rate[0] / sampleRate), wet = p.mix[0], dry = 1 - wet;
    for (let c = 0; c < out.length; c++) {
      const x = inp[c] || inp[0], y = out[c];
      let acc = this.acc[c] ?? 1, h = this.hold[c] ?? 0;
      for (let i = 0; i < y.length; i++) {
        acc += step;
        if (acc >= 1) { acc -= 1; h = Math.round(x[i] * q) / q; }
        y[i] = h * wet + x[i] * dry;
      }
      this.acc[c] = acc;
      this.hold[c] = h;
    }
    return true;
  }
}
registerProcessor('crusher', Crusher);
