// Aparência da mesa: a pessoa escolhe um tema anos 2000 (Prata Y2K, Plástico translúcido, Aqua gel, Carbono tuning,
// que trocam os materiais de tudo de uma vez; css/themes.css), a cor do neon (ou deixa seguir o disco), o acabamento da carcaça
// (cromo, grafite, preto fosco, dourado, vidro neon), o brilho de vidro e uma imagem de fundo dela, atrás ou
// dentro da mesa, com quanto escurecer e desfocar. Tudo fica só neste navegador (localStorage): a imagem não sai
// do computador. O CSS está em css/aero.css (atributos data-finish, data-gloss e data-bg no <html>).
import { emit } from '../state.js';
import { refreshIcons } from './icons.js';
import { loadMyLib, myFonts, validFont, familyOf, checkGoogle, addFontFile, dropFont, importIcons, setIcon, dropIcon, dropAllIcons, iconListHTML, iconCount } from './mylib.js';

const KEY = 'beatlab.skin', IMG = 'beatlab.skinImg';
export const FINISHES = [
  { id: 'cromo', n: 'Cromo' }, { id: 'grafite', n: 'Grafite' }, { id: 'fosco', n: 'Preto fosco' },
  { id: 'ouro', n: 'Dourado' }, { id: 'neon', n: 'Vidro neon' },
];
// Temas: os materiais ficam no CSS; aqui, o nome, a descrição e as cores e o acabamento que cada um sugere.
export const THEMES = [
  { id: 'prata', n: 'Prata Y2K', d: 'Alumínio escovado, botões de metal claro e visor azul retroiluminado.', neon: '#5ac8ff', neon2: '#a9b8ff', finish: 'cromo' },
  { id: 'plastico', n: 'Plástico translúcido', d: 'Carcaça de plástico colorido e transparente, com brilho de bolha. A cor segue o neon.', neon: '#21c7c7', neon2: '#ff8a3d', finish: 'neon' },
  { id: 'aqua', n: 'Aqua gel', d: 'Botões de gel brilhante, listras finas no fundo e visor azul-claro.', neon: '#3a9bff', neon2: '#7fe0ff', finish: 'cromo' },
  { id: 'carbono', n: 'Carbono tuning', d: 'Fibra de carbono, borracha preta, LEDs vermelhos e visor âmbar, como som de carro tunado.', neon: '#ff2a2a', neon2: '#ffb020', finish: 'grafite' },
  { id: 'frutiger', n: 'Frutiger Aero', d: 'Céu azul, vidro brilhante, bolhas e verde de natureza: o otimismo limpo do fim dos anos 2000.', neon: '#7ee04a', neon2: '#3fc2ff', finish: 'cromo' },
  { id: 'neoaero', n: 'Neo Aero', d: 'A volta do Aero hoje: vidro fosco por cima de uma aurora roxa, rosa e verde-água.', neon: '#8b7bff', neon2: '#2ee6d0', finish: 'neon' },
  { id: 'deep', n: 'Frutiger Deep', d: 'O Aero no fundo do mar: azul profundo, raios de luz na água, bolhas e brilho de água-viva.', neon: '#2ef2ff', neon2: '#7dffb0', finish: 'cromo' },
];
// Fontes: as do Google Fonts só carregam quando escolhidas; Tahoma, Verdana e Trebuchet já vêm no computador.
export const FONTS = [
  { id: 'padrao', n: 'Padrão', d: 'Schibsted Grotesk no texto e Anybody nos títulos.' },
  { id: 'nunito', n: 'Arredondada', d: 'Nunito: letras redondas e macias, bem Frutiger Aero.', g: 'Nunito:wght@400..900', ui: '"Nunito"', disp: '"Nunito"' },
  { id: 'tecno', n: 'Tecno', d: 'Orbitron nos títulos e Exo 2 no texto: ficção científica dos anos 2000.', g: 'Orbitron:wght@400..900&family=Exo+2:wght@400..800', ui: '"Exo 2"', disp: '"Orbitron"' },
  { id: 'pixel', n: 'Pixel', d: 'Pixelify Sans: letras de videogame e de tela de baixa resolução.', g: 'Pixelify+Sans:wght@400..700', ui: '"Pixelify Sans"', disp: '"Pixelify Sans"' },
  { id: 'tahoma', n: 'Tahoma e Verdana', d: 'As fontes de sistema dos computadores dos anos 2000.', ui: 'Tahoma,Verdana', disp: 'Verdana,Tahoma' },
  { id: 'trebuchet', n: 'Trebuchet', d: 'Trebuchet MS, a fonte dos sites e blogs dos anos 2000.', ui: '"Trebuchet MS"', disp: '"Trebuchet MS"' },
];
// Ícones dos instrumentos (mesa e prateleira): o desenho é o mesmo, muda o jeito (css/themes.css, data-icons).
export const ICONS = [
  { id: 'traco', n: 'Traço' }, { id: 'grosso', n: 'Traço grosso' }, { id: 'cheio', n: 'Preenchido' },
  { id: 'neon', n: 'Neon' }, { id: 'bolha', n: 'Bolha de vidro' }, { id: 'meus', n: 'Meus ícones' }, { id: 'sem', n: 'Sem ícones' },
];
export const SWATCHES = [
  ['#3dff7a', 'Verde'], ['#2de2ff', 'Ciano'], ['#3d7bff', 'Azul'], ['#a46bff', 'Roxo'],
  ['#ff3df2', 'Magenta'], ['#ff3b4d', 'Vermelho'], ['#ff8a1f', 'Laranja'], ['#ffe53b', 'Amarelo'],
];
const DEF = { theme: null, font: 'padrao', gfonts: [], icons: 'traco', icoTint: true, neon: null, neon2: null, finish: 'cromo', gloss: true, bg: 'fora', dim: 0.55, blur: 0 };
const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (v, a, b, d) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d);

