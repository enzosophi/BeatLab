// Visor dos sons: mostra o kit em uso; as setas (ou um clique no visor) passam para o próximo.
import { state, style, bank, on, selectBank } from '../state.js';
import { BANKS } from '../data/banks.js';
import { lcdText, lcdFlag } from './lcd.js';

const $ = id => document.getElementById(id);
const lcd = $('bankLcd'), msg = $('bankMsg'), say = $('bankSay');
const order = () => ['auto', ...BANKS.map(b => b.id)], WIDTH = 12; // os pacotes importados entram no fim
const TEXT = {
  partial: 'Alguns sons não carregaram e tocam o sintetizado; troque de kit e volte para tentar de novo.',
  error: 'Não deu para carregar. Tocando o sintetizado; troque de kit e volte para tentar de novo.',
};

function sync() {
  const b = bank(), auto = state.bank === 'auto';
  lcdText(lcd, b.nome, WIDTH);
  lcdFlag(lcd, 'auto', auto);
  lcdFlag(lcd, 'synth', !b.f);
  lcdFlag(lcd, 'sample', !!b.f);
  lcd.title = b.pack ? `Seu pacote: ${b.nome}. Clique ou use as setas para trocar o kit` : 'Clique ou use as setas para trocar o kit';
  say.textContent = `Sons: ${auto ? 'do estilo, ' : ''}${b.nome}`;
}

const step = d => { const o = order(); selectBank(o[(Math.max(0, o.indexOf(state.bank)) + d + o.length) % o.length]); };

export function initBanks() {
  $('bankPrev').addEventListener('click', () => step(-1));
  $('bankNext').addEventListener('click', () => step(1));
  lcd.addEventListener('click', () => step(1));
  lcd.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, Enter: 1 }[e.key];
    if (d) { e.preventDefault(); step(d); }
  });
  // Ignora avisos de um banco que já não é o escolhido.
  on('bankstatus', ({ id, status, reason }) => {
    if (id !== bank().id) return;
    lcdFlag(lcd, 'load', status === 'loading');
    lcdFlag(lcd, 'err', status === 'error' || status === 'partial');
    msg.textContent = TEXT[status] ? TEXT[status] + (reason ? ` Motivo: ${reason}` : '') : '';
  });
  on('bank', sync);
  on('style', sync);
  sync();
}
