// Equipamento da sala: caixas de som de PA, pendentes industriais e luminárias quadradas de teto.
import { T, std, add, box, cyl, ball } from './three.js';
import { field, paint, tex, normalMap } from './noise.js';
import { speckle } from './textures.js';

let grilleMaps, glowMap;

// Tela de metal da frente da caixa: furinhos redondos em colmeia (um furo a cada ~5 mm).
function grille() {
  const S = 256, P = 16, n = field(S, S, 8, 8, 2, 111), ht = new Float32Array(S * S);
  const map = tex(paint(S, S, (i, x, y, c) => {
    const row = Math.floor(y / (P * 0.866)), ox = row % 2 ? P / 2 : 0, cy = (row + 0.5) * P * 0.866;
    const cx = Math.round((x - ox) / P) * P + ox, d = Math.hypot(x - cx, y - cy) / (P * 0.36);
    const hole = d < 1 ? 1 - d * d : 0;
    ht[i] = 1 - hole;
    const k = hole ? 6 + (1 - hole) * 16 : 58 + (n[i] - 0.5) * 14;
    c[0] = c[1] = c[2] = k;
  }));
  return { map, normalMap: normalMap(ht, S, S, 4) };
}

export function glow() {
  if (glowMap) return glowMap;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const q = c.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  q.fillStyle = gr; q.fillRect(0, 0, 64, 64);
  return (glowMap = new T.CanvasTexture(c));
}

// Caixa de PA: gabinete que afina para trás (trapézio), pintura texturizada, tela furada na frente inteira,
// alça embutida na lateral e pezinhos. Os falantes ficam atrás da tela; `cones` recebe marcadores invisíveis
// no lugar deles, de onde saem as ondas no bumbo.
export function speaker(g, contact, x, z, ry, cones, h = 0.86) {
  const s = new T.Group(), W = 0.5, Wb = 0.34, D = 0.44, r = 0.025;
  s.position.set(x, 0, z); s.rotation.y = ry;
  const shape = new T.Shape(), pts = [[-W / 2, -D / 2], [W / 2, -D / 2], [Wb / 2, D / 2], [-Wb / 2, D / 2]]; // virado com rotateX: y negativo vira a frente
  shape.moveTo(...pts[0]); pts.slice(1).forEach(p => shape.lineTo(...p)); shape.closePath();
  const geo = new T.ExtrudeGeometry(shape, { depth: h - 0.05, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelOffset: -r, bevelSegments: 3, curveSegments: 4 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, 0.035, 0);
  const paintM = std('#1c1c1e', 0.85, 0, speckle(6, 6));
  add(s, geo, paintM, 0, 0, 0);

  // Tela: um pouco à frente da face, com borda.
  grilleMaps ||= grille();
  const gm = grilleMaps.map.clone(), gn = grilleMaps.normalMap.clone();
  [gm, gn].forEach(t => { t.repeat.set(W / 0.08, h / 0.08); t.needsUpdate = true; });
  add(s, new T.PlaneGeometry(W - 0.04, h - 0.04), std('#ffffff', 0.78, 0.25, { map: gm, normalMap: gn, envMapIntensity: 0.4 }), 0, 0.035 + h / 2, D / 2 + r + 0.002, false);
  // Plaquinha lisa embaixo, sem marca.
  add(s, box(0.09, 0.016, 0.003), std('#b7b9bc', 0.3, 0.9), 0, 0.09, D / 2 + r + 0.004, false);

  // Alça embutida nas duas laterais.
  const ang = Math.atan2((W - Wb) / 2, D);
  [-1, 1].forEach(sd => {
    const hd = new T.Group();
    hd.position.set(sd * (W + Wb) / 4 + sd * 0.012, 0.035 + h * 0.62, 0);
    hd.rotation.y = sd * ang;
    add(hd, box(0.02, 0.16, 0.1), std('#0b0b0c', 0.9), 0, 0, 0, false);
    add(hd, box(0.024, 0.03, 0.08), std('#2a2a2d', 0.6), 0, 0.03, 0, false);
    s.add(hd);
  });
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => add(s, cyl(0.025, 0.028, 0.035, 14), std('#0a0a0a', 0.7), a * (b < 0 ? Wb : W) * 0.38, 0.017, b * D * 0.38));

  // Marcadores dos falantes (grave embaixo, agudo em cima), invisíveis atrás da tela.
  [[0.36, 0.16], [0.72, 0.07]].forEach(([y, rad]) => {
    const m = add(s, cyl(rad, rad, 0.01, 24), new T.MeshBasicMaterial({ visible: false }), 0, 0.035 + h * y, D / 2 + r + 0.004, false);
    m.rotation.x = Math.PI / 2;
    cones.push(m);
  });
  g.add(s);
  contact(g, x, z, 0.62, 0.62, 0.75);
}

// Pendente industrial: sino de metal escuro por fora, claro por dentro, com a lâmpada aparecendo embaixo.
export function pendant(g, x, y, z, ceiling = 7) {
  const P = (a, b) => new T.Vector2(a, b);
  // Perfil de sino: pescoço curto, cúpula arredondada e boca larga.
  const prof = [P(0.02, 0), P(0.024, -0.03), P(0.045, -0.05), P(0.09, -0.075), P(0.13, -0.11), P(0.16, -0.155), P(0.175, -0.2), P(0.18, -0.225), P(0.186, -0.232)];
  // O torno gera as faces viradas para dentro: por fora usa os dois lados, e a parte de dentro só o lado de dentro.
  const outer = std('#2a2622', 0.4, 0.8, { side: T.DoubleSide }), inner = std('#f3e2c4', 0.5, 0.1, { emissive: '#ffcf8a', emissiveIntensity: 0.45 });
  add(g, new T.LatheGeometry(prof, 40), outer, x, y, z);
  add(g, new T.LatheGeometry(prof.map(p => P(Math.max(0.001, p.x - 0.004), p.y)), 40), inner, x, y, z, false);
  add(g, cyl(0.022, 0.022, 0.05, 16), std('#3a332b', 0.4, 0.8), x, y + 0.02, z);
  add(g, cyl(0.003, 0.003, ceiling - y, 6), std('#111', 0.6), x, (ceiling + y) / 2, z, false);
  // Lâmpada de filamento: ovo âmbar e brilhante.
  add(g, ball(0.055, 20), new T.MeshBasicMaterial({ color: new T.Color(3.2, 2.2, 1.1) }), x, y - 0.19, z, false).scale.set(1, 1.2, 1);
  const h = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: '#ffc77a', transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.55 }));
  h.position.set(x, y - 0.19, z); h.scale.setScalar(0.6);
  const l = new T.SpotLight('#ffdcb4', 6, 4.5, 0.85, 0.85, 1.7);
  l.position.set(x, y - 0.12, z); l.target.position.set(x, 0.5, z);
  g.add(h, l, l.target);
}

// Luminária de sobrepor quadrada: caixa preta rente ao forro, com a lente redonda acesa.
export function downlight(g, x, y, z) {
  add(g, box(0.2, 0.045, 0.2), std('#121213', 0.55, 0.2), x, y - 0.0225, z, false);
  add(g, cyl(0.055, 0.055, 0.004, 24), new T.MeshBasicMaterial({ color: new T.Color(2.6, 2.4, 2.1) }), x, y - 0.046, z, false);
  const h = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: '#fff0d8', transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.35 }));
  h.position.set(x, y - 0.06, z); h.scale.setScalar(0.32);
  g.add(h);
}