// Só entram valores conhecidos: o que estiver estragado volta ao padrão.
function clean(s) {
  s = s && typeof s === 'object' ? s : {};
  return {
    theme: THEMES.some(t => t.id === s.theme) ? s.theme : null,
    font: FONTS.some(f => f.id === s.font) || validFont(s.font) ? s.font : DEF.font,
    gfonts: (Array.isArray(s.gfonts) ? s.gfonts : []).filter(n => validFont('g:' + n)).slice(-8),
    icoTint: s.icoTint !== false,
    icons: ICONS.some(i => i.id === s.icons) ? s.icons : DEF.icons,
    neon: HEX.test(s.neon) ? s.neon.toLowerCase() : null,
    neon2: HEX.test(s.neon2) ? s.neon2.toLowerCase() : null,
    finish: FINISHES.some(f => f.id === s.finish) ? s.finish : DEF.finish,
    gloss: s.gloss !== false,
    bg: s.bg === 'dentro' ? 'dentro' : 'fora',
    dim: clamp(s.dim, 0, 0.9, DEF.dim),
    blur: Math.round(clamp(s.blur, 0, 20, DEF.blur)),
  };
}
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
let skin = (() => { try { return clean(JSON.parse(read(KEY))); } catch { return clean(); } })();
let img = read(IMG); // a imagem já reduzida (dataURL), sem desfoque
export const skinNow = () => ({ ...skin, img: !!img });

// ---- cor legível: os botões acesos têm texto escuro em cima do neon, então um neon escuro demais é clareado.
const lum = hex => {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const mixWhite = (hex, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - t) + 255 * t).toString(16).padStart(2, '0')).join('');
export function readable(hex) {
  let t = 0, out = hex;
  while (lum(out) < 0.2 && t < 1) out = mixWhite(hex, (t += 0.05));
  return out;
}
// As tintas que a aparência troca (crate.js junta com as do disco).
export function skinInks() {
  const o = {};
  if (skin.neon) o.a = readable(skin.neon);
  if (skin.neon2) o.b = readable(skin.neon2);
  return o;
}

