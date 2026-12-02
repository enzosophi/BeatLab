# Beat Lab

Bateria eletrônica no navegador que mostra estilos de beat (808, trap, boom bap, drill, funk, lo-fi, house, reggaeton).
HTML + CSS + JavaScript puro, sem framework, sem build e sem dependências. Os sons são sintetizados na hora (Web Audio API), sem samples.

## Como rodar localmente

> **Não abra o `index.html` com dois cliques.** O navegador bloqueia os módulos JavaScript (`import`)
> em arquivos abertos direto do disco (`file://`), e a página aparece sem a grade e sem som.
> É preciso um servidor local. Não precisa instalar nada no projeto: escolha **uma** das opções abaixo.

### Opção 1 — VS Code + Live Server (recomendada)

1. Abra a pasta do projeto no VS Code (`File → Open Folder…`).
2. Instale a extensão **Live Server** (Ritwick Dey). O VS Code sugere ela sozinho ao abrir a pasta.
3. Clique com o botão direito no `index.html` → **Open with Live Server**
   (ou clique em **Go Live** na barra azul, canto inferior direito).
4. O navegador abre em `http://127.0.0.1:5500`. A página recarrega sozinha a cada arquivo salvo.

Para parar: clique em **Port: 5500** na barra inferior.

### Opção 2 — Terminal com Node.js

Precisa do [Node.js](https://nodejs.org) instalado. No terminal, dentro da pasta do projeto:

```bash
npx serve .
```

Abra o endereço que aparecer (normalmente `http://localhost:3000`). Para parar: `Ctrl + C`.

### Opção 3 — Terminal com Python

Precisa do Python instalado. No terminal, dentro da pasta do projeto:

```bash
python -m http.server 8000      # no Linux/macOS pode ser python3
```

Abra `http://localhost:8000`. Para parar: `Ctrl + C`.

### Deu problema?

| O que acontece | Causa provável | Solução |
|---|---|---|
| Página abre, mas sem a grade de passos e sem botões de estilo | Abriu o arquivo direto (`file://...` na barra de endereço) | Use uma das opções acima; o endereço deve começar com `http://` |
| Grade aparece, mas não sai som | O navegador só libera áudio depois de um clique | Clique em **Play**; confira o volume do knob e do sistema |
| Som baixo ou sem grave | Caixas de notebook não reproduzem o grave do 808 | Use fone ou caixa de som |
| Mudei o código e nada mudou | Cache do navegador | `Ctrl + Shift + R` para recarregar sem cache |
| `npx` ou `python` "não é reconhecido" | Node.js ou Python não instalado / fora do PATH | Instale, ou use a Opção 1 |
| Erro dizendo que a porta está em uso | Outro servidor já está rodando nela | Feche o outro, ou troque a porta (`npx serve . -l 3001`, `python -m http.server 8001`) |

Erros de JavaScript aparecem no console do navegador: `F12` → aba **Console**.

### Publicar (GitHub Pages)

No repositório: **Settings → Pages → Branch: `main` / `(root)` → Save**.
Em alguns minutos o site fica em `https://enzosophi.github.io/BeatLab/`. Cada `git push` na `main` atualiza o site.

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
