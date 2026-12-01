// Seletor de banco de sons, com aviso de carregando / falha.
import { state, style, bank, on, selectBank } from '../state.js';
import { BANKS } from '../data/banks.js';

const box = document.getElementById('banks');
const msg = document.getElementById('bankMsg');
const TEXT = {
  loading: 'Carregando… por enquanto toca o sintetizado.',
  partial: 'Alguns sons não carregaram e tocam o sintetizado; clique de novo para tentar.',
  error: 'Não deu para carregar. Tocando o sintetizado; clique de novo para tentar.',
  ready: '',
};

function sync() {
  box.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.b === state.bank));
  const own = BANKS.find(b => b.id === (style().bank || 'synth'));
  box.querySelector('[data-b=auto]').textContent = `Do estilo: ${own.nome}`;
}

export function initBanks() {
  box.innerHTML = '<button class="chip" data-b="auto"></button>' + BANKS.map(b => `<button class="chip" data-b="${b.id}">${b.nome}</button>`).join('');
  box.addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) selectBank(b.dataset.b); });
  // Ignora avisos de um banco que já não é o escolhido.
  on('bankstatus', ({ id, status, reason }) => {
    if (id === bank().id) msg.textContent = TEXT[status] + (reason ? ` Motivo: ${reason}` : '');
  });
  on('bank', sync);
  on('style', sync);
  sync();
}