// ---- imagem: reduzida para no máximo 1600 px de lado, em JPEG, para caber no navegador.
const MAX = 1600;
const loadEl = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
export async function setImage(file) {
  if (!file || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return { ok: false, say: 'Escolha uma imagem PNG, JPEG, WebP ou GIF.' };
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { return { ok: false, say: 'Não deu para abrir essa imagem. Tente outra.' }; }
  const k = Math.min(1, MAX / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  img = c.toDataURL('image/jpeg', 0.85);
  let saved = true;
  try { localStorage.setItem(IMG, img); } catch { saved = false; }
  await apply();
  return { ok: true, saved, say: saved ? 'Imagem guardada neste navegador.' : 'A imagem é grande demais para guardar: vale até fechar a página.' };
}
export async function clearImage() {
  img = null;
  try { localStorage.removeItem(IMG); } catch { /* nada a apagar */ }
  await apply();
}

// Desfoque feito uma vez, na própria imagem (funciona igual atrás e dentro da mesa).
let blurred = { src: null, px: -1, url: null };
async function shownImage() {
  if (!img) return null;
  if (!skin.blur) return img;
  if (blurred.src === img && blurred.px === skin.blur) return blurred.url;
  const el = await loadEl(img), c = document.createElement('canvas'), g = c.getContext('2d'), p = skin.blur * 2;
  c.width = el.width;
  c.height = el.height;
  g.filter = `blur(${skin.blur}px)`;
  g.drawImage(el, -p, -p, el.width + 2 * p, el.height + 2 * p); // um pouco maior: a borda não fica transparente
  blurred = { src: img, px: skin.blur, url: c.toDataURL('image/jpeg', 0.85) };
  return blurred.url;
}

// ---- fonte: troca as variáveis --ui (texto) e --display (títulos); a do Google Fonts entra na primeira vez.
// Importada ('g:Nome' ou 'arq:id', js/ui/mylib.js): a mesma fonte no texto e nos títulos.
async function useFont(v) {
  const st = document.documentElement.style;
  if (validFont(v)) {
    const fam = await familyOf(v);
    if (v !== skin.font) return; // trocou de novo enquanto carregava
    if (!fam) return setSkin({ font: DEF.font }); // a fonte foi tirada
    st.setProperty('--ui', `${fam},system-ui,sans-serif`);
    st.setProperty('--display', `${fam},system-ui,sans-serif`);
    return;
  }
  const f = FONTS.find(x => x.id === v);
  if (!f?.ui) { st.removeProperty('--ui'); st.removeProperty('--display'); return; }
  if (f.g && !document.getElementById('font-' + f.id)) {
    const l = Object.assign(document.createElement('link'), { id: 'font-' + f.id, rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?family=${f.g}&display=swap` });
    document.head.append(l);
  }
  st.setProperty('--ui', `${f.ui},system-ui,sans-serif`);
  st.setProperty('--display', `${f.disp},system-ui,sans-serif`);
}

// ---- aplica no <html> e avisa a caixa de discos para repintar as tintas.
let applying = 0;
async function apply() {
  const html = document.documentElement, run = ++applying;
  html.dataset.finish = skin.finish;
  if (skin.theme) html.dataset.theme = skin.theme; else delete html.dataset.theme;
  if (skin.icons !== DEF.icons) html.dataset.icons = skin.icons; else delete html.dataset.icons;
  html.dataset.icotint = skin.icoTint ? '1' : '0';
  refreshIcons();
  useFont(skin.font);
  html.dataset.gloss = skin.gloss ? 'on' : 'off';
  html.style.setProperty('--skin-dim', skin.dim);
  const url = await shownImage().catch(() => img);
  if (run !== applying) return; // outra mudança chegou enquanto desfocava
  if (url) {
    html.style.setProperty('--skin-img', `url("${url}")`);
    html.dataset.bg = skin.bg;
  } else {
    html.style.removeProperty('--skin-img');
    delete html.dataset.bg;
  }
  emit('skin');
}

export async function setSkin(patch) {
  skin = clean({ ...skin, ...patch });
  try { localStorage.setItem(KEY, JSON.stringify(skin)); } catch { /* sem guardar: vale até fechar a página */ }
  await apply();
}
// Escolher um tema traz as cores e o acabamento dele (dá para mudar depois); sem tema, volta o Dark Aero com o neon do disco.
export async function setTheme(id) {
  const t = THEMES.find(x => x.id === id);
  await setSkin(t ? { theme: t.id, neon: t.neon, neon2: t.neon2, finish: t.finish, gloss: true } : { theme: null, neon: null, neon2: null, finish: DEF.finish });
}
export async function resetSkin() {
  await clearImage();
  await setSkin({ ...DEF });
}

// ---- o painel
const $ = id => document.getElementById(id);
const say = (id, s) => ($(id).textContent = s);
let pending = null; // instrumento esperando o arquivo do ícone
async function addGoogle() {
  const raw = $('skinGName').value;
  if (!raw.trim()) return say('skinFontSay', 'Digite o nome de uma fonte do Google Fonts.');
  say('skinFontSay', 'Procurando no Google Fonts…');
  const r = await checkGoogle(raw);
  if (r.v) {
    const n = r.v.slice(2);
    await setSkin({ font: r.v, gfonts: [...skin.gfonts.filter(x => x !== n), n] });
    $('skinGName').value = '';
  }
  say('skinFontSay', r.say);
}
async function delFont(v) {
  if (v.startsWith('arq:')) await dropFont(v.slice(4));
  await setSkin({ gfonts: skin.gfonts.filter(n => 'g:' + n !== v), ...(skin.font === v ? { font: DEF.font } : {}) });
  say('skinFontSay', 'Fonte tirada.');
}
const pct = v => `${Math.round(v * 100)}%`;
function sync() {
  const s = skin, cs = getComputedStyle(document.documentElement);
  const cur = k => (cs.getPropertyValue('--' + k).trim().match(/^#[0-9a-f]{6}$/i) || ['#ffffff'])[0];
  document.querySelectorAll('[data-neonmode]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.neonmode === 'minha') === !!(s.neon || s.neon2)));
  $('skinA').value = s.neon || cur('a');
  $('skinB').value = s.neon2 || cur('b');
  document.querySelectorAll('[data-swatch]').forEach(b => b.setAttribute('aria-pressed', b.dataset.swatch === s.neon));
  document.querySelectorAll('[data-fin]').forEach(b => b.setAttribute('aria-pressed', b.dataset.fin === s.finish));
  document.querySelectorAll('[data-themepick]').forEach(b => b.setAttribute('aria-pressed', b.dataset.themepick === (s.theme || '')));
  document.querySelectorAll('[data-fontpick]').forEach(b => b.setAttribute('aria-pressed', b.dataset.fontpick === s.font));
  const mine = [...s.gfonts.map(n => ({ v: 'g:' + n, n, d: 'Google Fonts' })), ...myFonts().map(f => ({ v: 'arq:' + f.id, n: f.name, d: 'arquivo' }))];
  $('skinMyFont').innerHTML = mine.map(f => `<span class="myfont"><button class="chip" data-fontpick="${f.v}" aria-pressed="false" title="${f.d}"><span data-notr>${f.n}</span></button><button class="icodel" data-fontdel="${f.v}" aria-label="Tirar a fonte" title="Tirar a fonte">✕</button></span>`).join('');
  $('skinMyFont').hidden = !mine.length;
  document.querySelectorAll('[data-fontpick]').forEach(b => b.setAttribute('aria-pressed', b.dataset.fontpick === s.font));
  document.querySelectorAll('[data-iconpick]').forEach(b => b.setAttribute('aria-pressed', b.dataset.iconpick === s.icons));
  $('skinIcoTint').checked = s.icoTint;
  $('skinIcoDrop').disabled = !iconCount();
  if ($('skinIcoList').closest('details').open) $('skinIcoList').innerHTML = iconListHTML();
  $('skinGloss').checked = s.gloss;
  document.querySelectorAll('[data-bgwhere]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.bgwhere === s.bg); b.disabled = !img; });
  $('skinDim').value = Math.round(s.dim * 100);
  $('skinDimO').textContent = pct(s.dim);
  $('skinBlur').value = s.blur;
  $('skinBlurO').textContent = `${s.blur} px`;
  ['skinDim', 'skinBlur', 'skinDrop'].forEach(id => ($(id).disabled = !img));
  const fix = [s.neon, s.neon2].filter(Boolean).some(h => readable(h) !== h);
  $('skinNote').textContent = fix ? 'Clareei um pouco a cor escolhida para o texto dos botões acesos continuar legível.' : '';
}

export function initSkin() {
  apply();
  loadMyLib().then(() => refreshIcons());
  const dlg = $('skinDlg');
  $('skinSw').innerHTML = SWATCHES.map(([h, n]) => `<button class="swatch" data-swatch="${h}" style="--sw:${h}" aria-pressed="false" aria-label="${n}" title="${n}"></button>`).join('');
  $('skinThm').innerHTML = [{ id: '', n: 'Dark Aero', d: 'O padrão: carcaça escura com borda de cromo e o neon do disco.' }, ...THEMES].map(t =>
    `<button class="thm" data-themepick="${t.id}" aria-pressed="false"><i aria-hidden="true"></i><b>${t.n}</b><small>${t.d}</small></button>`).join('');
  $('skinFont').innerHTML = FONTS.map(f => `<button class="chip" data-fontpick="${f.id}" aria-pressed="false" title="${f.d}">${f.n}</button>`).join('');
  $('skinIco').innerHTML = ICONS.map(i => `<button class="chip" data-iconpick="${i.id}" aria-pressed="false">${i.n}</button>`).join('');
  $('skinFin').innerHTML = FINISHES.map(f => `<button class="chip" data-fin="${f.id}" aria-pressed="false">${f.n}</button>`).join('');
  $('skinOpen').addEventListener('click', () => { sync(); $('skinImgSay').textContent = ''; dlg.showModal(); });
  $('skinClose').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', async e => {
    if (e.target === dlg) return dlg.close(); // clique fora
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.themepick !== undefined) await setTheme(t.dataset.themepick);
    else if (t.dataset.fontpick) await setSkin({ font: t.dataset.fontpick });
    else if (t.dataset.fontdel) await delFont(t.dataset.fontdel);
    else if (t.id === 'skinGAdd') await addGoogle();
    else if (t.dataset.icoset) { pending = t.dataset.icoset; return $('skinIcoOne').click(); }
    else if (t.dataset.icodel) { await dropIcon(t.dataset.icodel); say('skinIcoSay', 'Ícone tirado.'); }
    else if (t.id === 'skinIcoDrop') { await dropAllIcons(); say('skinIcoSay', 'Ícones importados tirados.'); if (skin.icons === 'meus') await setSkin({ icons: DEF.icons }); }
    else if (t.dataset.iconpick) await setSkin({ icons: t.dataset.iconpick });
    else if (t.dataset.neonmode === 'disco') await setSkin({ neon: null, neon2: null });
    else if (t.dataset.neonmode === 'minha') await setSkin({ neon: $('skinA').value });
    else if (t.dataset.swatch) await setSkin({ neon: t.dataset.swatch });
    else if (t.dataset.fin) await setSkin({ finish: t.dataset.fin });
    else if (t.dataset.bgwhere) await setSkin({ bg: t.dataset.bgwhere });
    else if (t.id === 'skinPick') return $('skinFile').click();
    else if (t.id === 'skinDrop') { await clearImage(); $('skinImgSay').textContent = 'Imagem tirada.'; }
    else if (t.id === 'skinReset') { await resetSkin(); $('skinImgSay').textContent = 'Aparência de volta ao padrão.'; }
    else return;
    sync();
  });
  $('skinA').addEventListener('input', async e => { await setSkin({ neon: e.target.value }); sync(); });
  $('skinB').addEventListener('input', async e => { await setSkin({ neon2: e.target.value }); sync(); });
  $('skinGloss').addEventListener('change', async e => { await setSkin({ gloss: e.target.checked }); sync(); });
  $('skinDim').addEventListener('input', async e => { await setSkin({ dim: e.target.value / 100 }); sync(); });
  $('skinBlur').addEventListener('change', async e => { await setSkin({ blur: +e.target.value }); sync(); });
  $('skinBlur').addEventListener('input', e => ($('skinBlurO').textContent = `${e.target.value} px`));
  $('skinGName').addEventListener('keydown', async e => { if (e.key === 'Enter') { e.preventDefault(); await addGoogle(); sync(); } });
  $('skinFontFile').addEventListener('change', async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    say('skinFontSay', 'Carregando a fonte…');
    const r = await addFontFile(f);
    if (r.v) await setSkin({ font: r.v });
    say('skinFontSay', r.say);
    sync();
  });
  $('skinIcoFile').addEventListener('change', async e => {
    const fs = [...e.target.files];
    e.target.value = '';
    if (!fs.length) return;
    say('skinIcoSay', 'Lendo os ícones…');
    const r = await importIcons(fs);
    if (r.n) await setSkin({ icons: 'meus' });
    say('skinIcoSay', r.say);
    sync();
  });
  $('skinIcoOne').addEventListener('change', async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f || !pending) return;
    const r = await setIcon(pending, f);
    pending = null;
    if (r.n) await setSkin({ icons: 'meus' });
    say('skinIcoSay', r.say);
    sync();
  });
  $('skinIcoTint').addEventListener('change', async e => { await setSkin({ icoTint: e.target.checked }); sync(); });
  $('skinIcoList').closest('details').addEventListener('toggle', sync);
  $('skinFile').addEventListener('change', async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    $('skinImgSay').textContent = 'Carregando a imagem…';
    const r = await setImage(f);
    $('skinImgSay').textContent = r.say;
    sync();
  });
}
