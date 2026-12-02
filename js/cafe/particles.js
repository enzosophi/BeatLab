// Partículas do café: poeira e feixes de luz no sol, vapor do café, cor que sobe do disco e ondas das caixas.
import { T, random } from './three.js';
import { paint, field } from './noise.js';
import { SUN, SUN_TO } from './light.js';

const SOFT = 'float d = length(gl_PointCoord - 0.5); float m = smoothstep(0.5, 0.0, d);';

// Poeira: pontos que boiam devagar e cintilam quando a luz pega.
function dust(scene, u) {
  const n = 420, rnd = random(9), pos = new Float32Array(n * 3), seed = new Float32Array(n * 2), g = new T.BufferGeometry();
  for (let i = 0; i < n; i++) {
    pos.set([rnd(-9.6, 3), rnd(0.1, 4.6), rnd(-4.5, 4.8)], i * 3);
    seed.set([rnd(), rnd()], i * 2);
  }
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('seed', new T.BufferAttribute(seed, 2));
  const p = new T.Points(g, new T.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `uniform float t, px; attribute vec2 seed; varying float a;
      void main() {
        vec3 p = position; float k = seed.x * 6.283;
        p.x += sin(t * 0.11 + k) * 0.5 + t * 0.0; p.z += cos(t * 0.09 + k * 1.7) * 0.45;
        p.y = mod(p.y + t * 0.018 * (0.4 + seed.y) + sin(t * 0.21 + k) * 0.1, 4.7) + 0.05;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float tw = 0.5 + 0.5 * sin(t * (0.5 + seed.y) + k * 3.0);
        a = (0.15 + 0.85 * tw * tw) * smoothstep(3.5, -6.0, p.x) * smoothstep(0.35, 1.2, -mv.z);
        gl_PointSize = min(9.0, px * (0.007 + 0.014 * seed.y) / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float a; void main() { ${SOFT} gl_FragColor = vec4(1.0, 0.93, 0.8, m * a * 0.55); }`,
  }));
  p.frustumCulled = false;
  scene.add(p);
  return p;
}

