# lamejs 1.2.1

Codificador de MP3 usado na exportação (Salvar / Exportar → MP3). É o LAME (https://lame.sourceforge.net)
portado para JavaScript por zhuker (https://github.com/zhuker/lamejs).

- Arquivo: `lame.min.js`, sem modificações, tirado do pacote npm `lamejs@1.2.1`
  (sha512 `s7bxvjvYthw6oPLCm5pFxvA84wUROODB8jEO2+CE1adhKgrIvVOlmMgY8zyugxGrvRaDHNJanOiS21/emty6dQ==`).
- Licença: LGPL-3.0 (veja `LICENSE`). Ele é carregado como arquivo separado, só dentro do worker
  `js/audio/mp3-worker.js`, e só quando alguém exporta em MP3.
