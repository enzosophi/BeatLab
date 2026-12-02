# Beat Lab

Bateria eletrônica no navegador que mostra estilos de beat (808, trap, boom bap, drill, funk, lo-fi, house, reggaeton).
HTML + CSS + JavaScript puro, sem framework, sem build e sem dependências. Os sons são sintetizados na hora (Web Audio API), sem samples.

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
    context.js           AudioContext e cadeia de saída (volume, filtro, compressor)
    voices.js            os instrumentos (bumbo, caixa, palmas, chimbais, cowbell, 808)
    sequencer.js         relógio: agenda os passos e toca no tempo certo
  ui/
    controls.js          Play, knobs, botões de estilo, teclado
    grid.js              grade de 16 passos
    info.js              painel do estilo
    kit.js               cards dos sons
  data/
    rows.js              linhas da grade (ordem e nomes)
    kit.js               textos dos cards do kit
    styles/
      index.js           lista de estilos
      _modelo.js         modelo comentado para criar estilo novo
      trap.js, funk.js…  um arquivo por estilo
```

Os módulos não se chamam diretamente para atualizar a tela. Eles usam eventos em `state.js`:
`style` (trocou de estilo), `pattern` (grade mudou), `step` (passo tocando), `play` (play/parar), `volume`.

## Receitas

**Novo estilo:** copie `js/data/styles/_modelo.js`, preencha e adicione o import e o item no array em `js/data/styles/index.js`. Só isso.

**Novo instrumento:**

1. escreva a função em `js/audio/voices.js` e coloque no objeto `VOICES`;
2. adicione `{ k: 'nome', n: 'Rótulo' }` em `js/data/rows.js`;
3. (opcional) um card em `js/data/kit.js`.

**Nova seção na página:** HTML em `index.html`, estilo em `css/sections.css`, lógica num arquivo novo em `js/ui/` chamado em `main.js`.

## Regras para manter leve (cole isto no seu prompt de vibe coding)

- Sem frameworks, sem bundler, sem npm install. Bibliotecas só via CDN e só se forem indispensáveis.
- Cada arquivo com no máximo ~200 linhas. Passou disso, divide.
- Um estilo por arquivo em `js/data/styles/`. Dados ficam em `data/`, nunca misturados com lógica.
- Áudio só em `js/audio/`; DOM só em `js/ui/`. `state.js` não mexe em nenhum dos dois.
- Sons continuam sintetizados. Se um dia usar samples: arquivos `.ogg`/`.mp3` curtos (< 100 KB), em `assets/`, carregados só quando o estilo for escolhido.
- Peça mudanças citando o arquivo: "em `voices.js`, crie um tom (tom-tom)…". Assim a IA só lê o que precisa.
