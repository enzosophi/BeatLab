# Beat Lab

Bateria eletrônica no navegador que mostra estilos de beat (808, trap, boom bap, jazz hip-hop, drill, funk, lo-fi, house, reggaeton).
A entrada é um café 3D com toca-discos: escolha um disco na parede, ouça e entre no estúdio (o endereço com `#estudio` pula o café).
HTML + CSS + JavaScript puro, sem framework e sem build. A única biblioteca é o three.js (o 3D da entrada), carregado da web só quando o café abre; sem ele o estúdio funciona igual. Os sons são sintetizados na hora (Web Audio API). Opcionalmente, dá para trocar por samples de máquinas clássicas (TR-808, LM-2, Casio RZ-1) ou por uma bateria de jazz ao vivo, baixados da web só quando o estilo ou o kit pedir.

## Rodar

Os módulos JS (`import`) não funcionam abrindo o arquivo direto (`file://`). Use qualquer servidor local:

```bash
npx serve .              # ou
python -m http.server    # e abra http://localhost:8000
```

No VS Code, a extensão **Live Server** também funciona.

## Estrutura

```
index.html               só o esqueleto da página (textos fixos)
css/
  base.css               cores (as tintas do disco), fontes, botões, sliders
  crate.css              topo e caixa de discos (capas dos estilos)
  machine.css            a máquina: painel, sons e grade
  sections.css           encarte: como ler a grade, kit, rodapé
  cafe.css               a entrada: tela do café e os botões
  sleeve.css             card do gênero: capa de vinil e animação do disco
js/
  main.js                ponto de entrada: liga tudo
  state.js               estado (estilo, BPM, swing, edições) + eventos on/emit
  audio/
    context.js           AudioContext e cadeia de saída (volume, filtro, compressor, limitador)
    channels.js          um canal por instrumento: saturação e grave (low shelf) por passo
    synth.js             peças de síntese (envelope, ruído, filtro…)
    voices.js            bateria básica e 808 baixo; junta todos em VOICES
    voices-perc.js       percussão e efeitos
    voices-mel.js        contrabaixo, órgão, cordas, violão, vibrafone, flauta, sintetizador
    keys.js              piano elétrico (síntese FM) e acordes
    samples.js           bancos de samples: baixa, guarda e toca
    recorder.js          grava a saída em WAV (livre ou por voltas exatas)
    sequencer.js         relógio: agenda os passos e toca no tempo certo
  ui/
    controls.js          Play, controles, teclado
    crate.js             caixa de discos: escolhe o estilo e pinta o site com as tintas dele
    covers.js            desenho das capas, feito a partir da batida
    sleeve.js            card do gênero: abre a capa, guarda o disco
    banks.js             seletor de banco de sons
    recorder.js          botão Gravar e lista de gravações
    palette.js           prateleira de instrumentos (blocos para arrastar)
    drag.js              arrastar blocos até a mesa e trocar a ordem
    grid.js              a mesa: linhas, passos, notas
    lane.js              faixa de grave por passo
    kit.js               lista dos sons
  cafe/
    index.js             abre, entra e volta; sem WebGL ou sem rede, só mostra o botão Entrar
    three.js             carrega a biblioteca 3D e os atalhos para montar peças
    scene.js             luz, câmera, cliques e o que se mexe com a batida
    room.js              a sala: piso, paredes, mezanino, caixas de som, plantas, mesas
    bar.js               balcão, toca-discos, mixer, café coado
    shelf.js             parede de discos com as nove capas
    people.js            o DJ e os clientes
    textures.js          concreto, mármore, granito e vinil desenhados em canvas
  data/
    rows.js              todos os instrumentos (grupo, nome, grave)
    kit.js               textos da lista do kit
    chords.js            acordes padrão do piano elétrico
    banks.js             bancos de sons e onde está cada sample
    styles/
      index.js           lista de estilos
      _modelo.js         modelo comentado para criar estilo novo
      trap.js, funk.js…  um arquivo por estilo
```

Os módulos não se chamam diretamente para atualizar a tela. Eles usam eventos em `state.js`:
`style` (trocou de estilo), `pattern` (grade inteira mudou), `edit` (um passo mudou), `step` (passo tocando), `play` (play/parar), `bar` (hora em que cada volta começa), `rec`/`recorded` (gravação), `volume`, `low` (grave de um instrumento), `bank` (trocou de banco de sons), `bankstatus` (carregando, pronto, parcial ou falhou, com o motivo).

## Receitas

**Novo estilo:** copie `js/data/styles/_modelo.js`, preencha e adicione o import e o item no array em `js/data/styles/index.js`. Só isso.

**Nova capa:** escreva uma função em `ART` (`js/ui/covers.js`) que desenha um quadrado 400×400 a partir do padrão e use o nome dela em `capa` no estilo. `cores` define as quatro tintas: `deep` escura; `a`, `b` e `paper` claras, porque o texto em cima delas é escuro.

**Novo instrumento:**
1. escreva a função em `voices-perc.js` ou `voices-mel.js` e coloque no objeto do fim do arquivo;
2. adicione `{ k: 'nome', n: 'Rótulo', g: 'perc', low: 400 }` em `js/data/rows.js` (`g` = grupo, `low` = até que Hz vai o grave, `hold: true` se a voz aceita o 4º parâmetro `len` e sustenta; nesse caso ponha também em `RELEASE`) e ligue a voz em `A.ch.nome.in`; ele aparece sozinho na prateleira;
3. o texto dele em `js/data/kit.js`.

**Novo banco de sons:** copie um item em `js/data/banks.js`. Use `syn` para ajustar os sintetizados ou `f` para samples; cada servidor precisa permitir CORS e eles são tentados em ordem. Para um estilo usar o banco, ponha `bank: 'id'` no arquivo do estilo. Linha sem arquivo, banco carregando ou falha de rede: toca o sintetizado.

**Nova seção na página:** HTML em `index.html`, estilo em `css/sections.css`, lógica num arquivo novo em `js/ui/` chamado em `main.js`.

## Regras para manter leve (cole isto no seu prompt de vibe coding)

- Sem frameworks, sem bundler, sem npm install. Bibliotecas só via CDN e só se forem indispensáveis.
- Cada arquivo com no máximo ~200 linhas. Passou disso, divide.
- Um estilo por arquivo em `js/data/styles/`. Dados ficam em `data/`, nunca misturados com lógica.
- Áudio só em `js/audio/`; DOM só em `js/ui/`. `state.js` não mexe em nenhum dos dois.
- O sintetizado continua sendo o padrão. Samples: arquivos curtos (< 200 KB), carregados só quando o banco for escolhido, e só com licença que permita redistribuir (CC0 ou domínio público).
- Bateria ao vivo: [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums) e [VCSL](https://github.com/sgossner/VCSL), as duas CC0 com arquivo de licença.
- Licença das baterias eletrônicas: o README de [smpldsnds/drum-machines](https://github.com/smpldsnds/drum-machines) diz domínio público, mas não há arquivo de licença nem origem por som. Confirme antes de um lançamento comercial.
- Peça mudanças citando o arquivo: "em `voices.js`, crie um tom (tom-tom)…". Assim a IA só lê o que precisa.