// Feixes de sol: folhas de luz que saem de cada vão da fachada na direção do sol.
function shafts(scene, u) {
  const d = new T.Vector3(...SUN_TO).sub(new T.Vector3(...SUN)).normalize(), g = new T.Group();
  const mat = new T.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: 'varying vec2 v; varying vec3 w; void main() { v = uv; w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float t; varying vec2 v; varying vec3 w;
      void main() {
        float e = smoothstep(0.0, 0.25, v.y) * smoothstep(1.0, 0.7, v.y);
        float wave = 0.75 + 0.25 * sin(v.y * 19.0 + w.z * 3.0 + t * 0.16) * sin(v.y * 7.0 - t * 0.1);
        gl_FragColor = vec4(1.0, 0.9, 0.72, e * wave * pow(max(1.0 - v.x, 0.0), 1.4) * smoothstep(0.0, 0.12, v.x) * 0.011);
      }`,
  });
  for (let b = 0; b < 7; b++) for (let k = 0; k < 3; k++) {
    const z = -4.4 + b * 2.1 + k * 0.6, a = new T.Vector3(-10.3, 0.6, z), c = new T.Vector3(-10.3, 6.6, z), L = 10.5, q = new T.BufferGeometry();
    q.setAttribute('position', new T.Float32BufferAttribute([...a, ...c, ...a.clone().addScaledVector(d, L), ...c.clone().addScaledVector(d, L)], 3));
    q.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 0, 1, 1, 0, 1, 1], 2));
    q.setIndex([0, 1, 2, 1, 3, 2]);
    g.add(new T.Mesh(q, mat));
  }
  scene.add(g);
  return g;
}

// Vapor: chumaços de ruído que sobem, giram e se desfazem.
function steam(scene, spots) {
  const S = 128, n = field(S, S, 4, 4, 4, 17), c = paint(S, S), g = c.getContext('2d'), img = g.createImageData(S, S);
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
    const r = Math.hypot(x / S - 0.5, y / S - 0.5) * 2, a = Math.max(0, 1 - r) ** 1.4 * Math.max(0, (n[i] - 0.28) * 2.1);
    img.data.set([255, 255, 255, Math.min(255, a * 300)], i * 4);
  }
  g.putImageData(img, 0, 0);
  const map = new T.CanvasTexture(c), all = [];
  spots.forEach(([x, y, z, size], s) => {
    for (let i = 0; i < 9; i++) {
      const m = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0, rotation: i * 1.7 }));
      m.userData = { x, y, z, size, ph: i / 9, spin: (i % 2 ? 1 : -1) * 0.35, s };
      scene.add(m);
      all.push(m);
    }
  });
  return now => all.forEach(m => {
    const p = m.userData, k = (now / 4800 + p.ph) % 1, w = now / 1000;
    m.position.set(p.x + Math.sin(w * 0.9 + p.ph * 8 + k * 4) * 0.028 * k, p.y + k * 0.34 * p.size, p.z + Math.cos(w * 0.7 + p.ph * 5) * 0.015 * k);
    m.scale.setScalar((0.03 + k * 0.15) * p.size);
    m.material.rotation += p.spin * 0.01;
    m.material.opacity = Math.sin(Math.PI * Math.min(1, k * 1.05)) ** 1.3 * 0.75 * (1 - k * 0.4);
  });
}

// Cor que sobe do disco: cada batida solta partículas com as tintas do gênero.
function music(scene, u, at) {
  const n = 220, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), life = new Float32Array(n), size = new Float32Array(n), vel = new Float32Array(n * 3), g = new T.BufferGeometry();
  [['position', pos, 3], ['tint', col, 3], ['life', life, 1], ['size', size, 1]].forEach(([k, a, i]) => g.setAttribute(k, new T.BufferAttribute(a, i)));
  const p = new T.Points(g, new T.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `uniform float px; attribute vec3 tint; attribute float life, size; varying vec3 c; varying float a;
      void main() { c = tint; a = life; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = life > 0.0 ? px * size * (0.5 + 0.5 * life) / -mv.z : 0.0; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 c; varying float a; void main() { if (a <= 0.0) discard; float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(c, smoothstep(0.5, 0.36, d) * smoothstep(0.0, 0.45, a) * 0.92); }`,
  }));
  p.frustumCulled = false;
  scene.add(p);
  let next = 0;
  return {
    points: p,
    burst(k, inks) {
      for (let i = 0; i < k; i++, next = (next + 1) % n) {
        const a = Math.random() * 6.283, r = 0.06 + Math.random() * 0.1, c = inks[Math.floor(Math.random() * inks.length)];
        pos.set([at.x + Math.cos(a) * r, at.y, at.z + Math.sin(a) * r], next * 3);
        vel.set([Math.cos(a + 1.2) * 0.12, 0.22 + Math.random() * 0.42, Math.sin(a + 1.2) * 0.12], next * 3);
        col.set([c.r, c.g, c.b], next * 3);
        life[next] = 1;
        size[next] = 0.009 + Math.random() * 0.018;
      }
    },
    update(dt) {
      for (let i = 0; i < n; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt * 0.55;
        const j = i * 3, dx = pos[j] - at.x, dz = pos[j + 2] - at.z;
        // Gira em torno do disco enquanto sobe e perde força.
        vel[j] += (-dz * 1.1 - vel[j] * 0.5) * dt; vel[j + 2] += (dx * 1.1 - vel[j + 2] * 0.5) * dt; vel[j + 1] *= 1 - 0.35 * dt;
        pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
      }
      ['position', 'tint', 'life', 'size'].forEach(k => (g.attributes[k].needsUpdate = true));
    },
  };
}

// Ondas: anéis que saem das caixas no bumbo.
function waves(cones) {
  const geo = new T.RingGeometry(0.965, 1, 64), all = [];
  cones.forEach((cone, k) => {
    for (let i = 0; i < 2; i++) {
      const m = new T.Mesh(geo, new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
      m.position.copy(cone.position);
      m.position.z += 0.05;
      m.visible = false;
      m.userData = { r: cone.geometry.parameters.radiusTop, t: 2, k };
      cone.parent.add(m);
      all.push(m);
    }
  });
  let turn = 0;
  return {
    kick(ink) {
      turn = 1 - turn;
      all.forEach((m, i) => { if (i % 2 === turn) { m.userData.t = -0.06 * (m.userData.k % 3); m.material.color.copy(ink); } });
    },
    update(dt) {
      all.forEach(m => {
        const d = m.userData;
        if (d.t > 1) return (m.visible = false);
        d.t += dt * 1.5;
        m.visible = d.t > 0;
        const e = Math.max(0, d.t);
        m.scale.setScalar(d.r * (1 + e * 1.5));
        m.material.opacity = (1 - e) * 0.35;
      });
    },
  };
}

export function createParticles(scene, { disc, cups, cones }) {
  const u = { t: { value: 0 }, px: { value: 700 } };
  const air = [dust(scene, u), shafts(scene, u)], puff = steam(scene, cups), notes = music(scene, u, disc), rings = waves(cones);
  const inks = [new T.Color(), new T.Color(), new T.Color()];
  return {
    size(px) { u.px.value = px; },
    // Tintas do gênero (a, b, escura).
    ink(a, b, deep) { [a, b, deep].forEach((c, i) => inks[i].set(c)); this.wave = new T.Color(a); },
    beat(level, kick) {
      notes.burst(Math.round(3 + level * 12), inks);
      if (kick) rings.kick(this.wave);
    },
    show(v) { air.forEach(m => (m.visible = v)); notes.points.visible = v; },
    update(now, dt) {
      u.t.value = now / 1000;
      puff(now);
      notes.update(dt);
      rings.update(dt);
    },
  };
}
