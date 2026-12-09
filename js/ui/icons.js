// Ícones dos instrumentos: um desenho pequeno ao lado do nome, na mesa e na prateleira, para reconhecer o som
// de relance (bumbo, caixa, prato, microfone...). Todos desenhados aqui, em traço, na cor do texto (currentColor).
// Grade de 24 x 24. Os instrumentos de pacote usam o ícone da categoria; os Samplers, uma onda; o Meu synth, um knob.
import { rowOf } from '../data/rows.js';

const D = {
  // ---- bateria
  kick: '<circle cx="12" cy="11" r="8.2"/><circle cx="12" cy="11" r="3"/><path d="M6.5 18.5 5 22M17.5 18.5 19 22"/>',
  snare: '<ellipse cx="12" cy="12" rx="8.5" ry="3"/><path d="M3.5 12v5c0 1.7 3.8 3 8.5 3s8.5-1.3 8.5-3v-5"/><path d="M6 3l5 7.5M18 3l-5 7.5"/>',
  clap: '<path d="M8.5 21c-2.6-1.6-4-4.2-4-7.4V9.3a1.4 1.4 0 0 1 2.8 0V13"/><path d="M7.3 12V5.7a1.4 1.4 0 0 1 2.8 0V11"/><path d="M10.1 11V4.6a1.4 1.4 0 0 1 2.8 0V11"/><path d="M12.9 11V6.4a1.4 1.4 0 0 1 2.8 0v7.4c0 3.9-2 6.5-5.4 7.2"/><path d="M18.5 3.5l1.6-1.6M19.4 7h2.3M17.8 9.6l1.8 1.2"/>',
  rim: '<ellipse cx="12" cy="14" rx="9" ry="3.6"/><path d="M3 14v2.5c0 2 4 3.6 9 3.6s9-1.6 9-3.6V14"/><path d="M2.5 7.5l17 6"/>',
  hat: '<path d="M3 9.2c2.6-2.4 15.4-2.4 18 0z"/><path d="M3 11.2c2.6 2.4 15.4 2.4 18 0z"/><path d="M12 4v3M12 13v9M8.5 22h7"/>',
  ohat: '<path d="M3 7c2.6-2.4 15.4-2.4 18 0z"/><path d="M3 13.5c2.6 2.4 15.4 2.4 18 0z"/><path d="M12 3v2M12 16v6M8.5 22h7M6 10h.01M12 10h.01M18 10h.01"/>',
  ride: '<path d="M1.8 11c3.5-3.6 16.9-3.6 20.4 0z"/><path d="M9.6 8.7a2.4 2.4 0 0 1 4.8 0"/><path d="M12 11v11M8.5 22h7"/>',
  crash: '<path d="M2.5 12.5c2.6-4.6 16.3-8.3 19-5.1z" /><path d="M12 10v12M8.5 22h7M3 5l2 2M20 13.5l1.8 1"/>',
  tom: '<ellipse cx="12" cy="7.5" rx="7.5" ry="2.7"/><path d="M4.5 7.5v7.5c0 1.5 3.4 2.7 7.5 2.7s7.5-1.2 7.5-2.7V7.5"/><path d="M12 17.7V22M8 7.5l-.6 8.8M16 7.5l.6 8.8"/>',
  // ---- percussão
  cow: '<path d="M8.2 5h7.6L19 19H5z"/><path d="M10 5V2.6h4V5"/><path d="M12 19v2.4"/>',
  shaker: '<ellipse cx="13" cy="11" rx="5" ry="7.6" transform="rotate(32 13 11)"/><path d="M8.6 18.2 5.3 21.5"/><path d="M2.5 9.5h2.4M3.4 5.4l2 1.2M2.8 13.6l2.2-.6"/>',
  conga: '<ellipse cx="12" cy="4.6" rx="5.5" ry="1.9"/><path d="M6.5 4.6C5.4 10.7 6.4 16 8.6 21.4h6.8c2.2-5.4 3.2-10.7 2.1-16.8"/><path d="M7 10.5h10"/>',
  clave: '<path d="M3.5 17.5 17.5 4.5" stroke-width="3"/><path d="M7 20.5 20.5 9" stroke-width="3"/>',
  pand: '<circle cx="12" cy="12" r="8.7"/><circle cx="12" cy="12" r="6"/><path d="M12 2.6v2.4M12 19v2.4M2.6 12H5M19 12h2.4"/>',
  agogo: '<path d="M7.5 2.5 5 14h5z"/><path d="M16.2 5.2 14 15h4.8z"/><path d="M7.5 14v3.5c0 3 9 3 9 0V15"/>',
  cuica: '<ellipse cx="12" cy="6.5" rx="7" ry="2.5"/><path d="M5 6.5v11c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-11"/><path d="M12 6.5v8M9.5 14.5c1.6 1.2 3.4 1.2 5 0"/>',
  // ---- melodia
  speaker: '<rect x="4.5" y="2.5" width="15" height="19" rx="2.5"/><circle cx="12" cy="14.5" r="4.4"/><circle cx="12" cy="14.5" r="1.2"/><circle cx="12" cy="6.6" r="1.4"/>',
  upright: '<path d="M12 1.8v7"/><path d="M12 8.8c-2.8 0-4 1.8-3.2 3.8-2.3 1-3.2 3.2-2.3 5.2 1.2 3 9.8 3 11 0 .9-2-.1-4.2-2.3-5.2.8-2-.4-3.8-3.2-3.8z"/><path d="M10 14.2v2.2M14 14.2v2.2M12 19.8v2.4"/>',
  piano: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M7.25 12v7M12 12v7M16.75 12v7"/><path d="M5.6 5v7h2.8V5M10.6 5v7h2.8V5M15.6 5v7h2.8V5" fill="currentColor"/>',
  organ: '<rect x="2.5" y="12" width="19" height="9" rx="1.5"/><path d="M7.25 16.5V21M12 16.5V21M16.75 16.5V21"/><path d="M4.5 12V6M8 12V3.5M11.5 12V5M15 12V3M18.5 12V5.5"/>',
  strings: '<path d="M9 2.2v7"/><path d="M9 9.2c-2.6 0-3.7 1.7-3 3.5-2.1.9-3 3-2.1 4.8 1.1 2.8 9.1 2.8 10.2 0 .9-1.8 0-3.9-2.1-4.8.7-1.8-.4-3.5-3-3.5z"/><path d="M7.4 14.4v2M10.6 14.4v2"/><path d="M16.5 21.5 21 3M18.4 21 22 6.5"/>',
  pad: '<path d="M2 8.5c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2.4 5-2.4"/><path d="M2 13c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2.4 5-2.4"/><path d="M2 17.5c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2.4 5-2.4"/>',
  darkpad: '<path d="M15.5 3.2a8.5 8.5 0 1 0 5.3 13.6A7 7 0 0 1 15.5 3.2z"/><path d="M8 13.5c1.5-1.6 3-1.6 4.5 0"/>',
  guitar: '<path d="M14 10 20.5 3.5M18.6 2.2l3.2 3.2"/><path d="M12.6 11.4c-1.5-1.6-4-1.7-5.3-.1-.6.8-.7 1.7-1.6 2.4-1.9 1.3-2 3.9-.3 5.5 1.6 1.7 4.2 1.6 5.5-.3.7-.9 1.6-1 2.4-1.6 1.6-1.3 1.5-3.8-.1-5.3z"/><circle cx="9.8" cy="15.2" r="1.5"/>',
  eguitar: '<path d="M14 10 20.5 3.5M18.6 2.2l3.2 3.2"/><path d="M12.6 11.4c-1.5-1.6-4-1.7-5.3-.1-.6.8-.7 1.7-1.6 2.4-1.9 1.3-2 3.9-.3 5.5 1.6 1.7 4.2 1.6 5.5-.3.7-.9 1.6-1 2.4-1.6 1.6-1.3 1.5-3.8-.1-5.3z"/><path d="M7.6 14.6l2 2M9.6 13l2 2"/>',
  solo: '<path d="M14 10 20.5 3.5M18.6 2.2l3.2 3.2"/><path d="M12.6 11.4c-1.5-1.6-4-1.7-5.3-.1-.6.8-.7 1.7-1.6 2.4-1.9 1.3-2 3.9-.3 5.5 1.6 1.7 4.2 1.6 5.5-.3.7-.9 1.6-1 2.4-1.6 1.6-1.3 1.5-3.8-.1-5.3z"/><path d="M7.6 14.6l2 2M9.6 13l2 2"/><path d="M4 2.5l.8 1.7 1.7.8-1.7.8L4 7.5l-.8-1.7L1.5 5l1.7-.8z" fill="currentColor"/>',
  pluck: '<path d="M2 12h3l1.5-7 2 14 2-11 2 7 2-4 2 2.5 1.5-1H22"/>',
  chop: '<rect x="8.5" y="2.5" width="7" height="11" rx="3.5"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/><path d="M2 7h3M2 11h2M19 7h3M20 11h2"/>',
  bellsyn: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l2 2H4z"/><path d="M10 21h4M12 3V5"/><path d="M20 3.5v3M18.5 5h3"/>',
  vibes: '<path d="M3.5 9v9M7.5 8v11M11.5 7v13M15.5 8v11M19.5 9v9" stroke-width="2.4"/><path d="M14 4.5 21 2"/><circle cx="13" cy="5" r="1.4" fill="currentColor"/>',
  flute: '<path d="M3 19.5 19.5 3" stroke-width="3.2"/><path d="M8 14.5h.01M10.5 12h.01M13 9.5h.01M15.5 7h.01" stroke="var(--deck,#000)" stroke-width="1.6"/>',
  square: '<path d="M2 16h3.5V8h5v8h5V8h5v8H22"/>',
  saw: '<path d="M2 18 7.5 6v12L13 6v12l5.5-12v12L22 10"/>',
  sawbass: '<path d="M2 17 8 9v8l6-8v8l6-8v8"/><path d="M2 21h20"/>',
  roll: '<path d="M2 15 7 8v7l5-7v7l5-7v7"/><path d="M18.5 6a4.5 4.5 0 1 1-1.3 8.6M19 3v3.3h-3.3"/>',
  rev: '<path d="M22 17 16 9v8l-6-8v8L4 9v8"/><path d="M5 3 2 6l3 3"/>',
  spiral: '<path d="M12 12a1.5 1.5 0 1 1 1.5 1.5A3 3 0 1 1 15 10.5a4.5 4.5 0 1 1-3-4.2 6 6 0 1 1-6 5.7"/>',
  knob: '<circle cx="12" cy="12" r="8.5"/><path d="M12 12 7.5 7.5" stroke-width="2.2"/><path d="M12 1.5v1.5M22.5 12H21M1.5 12H3M4.6 19.4l1-1M19.4 19.4l-1-1"/>',
  wave: '<path d="M1.5 12h2.5l1.8-5 2.4 10 2.4-13 2.4 15 2.4-11 1.8 6 1.2-2h2.6"/>',
  loop: '<path d="M4 12a6 6 0 0 1 10.6-3.9L17 10.5"/><path d="M17 5.5v5h-5"/><path d="M20 12a6 6 0 0 1-10.6 3.9L7 13.5"/><path d="M7 18.5v-5h5"/>',
  // ---- efeitos
  scratch: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M6.5 8.5a6.5 6.5 0 0 1 4-2.4M17.5 15.5a6.5 6.5 0 0 1-4 2.4"/><path d="M15 3.5l3.5.5-.5 3.5"/>',
  mic: '<rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5.8 11a6.2 6.2 0 0 0 12.4 0M12 17.2v4.3M8.5 21.5h7"/>',
  crackle: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M7 7h.01M16.5 6.5h.01M17 16h.01M6.5 16.5h.01M12 4.8h.01M19 11.5h.01" stroke-width="2.6"/>',
  riser: '<path d="M3 20 20 5"/><path d="M13.5 5H20v6.5"/>',
  sroll: '<ellipse cx="12" cy="14" rx="8.5" ry="2.8"/><path d="M3.5 14v3.5c0 1.6 3.8 2.8 8.5 2.8s8.5-1.2 8.5-2.8V14"/><path d="M6 3.5 8 9M10 3.5l2 5.5M14 3.5l2 5.5M18 3.5l2 5.5"/>',
  noise: '<path d="M1.5 12h1.4l1-5 1.3 9 1.1-12 1.3 14 1.2-10 1.1 7 1.2-11 1.3 13 1.1-8 1.2 6 1.2-9 1.1 11 1.2-7 1 4h1.6"/>',
  duck: '<path d="M2 4v16M2 20c3.4-8.6 5.8-11.5 9-12M11 4v16M11 20c3.4-8.6 5.8-11.5 9-12M20 4v16"/>',
  laugh: '<circle cx="12" cy="12" r="9"/><path d="M7.5 9.5c.6-1 1.8-1 2.4 0M14.1 9.5c.6-1 1.8-1 2.4 0"/><path d="M7.5 13.5h9a4.5 4.5 0 0 1-9 0z"/>',
  spring: '<path d="M7 3h10M7 21h10"/><path d="M8 3l8 3-8 3 8 3-8 3 8 3-8 3"/>',
  springeco: '<path d="M5 3h8M5 21h8"/><path d="M6 3l6 3-6 3 6 3-6 3 6 3-6 3"/><path d="M16 8a5 5 0 0 1 0 8M19 5.5a9 9 0 0 1 0 13"/>',
  jump: '<path d="M3 21h18"/><path d="M5 18c2-11 9-13 12-11"/><path d="M14 5l3.3 2-1.6 3.4"/><circle cx="5" cy="18" r="1.6" fill="currentColor"/>',
  bell: '<path d="M6 17v-5.5a6 6 0 0 1 12 0V17l2 2H4z"/><path d="M10 21.5h4M12 3V2"/><path d="M20.5 6.5l1.5-1M3.5 6.5 2 5.5"/>',
};

