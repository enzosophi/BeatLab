// Pacotes de sons da própria pessoa: um .zip ou uma pasta de samples, lido no navegador (nada é enviado para fora).
// Pelo nome de cada arquivo (e da pasta onde ele está), o pacote descobre o que é cada som: bumbo, caixa, chimbal...
// Os sons reconhecidos viram um kit, igual aos kits da web (aparece no visor SONS e no Mixer); todos os sons ficam
// numa lista, de onde dá para mandar qualquer um para um instrumento do kit ou para um Sampler.
// Além disso, cada som do pacote vira um instrumento próprio, separado por categoria (Bumbos, Vozes, Loops...): um
// pacote com 10 vozes dá 10 instrumentos de voz, cada um com o nome do arquivo. A pessoa pode trocar o nome e a
// categoria de cada um (fica guardado no navegador, junto do pacote). Eles aparecem numa aba da prateleira só deles.
// O pacote fica guardado no navegador (IndexedDB) e volta sozinho quando a página abre de novo.
import { BANKS } from '../data/banks.js';
import { rowOf, putRows, dropRows } from '../data/rows.js';
import { emit, state, selectBank, dropKit, dropTracks } from '../state.js';
import { forgetBank } from './samples.js';

export const MAX_FILES = 1500, MAX_FILE_MB = 25, MAX_PACK_MB = 400;
const AUDIO = /\.(wav|wave|mp3|ogg|oga|flac|aif|aiff|m4a|aac|opus|webm)$/i;
const SKIP = /(^|\/)(__macosx|\.[^/]*)(\/|$)/i; // lixo do macOS e arquivos ocultos

// ---- reconhecer o som pelo nome. A ordem importa: o mais específico primeiro (chimbal aberto antes de chimbal,
// snare roll antes de caixa). Os nomes são comparados em minúsculas, sem acentos, com as palavras separadas.
const GUESS = [
  ['snareroll', /\b(snare ?roll|snr ?roll|roll ?snare|build ?up ?snare)\b/],
  ['oh', /\b(open ?(hi ?)?hats?|(hi ?)?hats? ?open|ohh?|opn ?hh?|hho|o ?hat)\b/],
  ['ch', /\b(closed ?(hi ?)?hats?|(hi ?)?hats? ?closed|chh?|hhc|cl ?hh?|c ?hat|hi ?hats?|hh|hats?|chimbal)\b/],
  ['kick', /\b(kicks?|kik|kck|bd|bass ?drums?|bumbo|bombo)\b/],
  ['snare', /\b(snares?|snr|sd|caixa)\b/],
  ['clap', /\b(claps?|clp|handclaps?|palmas?)\b/],
  ['rim', /\b(rims?|rimshots?|rim ?shot|side ?stick|sidestick|aro)\b/],
  ['ride', /\b(rides?)\b/],
  ['crash', /\b(crash(es)?|cymbals?|cym|prato|splash)\b/],
  ['tom', /\b(toms?|floor ?tom|hi ?tom|lo ?tom)\b/],
  ['cow', /\b(cow ?bells?|cowbells?|cow)\b/],
  ['shaker', /\b(shakers?|shk|maracas?)\b/],
  ['conga', /\b(congas?|bongos?|tumbas?)\b/],
  ['clave', /\b(claves?|woodblock|wood ?block)\b/],
  ['pand', /\b(tambourines?|tamb|tamborine|pandeiro)\b/],
  ['agogo', /\b(agogos?)\b/],
  ['cuica', /\b(cuicas?)\b/],
  ['scratch', /\b(scratch(es)?|scr)\b/],
  ['crackle', /\b(vinyl|crackles?|vinil|chiado)\b/],
  ['riser', /\b(risers?|uplifters?|sweep ?up|up ?sweep|build ?ups?)\b/],
  ['whitenoise', /\b(white ?noise|noise ?sweep|impacts?|downlifters?)\b/],
  ['vox', /\b(vox|vocals?|voice|chants?|shouts?|adlibs?|vocal ?chops?|voz)\b/],
];
// Os que vão para o kit (instrumentos de batida e efeitos que tocam um sample sem precisar de nota).
export const KIT_ROWS = [...new Set(GUESS.map(([k]) => k))];
// Os que não viram kit, mas ganham uma etiqueta na lista (808, loops, melodias): vão bem num Sampler.
const TAGS = [
  ['808', /\b(808s?|sub ?bass|subs?|bass|basses|baixo)\b/],
  ['loop', /\b(loops?|bpm|\d{2,3} ?bpm)\b/],
  ['melodia', /\b(melod(y|ies|ia)|keys|piano|synths?|leads?|plucks?|pads?|chords?|bells?|guitars?|strings?|flutes?)\b/],
  ['fx', /\b(fx|sfx|effects?|efeitos?|transitions?)\b/],
];

