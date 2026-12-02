// Modo cliente: andar pelo café na altura dos olhos. Teclado (WASD ou setas, Shift corre), arrastar para olhar;
// no toque, arrastar no canto de baixo à esquerda anda (joystick) e no resto da tela olha.
// O corpo é um círculo de 25 cm que esbarra nas paredes e nos móveis listados abaixo.
import { T } from './three.js';

const EYE = 1.6, R = 0.25, WALK = 1.5, RUN = 3;

// Obstáculos vistos de cima: retângulos [x0, x1, z0, z1] e círculos [x, z, raio]. Medidas da sala em metros.
const BOXES = [
  [-2.66, 2.66, -0.55, 0.55],   // balcão
  [-2.1, 1.9, -1.9, -1.48],     // bancada de trás
  [-2.95, 3.75, -6.2, -1.88],   // parede dos discos
  [3.7, 7.8, -3.55, -0.28],     // quina da direita
  [-9.25, -6.55, -3.85, -2.95], // banco de concreto
  [-5.85, -3.15, -5.55, -4.85], // caixas de som e rack
  [-2.58, -2.12, 0.75, 1.3],    // caixote de discos
  [6.5, 7.5, 6.85, 8.55],       // degrau de granito
];
const CIRCLES = [
  [-7.3, 1.2, 0.48],                                              // coluna
  [-6.9, -2.2, 0.26], [-8.2, -2.1, 0.26], [-5.9, -2.9, 0.26],     // banquetas
  [-9.6, -4.4, 0.3], [-6.4, -5.5, 0.3], [-9.3, -1.4, 0.35], [-3.05, -0.95, 0.25], [-7.05, -4.85, 0.3], // plantas
  [6.65, 1.4, 0.35], [6.65, 3.1, 0.4], [6.65, 4.8, 0.3], [6.65, 6.4, 0.35],
];
const ROOM = [-10.15, 7.2, -5.9, 8.75]; // vidro da esquerda, parede da direita, fundo, vidro da frente

function blocked(x, z) {
  if (x < ROOM[0] + R || x > ROOM[1] - R || z < ROOM[2] + R || z > ROOM[3] - R) return true;
  if (BOXES.some(([a, b, c, d]) => x > a - R && x < b + R && z > c - R && z < d + R)) return true;
  return CIRCLES.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + R);
}

export function createWalker(canvas) {
  const pos = new T.Vector3(-4.2, 0, 7.9), keys = new Set();
  let yaw = 0, pitch = -0.05, stick = null, bob = 0, on = false;

  const typing = e => e.target.closest?.('input,select,textarea');
  addEventListener('keydown', e => {
    if (!on || typing(e)) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) { keys.add(k); e.preventDefault(); }
  });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());

  // Joystick de toque: canto de baixo à esquerda.
  canvas.addEventListener('pointerdown', e => {
    if (!on || e.pointerType !== 'touch') return;
    const r = canvas.getBoundingClientRect();
    if (e.clientX < r.left + r.width * 0.4 && e.clientY > r.top + r.height * 0.45) stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 };
  });
  canvas.addEventListener('pointermove', e => {
    if (!stick || e.pointerId !== stick.id) return;
    const k = 1 / 60;
    stick.x = Math.max(-1, Math.min(1, (e.clientX - stick.x0) * k));
    stick.y = Math.max(-1, Math.min(1, (e.clientY - stick.y0) * k));
  });
  const release = e => { if (stick && e.pointerId === stick.id) stick = null; };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);

  return {
    get active() { return on; },
    usesPointer: id => !!stick && stick.id === id, // o toque do joystick não gira a câmera
    // Começa na porta de entrada, olhando para o balcão.
    start() { pos.set(-4.2, 0, 7.9); yaw = Math.atan2(-(0 - pos.x), -(0.3 - pos.z)); pitch = -0.06; }, // olhando para o balcão (0; 0,3)
    pose(out) {
      const c = Math.cos(pitch), y = EYE + Math.sin(bob) * 0.025;
      out.p.set(pos.x, y, pos.z);
      out.l.set(pos.x - Math.sin(yaw) * c, y + Math.sin(pitch), pos.z - Math.cos(yaw) * c);
    },
    enable(v) { on = v; keys.clear(); stick = null; },
    look(dx, dy) { yaw -= dx * 0.004; pitch = Math.max(-1.1, Math.min(0.9, pitch - dy * 0.003)); },
    update(dt, still) {
      if (!on) return false;
      let f = 0, s = 0;
      if (keys.has('w') || keys.has('arrowup')) f += 1;
      if (keys.has('s') || keys.has('arrowdown')) f -= 1;
      if (keys.has('d') || keys.has('arrowright')) s += 1;
      if (keys.has('a') || keys.has('arrowleft')) s -= 1;
      if (stick) { f -= stick.y; s += stick.x; }
      const len = Math.hypot(f, s);
      if (len < 0.05) return false;
      const speed = (keys.has('shift') ? RUN : WALK) * Math.min(1, len) / len;
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const dx = (fx * f + rx * s) * speed * dt, dz = (fz * f + rz * s) * speed * dt;
      // Anda em cada eixo separado: esbarrando numa parede, ainda desliza ao longo dela.
      if (!blocked(pos.x + dx, pos.z)) pos.x += dx;
      if (!blocked(pos.x, pos.z + dz)) pos.z += dz;
      if (!still) bob += dt * speed * 5.5;
      return true;
    },
    position: () => pos.clone(), // usado nos testes
  };
}