// Instrumento -> desenho.
const BY = {
  kick: 'kick', snare: 'snare', clap: 'clap', rim: 'rim', ch: 'hat', oh: 'ohat', ride: 'ride', crash: 'crash', tom: 'tom',
  cow: 'cow', shaker: 'shaker', conga: 'conga', clave: 'clave', pand: 'pand', agogo: 'agogo', cuica: 'cuica',
  bass: 'speaker', upright: 'upright', keys: 'piano', organ: 'organ', pad: 'strings', synthpad: 'pad', darkpad: 'darkpad',
  guitar: 'guitar', eguitar: 'eguitar', sologtr: 'solo', vibes: 'vibes', flute: 'flute', lead: 'square', supersaw: 'saw',
  synthbass: 'sawbass', housebass: 'organ', tekkbass: 'sawbass', rollbass: 'roll', rbass: 'rev', hypnolead: 'spiral', pluck: 'pluck', vocalchop: 'chop', bellsyn: 'bellsyn',
  scratch: 'scratch', vox: 'mic', crackle: 'crackle', riser: 'riser', snareroll: 'sroll', whitenoise: 'noise', sidechain: 'duck',
  laugh: 'laugh', boing: 'spring', boingeco: 'springeco', superjump: 'jump', bellshot: 'bell',
};
// Categoria do pacote importado -> desenho.
const CAT = { kick: 'kick', snare: 'snare', clap: 'clap', hat: 'hat', cym: 'crash', tom: 'tom', perc: 'conga', bass: 'speaker', mel: 'piano', vox: 'mic', loop: 'loop', fx: 'riser', etc: 'wave' };

