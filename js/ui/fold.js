// Painéis que recolhem para sobrar menos rolagem: a prateleira de Instrumentos (seta ao lado do título) e o Mixer
// (o próprio título abre e fecha). As Partes cuidam da seta delas em parts.js. O estado fica guardado no navegador.
const KEY = 'beatlab.fold';
const folds = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(folds)); } catch { /* sem armazenamento */ } };

export function initFolds() {
  const pal = document.querySelector('.palette'), btn = document.getElementById('palFold');
  const show = () => {
    pal.classList.toggle('fold', !!folds.pal);
    btn.setAttribute('aria-expanded', !folds.pal);
  };
  btn.addEventListener('click', () => { folds.pal = !folds.pal; save(); show(); });
  show();

  const mix = document.querySelector('details.mixer');
  if (folds.mix) mix.open = false;
  mix.addEventListener('toggle', () => { folds.mix = !mix.open; save(); });
}
