// Plantas do café: vasos de concreto em três formas, terra com montinho e pedrinhas, e as folhas que balançam.
import { T, std, add, ball, box, tube } from './three.js';
import { leaf as leafMaps, concrete } from './textures.js';
import { field, paint, tex, normalMap, rescale } from './noise.js';
import { contact } from './room.js';

let leafTex, soilTex, potMat;

// Vento leve do ar-condicionado: as folhas balançam, mais na ponta que no talo. `sway.value` = tempo em segundos.
export const sway = { value: 0 }, swayAmp = { value: 1 };
function swaying(mat) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uT = sway; sh.uniforms.uA = swayAmp;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uA;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        float ph = dot(instanceMatrix[3].xyz, vec3(3.1, 1.7, 2.3)), tip = position.y * position.y * uA;
        transformed.z += (sin(uT * 1.3 + ph) * 0.6 + sin(uT * 3.1 + ph * 1.7) * 0.25) * 0.13 * tip;
        transformed.x += sin(uT * 1.05 + ph * 0.7) * 0.07 * tip;
        #endif`);
  };
  return mat;
}

// Terra: marrom escuro com torrões, grãos claros de perlita e lascas de casca.
function soil() {
  const S = 256, a = field(S, S, 12, 12, 3, 101), b = field(S, S, 60, 60, 1, 103), ht = new Float32Array(S * S);
  const map = tex(paint(S, S, (i, x, y, c) => {
    const q = Math.random(), perlite = q > 0.985, bark = b[i] > 0.74;
    ht[i] = a[i] * 0.6 + b[i] * 0.3 + (perlite ? 0.3 : 0) + q * 0.08;
    const k = 0.55 + a[i] * 0.55 + (q - 0.5) * 0.25;
    if (perlite) { c[0] = 205; c[1] = 200; c[2] = 190; return; }
    c[0] = (bark ? 92 : 58) * k; c[1] = (bark ? 58 : 40) * k; c[2] = (bark ? 38 : 28) * k;
  }));
  return { map, normalMap: normalMap(ht, S, S, 3) };
}

// Perfil do vaso (raio, altura) de baixo até a borda, mais a parede de dentro. Devolve também onde fica a terra.
function potProfile(kind, s) {
  const V = (x, y) => new T.Vector2(x, y), t = 0.014 * s;
  if (kind === 'bola') {
    const R = 0.27 * s, c = 0.9 * R, pts = [V(0.001, 0)];
    for (let a = -64; a <= 49.5; a += 6) pts.push(V(R * Math.cos((a * Math.PI) / 180), c + R * Math.sin((a * Math.PI) / 180)));
    const top = pts.at(-1);
    pts.push(V(top.x - t, top.y), V(top.x - t * 1.6, top.y - 0.07 * s));
    return { pts, width: R, rim: top.x - t, soilY: top.y - 0.04 * s };
  }
  const R = kind === 'alto' ? 0.17 * s : 0.21 * s, H = kind === 'alto' ? 0.66 * s : 0.4 * s;
  const pts = [V(0.001, 0), V(R - 0.01, 0), V(R, 0.008), V(R, H - 0.004), V(R - 0.003, H), V(R - t, H), V(R - t, H - 0.1 * s)];
  return { pts, width: R, rim: R - t, soilY: H - 0.035 * s };
}

// Vaso de concreto cinza com a terra dentro (montinho no meio, pedrinhas e lascas por cima).
function pot(g, x, z, s, kind, rnd) {
  const { pts, width, rim, soilY } = potProfile(kind, s);
  potMat ||= std('#929290', 1, 0, { ...rescale(concrete(), 0.9, 0.4), normalScale: new T.Vector2(0.5, 0.5), side: T.DoubleSide });
  add(g, new T.LatheGeometry(pts, 56), potMat, x, 0, z);
  contact(g, x, z, width * 2.2, width * 2.2, 0.65);

  const r = rim - 0.002, geo = new T.RingGeometry(0.0005, r, 40, 6), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i), py = p.getY(i), d = Math.hypot(px, py) / r;
    p.setZ(i, 0.018 * s * (1 - d * d) + Math.sin(px * 90 + py * 60) * 0.002 * s);
  }
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  add(g, geo, std('#ffffff', 0.97, 0, (soilTex ||= soil())), x, soilY, z, false);

  // Pedrinhas e lascas de casca soltas por cima da terra.
  const pebbles = new T.InstancedMesh(ball(1, 8), std('#bdb8ae', 0.8), 9), chips = new T.InstancedMesh(box(1, 1, 1), std('#6b4128', 0.9), 7), o = new T.Object3D(), c = new T.Color();
  [[pebbles, 9], [chips, 7]].forEach(([m, n], kindIdx) => {
    for (let i = 0; i < n; i++) {
      const a = rnd(6.28), d = Math.sqrt(rnd(0.05, 0.85)) * r;
      o.position.set(x + Math.cos(a) * d, soilY + 0.018 * s * (1 - (d / r) ** 2) + 0.002, z + Math.sin(a) * d);
      o.rotation.set(rnd(0.4), rnd(3), rnd(0.4));
      if (kindIdx) o.scale.set(rnd(0.014, 0.026) * s, 0.003, rnd(0.008, 0.014) * s);
      else o.scale.set(rnd(0.006, 0.012) * s, rnd(0.004, 0.007) * s, rnd(0.006, 0.011) * s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.setHSL(kindIdx ? rnd(0.05, 0.08) : rnd(0.08, 0.12), kindIdx ? 0.4 : 0.05, kindIdx ? rnd(0.18, 0.3) : rnd(0.55, 0.8)));
    }
    m.receiveShadow = true;
    g.add(m);
  });
  return soilY;
}