export function iconName(k) {
  const r = rowOf(k);
  if (!r) return 'wave';
  if (r.pack) return CAT[r.cat] || 'wave';
  if (r.syn) return BY[k] || 'knob';
  if (r.smp) return 'wave';
  return BY[k] || 'wave';
}

export const ICON_NAMES = Object.keys(D);

// Ícones importados (js/ui/mylib.js): instrumento, ou 'd:' + desenho, -> endereço blob: da imagem. Só aparecem com o
// estilo "Meus ícones" da Aparência. Entram como imagem (máscara na cor do texto, ou a imagem como é), nunca como SVG na página.
const MY = new Map();
const myOf = k => MY.get(k) || MY.get('d:' + iconName(k));
export function setMyIcons(map) { MY.clear(); map.forEach((u, k) => MY.set(k, u)); refreshIcons(); }
// Redesenha os ícones que já estão na tela (ao trocar o estilo ou importar).
export function refreshIcons() { document.querySelectorAll('[data-ik]').forEach(el => { if (!el.closest('#skinIcoList')) el.outerHTML = iconOf(el.dataset.ik); }); }

export const iconSVG = name => `<svg class="ico" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${D[name] || D.wave}</svg>`;
// any: mostra o importado mesmo sem o estilo "Meus ícones" (a lista do painel).
export function iconOf(k, any = false) {
  const u = (any || document.documentElement.dataset.icons === 'meus') && myOf(k);
  if (u) return `<span class="ico icoimg" data-ik="${k}" style="--ii:url('${u}')" aria-hidden="true"></span>`;
  return iconSVG(iconName(k)).replace('<svg class="ico"', `<svg class="ico" data-ik="${k}"`);
}
