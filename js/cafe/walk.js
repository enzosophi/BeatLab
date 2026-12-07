// Modo cliente: andar pelo café na altura dos olhos. Teclado (WASD ou setas, Shift corre); a cabeça segue o mouse
// (no canto da tela ela continua girando) e arrastar também olha. No toque, arrastar no canto de baixo à esquerda
// anda (joystick) e no resto da tela olha. Perto do banco de concreto, E senta e E (ou andar) levanta.
// O corpo é um círculo de 25 cm que esbarra nas paredes e nos móveis listados abaixo.
import { T } from './three.js';
import { BENCH, COLUMN } from './room.js';

const EYE = 1.6, SEAT_EYE = 1.15, R = 0.25, WALK = 1.5, RUN = 3, NEAR = 1.1;
const B0 = [BENCH.x - BENCH.w / 2, BENCH.x + BENCH.w / 2, BENCH.z - BENCH.len / 2, BENCH.z + BENCH.len / 2];

// Obstáculos vistos de cima: retângulos [x0, x1, z0, z1] e círculos [x, z, raio]. Medidas da sala em metros.
const BOXES = [
  [-2.66, 2.66, -0.55, 0.55],   // balcão
  [-2.1, 1.9, -1.9, -1.48],     // bancada de trás
  [-2.95, 3.75, -6.2, -1.88],   // parede dos discos
  [3.7, 7.8, -3.55, -0.28],     // quina da direita
  B0,                           // banco de concreto
  [-5.85, -3.15, -5.55, -4.85], // caixas de som e rack
  [-2.58, -2.12, 0.75, 1.3],    // caixote de discos
  [6.5, 7.5, 6.85, 8.55],       // degrau de granito
];
const CIRCLES = [
  [COLUMN.x, COLUMN.z, COLUMN.r + 0.02],                           // coluna
  [-6.55, 0.35, 0.26], [-6.4, 1.75, 0.26], [-6.75, 2.75, 0.26],   // banquetas
  [-9.6, -4.4, 0.3], [-6.4, -5.5, 0.3], [-9.3, -1.4, 0.35], [-3.05, -0.95, 0.25], [-7.05, -4.85, 0.3], // plantas
  [-9.75, 0.2, 0.3], [-9.8, 1.55, 0.3], [-9.75, 2.6, 0.25], [-9.55, 8.1, 0.3], [-5.2, 8.15, 0.3], [-1.75, 8.3, 0.2], [1.75, 8.3, 0.2], [5.5, 8.25, 0.32],
  [6.65, 1.4, 0.35], [6.65, 3.1, 0.4], [6.65, 4.8, 0.3], [6.65, 6.4, 0.35],
];
const ROOM = [-10.15, 7.2, -5.9, 8.75]; // parede da esquerda, parede da direita, fundo, vidro da frente
const START = [0, 7.9];                 // na porta, de frente para o balcão

// Distância do ponto até a beira do banco (0 em cima dele).
const toBench = (x, z) => Math.hypot(Math.max(B0[0] - x, 0, x - B0[1]), Math.max(B0[2] - z, 0, z - B0[3]));

function blocked(x, z) {
  if (x < ROOM[0] + R || x > ROOM[1] - R || z < ROOM[2] + R || z > ROOM[3] - R) return true;
  if (BOXES.some(([a, b, c, d]) => x > a - R && x < b + R && z > c - R && z < d + R)) return true;
  return CIRCLES.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + R);
}

export function createWalker(canvas) {
  const pos = new T.Vector3(START[0], 0, START[1]), keys = new Set();
  let yaw = 0, pitch = -0.05, stick = null, bob = 0, on = false;
  let head = { x: 0, y: 0 }, aimX = 0, eye = EYE, seat = null; // seat: { at, back } enquanto está sentado
  const sitDown = () => {
    // Senta no lugar mais perto, virado para o lado de onde veio (o banco não tem encosto).
    const z = BENCH.seats.map(s => BENCH.z - BENCH.len / 2 + s).reduce((a, b) => (Math.abs(b - pos.z) < Math.abs(a - pos.z) ? b : a));
    const side = pos.x < BENCH.x ? -1 : 1;
    seat = { at: new T.Vector3(BENCH.x + side * 0.12, 0, z), back: pos.clone() };
    yaw = side > 0 ? -Math.PI / 2 : Math.PI / 2; head = { x: 0, y: 0 };
  };
  const standUp = () => { if (seat) { pos.copy(seat.back); seat = null; } };
  const toggleSeat = () => { if (seat) standUp(); else if (toBench(pos.x, pos.z) < NEAR) sitDown(); };

  const typing = e => e.target.closest?.('input,select,textarea');
  addEventListener('keydown', e => {
    if (!on || typing(e)) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) { keys.add(k); e.preventDefault(); }
    if (k === 'e' && !e.repeat) toggleSeat();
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
    // Começa na porta de entrada, de frente para o balcão.
    start() { seat = null; eye = EYE; head = { x: 0, y: 0 }; pos.set(START[0], 0, START[1]); yaw = Math.atan2(-(0 - pos.x), -(0.3 - pos.z)); pitch = -0.06; },
    pose(out) {
      const at = seat ? seat.at : pos, p = Math.max(-1.2, Math.min(1, pitch + head.y)), w = yaw + head.x;
      const c = Math.cos(p), y = eye + (seat ? 0 : Math.sin(bob) * 0.025);
      out.p.set(at.x, y, at.z);
      out.l.set(at.x - Math.sin(w) * c, y + Math.sin(p), at.z - Math.cos(w) * c);
    },
    enable(v) { on = v; keys.clear(); stick = null; seat = null; eye = EYE; },
    look(dx, dy) { yaw -= dx * 0.004; pitch = Math.max(-1.1, Math.min(0.9, pitch - dy * 0.003)); },
    // Cabeça seguindo o mouse: x e y de -1 a 1 (posição do ponteiro na tela). null = parado.
    aim(x, y) { aimX = x; head = { x: -x * 0.55, y: -y * 0.32 }; },
    get seated() { return !!seat; },
    toggleSeat,
    get nearBench() { return !seat && toBench(pos.x, pos.z) < NEAR; },
    update(dt, still) {
      if (!on) return false;
      eye += ((seat ? SEAT_EYE : EYE) - eye) * (1 - Math.exp(-dt * 8));
      // Ponteiro perto da beira da tela: continua virando para aquele lado.
      const edge = Math.max(0, Math.abs(aimX) - 0.72) / 0.28;
      if (edge) yaw -= Math.sign(aimX) * edge * 1.5 * dt;
      let f = 0, s = 0;
      if (keys.has('w') || keys.has('arrowup')) f += 1;
      if (keys.has('s') || keys.has('arrowdown')) f -= 1;
      if (keys.has('d') || keys.has('arrowright')) s += 1;
      if (keys.has('a') || keys.has('arrowleft')) s -= 1;
      if (stick) { f -= stick.y; s += stick.x; }
      const len = Math.hypot(f, s);
      if (len < 0.05) return !!edge;
      if (seat) { standUp(); return true; } // andar levanta do banco
      const speed = (keys.has('shift') ? RUN : WALK) * Math.min(1, len) / len, w = yaw + head.x;
      const fx = -Math.sin(w), fz = -Math.cos(w), rx = Math.cos(w), rz = -Math.sin(w);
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
