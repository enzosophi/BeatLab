// MODELO para criar um estilo novo. Copie este arquivo, renomeie e registre em ./index.js.
// Este arquivo não é carregado pela página.
//
// Padrões: um caractere por semicolcheia (4 por tempo), até 512. Os mais curtos se repetem até encher.
// Os instrumentos que podem ser usados estão em js/data/rows.js; os que têm padrão já começam na mesa.
//   '.' = nada   'x' = toca   'o' = fraco (nota-fantasma)   '2' '3' '4' = roll (só em 'ch' e 'shaker')
//   '-' = a nota de antes continua (dura mais um passo): 'x-..' toca no passo 1 e segura até o fim do 2
//   Notas ('bass', 'upright', 'guitar', 'eguitar', 'sologtr', 'supersaw', 'synthbass', 'rbass', 'rollbass', 'hypnolead', 'vibes', 'flute', 'lead'): 'x' = nota raiz, letras = semitons acima da raiz (a=0, b=1, c=2, d=3 ... h=7)
//   Acordes ('keys', 'organ', 'pad', 'synthpad', 'darkpad'): letras = qual acorde da lista `chords` (a = primeiro, b = segundo...)
// Linhas que você não usar podem ficar de fora.
export default {
  id: 'meu-estilo',          // único, sem espaços
  nome: 'Meu estilo',
  origem: 'Cidade, década',
  faixa: '100–110',          // BPM típico (texto)
  bank: 'synth',             // opcional: kit que combina (id em js/data/banks.js)
  bpm: 105,                  // BPM inicial
  steps: 24,                 // opcional: quantos passos tocam (24 se não disser; até 512)
  swing: 0,                  // 0–75 (%): quanto do passo a semicolcheia do contratempo atrasa
  kp: 50,                    // afinação final do bumbo (Hz)
  kd: 0.4,                   // duração do bumbo (s)
  st: 1400,                  // opcional: brilho da caixa (Hz do filtro)
  bd: 0.9,                   // opcional: duração do 808 baixo (s)
  glide: false,              // opcional: baixo desliza entre notas
  root: 29,                  // opcional: nota raiz do baixo em MIDI (29 = F1)
  lp: 20000,                 // filtro geral; valores baixos abafam (lo-fi = 3200)
  hv: 1,                     // opcional: volume do chimbal (0–1)
  ks: 3.4,                   // opcional: de quantas vezes kp o bumbo começa (maior = mais ataque)
  kc: 0,                     // opcional: clique no ataque do bumbo (0–1)
  kx: 0,                     // opcional: distorção pesada do bumbo, a do hardstyle (0 = nenhuma; 6–12 = muita)
  hn: 0,                     // opcional: 1 = chimbal de ruído (909) em vez de ondas quadradas (808)
  lag: { snare: 0.01 },      // opcional: atraso fixo por linha, em segundos
  sc: { bass: { on: true, src: 'kick', depth: 0.6, rel: 0.2 } }, // opcional: sidechain já ligado (o canal abaixa a cada batida de src)
  chords: [                  // opcional: acordes do piano elétrico (senão, js/data/chords.js)
    { n: 'Dm9', m: [50, 53, 57, 60, 64] },
  ],
  auto: { pad: 'hold' },      // opcional: modo de cada linha (0 Normal, 'hold' Contínuo, 1 Todo passo, 2 A cada 2...)
  piano: 'rhodes',           // opcional: timbre do piano (rhodes, fita, quente, house, sinos, stab; js/audio/keys.js)
  capa: 'modulos',           // opcional: desenho da capa do disco (nomes em ART, js/ui/covers.js)
  // opcional: tintas da capa, que também pintam o site: deep = fundo escuro; a, b e paper = claras
  cores: { deep: '#6b1a2b', a: '#ffc531', b: '#ff8a6b', paper: '#ffe6d8' },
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
    keys:  '................',
  },
};
