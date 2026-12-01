// Seletor de banco de sons, com aviso de carregando / falha.
import { state, on, selectBank } from '../state.js';
import { BANKS } from '../data/banks.js';

const box = document.getElementById('banks');
const msg = document.getElementById('bankMsg');
const TEXT = {
  loading: 'Carregando… por enquanto toca o sintetizado.',
  partial: 'Alguns sons não carregaram e tocam o sintetizado; clique de novo para tentar.',
  error: 'Não deu para carregar. Tocando o sintetizado; clique de novo para tentar.',
  ready: '',
};

const sync = () => box.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.b === state.bank));

export function initBanks() {
  box.innerHTML = BANKS.map(b => `<button class="chip" data-b="${b.id}">${b.nome}</button>`).join('');
  box.addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) selectBank(b.dataset.b); });
  // Ignora avisos de um banco que já não é o escolhido.
  on('bankstatus', ({ id, status, reason }) => {
    if (id === state.bank) msg.textContent = TEXT[status] + (reason ? ` Motivo: ${reason}` : '');
  });
  on('bank', sync);
  sync();
}
