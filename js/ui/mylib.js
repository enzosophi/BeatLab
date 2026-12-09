// Fontes e ícones importados pela pessoa (painel Aparência). Tudo fica só neste navegador, num banco IndexedDB
// à parte ("beatlab-skin"), e não sai do computador; a única coisa que vai para a internet é o nome de uma fonte
// do Google Fonts, quando a pessoa pede uma.
// - Fontes: um arquivo .ttf/.otf/.woff/.woff2 (vira uma FontFace) ou o nome de uma fonte do Google Fonts.
// - Ícones: SVG ou imagem, soltos ou num .zip; cada arquivo vai para o instrumento com o mesmo nome (bumbo.svg,
//   kick.svg, hihat.png…) ou para o desenho que vários instrumentos dividem (hat.svg serve o chimbal e o de pacote).
//   Também dá para trocar o ícone de um instrumento só. Os ícones nunca entram como SVG na página: viram imagem
//   (máscara ou fundo), então um SVG não roda nada.
import { ROWS } from '../data/rows.js';
import { EXACT } from '../data/en.js';
import { readZip } from '../audio/packs.js';
import { setMyIcons, iconOf, iconName, ICON_NAMES } from './icons.js';

// ---- banco
const DB = 'beatlab-skin';
function db() {
  return new Promise((ok, fail) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('fonts', { keyPath: 'id' }); r.result.createObjectStore('icons', { keyPath: 'id' }); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((ok, fail) => {
    const t = d.transaction(store, mode), req = fn(t.objectStore(store));
    t.oncomplete = () => { d.close(); ok(req?.result); };
    t.onerror = t.onabort = () => { d.close(); fail(t.error || new Error('não deu para guardar')); };
  });
}
const all = store => tx(store, 'readonly', s => s.getAll()).catch(() => []);

// ---- fontes
export const MAX_FONTS = 8, FONT_MB = 5;
const FONT_FILE = /\.(ttf|otf|woff2?)$/i;
const GNAME = /^[A-Za-z0-9][A-Za-z0-9 ]{1,39}$/;
let fonts = []; // [{ id, name }] das importadas por arquivo
const faces = new Map(); // id -> FontFace já carregada
export const myFonts = () => fonts.map(f => ({ id: f.id, name: f.name }));
export const validFont = v => (typeof v === 'string' && ((v.startsWith('g:') && GNAME.test(v.slice(2))) || /^arq:[\w-]{1,48}$/.test(v)));
// "comfortaa" -> "Comfortaa"; "ibm plex sans" -> "IBM Plex Sans" não dá para adivinhar, então só a primeira letra.
export const gName = s => String(s || '').trim().replace(/\s+/g, ' ').split(' ').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
const famOf = id => 'BL ' + id;

async function face(id) {
  if (faces.has(id)) return famOf(id);
  const rec = await tx('fonts', 'readonly', s => s.get(id)).catch(() => null);
  if (!rec) return null;
  const f = new FontFace(famOf(id), await rec.blob.arrayBuffer());
  await f.load();
  document.fonts.add(f);
  faces.set(id, f);
  return famOf(id);
}
function gLink(name) {
  const id = 'gfont-' + name.replace(/ /g, '-');
  let l = document.getElementById(id);
  if (l?.dataset.ok) return Promise.resolve(l.dataset.ok === '1');
  if (l) return new Promise(r => { l.addEventListener('load', () => r(true)); l.addEventListener('error', () => r(false)); });
  l = Object.assign(document.createElement('link'), { id, rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?family=${name.replace(/ /g, '+')}&display=swap` });
  const p = new Promise(r => {
    l.addEventListener('load', () => { l.dataset.ok = '1'; r(true); });
    l.addEventListener('error', () => { l.dataset.ok = '0'; r(false); });
  });
  document.head.append(l);
  return p;
}
// A família CSS de uma fonte importada ('g:Nome' ou 'arq:id'), ou null se ela não existe mais.
export async function familyOf(v) {
  if (v.startsWith('g:')) { gLink(v.slice(2)); return `"${v.slice(2)}"`; }
  const fam = await face(v.slice(4)).catch(() => null);
  return fam && `"${fam}"`;
}
// Confere no Google Fonts antes de usar: se o nome não existe, o Google responde com erro e o link falha.
export async function checkGoogle(raw) {
  const name = gName(raw);
  if (!GNAME.test(name)) return { say: 'Use só letras, números e espaços no nome da fonte.' };
  const ok = await gLink(name);
  if (!ok) { document.getElementById('gfont-' + name.replace(/ /g, '-'))?.remove(); return { say: 'Não achei essa fonte no Google Fonts. Confira o nome como aparece no site.' }; }
  await document.fonts.load(`16px "${name}"`).catch(() => {});
  return { v: 'g:' + name, say: `Fonte ${name} do Google Fonts em uso.` };
}
export async function addFontFile(file) {
  if (!FONT_FILE.test(file.name)) return { say: 'Escolha um arquivo de fonte .ttf, .otf, .woff ou .woff2.' };
  if (file.size > FONT_MB * 1048576) return { say: `Esse arquivo passa de ${FONT_MB} MB. Escolha uma fonte menor.` };
  if (fonts.length >= MAX_FONTS) return { say: `Já há ${MAX_FONTS} fontes importadas. Tire alguma para pôr outra.` };
  const name = file.name.replace(FONT_FILE, '').replace(/[-_]+/g, ' ').trim().slice(0, 40) || 'Minha fonte';
  const id = (name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'fonte').slice(0, 30) + '-' + Date.now().toString(36);
  try {
    const f = new FontFace(famOf(id), await file.arrayBuffer());
    await f.load();
    document.fonts.add(f);
    faces.set(id, f);
  } catch { return { say: 'Esse arquivo não abriu como fonte. Tente outro.' }; }
  try { await tx('fonts', 'readwrite', s => s.put({ id, name, blob: file })); } catch { return { say: 'Não deu para guardar a fonte neste navegador.' }; }
  fonts.push({ id, name });
  return { v: 'arq:' + id, say: `Fonte ${name} importada e em uso.` };
}
export async function dropFont(id) {
  await tx('fonts', 'readwrite', s => s.delete(id)).catch(() => {});
  const f = faces.get(id);
  if (f) document.fonts.delete(f);
  faces.delete(id);
  fonts = fonts.filter(x => x.id !== id);
}

// ---- ícones
export const MAX_ICONS = 200, SVG_KB = 300, IMG_MB = 8;
const ICON_FILE = /\.(svg|png|jpe?g|webp|gif)$/i;
const SKIP = /(^|\/)(__macosx|\.[^/]*)(\/|$)/i;
let icons = new Map(); // alvo (instrumento, ou 'd:' + desenho) -> { name, url }
export const iconCount = () => icons.size;
export const hasIcon = k => icons.has(k);

// Nome do arquivo -> chave de comparação: sem pasta, sem extensão, sem acento, só letras e números.
const norm = s => String(s).split('/').pop().replace(/\.[a-z0-9]+$/i, '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
// Nomes comuns nas bibliotecas de ícones.
const EXTRA = {
  drum: 'kick', bassdrum: 'kick', kickdrum: 'kick', snaredrum: 'snare', hihat: 'ch', closedhat: 'ch', hihatclosed: 'ch', closedhihat: 'ch',
  openhat: 'oh', openhihat: 'oh', hihatopen: 'oh', cymbal: 'crash', clapping: 'clap', hand: 'clap', cowbell: 'cow', maracas: 'shaker',
  piano: 'keys', keyboard: 'keys', microphone: 'vox', microfone: 'vox', mic: 'vox', voice: 'vox', electricguitar: 'eguitar', guitarelectric: 'eguitar',
  speaker: 'bass', bell: 'bellshot', vinyl: 'scratch', record: 'scratch', disc: 'scratch', bubble: 'boing', spring: 'boing',
};
let table = null;
function targets() {
  if (table) return table;
  table = new Map();
  const put = (key, t) => { const n = norm(key); if (n && !table.has(n)) table.set(n, t); };
  for (const r of ROWS) { put(r.k, r.k); put(r.n, r.k); if (EXACT[r.n]) put(EXACT[r.n], r.k); }
  for (const [a, k] of Object.entries(EXTRA)) put(a, k);
  for (const d of ICON_NAMES) put(d, 'd:' + d);
  return table;
}
export const matchIcon = name => targets().get(norm(name)) || null;

// SVG fica como está (até SVG_KB); imagem é reduzida para 96 px de lado, em PNG.
async function prep(name, blob) {
  if (/\.svg$/i.test(name)) {
    if (blob.size > SVG_KB * 1024) return null;
    const txt = await blob.text();
    if (!/<svg[\s>]/i.test(txt)) return null;
    return new Blob([txt], { type: 'image/svg+xml' });
  }
  if (blob.size > IMG_MB * 1048576) return null;
  const bmp = await createImageBitmap(blob).catch(() => null);
  if (!bmp) return null;
  const s = Math.min(1, 96 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * s)); c.height = Math.max(1, Math.round(bmp.height * s));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return new Promise(r => c.toBlob(r, 'image/png'));
}
function publish() { setMyIcons(new Map([...icons].map(([k, v]) => [k, v.url]))); }
async function save(id, name, blob) {
  await tx('icons', 'readwrite', s => s.put({ id, name, blob }));
  const old = icons.get(id);
  if (old) URL.revokeObjectURL(old.url);
  icons.set(id, { name, url: URL.createObjectURL(blob) });
}

// Vários arquivos (ou .zip): cada um vai para o instrumento do mesmo nome. Devolve o que entrou e o que sobrou.
export async function importIcons(files) {
  const list = [];
  for (const f of files) {
    if (/\.zip$/i.test(f.name)) {
      const inZip = await readZip(f, null, { test: p => !SKIP.test(p) && ICON_FILE.test(p) && !!matchIcon(p) }).catch(() => null);
      if (!inZip) return { say: 'Esse .zip não abriu. Descompacte e escolha os arquivos.' };
      list.push(...inZip.map(x => ({ name: x.path, blob: x.blob })));
    } else if (ICON_FILE.test(f.name)) list.push({ name: f.name, blob: f });
  }
  let n = 0;
  const left = [];
  for (const x of list) {
    const t = matchIcon(x.name);
    if (!t) { left.push(x.name.split('/').pop()); continue; }
    if (!icons.has(t) && icons.size >= MAX_ICONS) break;
    const b = await prep(x.name, x.blob);
    if (!b) { left.push(x.name.split('/').pop()); continue; }
    try { await save(t, x.name.split('/').pop(), b); n++; } catch { return { say: 'Não deu para guardar os ícones neste navegador.' }; }
  }
  publish();
  if (!n) return { n, say: list.length ? 'Nenhum arquivo tem o nome de um instrumento. Renomeie (bumbo.svg, kick.svg, hihat.png…) ou troque um por um na lista.' : 'Escolha arquivos SVG, PNG, JPG, WEBP ou GIF, ou um .zip com eles.' };
  return { n, say: left.length ? `${n} ícones importados. Ficaram sem instrumento: ${left.slice(0, 6).join(', ')}${left.length > 6 ? '…' : ''}` : `${n} ícones importados.` };
}
// Um arquivo para um instrumento escolhido na lista.
export async function setIcon(k, file) {
  if (!ICON_FILE.test(file.name)) return { say: 'Escolha um arquivo SVG, PNG, JPG, WEBP ou GIF.' };
  const b = await prep(file.name, file);
  if (!b) return { say: 'Esse arquivo não abriu como ícone, ou é grande demais.' };
  try { await save(k, file.name, b); } catch { return { say: 'Não deu para guardar o ícone neste navegador.' }; }
  publish();
  return { n: 1, say: 'Ícone trocado.' };
}
export async function dropIcon(k) {
  await tx('icons', 'readwrite', s => s.delete(k)).catch(() => {});
  const old = icons.get(k);
  if (old) URL.revokeObjectURL(old.url);
  icons.delete(k);
  publish();
}
export async function dropAllIcons() {
  await tx('icons', 'readwrite', s => s.clear()).catch(() => {});
  icons.forEach(v => URL.revokeObjectURL(v.url));
  icons = new Map();
  publish();
}
// Lista para trocar um por um: os instrumentos da mesa (os de pacote usam o desenho da categoria).
export function iconListHTML() {
  return ROWS.filter(r => !r.mine).map(r => {
    // o ✕ tira o do instrumento, ou o do desenho que ele divide com outros (hat.svg)
    const own = icons.has(r.k) ? r.k : icons.has('d:' + iconName(r.k)) ? 'd:' + iconName(r.k) : null;
    return `<div class="icoit"><button class="icopick" data-icoset="${r.k}" title="Escolher um ícone para ${r.n}">${iconOf(r.k, true)}<span>${r.n}</span></button>${own ? `<button class="icodel" data-icodel="${own}" aria-label="Tirar o ícone de ${r.n}" title="Tirar o ícone de ${r.n}">✕</button>` : ''}</div>`;
  }).join('');
}

// ---- ao abrir a página: lê o que já foi importado
export async function loadMyLib() {
  if (!('indexedDB' in window)) return;
  fonts = (await all('fonts')).map(f => ({ id: f.id, name: f.name }));
  for (const r of await all('icons')) icons.set(r.id, { name: r.name, url: URL.createObjectURL(r.blob) });
  if (icons.size) publish();
}