// Folha: losango arredondado com a base na origem e a ponta em y = 1, curvada para baixo.
function leafGeo(width) {
  const geo = new T.PlaneGeometry(1, 1, 4, 8), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = p.getY(i) + 0.5, w = Math.sin(Math.PI * Math.min(1, v * 0.96 + 0.03)) * width + 0.006; // nunca fecha de todo: largura zero quebraria o relevo
    p.setXYZ(i, p.getX(i) * 2 * w, v, -0.35 * v * v + Math.abs(p.getX(i)) * 0.12);
  }
  geo.computeVertexNormals();
  return geo;
}

const UP = new T.Vector3(0, 1, 0);
// Põe uma folha com a base em `at`, apontando para `dir`, girada `roll` em volta do próprio eixo.
function placeLeaf(o, at, dir, roll, size) {
  o.position.copy(at);
  o.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
  o.rotateY(roll);
  o.scale.setScalar(size);
  o.updateMatrix();
}

// kind: 'copa' (arvorezinha de tronco e galhos) ou 'folha' (folhas grandes saindo da terra).
// vase: 'cilindro', 'alto' ou 'bola'.
export function plant(g, x, z, s, kind, rnd, vase = 'cilindro') {
  const soilY = pot(g, x, z, s, vase, rnd), pg = new T.Group();
  pg.position.y = soilY - 0.35 * s; // a planta foi desenhada com a terra em 0,35 × escala
  g.add(pg);
  const big = kind === 'folha', bark = std('#5a4632', 1), V = (a, b, c) => new T.Vector3(a, b, c), c = new T.Color(), o = new T.Object3D();
  const mat = swaying(std(big ? '#8fb27f' : '#a6bf92', 0.5, 0, { side: T.DoubleSide, ...(leafTex ||= leafMaps()) }));
  const spots = []; // [base, direção, giro, tamanho]

  if (big) {
    // Folhas grandes saindo direto da terra, cada uma no seu talo.
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + rnd(0.4), h = rnd(0.5, 0.95) * s, base = V(x + Math.sin(a) * 0.05 * s, h, z + Math.cos(a) * 0.05 * s);
      add(pg, tube([[x, 0.33 * s, z], [x + Math.sin(a) * 0.02, h * 0.7, z + Math.cos(a) * 0.02], [base.x, base.y, base.z]], 0.011 * s, 8, 5), mat);
      spots.push([base, V(Math.sin(a) * rnd(0.3, 0.7), 1, Math.cos(a) * rnd(0.3, 0.7)), rnd(-0.4, 0.4), rnd(0.65, 0.95) * s]);
    }
  } else {
    // Tronco, galhos que saem dele, e folhas presas nos galhos (alternadas) e em tufos nas pontas.
    const trunk = new T.CatmullRomCurve3([V(x, 0.3 * s, z), V(x + 0.03 * s, 0.9 * s, z), V(x - 0.02 * s, 1.6 * s, z), V(x - 0.01 * s, 1.78 * s, z + 0.01)]);
    add(pg, new T.TubeGeometry(trunk, 16, 0.018 * s, 7), bark);
    for (let b = 0; b < 12; b++) {
      const t = 0.32 + (b / 12) * 0.62 + rnd(0.04), a = b * 2.4 + rnd(0.5), start = trunk.getPoint(t);
      const len = (0.16 + rnd(0.18)) * s * (1.25 - t * 0.55), out = V(Math.sin(a), 0.55 + rnd(0.35), Math.cos(a)).normalize();
      const end = start.clone().addScaledVector(out, len), mid = start.clone().lerp(end, 0.5).add(V(0, 0.025 * s, 0));
      const branch = new T.QuadraticBezierCurve3(start, mid, end);
      add(pg, new T.TubeGeometry(branch, 6, 0.0065 * s, 5), bark);
      for (let k = 0; k < 4; k++) {
        const u = 0.35 + k * 0.2, at = branch.getPoint(u), side = k % 2 ? 1 : -1;
        const dir = out.clone().applyAxisAngle(UP, side * rnd(0.6, 1.1)).add(V(0, 0.35, 0));
        spots.push([at, dir, rnd(-0.6, 0.6), rnd(0.14, 0.2) * s]);
      }
      for (let k = 0; k < 3; k++) spots.push([end, out.clone().add(V(rnd(-0.5, 0.5), 0.7, rnd(-0.5, 0.5))), rnd(3), rnd(0.15, 0.22) * s]);
    }
    const top = trunk.getPoint(1);
    for (let k = 0; k < 7; k++) spots.push([top, V(Math.sin(k * 0.9) * 0.6, 1, Math.cos(k * 0.9) * 0.6), rnd(3), rnd(0.15, 0.21) * s]);
  }

  const m = new T.InstancedMesh(leafGeo(big ? 0.34 : 0.24), mat, spots.length);
  spots.forEach(([at, dir, roll, size], i) => {
    placeLeaf(o, at, dir, roll, size);
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, c.setHSL(rnd(0.27, 0.33), rnd(0.18, 0.3), rnd(0.42, 0.68)));
  });
  m.castShadow = m.receiveShadow = true;
  m.userData.leaves = true; // usado nos testes
  pg.add(m);
}
