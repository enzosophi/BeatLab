# Capas do café (só no seu computador)

O café já tem capas e pôsteres originais, desenhados pelo próprio Beat Lab (a lista fica em `js/data/capas.js`).
Esta pasta serve para trocar ou acrescentar capas **suas**, que só aparecem no seu computador.

## Jeito completo: `capas.json`

Crie `img/capas/capas.json` com uma lista no mesmo formato de `js/data/capas.js`:

```json
[
  { "id": "minha-capa", "tituloPreset": "Nome no café", "artistaReferencia": "Referência",
    "urlTextura": "img/capas/minha-capa.jpg", "tipo": "poster", "bpmPreset": 88, "notasDestaque": "O que ouvir" }
]
```

- `tipo`: `"poster"` (quadro na parede) ou `"vinil"` (caixinha de disco na prateleira e no caixote).
- Um item com o mesmo `id` de um item original toma o lugar dele; ids novos entram na frente da fila.
- A imagem é reduzida no navegador (256 px no vinil, 512 px no pôster) e ganha um desgaste leve de papel e vinil.

## Jeito rápido: `lista.txt`

Sem `capas.json`, o café lê `lista.txt`: um nome de arquivo por linha, na ordem. As 3 primeiras viram pôsteres e as
outras viram vinil. Linhas que começam com `#` são ignoradas.

## Por que fica fora do Git

As imagens desta pasta e o `capas.json` não vão para o Git (veja `.gitignore`): capas de álbum têm direitos autorais,
então servem para uso pessoal, não para publicar o site com elas. O site publicado usa só as capas originais.
