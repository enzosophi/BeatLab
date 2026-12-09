// Nomes dos instrumentos em inglês, como aparecem em DAWs, kits e tutoriais. O botão de idioma (PT/EN) troca os nomes
// da tela inteira (prateleira, mesa, mixer e painéis) e, por js/ui/lang.js, os outros textos do estúdio; a escolha
// fica guardada neste navegador.
import { emit } from '../state.js';
import { ROWS, rowOf } from './rows.js';

export const EN = {
  kick: 'Kick', snare: 'Snare', clap: 'Clap', rim: 'Rimshot', ch: 'Closed hi-hat', oh: 'Open hi-hat',
  ride: 'Ride', crash: 'Crash', tom: 'Tom',
  cow: 'Cowbell', shaker: 'Shaker', conga: 'Conga', clave: 'Clave', pand: 'Tambourine', agogo: 'Agogo bell', cuica: 'Cuica',
  bass: '808 bass', upright: 'Upright bass', synthbass: 'Synth bass', housebass: 'House bass', tekkbass: 'Hardtekk bass', rollbass: 'Rolling bass', rbass: 'Reverse bass',
  keys: 'Electric piano', organ: 'Organ', pad: 'Strings', synthpad: 'Synth pad', darkpad: 'Dark pad',
  guitar: 'Acoustic guitar', eguitar: 'Electric guitar', sologtr: 'Lead guitar', vibes: 'Vibraphone', flute: 'Flute',
  lead: 'Synth lead', supersaw: 'Supersaw', hypnolead: 'Hypnotic lead', pluck: 'Pluck', vocalchop: 'Vocal chop', bellsyn: 'Bell synth',
  scratch: 'Scratch', vox: 'Vocal shout',  crackle: 'Vinyl crackle', riser: 'Riser', snareroll: 'Snare roll',
  whitenoise: 'White noise', sidechain: 'Sidechain',
  laugh: 'Laugh', boing: 'Boing', boingeco: 'Delayed boing', superjump: 'Superjump', bellshot: 'Hardtekk bell shot',
  syn1: 'My synth 1', syn2: 'My synth 2',
};
ROWS.filter(r => r.smp).forEach(r => { EN[r.k] = r.n; }); // Sampler 1, 2, 3... é igual nas duas línguas

let lang = 'pt';
try { if (localStorage.getItem('beatlab.names') === 'en') lang = 'en'; } catch { /* sem armazenamento: fica em português */ }

export const namesLang = () => lang;
export const nameOf = k => (lang === 'en' ? EN[k] : rowOf(k).n) || rowOf(k).n;
// O nome no outro idioma, se for diferente (para mostrar entre parênteses na dica).
export const otherName = k => { const o = lang === 'en' ? rowOf(k).n : EN[k]; return o && o !== nameOf(k) ? o : ''; };

export function setNamesLang(l) {
  lang = l === 'en' ? 'en' : 'pt';
  try { localStorage.setItem('beatlab.names', lang); } catch { /* ignora */ }
  emit('pattern'); // redesenha mesa, mixer, lista de sons e prateleira com os nomes novos
  emit('lang'); // e troca os textos do estúdio (js/ui/lang.js)
}