// ---- categorias dos instrumentos de pacote, na ordem em que aparecem na prateleira. `rows` e `tags` dizem quais
// sons reconhecidos (acima) caem em cada uma; o resto vai para Outros. g = cor do bloco; low = até onde vai o grave
// (o botão de grave do canal); send = quanto vai para o reverb; roll = aceita ×2, ×3 e ×4 num passo;
// hz = frequência de referência da afinação, até o arquivo ser aberto e a nota dele medida (packrows.js).
export const CATS = [
  { id: 'kick', n: 'Bumbos', g: 'bat', low: 120, hz: 55, send: 0, roll: true, rows: ['kick'] },
  { id: 'snare', n: 'Caixas', g: 'bat', low: 400, hz: 220, roll: true, rows: ['snare', 'rim', 'snareroll'] },
  { id: 'clap', n: 'Palmas', g: 'bat', low: 1500, hz: 1200, roll: true, rows: ['clap'] },
  { id: 'hat', n: 'Chimbais', g: 'bat', low: 9000, hz: 10000, send: 0.45, roll: true, rows: ['ch', 'oh'] },
  { id: 'cym', n: 'Pratos', g: 'bat', low: 5000, hz: 5000, send: 0.6, rows: ['ride', 'crash'] },
  { id: 'tom', n: 'Tons', g: 'bat', low: 160, hz: 190, rows: ['tom'] },
  { id: 'perc', n: 'Percussão', g: 'perc', low: 500, hz: 500, roll: true, rows: ['cow', 'shaker', 'conga', 'clave', 'pand', 'agogo', 'cuica'] },
  { id: 'bass', n: '808 e baixos', g: 'smp', low: 120, hz: 55, send: 0.1, tags: ['808'] },
  { id: 'mel', n: 'Melodias', g: 'smp', low: 250, hz: 440, tags: ['melodia'] },
  { id: 'vox', n: 'Vozes', g: 'fx', low: 700, hz: 196, rows: ['vox'] },
  { id: 'loop', n: 'Loops', g: 'smp', low: 250, hz: 440, tags: ['loop'] },
  { id: 'fx', n: 'Efeitos', g: 'fx', low: 900, hz: 300, rows: ['scratch', 'crackle', 'riser', 'whitenoise'], tags: ['fx'] },
  { id: 'etc', n: 'Outros', g: 'smp', low: 300, hz: 440 },
];
export const catBy = id => CATS.find(c => c.id === id) || CATS[CATS.length - 1];
const guessCat = f => (CATS.find(c => c.rows?.includes(f.row) || c.tags?.includes(f.tag)) || catBy('etc')).id;
export const MAX_NAME = 32;
// Sem < > & ": o nome aparece em vários lugares da tela (mesa, Mixer, prateleira).
const cleanName = s => String(s).replace(/<[^>]*>/g, '').replace(/[<>&"]/g, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);

const words = s => ' ' + s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ').replace(/([a-z])(\d)/g, '$1 $2').replace(/(\d)([a-z])/g, '$1 $2').trim() + ' ';
const nameOnly = p => p.split('/').pop().replace(/\.[^.]+$/, '');

// O que o arquivo é: primeiro pelo nome dele; se não der, pelas pastas, da mais funda para a de cima.
export function guess(path) {
  const parts = path.split('/'), file = nameOnly(path), dirs = parts.slice(0, -1).reverse();
  for (const s of [file, ...dirs]) {
    const w = words(s);
    const hit = GUESS.find(([, re]) => re.test(w));
    if (hit) return { row: hit[0], tag: '' };
    const tag = TAGS.find(([, re]) => re.test(w));
    if (tag) return { row: null, tag: tag[0] };
  }
  return { row: null, tag: '' };
}

// Ordem "natural": Kick 2 antes de Kick 10.
const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

// ---- ler um .zip sem biblioteca: o diretório central diz onde está cada arquivo; os comprimidos (deflate) são
// abertos pelo próprio navegador (DecompressionStream). Zip com senha ou ZIP64 (mais de 4 GB) não abre.
async function inflate(bytes) {
  const ds = new DecompressionStream('deflate-raw');
  return new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer();
}
// only: quais arquivos tirar do zip (os de som, se nada for dito; os ícones da Aparência usam o seu).
export async function readZip(file, onFile, only = AUDIO) {
  const buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer);
  let e = buf.length - 22;
  while (e >= Math.max(0, buf.length - 65557) && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0 || dv.getUint32(e, true) !== 0x06054b50) throw new Error('não é um arquivo .zip');
  const count = dv.getUint16(e + 10, true), at = dv.getUint32(e + 16, true);
  if (at === 0xffffffff || count === 0xffff) throw new Error('zip grande demais (ZIP64) não é aceito: descompacte e escolha a pasta');
  const utf8 = new TextDecoder('utf-8'), latin = new TextDecoder('latin1'), out = [];
  for (let i = 0, p = at; i < count; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('zip danificado');
    const flags = dv.getUint16(p + 8, true), method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true);
    const real = dv.getUint32(p + 24, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true), raw = buf.subarray(p + 46, p + 46 + nl);
    const path = (flags & 0x800 ? utf8 : latin).decode(raw).replace(/\\/g, '/');
    p += 46 + nl + xl + cl;
    if (path.endsWith('/') || SKIP.test(path) || !only.test(path)) continue;
    if (flags & 1) continue; // com senha
    if (real > MAX_FILE_MB * 1048576) continue;
    const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true), data = buf.subarray(start, start + size);
    let bytes;
    if (method === 0) bytes = data.slice();
    else if (method === 8) bytes = await inflate(data);
    else continue; // outro método de compressão
    out.push({ path, blob: new Blob([bytes], { type: mimeOf(path) }) });
    onFile?.(out.length);
    if (out.length >= MAX_FILES) break;
  }
  return out;
}
// Pasta escolhida (input com webkitdirectory) ou arquivos soltos: cada File já traz o caminho relativo.
export function readFolder(files) {
  return [...files]
    .map(f => ({ path: (f.webkitRelativePath || f.name).replace(/\\/g, '/'), blob: f }))
    .filter(f => !SKIP.test(f.path) && AUDIO.test(f.path) && f.blob.size <= MAX_FILE_MB * 1048576)
    .slice(0, MAX_FILES);
}
function mimeOf(path) {
  const x = path.split('.').pop().toLowerCase();
  return { wav: 'audio/wav', wave: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg', oga: 'audio/ogg', flac: 'audio/flac', aif: 'audio/aiff', aiff: 'audio/aiff', m4a: 'audio/mp4', aac: 'audio/aac', opus: 'audio/ogg', webm: 'audio/webm' }[x] || '';
}

// ---- montar o pacote: tira a pasta de cima que todos têm em comum, reconhece cada som e escolhe, para cada
// instrumento, o primeiro arquivo (em ordem natural) que é dele.
export function makePack(name, items) {
  if (!items.length) throw new Error('nenhum arquivo de áudio encontrado (wav, mp3, ogg, flac, aiff, m4a)');
  const total = items.reduce((n, f) => n + f.blob.size, 0);
  if (total > MAX_PACK_MB * 1048576) throw new Error(`pacote grande demais (${Math.round(total / 1048576)} MB; o limite é ${MAX_PACK_MB} MB)`);
  const first = items[0].path.split('/')[0];
  const common = items.every(f => f.path.includes('/') && f.path.split('/')[0] === first);
  const files = items
    .map(f => ({ path: common ? f.path.slice(first.length + 1) : f.path, blob: f.blob }))
    .sort((a, b) => natural(a.path, b.path))
    .map(f => ({ ...f, ...guess(f.path) }));
  const kit = {};
  files.forEach((f, i) => { if (f.row && kit[f.row] == null) kit[f.row] = i; });
  const nome = (name || (common ? first : '') || 'Meu pacote').replace(/\.zip$/i, '').trim().slice(0, 40) || 'Meu pacote';
  return { id: idOf(files), nome, made: Date.now(), files, kit };
}

// O id vem do conteúdo (o caminho e o tamanho de cada arquivo, já sem a pasta de cima), não da hora: importar o
// mesmo pacote de novo, como .zip ou como pasta e com qualquer nome de arquivo, dá o mesmo id. Assim um projeto
// salvo volta a achar os instrumentos do pacote depois de reimportar (inclusive em outro navegador).
// Dois hashes FNV-1a de 32 bits com sementes diferentes: colisão entre pacotes diferentes fica improvável.
function idOf(files) {
  const text = files.map(f => `${f.path}:${f.blob.size}`).join('|');
  let a = 0x811c9dc5, b = 0x01000193 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x5bd1e995);
  }
  return 'pack-' + (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

// ---- guardar no navegador
const DB = 'beatlab', STORE = 'packs';
function db() {
  return new Promise((ok, fail) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((ok, fail) => {
    const t = d.transaction(STORE, mode), req = fn(t.objectStore(STORE));
    t.oncomplete = () => { d.close(); ok(req?.result); };
    t.onerror = t.onabort = () => { d.close(); fail(t.error || new Error('não deu para guardar')); };
  });
}

// ---- pacotes em uso: cada um vira um banco (kit) com endereços blob: para os arquivos, que o samples.js baixa e
// toca como os kits da web.
const packs = [];
const urls = {}; // id -> [endereços blob:] para soltar a memória quando o pacote sai
export const allPacks = () => packs;
export const packOf = id => packs.find(p => p.id === id);

function asBank(p) {
  for (const u of urls[p.id] || []) URL.revokeObjectURL(u);
  urls[p.id] = [];
  const f = {};
  for (const [row, i] of Object.entries(p.kit)) {
    const file = p.files[i];
    if (!file || !rowOf(row)) continue;
    const u = URL.createObjectURL(file.blob);
    urls[p.id].push(u);
    f[row] = [[u]];
  }
  // pack: o bumbo é afinado pela nota medida na cauda dele (samples.js), para seguir o tom do estilo.
  return { id: p.id, nome: p.nome, pack: true, f, note: {} };
}
// Nome e categoria que a pessoa deu a cada som: ficam à parte do pacote (localStorage), para renomear não precisar
// regravar todos os arquivos no IndexedDB. { índice: { n, cat } }. Continua guardado depois de apagar o pacote.
const NAMES = id => 'beatlab.pk.' + id;
function namesOf(id) {
  try { return JSON.parse(localStorage.getItem(NAMES(id))) || {}; } catch { return {}; }
}
export const keyOf = (id, i) => `${id}-${i}`;
// Os instrumentos do pacote (um por arquivo).
function rowsOf(p) {
  const own = namesOf(p.id);
  return p.files.map((f, i) => {
    const c = catBy(own[i]?.cat || guessCat(f));
    return { k: keyOf(p.id, i), n: own[i]?.n || cleanName(nameOnly(f.path)) || `Som ${i + 1}`, g: c.g, low: c.low, hz: c.hz, send: c.send, roll: c.roll,
      pack: p.id, file: i, cat: c.id, blob: f.blob, path: f.path };
  });
}
function mount(p) {
  const b = asBank(p), i = BANKS.findIndex(x => x.id === p.id);
  if (i >= 0) BANKS[i] = b; else BANKS.push(b);
  forgetBank(p.id); // os sons antigos do kit saem da memória; o próximo uso carrega os novos
  putRows(rowsOf(p));
}
export const packRows = id => { const p = packOf(id); return p ? p.files.map((_, i) => rowOf(keyOf(id, i))).filter(Boolean) : []; };

// Troca o nome e/ou a categoria do som i do pacote (vazio volta ao nome do arquivo e à categoria descoberta).
export function renameSound(id, i, { n, cat } = {}) {
  const p = packOf(id), r = rowOf(keyOf(id, i));
  if (!p || !r) return;
  const own = namesOf(id), cur = own[i] || {};
  if (n !== undefined) { const x = cleanName(n); if (x) cur.n = x; else delete cur.n; }
  if (cat !== undefined) { if (cat && CATS.some(c => c.id === cat)) cur.cat = cat; else delete cur.cat; }
  if (Object.keys(cur).length) own[i] = cur; else delete own[i];
  try { localStorage.setItem(NAMES(id), JSON.stringify(own)); } catch { /* sem espaço: vale até fechar a página */ }
  const c = catBy(cur.cat || guessCat(p.files[i]));
  Object.assign(r, { n: cur.n || cleanName(nameOnly(p.files[i].path)) || `Som ${i + 1}`, cat: c.id, g: c.g, low: c.low, hz: c.hz, send: c.send, roll: c.roll });
  emit('packs');
  emit('pattern'); // mesa, Mixer e prateleira mostram o nome novo
}

// Devolve false (sem mexer em nada) se o mesmo pacote já está importado.
export async function addPack(p) {
  if (packOf(p.id)) return false;
  await tx('readwrite', s => s.put(p));
  packs.push(p);
  mount(p);
  emit('packs');
  emit('bank');
  return true;
}
export async function removePack(id) {
  await tx('readwrite', s => s.delete(id));
  const i = packs.findIndex(p => p.id === id);
  if (i >= 0) packs.splice(i, 1);
  const j = BANKS.findIndex(b => b.id === id);
  if (j >= 0) BANKS.splice(j, 1);
  for (const u of urls[id] || []) URL.revokeObjectURL(u);
  delete urls[id];
  forgetBank(id);
  dropKit(id); // instrumentos que usavam o pacote pelo Mixer voltam ao kit geral
  const keys = [];
  for (let k = 0; rowOf(keyOf(id, k)); k++) keys.push(keyOf(id, k));
  dropTracks(keys); // os instrumentos do pacote saem da mesa de todas as músicas
  dropRows(keys);
  // Os nomes e categorias que a pessoa deu ficam guardados (são poucos bytes): como o id vem do conteúdo,
  // importar o mesmo pacote de novo traz tudo de volta como estava.
  emit('pattern');
  if (state.bank === id) selectBank('auto'); // emite 'bank'
  else emit('bank');
  emit('packs');
}
// Põe o arquivo i do pacote como o som de um instrumento do kit (null tira o instrumento do kit).
export async function assign(id, row, i) {
  const p = packOf(id);
  if (!p) return;
  if (i == null) delete p.kit[row]; else p.kit[row] = i;
  await tx('readwrite', s => s.put(p));
  mount(p);
  emit('packs');
  emit('bank');
}

// Abre os pacotes guardados (na abertura da página).
export async function loadPacks() {
  if (!('indexedDB' in window)) return;
  try {
    const list = (await tx('readonly', s => s.getAll())) || [];
    list.sort((a, b) => a.made - b.made).forEach(p => { packs.push(p); mount(p); });
    if (list.length) { emit('packs'); emit('bank'); }
  } catch (e) {
    console.warn('Pacotes guardados não abriram:', e.message);
  }
}
