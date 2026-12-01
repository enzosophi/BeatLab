# Beat Lab

Bateria eletrônica no navegador que mostra estilos de beat (808, trap, boom bap, drill, funk, lo-fi, house, reggaeton).
HTML + CSS + JavaScript puro, sem framework, sem build e sem dependências. Os sons são sintetizados na hora (Web Audio API). Opcionalmente, dá para trocar por samples de máquinas clássicas (TR-808, LM-2, Casio RZ-1), baixados da web só quando escolhidos.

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
  base.css               cores, tema claro/escuro, fontes, botões, sliders
  machine.css            a máquina: painel, visor, botões de estilo, grade
  sections.css           info do estilo, kit, rodapé
js/
  main.js                ponto de entrada: liga tudo
  state.js               estado (estilo, BPM, swing, edições) + eventos on/emit
  audio/
    context.js           AudioContext e cadeia de saída (volume, filtro, compressor, limitador)
    channels.js          um canal por linha: saturação e grave (low shelf)
    voices.js            os instrumentos (bumbo, caixa, palmas, chimbais, cowbell, 808)
    samples.js           bancos de samples: baixa, guarda e toca
    sequencer.js         relógio: agenda os passos e toca no tempo certo
  ui/
    controls.js          Play, knobs, botões de estilo, teclado
    banks.js             seletor de banco de sons
    grid.js              grade de 16 passos
    info.js              painel do estilo
    kit.js               cards dos sons
  data/
    rows.js              linhas da grade (ordem e nomes)
    kit.js               textos dos cards do kit
    banks.js             bancos de sons e onde está cada sample
    styles/
      index.js           lista de estilos
      _modelo.js         modelo comentado para criar estilo novo
      trap.js, funk.js…  um arquivo por estilo
```

Os módulos não se chamam diretamente para atualizar a tela. Eles usam eventos em `state.js`:
`style` (trocou de estilo), `pattern` (grade mudou), `step` (passo tocando), `play` (play/parar), `volume`, `low` (grave de uma linha), `bank` (trocou de banco de sons), `bankstatus` (carregando, pronto, parcial ou falhou, com o motivo).

## Receitas

**Novo estilo:** copie `js/data/styles/_modelo.js`, preencha e adicione o import e o item no array em `js/data/styles/index.js`. Só isso.

**Novo instrumento:**
1. escreva a função em `js/audio/voices.js` e coloque no objeto `VOICES`;
2. adicione `{ k: 'nome', n: 'Rótulo', low: 400 }` em `js/data/rows.js` (`low` = até que Hz vai o grave) e ligue a voz em `A.ch.nome.in`;
3. (opcional) um card em `js/data/kit.js`.

**Novo banco de sons:** copie um item em `js/data/banks.js` e aponte cada linha para um arquivo em `.ogg` e `.m4a`. Cada servidor em `bases` precisa permitir CORS; eles são tentados em ordem. Linha sem arquivo, banco carregando ou falha de rede: toca o sintetizado.

**Nova seção na página:** HTML em `index.html`, estilo em `css/sections.css`, lógica num arquivo novo em `js/ui/` chamado em `main.js`.

## Regras para manter leve (cole isto no seu prompt de vibe coding)

- Sem frameworks, sem bundler, sem npm install. Bibliotecas só via CDN e só se forem indispensáveis.
- Cada arquivo com no máximo ~200 linhas. Passou disso, divide.
- Um estilo por arquivo em `js/data/styles/`. Dados ficam em `data/`, nunca misturados com lógica.
- Áudio só em `js/audio/`; DOM só em `js/ui/`. `state.js` não mexe em nenhum dos dois.
- O sintetizado continua sendo o padrão. Samples: arquivos curtos (< 100 KB), carregados só quando o banco for escolhido, e só com licença que permita redistribuir (CC0 ou domínio público).
- Licença dos samples atuais: o README de [smpldsnds/drum-machines](https://github.com/smpldsnds/drum-machines) diz domínio público, mas não há arquivo de licença nem origem por som. Confirme antes de um lançamento comercial.
- Peça mudanças citando o arquivo: "em `voices.js`, crie um tom (tom-tom)…". Assim a IA só lê o que precisa.
