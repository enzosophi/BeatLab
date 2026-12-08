// "Meu synth": instrumentos de nota que a pessoa monta. Dois osciladores (o segundo pode ficar desligado), unison
// (várias cópias da nota, desafinadas e abertas no estéreo, o som "largo"), glide (a nota escorrega da anterior até
// ela) e um filtro passa-baixas com ressonância. O som fica em audio/mysynth.js e o painel em ui/synth.js.
//
// w1/w2 onda ('sine' | 'square' | 'sawtooth' | 'triangle'; w2 também 'off')   o1/o2 oitava (−2 a +2)
// semi2 semitons do oscilador 2 (−12 a +12)   mix2 volume do oscilador 2 (0 a 1)
// uni   vozes do unison (1 a 7)   det desafinação das vozes, em cents (0 a 50)   wide abertura no estéreo (0 a 1)
// glide segundos para escorregar da nota anterior (0 = sem glide)   cut corte do filtro (Hz)   res ressonância (0 a 20)
// a d s r envelope ADSR do volume (segundos; s de 0 a 1)   fenv quanto o mesmo envelope abre o filtro (0 a 1 = até 5 oitavas)
// det2  desafinação do oscilador 2, em cents (0 a 50): vira duas cópias, uma acima e outra abaixo (o som "rasgado")
// drive quanto o som é empurrado na distorção depois do filtro (dB, 0 = sem distorção)   dmix quanto do som distorcido
//       entra (0 a 1); o resto passa limpo, e é ele que segura o subgrave

export const WAVES = { sine: 'Senoide', square: 'Quadrada', sawtooth: 'Serra', triangle: 'Triângulo' };
export const SYN_LIMITS = {
  o1: [-2, 2], o2: [-2, 2], semi2: [-12, 12], mix2: [0, 1], uni: [1, 7], det: [0, 50], wide: [0, 1],
  glide: [0, 1], cut: [60, 18000], res: [0, 20], a: [0, 2], d: [0, 2], s: [0, 1], r: [0, 3], fenv: [0, 1],
  det2: [0, 50], drive: [0, 36], dmix: [0, 1],
};

export const SYN_PRESETS = [
  { id: 'lead', n: 'Lead serra', d: 'Serra e quadrada juntas, um pouco abertas: o lead de synth clássico.',
    p: { w1: 'sawtooth', o1: 0, w2: 'square', o2: 0, semi2: 0, mix2: 0.5, uni: 2, det: 10, wide: 0.4, glide: 0, cut: 3200, res: 4, a: 0.005, d: 0.3, s: 0.7, r: 0.12, fenv: 0.2 } },
  { id: 'supersaw', n: 'Supersaw', d: 'Sete serras desafinadas em leque: o lead largo do trance e do hardstyle.',
    p: { w1: 'sawtooth', o1: 0, w2: 'off', o2: 0, semi2: 0, mix2: 0.5, uni: 7, det: 30, wide: 0.9, glide: 0, cut: 7000, res: 0.7, a: 0.01, d: 0.4, s: 0.8, r: 0.3, fenv: 0 } },
  { id: 'gbass', n: 'Baixo com glide', d: 'Quadrada e serra uma oitava abaixo; cada nota escorrega da anterior.',
    p: { w1: 'square', o1: -1, w2: 'sawtooth', o2: -1, semi2: 0, mix2: 0.4, uni: 1, det: 0, wide: 0, glide: 0.08, cut: 900, res: 6, a: 0.003, d: 0.2, s: 0.6, r: 0.06, fenv: 0.3 } },
  { id: 'acid', n: 'Acid', d: 'Serra num filtro fechado e ressonante, com glide: o baixo que "canta" do acid house.',
    p: { w1: 'sawtooth', o1: -1, w2: 'off', o2: 0, semi2: 0, mix2: 0.5, uni: 1, det: 0, wide: 0, glide: 0.12, cut: 520, res: 15, a: 0.002, d: 0.18, s: 0.2, r: 0.05, fenv: 0.6 } },
  { id: 'sub', n: 'Sub grave', d: 'Só uma senoide grave, para reforçar o fundo sem embolar.',
    p: { w1: 'sine', o1: -1, w2: 'off', o2: 0, semi2: 0, mix2: 0.5, uni: 1, det: 0, wide: 0, glide: 0.03, cut: 18000, res: 0, a: 0.005, d: 0.1, s: 1, r: 0.05, fenv: 0 } },
  { id: 'chip', n: 'Chiptune', d: 'Quadrada pura e uma oitava acima: som de videogame antigo.',
    p: { w1: 'square', o1: 0, w2: 'square', o2: 1, semi2: 0, mix2: 0.25, uni: 1, det: 0, wide: 0, glide: 0, cut: 18000, res: 0, a: 0.001, d: 0.1, s: 0.8, r: 0.03, fenv: 0 } },
  { id: 'wide', n: 'Pad largo', d: 'Triângulo e serra com cinco vozes abertas: uma cama macia por trás da música.',
    p: { w1: 'triangle', o1: 0, w2: 'sawtooth', o2: 1, semi2: 0, mix2: 0.3, uni: 5, det: 18, wide: 1, glide: 0, cut: 2200, res: 1, a: 0.35, d: 0.8, s: 0.8, r: 0.9, fenv: 0.1 } },
  { id: 'fifth', n: 'Quinta', d: 'O segundo oscilador sete semitons acima: cada nota vira um "power chord" de synth.',
    p: { w1: 'sawtooth', o1: 0, w2: 'sawtooth', o2: 0, semi2: 7, mix2: 0.7, uni: 3, det: 12, wide: 0.6, glide: 0, cut: 4000, res: 2, a: 0.005, d: 0.3, s: 0.7, r: 0.15, fenv: 0.2 } },
  { id: 'organ', n: 'Baixo de órgão', d: 'Senoide cheia com uma quadrada por cima e um estalo no ataque: o baixo de órgão do house dos anos 90.',
    p: { w1: 'sine', o1: 0, w2: 'square', o2: 0, semi2: 0, mix2: 0.32, uni: 1, det: 0, wide: 0, glide: 0, cut: 1100, res: 3, a: 0.002, d: 0.22, s: 0.4, r: 0.08, fenv: 0.5 } },
  { id: 'tekk', n: 'Hardtekk', d: 'Senoide limpa embaixo, duas serras desafinadas uma oitava acima, filtro em 280 Hz e distorção misturada: o grave pesado e rasgado do hardtekk.',
    p: { w1: 'sine', o1: 0, w2: 'sawtooth', o2: 1, semi2: 0, mix2: 0.55, det2: 14, uni: 1, det: 0, wide: 0, glide: 0, cut: 280, res: 2, a: 0.01, d: 0.25, s: 0.85, r: 0.08, fenv: 0.1, drive: 20, dmix: 0.55 } },
  { id: 'pluck', n: 'Pluck', d: 'Ataque instantâneo que some logo (sustentação zero) e filtro que fecha junto: som de corda beliscada.',
    p: { w1: 'sawtooth', o1: 0, w2: 'triangle', o2: 1, semi2: 0, mix2: 0.4, uni: 2, det: 8, wide: 0.5, glide: 0, cut: 700, res: 3, a: 0.002, d: 0.25, s: 0, r: 0.18, fenv: 0.55 } },
];
export const SYN_DEFAULT = { syn1: 'lead', syn2: 'gbass', housebass: 'organ', tekkbass: 'tekk' };
export const presetOf = id => SYN_PRESETS.find(p => p.id === id);
