// Tap tempo: bata no botão no ritmo da música e o andamento vira a média dos últimos toques.
// Uma pausa maior que 2 segundos começa uma contagem nova. O resultado fica entre 60 e 180 BPM (os limites
// do botão de andamento); toques mais rápidos ou mais lentos que isso são entendidos no dobro ou na metade,
// como em meio tempo ou tempo dobrado.
import { state, emit } from '../state.js';

const RESET_MS = 2000, KEEP = 6, MIN = 60, MAX = 180;
let taps = [];

// Média dos intervalos dos últimos toques, levada para dentro da faixa do botão.
export function bpmFromTaps(times) {
  if (times.length < 2) return null;
  const gaps = times.slice(1).map((t, i) => t - times[i]), ms = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  let bpm = 60000 / ms;
  while (bpm > MAX) bpm /= 2;
  while (bpm < MIN) bpm *= 2;
  return Math.round(Math.min(MAX, Math.max(MIN, bpm)));
}

export function initTap() {
  const btn = document.getElementById('tap'), say = document.getElementById('tapSay');
  const hit = () => {
    const now = performance.now();
    if (taps.length && now - taps.at(-1) > RESET_MS) taps = [];
    taps = [...taps, now].slice(-KEEP);
    btn.classList.remove('flash');
    void btn.offsetWidth; // reinicia a animação do piscar
    btn.classList.add('flash');
    const bpm = bpmFromTaps(taps);
    if (bpm === null) { say.textContent = 'Continue batendo no ritmo'; return; }
    state.bpm = bpm;
    emit('tempo');
    say.textContent = `${bpm} BPM`;
  };
  // No aperto, sem esperar o clique: o atraso do clique atrapalharia a precisão.
  btn.addEventListener('pointerdown', e => { if (!e.button) { e.preventDefault(); hit(); } });
  btn.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); hit(); } });
}
