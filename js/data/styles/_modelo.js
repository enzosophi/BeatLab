// MODELO para criar um estilo novo. Copie este arquivo, renomeie e registre em ./index.js.
// Este arquivo não é carregado pela página.
//
// Padrões: 16 caracteres, um por semicolcheia (4 por tempo).
//   '.' = nada   'x' = toca   '2' '3' '4' = roll (só no chimbal 'ch')
//   Baixo ('bass'): 'x' = nota raiz, letras = semitons acima da raiz (a=0, b=1, c=2, d=3 ... h=7)
// Linhas que você não usar podem ficar de fora.
export default {
  id: 'meu-estilo',          // único, sem espaços
  nome: 'Meu estilo',
  origem: 'Cidade, década',
  faixa: '100–110',          // BPM típico (texto)
  bpm: 105,                  // BPM inicial
  swing: 0,                  // 0–60 (%)
  kp: 50,                    // afinação final do bumbo (Hz)
  kd: 0.4,                   // duração do bumbo (s)
  st: 1400,                  // opcional: brilho da caixa (Hz do filtro)
  bd: 0.9,                   // opcional: duração do 808 baixo (s)
  glide: false,              // opcional: baixo desliza entre notas
  root: 29,                  // opcional: nota raiz do baixo em MIDI (29 = F1)
  lp: 20000,                 // filtro geral; valores baixos abafam (lo-fi = 3200)
  hv: 1,                     // opcional: volume do chimbal (0–1)
  desc: 'Uma ou duas frases sobre o estilo.',
  rep: ['Coisa 1 para reparar', 'Coisa 2', 'Coisa 3'],
  p: {
    kick:  'x...x...x...x...',
    snare: '....x.......x...',
    clap:  '................',
    ch:    'x.x.x.x.x.x.x.x.',
    oh:    '................',
    cow:   '................',
    bass:  '................',
  },
};
