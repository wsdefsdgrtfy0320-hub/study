// つみあげ建築 — ミニチュア・ジオラマ描画
import * as THREE from './three.module.min.js';
import { ITEM } from './items.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
const CYL6 = new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
const SPH = new THREE.IcosahedronGeometry(0.5, 1);
const CONE = new THREE.ConeGeometry(0.5, 1, 8);
const FRU = {};
function frustumGeo(k) {
  const key = k.toFixed(2);
  if (!FRU[key]) {
    const g = new THREE.CylinderGeometry(Math.SQRT1_2 * k, Math.SQRT1_2, 1, 4, 1);
    g.rotateY(Math.PI / 4);
    FRU[key] = g;
  }
  return FRU[key];
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0);
const _c = new THREE.Color(), _n3 = new THREE.Matrix3();

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shade = (hex, a) => { const c = new THREE.Color(hex); return a < 0 ? c.lerp(new THREE.Color(0, 0, 0), -a) : c.lerp(new THREE.Color(1, 1, 1), a); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- 頂点カラーでまとめて描くバッチ ----------
const NI = new WeakMap();
function ni(g) {
  let r = NI.get(g);
  if (!r) { const t = g.index ? g.toNonIndexed() : g; r = { p: t.attributes.position.array, n: t.attributes.normal.array }; NI.set(g, r); }
  return r;
}
class Batch {
  constructor() { this.p = []; this.n = []; this.c = []; this.min = V(1e9, 1e9, 1e9); this.max = V(-1e9, -1e9, -1e9); }
  add(geo, m, color, fn) {
    const { p, n } = ni(geo), e = m.elements, nm = _n3.getNormalMatrix(m).elements;
    if (!fn) _c.set(color);
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2];
      const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
      this.p.push(X, Y, Z);
      if (X < this.min.x) this.min.x = X; if (Y < this.min.y) this.min.y = Y; if (Z < this.min.z) this.min.z = Z;
      if (X > this.max.x) this.max.x = X; if (Y > this.max.y) this.max.y = Y; if (Z > this.max.z) this.max.z = Z;
      const a = n[i], b = n[i + 1], d = n[i + 2];
      const nx = nm[0] * a + nm[3] * b + nm[6] * d, ny = nm[1] * a + nm[4] * b + nm[7] * d, nz = nm[2] * a + nm[5] * b + nm[8] * d;
      const l = Math.hypot(nx, ny, nz) || 1;
      this.n.push(nx / l, ny / l, nz / l);
      if (fn) _c.set(fn(X, Y, Z));
      this.c.push(_c.r, _c.g, _c.b);
    }
    return this;
  }
  put(geo, x, y, z, sx, sy, sz, col, ry = 0, rx = 0, rz = 0, fn) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz));
    return this.add(geo, _m, col, fn);
  }
  // y は底面の高さ
  box(x, y, z, w, h, d, col, ry = 0) { return this.put(BOX, x, y + h / 2, z, w, h, d, col, ry); }
  cyl(x, y, z, r, h, col, geo = CYL) { return this.put(geo, x, y + h / 2, z, r * 2, h, r * 2, col); }
  sph(x, y, z, r, col, sy = 1) { return this.put(SPH, x, y, z, r * 2, r * 2 * sy, r * 2, col); }
  cone(x, y, z, r, h, col) { return this.put(CONE, x, y + h / 2, z, r * 2, h, r * 2, col); }
  fr(x, y, z, w, d, h, k, col, ry = 0) { return this.put(frustumGeo(k), x, y + h / 2, z, w, h, d, col, ry); }
  beam(a, b, t, col) {
    const d = _s.subVectors(b, a); const len = d.length(); if (len < 1e-4) return this;
    _q.setFromUnitVectors(_Y, d.clone().divideScalar(len));
    _m.compose(_p.addVectors(a, b).multiplyScalar(0.5), _q, new THREE.Vector3(t, len, t));
    return this.add(BOX, _m, col);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
  addBatch(o, m) {
    const e = m.elements, nm = _n3.getNormalMatrix(m).elements;
    for (let i = 0; i < o.p.length; i += 3) {
      const x = o.p[i], y = o.p[i + 1], z = o.p[i + 2];
      this.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      const a = o.n[i], b = o.n[i + 1], d = o.n[i + 2];
      this.n.push(nm[0] * a + nm[3] * b + nm[6] * d, nm[1] * a + nm[4] * b + nm[7] * d, nm[2] * a + nm[5] * b + nm[8] * d);
      this.c.push(o.c[i], o.c[i + 1], o.c[i + 2]);
    }
    return this;
  }
  mesh(mat, cast = true) { const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = cast; m.receiveShadow = true; return m; }
}

function rrect(w, d, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function extrude(pts, h) { // pts: [[x,z]...] -> 平面プリズム (y 0..h)
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g;
}
function clipPoly(pts, L) { // 正方形 [-L, L] で切り抜く
  const edges = [[1, 0, L], [-1, 0, L], [0, 1, L], [0, -1, L]];
  for (const [ax, az, lim] of edges) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const da = ax * a[0] + az * a[1] - lim, db = ax * b[0] + az * b[1] - lim;
      if (da <= 0) out.push(a);
      if ((da < 0) !== (db < 0) && da !== db) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    pts = out; if (!pts.length) break;
  }
  return pts;
}
function octagon(cx, cz, h, ch) {
  return [[cx - h + ch, cz - h], [cx + h - ch, cz - h], [cx + h, cz - h + ch], [cx + h, cz + h - ch], [cx + h - ch, cz + h], [cx - h + ch, cz + h], [cx - h, cz + h - ch], [cx - h, cz - h + ch]];
}

// ---------- 季節 ----------
const SEASON = {
  spring: { grass: '#9ccf7c', leaf: ['#f3b7c8', '#f8d5de', '#f6c4d2', '#a9d68a'], ground: null },
  summer: { grass: '#78b45a', leaf: ['#5c9b4c', '#4e8c44', '#6aa956', '#579a4a'], ground: null },
  autumn: { grass: '#a9b25e', leaf: ['#e2913c', '#d2642f', '#e8b84a', '#bd5430', '#d9a13f'], ground: null },
  winter: { grass: '#e9eef2', leaf: null, ground: '#f2f5f8' },
};
const SNOW = '#f4f7fa';

function tree(b, x, z, s, season, R, y0 = 0.03) {
  const S = SEASON[season];
  b.cyl(x, y0, z, 0.07 * s, 0.75 * s, '#6d5340', CYL6);
  if (S.leaf) {
    const c = S.leaf[Math.floor(R() * S.leaf.length)];
    b.sph(x, y0 + 0.75 * s + 0.38 * s, z, 0.5 * s, c, 0.92);
    b.sph(x + 0.18 * s, y0 + 0.75 * s + 0.62 * s, z - 0.1 * s, 0.32 * s, shade(c, 0.08));
  } else {
    const top = V(x, y0 + 0.75 * s, z);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + R();
      b.beam(top, V(x + Math.cos(a) * 0.35 * s, y0 + 1.25 * s, z + Math.sin(a) * 0.35 * s), 0.05 * s, '#6d5340');
    }
    b.sph(x, y0 + 0.78 * s, z, 0.1 * s, SNOW);
  }
}
function palm(b, x, z, s, season, R, y0 = 0.14) {
  let px = x, pz = z, py = y0; const lean = R() * 6.28, H = 2.0 * s;
  for (let i = 0; i < 4; i++) {
    const nx = x + Math.cos(lean) * 0.1 * s * (i + 1) * (i + 1) / 4, nz = z + Math.sin(lean) * 0.1 * s * (i + 1) * (i + 1) / 4;
    b.beam(V(px, py, pz), V(nx, py + H / 4, nz), 0.12 * s, '#8d7356');
    px = nx; pz = nz; py += H / 4;
  }
  const top = V(px, py, pz), g = season === 'winter' ? '#5f8a45' : '#4f9440';
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * 6.28 + R();
    b.beam(top, V(px + Math.cos(a) * 0.75 * s, py - 0.05 * s, pz + Math.sin(a) * 0.75 * s), 0.12 * s, g);
    b.beam(V(px + Math.cos(a) * 0.7 * s, py - 0.02 * s, pz + Math.sin(a) * 0.7 * s), V(px + Math.cos(a) * 1.0 * s, py - 0.4 * s, pz + Math.sin(a) * 1.0 * s), 0.1 * s, shade(g, -0.1));
  }
  b.sph(px, py, pz, 0.13 * s, '#7b6243');
}
function lamp(S, L, glows, x, z, y0 = 0.05) {
  S.cyl(x, y0, z, 0.035, 0.95, '#2b3038', CYL6);
  S.cyl(x, y0, z, 0.07, 0.12, '#2b3038', CYL6);
  L.sph(x, y0 + 1.02, z, 0.09, '#fff1c8');
  glows.push(x, y0 + 1.02, z);
}

// ---------- エッフェル塔 ----------
const EP = [[0, 5.0], [1.5, 4.35], [3, 3.72], [4.6, 3.05], [7, 2.25], [9.3, 1.62], [13, 1.12], [17, 0.78], [22.1, 0.5], [23.5, 0.38], [25, 0.22]];
function EW(y) {
  if (y <= 0) return EP[0][1];
  for (let i = 1; i < EP.length; i++) if (y <= EP[i][0]) { const [y0, w0] = EP[i - 1], [y1, w1] = EP[i]; return w0 + (w1 - w0) * (y - y0) / (y1 - y0); }
  return EP[EP.length - 1][1];
}
function buildEiffel() {
  const b = new Batch(), C = '#8c7457', D = '#735f47', P = '#6b5842';
  const inner = y => Math.max(0, EW(y) - (2.0 - 0.38 * y / 9.3));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * 4.05, -0.02, sz * 4.05, 2.7, 0.32, 2.7, '#bdb09a');
  const lattice = (ys, corners, tp, td) => {
    for (let k = 0; k < ys.length - 1; k++) {
      const c0 = corners(ys[k]), c1 = corners(ys[k + 1]);
      for (let j = 0; j < 4; j++) {
        const j2 = (j + 1) % 4;
        b.beam(c0[j], c1[j], tp, C);
        b.beam(c1[j], c1[j2], td * 1.5, D);
        b.beam(c0[j], c1[j2], td, D);
        b.beam(c0[j2], c1[j], td, D);
      }
    }
  };
  const legYs = []; for (let y = 0.3; y < 9.3; y += 0.62) legYs.push(y); legYs.push(9.3);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lattice(legYs, y => { const i = inner(y), o = EW(y); return [V(sx * i, y, sz * i), V(sx * o, y, sz * i), V(sx * o, y, sz * o), V(sx * i, y, sz * o)]; }, 0.17, 0.055);
  }
  const shYs = []; for (let y = 9.3; y < 25; y += 0.78) shYs.push(y); shYs.push(25);
  lattice(shYs, y => { const w = EW(y); return [V(-w, y, -w), V(w, y, -w), V(w, y, w), V(-w, y, w)]; }, 0.14, 0.05);
  // 足元のアーチ
  for (let f = 0; f < 4; f++) {
    const ang = f * Math.PI / 2, R0 = inner(0.6);
    for (const [h, t] of [[3.85, 0.2], [3.45, 0.12]]) {
      let prev = null;
      for (let i = 0; i <= 16; i++) {
        const th = Math.PI * i / 16, u = R0 * Math.cos(th), y = 0.6 + (h - 0.6) * Math.sin(th);
        const z = EW(y) - 0.3, pt = V(u * Math.cos(ang) + z * Math.sin(ang), y, -u * Math.sin(ang) + z * Math.cos(ang));
        if (prev) b.beam(prev, pt, t, D);
        prev = pt;
      }
    }
  }
  // 第1展望台（ロの字）
  const p1 = 4.6, o1 = 3.5, i1 = 1.6, w1 = o1 - i1;
  for (const s of [-1, 1]) { b.box(0, p1, s * (i1 + w1 / 2), o1 * 2, 0.45, w1, P); b.box(s * (i1 + w1 / 2), p1, 0, w1, 0.45, i1 * 2, P); }
  for (const s of [-1, 1]) { b.box(0, p1 + 0.45, s * (o1 - 0.05), o1 * 2, 0.22, 0.08, D); b.box(s * (o1 - 0.05), p1 + 0.45, 0, 0.08, 0.22, o1 * 2, D); }
  for (const s of [-1, 1]) for (const t of [-1, 1]) b.box(s * 2.6, p1 + 0.45, t * 2.6, 0.9, 0.45, 0.9, '#9a8467');
  // 第2展望台
  b.box(0, 9.3, 0, 4.2, 0.38, 4.2, P); b.box(0, 9.68, 0, 2.5, 0.55, 2.5, '#9a8467');
  for (const s of [-1, 1]) { b.box(0, 9.68, s * 2.05, 4.1, 0.2, 0.07, D); b.box(s * 2.05, 9.68, 0, 0.07, 0.2, 4.1, D); }
  b.box(0, 9.6, 0, 0.32, 12.5, 0.32, D);
  // 第3展望台と頂上
  b.box(0, 22.1, 0, 1.75, 0.26, 1.75, P); b.box(0, 22.36, 0, 1.2, 0.7, 1.2, '#9a8467');
  b.cyl(0, 23.0, 0, 0.42, 0.5, D); b.cyl(0, 23.5, 0, 0.3, 0.6, C); b.sph(0, 24.25, 0, 0.3, D);
  b.cyl(0, 24.3, 0, 0.07, 1.9, '#d9d4cc');
  return b;
}

// ---------- サグラダ・ファミリア ----------
const OZ = -1.0;
function towerLathe(b, x, y0, z, r, H, stone, holes = true) {
  const pts = [];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22, rr = t < 0.32 ? r : r * (1 - Math.pow((t - 0.32) / 0.68, 1.55) * 0.86);
    pts.push(new THREE.Vector2(Math.max(0.02, rr), t * H));
  }
  const g = new THREE.LatheGeometry(pts, 14);
  const dark = shade(stone, -0.42), light = new THREE.Color(stone);
  _m.makeTranslation(x, y0, z);
  b.add(g, _m, null, (X, Y, Z) => {
    const a = Math.atan2(Z - z, X - x), yy = Y - y0;
    if (holes && yy > H * 0.18 && Math.sin(a * 3 + yy * 2.4) > 0.55) return dark;
    if (Math.abs(((yy / H) * 9) % 1 - 0.5) < 0.05) return shade(stone, -0.12);
    return light;
  });
}
const MOSAIC = ['#d8463a', '#f0b42a', '#f6f1e4', '#5aa04a', '#e2a33b'];
function apostleTop(b, x, y, z, r, R) {
  b.cyl(x, y, z, r * 0.22, r * 0.9, '#efe8d8', CYL6);
  b.sph(x, y + r * 1.0, z, r * 0.42, MOSAIC[Math.floor(R() * 2)]);
  for (let i = 0; i < 6; i++) { const a = i * 1.047; b.sph(x + Math.cos(a) * r * 0.36, y + r * 1.0, z + Math.sin(a) * r * 0.36, r * 0.16, MOSAIC[(i + 2) % 5]); }
  b.cyl(x, y + r * 1.3, z, r * 0.16, r * 0.9, '#f6f1e4', CYL6);
  b.box(x, y + r * 1.75, z, r * 0.7, r * 0.14, r * 0.14, '#f0b42a');
  b.box(x, y + r * 1.75, z, r * 0.14, r * 0.14, r * 0.7, '#f0b42a');
  b.sph(x, y + r * 2.25, z, r * 0.14, '#d8463a');
}
function facadeTowers(b, xs, zs, rads, Hs, stone, R) {
  for (let i = 0; i < xs.length; i++) {
    towerLathe(b, xs[i], 0, zs[i], rads[i], Hs[i], stone);
    apostleTop(b, xs[i], Hs[i] * 0.97, zs[i], rads[i] * 1.05, R);
  }
}
function buildSagrada() {
  const R = rng(7), parts = [];
  const part = (name, s, e, fill) => { const b = new Batch(); fill(b); parts.push({ name, s, e, b }); };
  const st = '#dccbaa', stN = '#b49c78', stP = '#ddd0b6', stG = '#e6dac2', win = ['#2f5f9e', '#3b8f8a', '#d9792f', '#c2453b', '#e3b33b'];
  const nave = '#d8c6a3';
  part('後陣（アプス）', 0.0, 0.1, b => {
    const g = new THREE.CylinderGeometry(3.6, 3.6, 6.4, 16, 1, false, Math.PI / 2, Math.PI);
    _m.makeTranslation(0, 3.2, -2.3 + OZ); b.add(g, _m, nave);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + 0.25 + i * (Math.PI - 0.5) / 6, x = Math.cos(a) * 3.95, z = -2.3 + OZ + Math.sin(a) * 3.95;
      towerLathe(b, x, 0, z, 0.42, 8.2, st, false); b.sph(x, 8.0, z, 0.2, MOSAIC[i % 5]);
    }
    for (let i = 0; i < 9; i++) { const a = Math.PI + 0.2 + i * (Math.PI - 0.4) / 8; b.box(Math.cos(a) * 3.62, 2.2, -2.3 + OZ + Math.sin(a) * 3.62, 0.35, 3.0, 0.35, win[i % 5], -a); }
  });
  part('生誕のファサード', 0.06, 0.14, b => {
    b.box(5.9, 0, OZ, 0.9, 6.4, 4.6, stN);
    for (const z of [-1.4, 0, 1.4]) { b.box(6.36, 0, z + OZ, 0.1, z ? 2.6 : 3.4, 0.9, '#5e5246'); b.cone(6.36, z ? 2.6 : 3.4, z + OZ, 0.45, 1.0, stN); }
    b.cone(6.0, 6.4, OZ, 0.8, 3.0, '#4f8a49');
    for (let i = 0; i < 8; i++) b.sph(6.0 + (R() - 0.5) * 0.9, 6.9 + R() * 1.8, OZ + (R() - 0.5) * 0.9, 0.09, '#ffffff');
    for (let i = 0; i < 14; i++) b.sph(6.35, 3.6 + R() * 2.6, OZ + (R() - 0.5) * 4.2, 0.18 + R() * 0.15, shade(stN, -0.15));
  });
  part('生誕の塔（4本）', 0.12, 0.34, b => facadeTowers(b, [6.75, 6.75, 6.75, 6.75], [-2.1 + OZ, -0.72 + OZ, 0.72 + OZ, 2.1 + OZ], [0.62, 0.64, 0.64, 0.62], [14.6, 16.2, 16.2, 14.6], stN, R));
  part('身廊と翼廊の壁', 0.14, 0.3, b => {
    b.box(0, 0, 2.15 + OZ, 8.8, 4.4, 4.5, nave);
    b.box(0, 0, 2.0 + OZ, 4.6, 7.4, 9.0, nave);
    b.box(0, 0, OZ, 11.0, 7.4, 4.6, nave);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      const z = OZ + 2.8 + i * 0.85;
      b.box(s * 4.42, 1.0, z, 0.06, 2.6, 0.38, win[(i + (s > 0 ? 0 : 3)) % 5]);
      b.box(s * 2.32, 4.8, z, 0.06, 2.2, 0.32, win[(i + 1) % 5]);
      b.box(s * 4.45, 0, z + 0.42, 0.2, 4.4, 0.12, shade(nave, -0.12));
    }
    for (const s of [-1, 1]) for (const z of [-1.5, 0, 1.5]) b.box(s * 5.52, 4.0, z + OZ, 0.06, 2.6, 0.5, win[(z + 2) % 5 | 0]);
  });
  part('受難のファサード', 0.3, 0.38, b => {
    b.box(-5.85, 0, OZ, 0.8, 6.0, 4.6, stP);
    b.box(-7.4, 4.3, OZ, 1.6, 0.4, 4.9, stP);
    for (let i = 0; i < 6; i++) { const z = OZ - 2.2 + i * 0.88; b.beam(V(-7.9, 0, z + (i % 2 ? 0.3 : -0.3)), V(-7.6, 4.3, z), 0.32, shade(stP, -0.05)); }
    for (let i = 0; i < 7; i++) b.box(-6.3, 1.0 + (i % 3) * 1.2, OZ - 1.8 + i * 0.6, 0.1, 0.8, 0.3, shade(stP, -0.25));
    b.box(-7.4, 4.7, OZ, 0.18, 1.6, 0.18, '#7a6c5c'); b.box(-7.4, 5.7, OZ, 0.18, 0.18, 0.9, '#7a6c5c');
  });
  part('受難の塔（4本）', 0.36, 0.55, b => facadeTowers(b, [-6.75, -6.75, -6.75, -6.75], [-2.1 + OZ, -0.72 + OZ, 0.72 + OZ, 2.1 + OZ], [0.62, 0.64, 0.64, 0.62], [14.6, 16.2, 16.2, 14.6], stP, R));
  part('屋根と果物の尖塔', 0.5, 0.6, b => {
    const roof = (x, y, z, w, h, len, rotY, c) => {
      const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
      const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2);
      _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, rotY, 0)), _s.set(1, 1, 1)); b.add(g, _m, c);
    };
    roof(0, 7.4, 2.0 + OZ, 4.6, 2.6, 9.0, 0, shade(nave, -0.06));
    roof(0, 7.4, OZ, 4.6, 2.6, 11.0, Math.PI / 2, shade(nave, -0.06));
    for (const s of [-1, 1]) roof(s * 3.35, 4.4, 2.15 + OZ, 2.1, 1.1, 4.5, 0, shade(nave, -0.1));
    b.sph(0, 5.6, -2.3 + OZ, 3.2, shade(nave, -0.04), 0.55);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
      const z = OZ + 2.6 + i * 0.8; b.cone(s * 2.3, 7.4, z, 0.2, 1.0, st); b.sph(s * 2.3, 8.5, z, 0.2, MOSAIC[(i + (s > 0 ? 0 : 2)) % 5]);
      b.cone(s * 4.4, 4.4, z, 0.16, 0.7, st); b.sph(s * 4.4, 5.2, z, 0.15, MOSAIC[(i + 1) % 5]);
    }
  });
  part('聖母マリアの塔', 0.58, 0.68, b => {
    towerLathe(b, 0, 5.0, -4.6 + OZ, 1.05, 15.4, stG);
    const y = 20.5, z = -4.6 + OZ;
    for (let i = 0; i < 6; i++) b.put(BOX, 0, y, z, 0.12, 1.5, 0.12, '#f4f6ff', i * 0.52, i * 0.7, i * 0.4);
    b.sph(0, y, z, 0.35, '#dfe7ff');
  });
  part('福音書記者の塔（4本）', 0.66, 0.8, b => {
    const sym = ['#f6f1e4', '#f0b42a', '#d8463a', '#5aa04a'];
    [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]].forEach(([x, z], i) => {
      towerLathe(b, x, 6.0, z + OZ, 0.95, 14.0, stG); b.sph(x, 19.6, z + OZ, 0.45, sym[i]); b.sph(x, 20.1, z + OZ, 0.25, '#f0b42a');
    });
  });
  part('栄光のファサード', 0.78, 0.86, b => {
    b.box(0, 0, 7.05 + OZ, 8.8, 6.0, 1.0, stG);
    for (let i = 0; i < 7; i++) b.cyl(-3.6 + i * 1.2, 0, 8.0 + OZ, 0.22, 3.8, '#efe6d2');
    b.box(0, 3.8, 8.0 + OZ, 8.4, 0.35, 1.3, stG);
    for (let i = 0; i < 5; i++) b.box(0, 0, 8.9 + i * 0.3 + OZ, 8.4, 0.5 - i * 0.1, 0.3, '#e9e1d0');
    b.box(0, 1.0, 7.58 + OZ, 1.6, 2.8, 0.06, '#c9a24a');
  });
  part('栄光の塔（4本）', 0.84, 0.93, b => facadeTowers(b, [-2.75, -0.95, 0.95, 2.75], [7.9 + OZ, 7.9 + OZ, 7.9 + OZ, 7.9 + OZ], [0.62, 0.66, 0.66, 0.62], [14.8, 16.6, 16.6, 14.8], stG, R));
  part('イエス・キリストの塔', 0.92, 1.0, b => {
    towerLathe(b, 0, 7.4, OZ, 1.65, 17.2, '#ece4d2');
    const y = 24.6;
    b.box(0, y, OZ, 0.32, 1.9, 0.32, '#f7f8ff'); b.box(0, y + 1.1, OZ, 1.3, 0.3, 0.3, '#f7f8ff'); b.box(0, y + 1.1, OZ, 0.3, 0.3, 1.3, '#f7f8ff');
  });
  return parts;
}

// ---------- 周りの街（パリ） ----------
function buildParis(season, R) {
  const S = new Batch(), L = new Batch(), glows = [], snow = season === 'winter';
  const grass = SEASON[season].grass, roofC = snow ? SNOW : '#6f7d8f', gravel = snow ? '#eef0f2' : '#dccdae';
  const road = '#5c6068', walk = '#d7cfc0';
  // セーヌ川と河岸
  S.box(0, 0, -16.75, 44, 0.02, 5.5, '#3e6f8f');
  for (const z of [-14.1, -19.4]) S.box(0, 0, z, 43.6, 0.4, 0.35, '#c9bb9c');
  S.box(0, 0, -20.75, 43.6, 0.28, 2.4, walk);
  for (let x = -20; x <= 20; x += 2.2) tree(S, x, -20.9, 1.0, season, R, 0.28);
  // 河岸の道路
  S.box(0, 0, -13.5, 43.6, 0.14, 1.0, walk);
  S.box(0, 0, -11.5, 43.6, 0.06, 3.0, road);
  for (let x = -21; x < 21; x += 1.4) S.box(x, 0.06, -11.5, 0.6, 0.01, 0.08, '#f2f2ee');
  S.box(0, 0, -9.65, 43.6, 0.12, 0.7, walk);
  // イエナ橋
  S.box(0, 0.3, -16.8, 5.2, 0.3, 6.0, '#cdbf9f'); S.box(0, 0.6, -16.8, 3.6, 0.04, 6.0, road);
  for (const s of [-1, 1]) { S.box(s * 2.45, 0.6, -16.8, 0.25, 0.3, 6.0, '#d9cdb0'); for (const z of [-15.3, -18.3]) S.box(s * 1.2, 0, z, 0.9, 0.32, 0.6, '#bfb091'); }
  for (const s of [-1, 1]) for (const z of [-14.0, -19.6]) { S.box(s * 2.45, 0.9, z, 0.5, 0.35, 0.5, '#e7dcc4'); S.box(s * 2.45, 1.25, z, 0.3, 0.5, 0.45, '#8f8370'); }
  // 塔の足元（砂利広場と花壇）
  S.box(0, 0, -0.65, 17.4, 0.04, 17.3, gravel);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    S.box(sx * 7.0, 0.04, sz * 6.3, 2.2, 0.08, 2.6, grass);
    for (let i = 0; i < 10; i++) S.sph(sx * 7.0 + (R() - 0.5) * 1.8, 0.16, sz * 6.3 + (R() - 0.5) * 2.2, 0.12, snow ? SNOW : ['#e75a7c', '#f3c443', '#f6f0f2', '#b778d6'][i % 4]);
  }
  // シャン・ド・マルス公園
  S.box(0, 0, 15.2, 17.4, 0.04, 13.2, gravel);
  S.box(0, 0.04, 15.6, 9.4, 0.06, 12.4, grass);
  for (const s of [-1, 1]) S.box(s * 4.75, 0.04, 15.6, 0.12, 0.18, 12.4, snow ? '#dfe6e2' : '#3f6e3d');
  for (let i = 0; i < 6; i++) { // ピクニック
    const x = (R() - 0.5) * 7, z = 10.5 + R() * 10, c = ['#e0574f', '#f2c14e', '#5a8fd6', '#ffffff'][i % 4];
    if (!snow) { S.box(x, 0.1, z, 0.8, 0.02, 0.6, c); S.cyl(x - 0.2, 0.1, z, 0.09, 0.22, ['#3f5aa8', '#e98a3a', '#2e8a6e'][i % 3], CYL6); S.sph(x - 0.2, 0.4, z, 0.08, '#f1c9a5'); S.cyl(x + 0.2, 0.1, z + 0.1, 0.09, 0.22, '#c94c6a', CYL6); S.sph(x + 0.2, 0.4, z + 0.1, 0.08, '#d9a47c'); }
    else { S.sph(x, 0.25, z, 0.22, '#ffffff'); S.sph(x, 0.55, z, 0.15, '#ffffff'); S.cone(x + 0.13, 0.52, z, 0.03, 0.1, '#e8862f'); }
  }
  for (const s of [-1, 1]) {
    for (let z = 1.0; z <= 21.2; z += 1.55) { tree(S, s * 6.05, z, 1.15, season, R, 0.04); tree(S, s * 7.75, z, 1.15, season, R, 0.04); }
    for (let z = -8.2; z <= -1.5; z += 1.6) tree(S, s * 8.0, z, 1.1, season, R, 0.04);
    for (let z = -7.5; z <= 21; z += 3.4) { lamp(S, L, glows, s * 5.1, z, 0.04); lamp(S, L, glows, s * 8.55, z + 1.7, 0.04); }
    for (let z = 2.5; z <= 20; z += 4.2) { S.box(s * 6.9, 0.04, z, 0.18, 0.18, 0.7, '#3d5a45'); S.box(s * 6.98, 0.22, z, 0.04, 0.2, 0.7, '#3d5a45'); }
  }
  // 屋台
  for (const [x, z, c] of [[-7.6, -2.0, '#d65a4a'], [7.6, 2.6, '#3c6fb0']]) {
    S.box(x, 0.04, z, 0.9, 0.55, 0.7, '#f3ecdc'); S.fr(x, 0.6, z, 1.15, 0.95, 0.25, 0.2, c);
  }
  // 大通り
  for (const s of [-1, 1]) {
    S.box(s * 10.8, 0, 6.15, 3.0, 0.06, 31.7, road);
    for (let z = -9; z < 21.5; z += 1.4) S.box(s * 10.8, 0.06, z, 0.08, 0.01, 0.6, '#f2f2ee');
    S.box(s * 8.9, 0, 6.15, 0.8, 0.12, 31.7, walk); S.box(s * 12.75, 0, 6.15, 0.9, 0.12, 31.7, walk);
    for (const z of [-8.3]) for (let i = 0; i < 6; i++) S.box(s * (9.6 + i * 0.45), 0.06, z, 0.25, 0.01, 1.1, '#f5f5f0');
  }
  // オスマン様式の建物
  const lens = [6.4, 7.6, 5.8, 7.2, 4.4];
  for (const s of [-1, 1]) {
    let z0 = -9.3;
    lens.forEach((len, i) => {
      if (z0 + len > 21.8) len = 21.8 - z0;
      const z = z0 + len / 2, h = 2.7 + R() * 0.5, x = s * 16.0, d = 5.6, wall = ['#ebdfc6', '#e6d6b8', '#efe4cf', '#e3d2b2'][i % 4];
      S.box(x, 0.12, z, d, h, len - 0.12, wall);
      S.box(x, 0.12 + h, z, d + 0.08, 0.08, len - 0.04, shade(wall, -0.08));
      S.fr(x, 0.2 + h, z, d - 0.2, len - 0.3, 1.1, 0.55, roofC);
      for (let k = 0; k < Math.floor(len / 1.1); k++) S.box(x - s * 2.35, 0.25 + h, z - len / 2 + 0.6 + k * 1.1, 0.35, 0.4, 0.32, snow ? SNOW : '#e8dcc4');
      if (i % 2 === 0) for (let k = 0; k < 2; k++) tree(S, s * (20.2 + k * 0.9), z + (k - 0.5) * 2, 0.9, season, R, 0.04);
      for (let k = 0; k < 3; k++) S.box(x + (R() - 0.5) * 5, 0.2 + h + 0.5, z + (R() - 0.5) * (len - 1.5), 0.3, 0.75, 0.22, snow ? SNOW : '#c97b55');
      const fx = s * 13.18, ry = 0, n = Math.floor((len - 0.6) / 0.6);
      for (let c = 0; c < n; c++) {
        const zz = z - len / 2 + 0.6 + c * ((len - 1.2) / Math.max(1, n - 1));
        for (let f = 0; f < 5; f++) {
          const y = 0.75 + f * 0.43;
          (R() < 0.55 ? L : S).box(fx - s * 0.02, y, zz, 0.06, 0.28, 0.22, '#2e3b4d', ry);
          S.box(fx + s * 0.0, y - 0.03, zz, 0.12, 0.03, 0.28, '#e9e2d0');
        }
        if (c % 2 === 0) S.box(fx - s * 0.02, 0.2, zz, 0.06, 0.38, 0.3, '#3c3a36');
      }
      for (const f of [1, 4]) S.box(fx + s * 0.04, 0.75 + f * 0.43 - 0.06, z, 0.1, 0.05, len - 0.4, '#2f3134');
      S.box(fx + s * 0.18, 0.5, z, 0.36, 0.05, len * 0.6, ['#a63a3a', '#2f5d4a', '#283e6b'][i % 3]);
      if (i === 0) for (let c = 0; c < 12; c++) if (c % 1 === 0) for (let f = 0; f < 5; f++) (R() < 0.55 ? L : S).box(x - 2.2 + c * 0.4, 0.75 + f * 0.43, -9.27, 0.22, 0.28, 0.06, '#2e3b4d');
      z0 += len;
    });
  }
  return { S, L, glows, top: grass };
}

// ---------- 周りの街（バルセロナ） ----------
function buildBarcelona(season, R) {
  const S = new Batch(), L = new Batch(), glows = [], snow = season === 'winter', grass = SEASON[season].grass;
  const walk = snow ? '#e8ebee' : '#d5cdbf', LIM = 21.8;
  const walls = ['#e8d4b0', '#dcc19a', '#ead3c2', '#d8b48f', '#efe3cf', '#cfae8a', '#e4c9a8'];
  const blocks = [];
  for (const bx of [-21, 0, 21]) for (const bz of [-21, 0, 21]) blocks.push([bx, bz]);
  for (const [bx, bz] of blocks) {
    const poly = clipPoly(octagon(bx, bz, 9, 3), LIM);
    if (poly.length < 3) continue;
    const g = extrude(poly, 0.14); S.add(g, _m.identity(), bx === 0 && bz === 0 ? (snow ? '#eceef0' : '#e6dccb') : walk);
    const park = bz === 0 && bx !== 0;
    if (park) {
      const inner = clipPoly(octagon(bx, bz, 8.2, 2.6), LIM);
      S.add(extrude(inner, 0.2), _m.identity(), grass);
      if (bx > 0) { // ガウディ広場の池
        const pond = new THREE.ExtrudeGeometry(rrect(5.2, 9.0, 1.6), { depth: 0.04, bevelEnabled: false }); pond.rotateX(-Math.PI / 2); pond.translate(17.6, 0.2, 0);
        S.add(pond, _m.identity(), '#c7bba3');
        const pw = new THREE.ExtrudeGeometry(rrect(4.6, 8.4, 1.4), { depth: 0.05, bevelEnabled: false }); pw.rotateX(-Math.PI / 2); pw.translate(17.6, 0.22, 0);
        S.add(pw, _m.identity(), snow ? '#9fbfd4' : '#3f86a6');
        for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; tree(S, 17.6 + Math.cos(a) * 3.5, Math.sin(a) * 5.6, 1.1, season, R, 0.2); }
        for (const z of [-7, 7]) palm(S, 13.2, z, 1.0, season, R, 0.2);
      } else {
        for (let i = 0; i < 14; i++) tree(S, -21 + (R() - 0.5) * 13, (R() - 0.5) * 13, 1.0 + R() * 0.3, season, R, 0.2);
        S.box(-15.5, 0.2, 0, 1.4, 0.03, 12, walk); S.box(-17, 0.2, 0, 8, 0.03, 1.4, walk);
        for (const [x, z, c] of [[-17.5, 3.5, '#e45b4f'], [-18.5, 3.0, '#f2c14e'], [-17.8, 2.4, '#4f9bd6']]) S.cyl(x, 0.2, z, 0.25, 0.35, c);
      }
      for (const z of [-5.5, 0, 5.5]) lamp(S, L, glows, bx > 0 ? 13.3 : -13.3, z + 2.7, 0.2);
      continue;
    }
    if (bx === 0 && bz === 0) {
      for (const [x, z] of [[-7.2, -7.2], [7.2, -7.2], [-7.6, 7.4], [7.6, 7.4], [-7.8, 3.8], [7.8, 3.8]]) tree(S, x, z, 1.1, season, R, 0.14);
      for (const [x, z] of [[-4.8, 8.3], [4.8, 8.3]]) palm(S, x, z, 0.9, season, R, 0.14);
      continue;
    }
    // 住宅ブロック（八角形の外周に建物）
    const oct = octagon(bx, bz, 8.6, 2.85);
    S.add(extrude(clipPoly(octagon(bx, bz, 5.0, 1.4), LIM), 0.16), _m.identity(), grass);
    for (let e = 0; e < 8; e++) {
      const A = oct[e], B = oct[(e + 1) % 8], ex = B[0] - A[0], ez = B[1] - A[1], len = Math.hypot(ex, ez), ux = ex / len, uz = ez / len;
      let nx = uz, nz = -ux; // 外向き法線
      if ((A[0] + ux * len / 2 - bx) * nx + (A[1] + uz * len / 2 - bz) * nz < 0) { nx = -nx; nz = -nz; }
      const n = Math.max(1, Math.round(len / 3.3)), seg = len / n, d = 3.4, ry = Math.atan2(-uz, ux);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) * seg, cx = A[0] + ux * t - nx * d / 2, cz = A[1] + uz * t - nz * d / 2;
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => [cx + ux * a * seg / 2 + nx * c * d / 2, cz + uz * a * seg / 2 + nz * c * d / 2]);
        if (corners.some(([x, z]) => Math.abs(x) > LIM || Math.abs(z) > LIM)) continue;
        const h = 2.6 + R() * 0.9, wall = walls[Math.floor(R() * walls.length)];
        S.put(BOX, cx, 0.14 + h / 2, cz, seg - 0.06, h, d, wall, ry);
        S.put(BOX, cx, 0.14 + h + 0.06, cz, seg - 0.02, 0.12, d + 0.04, snow ? SNOW : shade(wall, 0.1), ry);
        if (R() < 0.6) S.put(BOX, cx - nx * 0.6, 0.14 + h + 0.25, cz - nz * 0.6, 0.5, 0.3, 0.5, snow ? SNOW : '#f1eee8', ry);
        const cols = Math.max(1, Math.floor(seg / 0.62));
        for (let c = 0; c < cols; c++) {
          const s = -seg / 2 + (c + 0.5) * seg / cols, wx = cx + ux * s + nx * (d / 2), wz = cz + uz * s + nz * (d / 2);
          for (let f = 0; f < 6; f++) {
            const y = 0.75 + f * 0.4; if (y + 0.3 > h) break;
            (R() < 0.5 ? L : S).put(BOX, wx, 0.14 + y + 0.13, wz, 0.2, 0.26, 0.06, '#2e3a48', ry);
            S.put(BOX, wx + nx * 0.07, 0.14 + y, wz + nz * 0.07, 0.3, 0.04, 0.14, '#3a3633', ry);
            if (R() < 0.35) S.put(BOX, wx + ux * 0.15 + nx * 0.02, 0.14 + y + 0.13, wz + uz * 0.15 + nz * 0.02, 0.06, 0.26, 0.04, '#3e6b4b', ry);
          }
          if (c % 2 === 0) S.put(BOX, wx + nx * 0.18, 0.14 + 0.52, wz + nz * 0.18, 0.4, 0.04, 0.36, ['#b4473b', '#2f6b55', '#c58a2a', '#355a8c'][(c + e) % 4], ry);
        }
      }
    }
  }
  // 横断歩道と街路樹
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    for (let i = 0; i < 6; i++) { S.box(s * (9.25 + i * 0.5), 0.0, t * 5, 0.26, 0.012, 1.2, '#f4f4ef'); S.box(t * 5, 0.0, s * (9.25 + i * 0.5), 1.2, 0.012, 0.26, '#f4f4ef'); }
  }
  for (const s of [-1, 1]) for (let v = -18; v <= 18; v += 2.6) {
    if (Math.abs(v) > 6.5 && Math.abs(v) < 14) continue;
    for (const off of [8.55, 12.45]) { tree(S, s * off, v, 0.95, season, R, 0.14); tree(S, v, s * off, 0.95, season, R, 0.14); }
  }
  for (const s of [-1, 1]) for (let v = -16; v <= 16; v += 5.2) { if (Math.abs(v) > 6 && Math.abs(v) < 14) continue; lamp(S, L, glows, s * 8.7, v + 1.3, 0.14); lamp(S, L, glows, v + 1.3, s * 12.3, 0.14); }
  return { S, L, glows, top: snow ? '#8d9097' : '#62666e' };
}

// ---------- 動くもの ----------
class Path {
  constructor(pts, y = 0, closed = true) {
    this.p = pts.map(([x, z]) => V(x, y, z)); this.closed = closed;
    if (closed) this.p.push(this.p[0].clone());
    this.cum = [0];
    for (let i = 1; i < this.p.length; i++) this.cum.push(this.cum[i - 1] + this.p[i].distanceTo(this.p[i - 1]));
    this.len = this.cum[this.cum.length - 1];
  }
  at(d, out, dir) {
    d = ((d % this.len) + this.len) % this.len;
    let i = 1; while (i < this.cum.length - 1 && this.cum[i] < d) i++;
    const a = this.p[i - 1], b = this.p[i], t = (d - this.cum[i - 1]) / (this.cum[i] - this.cum[i - 1] || 1);
    out.lerpVectors(a, b, t); dir.subVectors(b, a).normalize();
    return this.closed ? 1 : clamp(Math.min(d, this.len - d) / 1.2, 0, 1);
  }
}
const CLOTH = ['#e0574f', '#3f5aa8', '#f2c14e', '#2e8a6e', '#ffffff', '#222831', '#c94c6a', '#7a5cc2', '#e98a3a', '#5aa7d6'];
const SKIN = ['#f1c9a5', '#d9a47c', '#a8724f', '#7a4e33', '#f5d6bf'];
const CARC = ['#d64545', '#f2f2ee', '#2f4f7f', '#3a3d42', '#9cc0d8', '#e0b04a', '#6c8f5a', '#b7b9bd'];

// ---------- フラミンゴとデモの形 ----------
const FPINK = '#ff8fb8', FDEEP = '#f2679b', FLEG = '#e8738f';
function flBody(b, oy) {
  b.beam(V(-0.04, oy - 0.17, 0), V(-0.03, oy + 0.22, 0.02), 0.025, FLEG);
  b.beam(V(0.04, oy - 0.17, 0), V(0.03, oy + 0.22, -0.02), 0.025, FLEG);
  b.put(SPH, 0, oy + 0.3, 0, 0.26, 0.2, 0.42, FPINK);
  b.put(SPH, 0, oy + 0.33, -0.17, 0.17, 0.11, 0.2, FDEEP);
  b.put(SPH, 0.1, oy + 0.31, -0.02, 0.06, 0.12, 0.3, FDEEP); b.put(SPH, -0.1, oy + 0.31, -0.02, 0.06, 0.12, 0.3, FDEEP);
}
function flHead(b, oy) {
  b.beam(V(0, oy - 0.03, 0.14), V(0, oy + 0.2, 0.11), 0.05, FPINK);
  b.beam(V(0, oy + 0.2, 0.11), V(0, oy + 0.31, 0.19), 0.05, FPINK);
  b.put(SPH, 0, oy + 0.33, 0.21, 0.1, 0.09, 0.12, FPINK);
  b.put(CONE, 0, oy + 0.29, 0.29, 0.05, 0.13, 0.05, '#fff4f0', 0, 2.2);
  b.put(CONE, 0, oy + 0.25, 0.33, 0.04, 0.06, 0.04, '#2a2226', 0, 2.2);
}
const keep = g => { g.userData.keep = true; return g; };
export const LV = 0.5; // 1段の高さ（積むときも地形も同じ）
const FL = {
  body: keep((() => { const b = new Batch(); flBody(b, 0); return b.geometry(); })()),
  head: keep((() => { const b = new Batch(); flHead(b, 0); return b.geometry(); })()),
  full: keep((() => { const b = new Batch(); flBody(b, 0.17); flHead(b, 0.43); return b.geometry(); })()),
  fly: keep((() => { const b = new Batch(); b.put(SPH, 0, 0, 0, 0.16, 0.14, 0.5, FPINK); b.beam(V(0, 0.02, 0.2), V(0, 0.04, 0.62), 0.045, FPINK); b.put(SPH, 0, 0.05, 0.66, 0.08, 0.07, 0.1, FPINK); b.put(CONE, 0, 0.04, 0.74, 0.035, 0.08, 0.035, '#2a2226', 0, Math.PI / 2); b.beam(V(0.02, 0, -0.2), V(0.02, 0, -0.72), 0.02, FLEG); b.beam(V(-0.02, 0, -0.2), V(-0.02, 0, -0.72), 0.02, FLEG); return b.geometry(); })()),
};
const HUMAN = { body: keep(new THREE.CylinderGeometry(0.085, 0.11, 0.34, 6)), head: keep(new THREE.IcosahedronGeometry(0.075, 1)) };
const PLACARD = keep((() => { const b = new Batch(); b.beam(V(0, 0, 0), V(0, 0.55, 0), 0.025, '#c9b9a0'); b.box(0, 0.5, 0, 0.44, 0.3, 0.03, '#ffffff'); b.box(0, 0.6, 0.02, 0.3, 0.04, 0.01, '#3a3a3a'); b.box(0, 0.52, 0.02, 0.22, 0.04, 0.01, '#3a3a3a'); return b.geometry(); })());
const FLAG = keep((() => { const b = new Batch(); b.beam(V(0, 0, 0), V(0, 1.45, 0), 0.03, '#d9d4cc'); b.box(0.13, 1.05, 0, 0.17, 0.38, 0.02, '#2f4fa0'); b.box(0.3, 1.05, 0, 0.17, 0.38, 0.02, '#ffffff'); b.box(0.47, 1.05, 0, 0.17, 0.38, 0.02, '#e0453a'); return b.geometry(); })());
const FLT = ['#ffffff', '#ffe6ef', '#ffd3e3'];
const PLC = ['#ffffff', '#ffe14d', '#ff8a7a', '#9fd3ff', '#b8f0a0'];

function makeTraffic(kind, R) {
  const people = [], cars = [], boats = [];
  const P = (pts, y, n, closed = true, sp = 0.45) => { const path = new Path(pts, y, closed); for (let i = 0; i < n; i++) people.push({ path, d: R() * path.len, sp: (0.3 + R() * 0.25) * (R() < 0.5 ? 1 : -1) * sp / 0.45, ph: R() * 6, c: CLOTH[Math.floor(R() * CLOTH.length)], h: SKIN[Math.floor(R() * SKIN.length)] }); };
  const C = (pts, y, n, sp, taxi = false) => { const path = new Path(pts, y, false); for (let i = 0; i < n; i++) cars.push({ path, d: (i / n + R() * 0.08) * path.len, sp, c: taxi && R() < 0.55 ? '#f2c230' : CARC[Math.floor(R() * CARC.length)], taxi }); };
  if (kind === 'eiffel') {
    P([[-6.6, -8.6], [6.6, -8.6], [6.6, 7.6], [-6.6, 7.6]], 0.04, 14);
    P([[-3, -3.2], [3, -3.2], [3, 3.2], [-3, 3.2]], 0.04, 6);
    for (const s of [-1, 1]) { P([[s * 6.9, 0], [s * 6.9, 21.4], [s * 7.0, 21.4], [s * 7.0, 0]], 0.04, 7); P([[s * 8.9, -9.2], [s * 8.9, 21.5]], 0.12, 3, false); P([[s * 12.75, -9], [s * 12.75, 21.5]], 0.12, 3, false); }
    P([[-21.8, -13.5], [21.8, -13.5]], 0.14, 6, false); P([[-21.8, -9.65], [21.8, -9.65]], 0.12, 5, false);
    P([[1.4, -21.8], [1.4, -13.5]], 0.64, 2, false); P([[-1.4, -13.5], [-1.4, -21.8]], 0.64, 2, false);
    P([[-21.8, -20.8], [21.8, -20.8]], 0.28, 4, false);
    C([[-21.8, -12.3], [21.8, -12.3]], 0.06, 4, 2.4); C([[21.8, -10.7], [-21.8, -10.7]], 0.06, 4, 2.4);
    for (const s of [-1, 1]) { C([[s * 10.1, 21.8], [s * 10.1, -10.0]], 0.06, 2, 2.0); C([[s * 11.5, -10.0], [s * 11.5, 21.8]], 0.06, 2, 2.0); }
    boats.push({ path: new Path([[-24, -15.6], [24, -15.6]], 0.02, false), d: 8, sp: 1.2 }, { path: new Path([[24, -18.0], [-24, -18.0]], 0.02, false), d: 30, sp: 1.0 }, { path: new Path([[-24, -15.6], [24, -15.6]], 0.02, false), d: 34, sp: 1.2 });
  } else {
    P([[-7.8, -8.6], [7.8, -8.6], [8.3, 8.6], [-8.3, 8.6]], 0.14, 16);
    P([[-5, 9.4], [5, 9.4]], 0.14, 4, false);
    P([[13.6, -6], [13.6, 6], [21.8, 6], [21.8, -6]], 0.2, 6); P([[-15.5, -6], [-15.5, 6], [-19, 6], [-19, -6]], 0.2, 6);
    for (const s of [-1, 1]) { P([[s * 12.45, -21.8], [s * 12.45, 21.8]], 0.14, 4, false); P([[-21.8, s * 12.45], [21.8, s * 12.45]], 0.14, 4, false); P([[s * 8.75, -21.8], [s * 8.75, -9]], 0.14, 2, false); }
    for (const s of [-1, 1]) {
      C([[s * 10.0, -21.8], [s * 10.0, 21.8]], 0.0, 3, 2.2, true); C([[s * 11.0, 21.8], [s * 11.0, -21.8]], 0.0, 3, 2.2, true);
      C([[-21.8, s * 10.0], [21.8, s * 10.0]], 0.0, 3, 2.0, true); C([[21.8, s * 11.0], [-21.8, s * 11.0]], 0.0, 3, 2.0, true);
    }
  }
  return { people, cars, boats };
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,240,200,.6)'); gr.addColorStop(1, 'rgba(255,220,150,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- 時間帯 ----------
const KEYS = [
  [0, '#0b1030', '#1c2450', 0, 1, '#9fb4ff'], [5, '#141a44', '#3c3f6e', 0, 1, '#9fb4ff'], [6.5, '#6f8fc6', '#f5c6a5', 1.1, 0.35, '#ffc79a'],
  [9, '#7db3e6', '#dcecf6', 2.5, 0, '#fff2dc'], [12, '#69ade8', '#e2f1fa', 2.9, 0, '#fff7ea'], [16, '#7aa8dc', '#f2e2c6', 2.5, 0, '#ffefd6'],
  [18, '#5a6dab', '#f4a274', 1.3, 0.35, '#ffb07a'], [19.5, '#272d63', '#7d5a84', 0.08, 0.9, '#c3a0ff'], [21, '#10153a', '#252b5a', 0, 1, '#9fb4ff'], [24, '#0b1030', '#1c2450', 0, 1, '#9fb4ff'],
];
function sky(h) {
  let i = 1; while (KEYS[i][0] < h) i++;
  const A = KEYS[i - 1], B = KEYS[i], t = (h - A[0]) / (B[0] - A[0]);
  const col = (a, b) => new THREE.Color(a).lerp(new THREE.Color(b), t);
  return { top: col(A[1], B[1]), bot: col(A[2], B[2]), sun: A[3] + (B[3] - A[3]) * t, night: A[4] + (B[4] - A[4]) * t, sunC: col(A[5], B[5]) };
}

// ================= シーン本体 =================
export function createScene(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.5 : 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 1, 500);
  const hemi = new THREE.HemisphereLight('#dfeaff', '#8a7a62', 1.2); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff4e0', 2.8); sun.castShadow = true;
  sun.shadow.mapSize.set(lowEnd ? 1024 : 2048, lowEnd ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 140 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
  const moon = new THREE.DirectionalLight('#a9b8ff', 0); moon.position.set(-30, 40, 20); scene.add(moon);

  const world = new THREE.Group(); scene.add(world);
  const matS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  const matL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: '#ffc96b', emissiveIntensity: 0 });
  const GLOW = glowTexture();

  // 台座
  const base = new THREE.Group(); world.add(base);
  const slab = (y0, y1, ins, c) => { const g = new THREE.ExtrudeGeometry(rrect(45 - ins, 45 - ins, 2.2), { depth: y1 - y0, bevelEnabled: false, curveSegments: 6 }); g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 })); m.receiveShadow = true; base.add(m); return m; };
  const topLayer = slab(-0.32, 0, 0, '#7db85e');
  slab(-1.35, -0.32, 0.02, '#8b6547'); slab(-1.55, -1.35, -0.06, '#a98260'); slab(-3.1, -1.55, 0.02, '#7a5840'); slab(-4.0, -3.1, 0.5, '#5f4636');
  const shTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const under = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }));
  under.rotation.x = -Math.PI / 2; under.position.y = -9; world.add(under);

  let city = null, bld = null, traffic = null, dyn = null, current = null, season = null, progress = 0, night = 0, active = false, complete = false;
  let flamingo = false, demo = null, cityTop = '#7db85e';
  const glowMat = new THREE.PointsMaterial({ map: GLOW, size: 1.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffd796', opacity: 0 });

  function disposeGroup(g) { if (!g) return; g.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); if (o.material && o.material !== matS && o.material !== matL && !(o.material.userData && o.material.userData.keep)) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m.dispose && m !== glowMat && m.dispose()); } }); g.parent && g.parent.remove(g); }

  function buildCity() {
    disposeGroup(city); city = new THREE.Group(); world.add(city);
    const R = rng(current === 'eiffel' ? 11 : 23);
    const c = current === 'eiffel' ? buildParis(season, R) : buildBarcelona(season, R);
    cityTop = c.top;
    city.add(c.S.mesh(matS), c.L.mesh(matL));
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(c.glows, 3));
    city.add(new THREE.Points(gg, glowMat));
    if (current === 'eiffel') { // 川面
      const w = new THREE.Mesh(new THREE.BoxGeometry(43.6, 0.06, 5.0), new THREE.MeshStandardMaterial({ color: season === 'winter' ? '#7fa4bd' : '#4f8db2', roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.85 }));
      w.position.set(0, 0.04, -16.75); w.receiveShadow = true; city.add(w); city.userData.water = w; w.userData.base = w.material.color.getHex();
      const car = new THREE.Group(); car.position.set(-7.3, 0.04, 4.6); // 回転木馬
      const cb = new Batch(); cb.cyl(0, 0, 0, 0.85, 0.16, '#e9dcc0'); cb.cyl(0, 0.16, 0, 0.06, 1.0, '#c9a24a');
      for (let i = 0; i < 6; i++) { const a = i * 1.047; cb.cyl(Math.cos(a) * 0.6, 0.16, Math.sin(a) * 0.6, 0.02, 0.95, '#c9a24a'); cb.box(Math.cos(a) * 0.6, 0.42, Math.sin(a) * 0.6, 0.12, 0.16, 0.3, ['#ffffff', '#f2c14e', '#e98aa3'][i % 3], -a); }
      const canopy = new THREE.ConeGeometry(1.0, 0.55, 12); _m.makeTranslation(0, 1.38, 0);
      cb.add(canopy, _m, null, (x, y, z) => (Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI / 6)) % 2 ? '#d94b4b' : '#f7efe2'));
      cb.sph(0, 1.7, 0, 0.08, '#c9a24a');
      car.add(cb.mesh(matS)); city.add(car); city.userData.carousel = car;
    }
    if (bld) buildTraffic();
    applyFlamingo();
  }

  function buildBuilding() {
    disposeGroup(bld); bld = new THREE.Group(); world.add(bld);
    const parts = current === 'eiffel' ? [{ name: 'tower', s: 0, e: 1, b: buildEiffel() }] : buildSagrada();
    bld.userData.parts = parts.map(p => {
      const plane = new THREE.Plane(V(0, -1, 0), 0), gplane = new THREE.Plane(V(0, 1, 0), 0);
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: current === 'eiffel' ? 0.15 : 0, clippingPlanes: [plane], side: THREE.DoubleSide, emissive: current === 'eiffel' ? '#ffb347' : '#ffdcae', emissiveIntensity: 0 });
      const ghost = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: current === 'eiffel' ? 0.1 : 0.16, depthWrite: false, clippingPlanes: [gplane] });
      const geo = p.b.geometry(); geo.userData.keep = false;
      const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
      const g = new THREE.Mesh(geo, ghost); g.renderOrder = 2;
      bld.add(m, g);
      return { ...p, plane, gplane, mat, ghost, minY: p.b.min.y, maxY: p.b.max.y + 0.05, cx: (p.b.min.x + p.b.max.x) / 2, cz: (p.b.min.z + p.b.max.z) / 2, r: Math.max(p.b.max.x - p.b.min.x, p.b.max.z - p.b.min.z) / 2, H: 0 };
    });
    if (current === 'eiffel') {
      const eb = bld.userData.parts[0].b.p, sp = [];
      for (let i = 0; i < eb.length; i += 3 * 97) sp.push(eb[i], eb[i + 1], eb[i + 2]);
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
      const sm = new THREE.PointsMaterial({ map: GLOW, size: 0.7, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffffff', opacity: 0 });
      const sparkle = new THREE.Points(sg, sm); bld.add(sparkle); bld.userData.sparkle = sparkle;
      const beam = new THREE.Group(); beam.position.set(0, 25.2, 0);
      const bm = new THREE.MeshBasicMaterial({ color: '#fff1c4', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.6, 34, 16, 1, true), bm); c.rotation.z = s * Math.PI / 2; c.position.x = s * 17; beam.add(c); }
      bld.add(beam); bld.userData.beam = beam; bld.userData.beamMat = bm;
      const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([V(-1, 0, -1), V(1, 0, -1), V(1, 0, 1), V(-1, 0, 1)]), new THREE.LineBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.9 }));
      bld.add(ring); bld.userData.ring = ring;
    } else {
      const gp = [0, 26.1, OZ, 0, 20.5, -4.6 + OZ];
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
      const gm = new THREE.PointsMaterial({ map: GLOW, size: 3.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#dfe8ff', opacity: 0 });
      const gl = new THREE.Points(gg, gm); bld.add(gl); bld.userData.topGlow = gl;
    }
    // クレーン
    const cranes = [];
    const spots = current === 'eiffel' ? [[7.4, -5.2, 0.6]] : [[5.2, 6.4, 2.2], [-5.0, -5.6, 0.4], [4.8, -6.2, 3.6]];
    for (const [x, z, a] of spots) {
      const c = new THREE.Group(); c.position.set(x, 0, z);
      const cb = new Batch(), Yl = '#f0b429';
      cb.box(0, 0, 0, 0.9, 0.3, 0.9, '#8a8f96');
      for (let y = 0; y < 1; y += 1) { cb.box(-0.18, 0.3, -0.18, 0.06, 1, 0.06, Yl); cb.box(0.18, 0.3, -0.18, 0.06, 1, 0.06, Yl); cb.box(0.18, 0.3, 0.18, 0.06, 1, 0.06, Yl); cb.box(-0.18, 0.3, 0.18, 0.06, 1, 0.06, Yl); }
      const mast = cb.mesh(matS); c.add(mast);
      const top = new THREE.Group(); const tb = new Batch();
      tb.box(0, 0, 0, 0.5, 0.45, 0.5, '#e64b3c'); tb.box(2.6, 0.3, 0, 6.5, 0.16, 0.24, Yl); tb.box(-1.6, 0.25, 0, 2.6, 0.2, 0.3, Yl); tb.box(-2.6, 0, 0, 0.7, 0.45, 0.5, '#6f747b');
      tb.beam(V(0, 1.2, 0), V(5.6, 0.45, 0), 0.03, '#444'); tb.beam(V(0, 1.2, 0), V(-2.6, 0.45, 0), 0.03, '#444'); tb.box(0, 0.45, 0, 0.12, 0.8, 0.12, Yl);
      top.add(tb.mesh(matS)); c.add(top);
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1, 0.02), new THREE.MeshBasicMaterial({ color: '#333' })); top.add(hook);
      const load = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 0.4), new THREE.MeshStandardMaterial({ color: current === 'eiffel' ? '#8c7457' : '#dccbaa' })); load.castShadow = true; top.add(load);
      top.rotation.y = a; c.userData = { mast, top, hook, load, a, sp: 0.08 + Math.random() * 0.06 };
      bld.add(c); cranes.push(c);
    }
    bld.userData.cranes = cranes;
    // 火花
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(40 * 3), 3));
    const sparks = new THREE.Points(sg, new THREE.PointsMaterial({ map: GLOW, size: 0.6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffb25a', opacity: 0 }));
    sparks.userData.v = Array.from({ length: 40 }, () => ({ p: V(0, -99, 0), v: V(), life: 0 }));
    bld.add(sparks); bld.userData.sparks = sparks;
    applyProgress();
    buildTraffic();
    applyFlamingo();
  }

  function buildTraffic() {
    disposeGroup(dyn); dyn = new THREE.Group(); world.add(dyn);
    traffic = makeTraffic(current, rng(current === 'eiffel' ? 5 : 9));
    const np = traffic.people.length, nc = traffic.cars.length;
    const body = new THREE.InstancedMesh(HUMAN.body, new THREE.MeshStandardMaterial({ roughness: 0.8 }), np);
    const head = new THREE.InstancedMesh(HUMAN.head, new THREE.MeshStandardMaterial({ roughness: 0.7 }), np);
    traffic.people.forEach((p, i) => { body.setColorAt(i, new THREE.Color(p.c)); head.setColorAt(i, new THREE.Color(p.h)); });
    body.castShadow = head.castShadow = true; body.frustumCulled = head.frustumCulled = false;
    const cbody = new THREE.InstancedMesh(new THREE.BoxGeometry(0.92, 0.26, 0.44), new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.2 }), nc);
    const cab = new THREE.InstancedMesh(new THREE.BoxGeometry(0.52, 0.22, 0.4), new THREE.MeshStandardMaterial({ color: '#33414f', roughness: 0.25, metalness: 0.3 }), nc);
    const wheel = new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, 0.12, 0.46), new THREE.MeshStandardMaterial({ color: '#1d1f22' }), nc);
    const lights = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.07, 0.36), new THREE.MeshStandardMaterial({ color: '#fff7d6', emissive: '#fff2c0', emissiveIntensity: 0.2 }), nc);
    const tails = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.07, 0.36), new THREE.MeshStandardMaterial({ color: '#a8231c', emissive: '#ff3a2a', emissiveIntensity: 0.2 }), nc);
    traffic.cars.forEach((c, i) => cbody.setColorAt(i, new THREE.Color(c.c)));
    cbody.castShadow = cab.castShadow = true;
    dyn.add(body, head, cbody, cab, wheel, lights, tails);
    const boats = traffic.boats.map((b, i) => {
      const g = new THREE.Group(), bb = new Batch();
      bb.box(0, 0, 0, 2.8, 0.26, 0.72, '#f4f1ea'); bb.box(0, 0.26, 0, 2.1, 0.03, 0.6, '#c94c4c'); bb.box(0.9, 0.26, 0, 0.5, 0.3, 0.5, '#f4f1ea');
      g.add(bb.mesh(matS));
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.26, 0.6), new THREE.MeshStandardMaterial({ color: '#9fc3d8', roughness: 0.1, metalness: 0.3, emissive: '#ffd890', emissiveIntensity: 0 }));
      glass.position.set(-0.25, 0.42, 0); g.add(glass); g.userData.glass = glass; dyn.add(g); return g;
    });
    const birds = [];
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#4a4f57' });
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.02, 0.12), m), r = l.clone(); l.position.x = -0.17; r.position.x = 0.17;
      const wl = new THREE.Group(), wr = new THREE.Group(); wl.add(l); wr.add(r); g.add(wl, wr); g.userData = { wl, wr, a: i * 1.3, rad: 9 + i * 1.6, y: 13 + i * 1.3, sp: 0.18 + i * 0.03 };
      const fb = new THREE.Mesh(FL.fly, new THREE.MeshStandardMaterial({ vertexColors: true })); fb.rotation.y = Math.PI / 2; fb.visible = false; g.add(fb); g.userData.fb = fb; g.userData.wm = m;
      dyn.add(g); birds.push(g);
    }
    for (const m of [cbody, cab, wheel, lights, tails]) m.frustumCulled = false;
    // フラミンゴの群れ
    const R = rng(31), homes = [];
    if (current === 'eiffel') for (let i = 0; i < 18; i++) { let x = (R() - 0.5) * 38; if (Math.abs(x) < 3.5) x += 7 * Math.sign(x || 1); homes.push([x, R() < 0.5 ? -14.75 - R() * 0.7 : -18.8 + R() * 0.7, 0.0]); }
    else for (let i = 0; i < 12; i++) { const a = R() * 6.28, r = Math.sqrt(R()); homes.push([17.6 + Math.cos(a) * r * 1.6, Math.sin(a) * r * 3.4, 0.2]); }
    const flock = new THREE.InstancedMesh(FL.full, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), homes.length);
    flock.frustumCulled = false; flock.castShadow = true; flock.visible = false;
    flock.userData.list = homes.map(([x, z, y]) => ({ x, z, y, ph: R() * 6.28, s: 0.9 + R() * 0.35 }));
    dyn.add(flock);
    dyn.userData = { body, head, cbody, cab, wheel, lights, tails, boats, birds, flock };
  }

  // 天気（季節の粒子）
  const WN = 260, wg = new THREE.BufferGeometry(), wp = new Float32Array(WN * 3), wv = [];
  for (let i = 0; i < WN; i++) { wp[i * 3] = (Math.random() - 0.5) * 44; wp[i * 3 + 1] = Math.random() * 32; wp[i * 3 + 2] = (Math.random() - 0.5) * 44; wv.push(Math.random() * 6.28); }
  wg.setAttribute('position', new THREE.BufferAttribute(wp, 3));
  const wm = new THREE.PointsMaterial({ map: GLOW, size: 0.35, transparent: true, depthWrite: false, color: '#ffffff', opacity: 0 });
  const weather = new THREE.Points(wg, wm); scene.add(weather);

  // 花火
  const fireworks = [];
  function burst() {
    const n = 90, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), v = [];
    const c = V((Math.random() - 0.5) * 16, 24 + Math.random() * 8, (Math.random() - 0.5) * 16);
    for (let i = 0; i < n; i++) { p[i * 3] = c.x; p[i * 3 + 1] = c.y; p[i * 3 + 2] = c.z; const d = V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(5 + Math.random() * 2); v.push(d); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.PointsMaterial({ map: GLOW, size: 1.0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color().setHSL(Math.random(), 0.9, 0.62) });
    const pts = new THREE.Points(g, m); scene.add(pts); fireworks.push({ pts, v, t: 0 });
  }
  let fwUntil = 0;

  // ---------- 進捗の反映 ----------
  function heightFor(part, p) {
    if (current === 'eiffel') return p <= 0 ? -0.5 : 0.25 + (part.maxY - 0.25) * Math.pow(p, 1.3);
    const f = clamp((p - part.s) / (part.e - part.s), 0, 1);
    return f <= 0 ? -1 : part.minY + (part.maxY - part.minY) * f;
  }
  function applyProgress() {
    if (!bld) return;
    complete = progress >= 1;
    let front = null;
    for (const part of bld.userData.parts) {
      const H = complete ? 1e3 : heightFor(part, progress);
      part.H = H; part.plane.constant = H; part.gplane.constant = -H;
      if (progress > part.s && progress < part.e) front = part;
    }
    bld.userData.front = front;
    const ring = bld.userData.ring;
    if (ring) { const H = bld.userData.parts[0].H, w = EW(H) + 0.15; ring.visible = !complete && progress > 0; ring.position.y = H; ring.scale.set(w, 1, w); }
    const top = Math.max(...bld.userData.parts.map(p => (p.H > 0 && p.H < 900 ? p.H : 0)));
    for (const c of bld.userData.cranes) { const h = clamp(top + 3, 6, 30); c.visible = !complete; c.userData.h = h; }
  }
  function frontInfo() {
    const parts = bld.userData.parts;
    if (current === 'eiffel') { const H = parts[0].H; return { x: 0, z: 0, y: H, r: EW(H) }; }
    const f = bld.userData.front; if (!f) return null;
    return { x: f.cx, z: f.cz, y: f.H, r: f.r };
  }

  // ---------- カメラ操作 ----------
  const cam = { th: 0.62, ph: 1.08, zoom: 1, tx: 0, ty: 8.5, tz: 0 };
  let W = 1, H = 1, insetB = 0, insetT = 0, lastInput = -10;
  const ptrs = new Map(); let pinch0 = 0, zoom0 = 1;
  let tap0 = null;
  canvas.addEventListener('pointerdown', e => { tap0 = ptrs.size === 0 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = cam.zoom; } lastInput = clock.elapsedTime; });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    if (ptrs.size === 1) { cam.th -= (e.clientX - p.x) * 0.007; cam.ph = clamp(cam.ph - (e.clientY - p.y) * 0.005, 0.45, 1.42); }
    p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) cam.zoom = clamp(zoom0 * pinch0 / d, 0.35, 1.6); }
    lastInput = clock.elapsedTime;
  });
  const up = e => {
    if (tap0 && ptrs.size === 1 && e.type === 'pointerup' && Math.hypot(e.clientX - tap0.x, e.clientY - tap0.y) < 10 && performance.now() - tap0.t < 600 && onTap) {
      const r = canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      let hit = null;
      if (mode === 'isle' && terMesh) { const hs = ray.intersectObject(terMesh); if (hs.length) hit = hs[0].point.addScaledVector(hs[0].face.normal, -0.02); }
      if (!hit) hit = ray.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), 0), V(0, 0, 0));
      if (hit) onTap(hit.x, hit.z);
    }
    tap0 = null; ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = 0;
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); cam.zoom = clamp(cam.zoom * (1 + e.deltaY * 0.001), 0.35, 1.6); lastInput = clock.elapsedTime; }, { passive: false });
  canvas.addEventListener('dblclick', () => { cam.zoom = 1; cam.ph = 1.08; });
  window.__cam = cam;

  function resize() {
    W = canvas.clientWidth || window.innerWidth; H = canvas.clientHeight || window.innerHeight;
    renderer.setSize(W, H, false); camera.aspect = W / H;
    const shift = (insetB - insetT) / 2;
    camera.setViewOffset(W, H, 0, shift, W, H);
    camera.updateProjectionMatrix();
  }
  function fitDist() {
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), visH = Math.max(120, H - insetB - insetT);
    const dW = 19.5 / (t * camera.aspect), dH = 17.5 / (t * visH / H);
    if (mode === 'isle') return Math.max(7.7 / (t * camera.aspect), 6.6 / (t * visH / H), 14);
    return Math.max(dW, dH, 40);
  }

  // ---------- フラミンゴモード ----------
  function dress(body, head, list, colOf) {
    body.geometry = flamingo ? FL.body : HUMAN.body; head.geometry = flamingo ? FL.head : HUMAN.head;
    for (const m of [body.material, head.material]) { m.vertexColors = flamingo; m.needsUpdate = true; }
    list.forEach((p, i) => { body.setColorAt(i, new THREE.Color(flamingo ? FLT[i % 3] : p.c)); head.setColorAt(i, new THREE.Color(flamingo ? FLT[i % 3] : p.h)); });
    body.instanceColor.needsUpdate = head.instanceColor.needsUpdate = true;
  }
  function applyFlamingo() {
    const tint = new THREE.Color(flamingo ? '#ffc6dc' : '#ffffff');
    matS.color.copy(tint); matL.color.copy(tint);
    topLayer.material.color.set(cityTop); if (flamingo) topLayer.material.color.lerp(new THREE.Color('#ff9cc6'), 0.5);
    isleTint();
    glowMat.color.set(flamingo ? '#ff9ccc' : '#ffd796');
    if (bld) for (const p of bld.userData.parts) { p.mat.color.copy(tint); p.mat.emissive.set(flamingo ? '#ff4f9a' : current === 'eiffel' ? '#ffb347' : '#ffdcae'); }
    if (city && city.userData.water) city.userData.water.material.color.set(flamingo ? '#e98bbb' : city.userData.water.userData.base);
    if (dyn && traffic) { dress(dyn.userData.body, dyn.userData.head, traffic.people); dyn.userData.flock.visible = flamingo; }
    if (demo) dress(demo.body, demo.head, demo.list);
    setTime(hour);
  }
  // ---------- デモ行進 ----------
  function startDemo() {
    if (current !== 'eiffel' || demo) return 0;
    const n = 54, path = new Path([[-21.8, -11.5], [-6.6, -11.5], [-6.6, 7.6], [6.6, 7.6], [6.6, -11.5], [21.8, -11.5]], 0.06, false);
    const g = new THREE.Group(); world.add(g);
    const list = Array.from({ length: n }, (_, i) => ({ c: CLOTH[(i * 3) % CLOTH.length], h: SKIN[(i * 7) % SKIN.length], ph: Math.random() * 6.28, off: ((i % 3) - 1) * 0.42 + (Math.random() - 0.5) * 0.1, row: Math.floor(i / 3), flag: i % 7 === 1 }));
    const mk = (geo, opt, cnt) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial(opt), cnt); m.frustumCulled = false; m.castShadow = true; g.add(m); return m; };
    const body = mk(HUMAN.body, { roughness: 0.8 }, n), head = mk(HUMAN.head, { roughness: 0.7 }, n);
    const signs = list.filter(p => !p.flag), flags = list.filter(p => p.flag);
    const plac = mk(PLACARD, { vertexColors: true, roughness: 0.8 }, signs.length), flag = mk(FLAG, { vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }, flags.length);
    signs.forEach((p, i) => { p.k = i; plac.setColorAt(i, new THREE.Color(PLC[i % PLC.length])); });
    flags.forEach((p, i) => { p.k = i; flag.setColorAt(i, new THREE.Color('#ffffff')); });
    const sp = 1.1, rows = Math.ceil(n / 3);
    demo = { g, list, path, t0: clock.elapsedTime, body, head, plac, flag, sp, end: (path.len + rows * 0.6) / sp + 1 };
    dress(body, head, list);
    return demo.end;
  }
  function updateDemo(t) {
    const D = demo, el = t - D.t0;
    if (el > D.end) { disposeGroup(D.g); demo = null; return; }
    D.list.forEach((p, i) => {
      const d = el * D.sp - p.row * 0.6, on = d > 0 && d < D.path.len;
      const f = on ? D.path.at(d, tmp, dir) * edgeFade(tmp) : 0;
      tmp.x += dir.z * p.off; tmp.z -= dir.x * p.off;
      const bob = Math.abs(Math.sin(t * 6 + p.ph)) * 0.05, ry = Math.atan2(dir.x, dir.z);
      Q.setFromEuler(E.set(0, ry, 0)); Sc.setScalar(f || 0.0001);
      M.compose(V(tmp.x, tmp.y + 0.17 * f + bob, tmp.z), Q, Sc); D.body.setMatrixAt(i, M);
      M.compose(V(tmp.x, tmp.y + 0.43 * f + bob, tmp.z), Q, Sc); D.head.setMatrixAt(i, M);
      const lift = (flamingo ? 0.42 : 0.3) + Math.max(0, Math.sin(t * 3 + p.ph)) * 0.18;
      Q.setFromEuler(E.set(0, ry, Math.sin(t * 2 + p.ph) * 0.12));
      M.compose(V(tmp.x + dir.z * 0.12, tmp.y + lift * f + bob, tmp.z - dir.x * 0.12), Q, Sc);
      (p.flag ? D.flag : D.plac).setMatrixAt(p.k, M);
    });
    for (const m of [D.body, D.head, D.plac, D.flag]) m.instanceMatrix.needsUpdate = true;
  }

  // ================= わたしの島 =================
  const ISL = 7;
  let mode = 'build', onTap = null;
  const isle = new THREE.Group(); isle.visible = false; scene.add(isle);
  const islandTop = (() => {
    const L = (y0, y1, ins, c) => { const g = new THREE.ExtrudeGeometry(rrect(ISL * 2 - ins, ISL * 2 - ins, 0.35), { depth: y1 - y0, bevelEnabled: false, curveSegments: 6 }); g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 })); m.receiveShadow = true; isle.add(m); return m; };
    L(-1.15, -1.0, -0.05, '#a98260'); L(-2.1, -1.15, 0.02, '#7a5840'); L(-2.7, -2.1, 0.4, '#5f4636');
    return null;
  })();
  { const sh = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), under.material); sh.rotation.x = -Math.PI / 2; sh.position.y = -6; isle.add(sh); }
  // 地形（マスごとの高さと水辺）
  const matTer = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }); matTer.userData.keep = true;
  const matWater = new THREE.MeshStandardMaterial({ color: '#4f9cc4', roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.82 }); matWater.userData.keep = true;
  const gridMat = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4 }); gridMat.userData.keep = true;
  let terrain = {}, terGroup = null, terMesh = null, gridLines = { visible: false };
  const cellKey = (x, z) => `${Math.floor(x) + 0.5},${Math.floor(z) + 0.5}`;
  function groundY(x, z, wet) { const h = terrain[cellKey(x, z)]; return h === 'w' ? (wet ? -0.2 : null) : (h || 0) * LV; }
  function buildTerrain() {
    const vis = gridLines.visible; disposeGroup(terGroup); terGroup = new THREE.Group(); isle.add(terGroup);
    const B = new Batch(), W = new Batch(), pts = [], R = rng(77), grass = SEASON[season || 'summer'].grass;
    for (let i = -ISL; i < ISL; i++) for (let j = -ISL; j < ISL; j++) {
      const x = i + 0.5, z = j + 0.5, h = terrain[`${x},${z}`], wet = h === 'w', top = wet ? -0.62 : (h || 0) * LV;
      const g = shade(grass, (R() - 0.5) * 0.08);
      B.box(x, -1.0, z, 1, top - 0.12 + 1.0, 1, '#8b6547');
      B.box(x, top - 0.12, z, 1, 0.12, 1, wet ? '#d9c79a' : g);
      if (wet) W.box(x, top, z, 1, -0.2 - top, 1, '#ffffff');
      const y = (wet ? -0.2 : top) + 0.02;
      pts.push(V(x - 0.5, y, z - 0.5), V(x + 0.5, y, z - 0.5), V(x + 0.5, y, z - 0.5), V(x + 0.5, y, z + 0.5), V(x + 0.5, y, z + 0.5), V(x - 0.5, y, z + 0.5), V(x - 0.5, y, z + 0.5), V(x - 0.5, y, z - 0.5));
    }
    terMesh = B.mesh(matTer); terGroup.add(terMesh);
    if (W.p.length) { const wm = W.mesh(matWater, false); terGroup.add(wm); }
    gridLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), gridMat); gridLines.visible = vis; terGroup.add(gridLines);
  }
  buildTerrain();
  const isleGlow = new THREE.PointsMaterial({ map: GLOW, size: 1.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffd796', opacity: 0 });
  const matMob = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  matMob.userData.keep = isleGlow.userData.keep = under.material.userData.keep = true;
  let isleItems = [], isleStatic = null, mobs = [], anims = [], preview = null;
  const IC = new Map(), MOBG = new Map();
  function itemParts(id) {
    const key = id + '|' + season; if (IC.has(key)) return IC.get(key);
    const it = ITEM[id], b = new Batch(), L = new Batch(), glows = [];
    let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0;
    it.build({ b, L, glow: (x, y, z) => glows.push(x, y, z), season: season || 'summer', R: rng(h) });
    const r = { b, L, glows }; IC.set(key, r); return r;
  }
  function mobGeo(id) { if (!MOBG.has(id)) { const b = new Batch(); ITEM[id].mob.make(b); MOBG.set(id, keep(b.geometry())); } return MOBG.get(id); }
  const itemM = (it) => new THREE.Matrix4().compose(V(it.x, it.y || 0, it.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (it.r || 0) * Math.PI / 2, 0)), V(1, 1, 1));
  function buildIsle() {
    disposeGroup(isleStatic); isleStatic = new THREE.Group(); isle.add(isleStatic); mobs = []; anims = [];
    const S = new Batch(), L = new Batch(), glows = [];
    for (const it of isleItems) {
      if (!ITEM[it.id]) continue;
      const P = itemParts(it.id), m = itemM(it);
      S.addBatch(P.b, m); L.addBatch(P.L, m);
      for (let i = 0; i < P.glows.length; i += 3) { const v = V(P.glows[i], P.glows[i + 1], P.glows[i + 2]).applyMatrix4(m); glows.push(v.x, v.y, v.z); }
      const def = ITEM[it.id];
      if (def.mob) { const mesh = new THREE.Mesh(mobGeo(it.id), matMob); mesh.castShadow = true; const by = it.y || 0; mesh.position.set(it.x, by, it.z); mesh.rotation.y = (it.r || 0) * Math.PI / 2; isleStatic.add(mesh); mobs.push({ mesh, hx: it.x, hz: it.z, tx: it.x, tz: it.z, by, fixed: !!it.fixed, wet: !!def.water, wait: Math.random() * 2, sp: def.mob.speed || 0.6, hop: !!def.mob.hop }); }
      if (def.anim) { const a = def.anim(), g = new THREE.Group(); g.applyMatrix4(m); g.add(a.obj); a.obj.traverse(o => { if (o.isMesh) o.castShadow = true; }); isleStatic.add(g); anims.push(a); }
    }
    if (S.p.length) isleStatic.add(S.mesh(matS));
    if (L.p.length) isleStatic.add(L.mesh(matL));
    if (glows.length) { const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(glows, 3)); isleStatic.add(new THREE.Points(gg, isleGlow)); }
  }
  function isleTint() {
    matTer.color.set(flamingo ? '#ffc6dc' : '#ffffff'); matWater.color.set(flamingo ? '#e98bbb' : '#4f9cc4');
    matMob.color.set(flamingo ? '#ffc6dc' : '#ffffff'); isleGlow.color.set(flamingo ? '#ff9ccc' : '#ffd796');
  }
  function setPreview(id, x, z, r, ok, y = 0) {
    if (preview) { disposeGroup(preview); preview = null; }
    if (!id || !ITEM[id]) return;
    preview = new THREE.Group(); isle.add(preview);
    const def = ITEM[id], it = { x, z, r, y }, m = itemM(it), b = new Batch(), P = itemParts(id);
    b.addBatch(P.b, m).addBatch(P.L, m);
    const mt = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.75, color: ok ? '#ffffff' : '#ff8a8a', emissive: ok ? '#335533' : '#550000', emissiveIntensity: 0.4 });
    if (b.p.length) preview.add(b.mesh(mt, false));
    if (def.mob) { const mm = new THREE.Mesh(mobGeo(id), mt); mm.position.set(x, y, z); mm.rotation.y = r * Math.PI / 2; preview.add(mm); }
    const w = (r % 2 ? def.d : def.w), d = (r % 2 ? def.w : def.d);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: ok ? '#7dffa0' : '#ff6a6a', transparent: true, opacity: 0.45, depthWrite: false }));
    pad.rotation.x = -Math.PI / 2; pad.position.set(x, y + 0.03, z); preview.add(pad);
    if (y > 0.01) { const col = new THREE.Mesh(new THREE.BoxGeometry(0.04, y, 0.04), new THREE.MeshBasicMaterial({ color: ok ? '#7dffa0' : '#ff6a6a', transparent: true, opacity: 0.6 })); col.position.set(x, y / 2, z); preview.add(col); }
  }
  let thumbR = null;
  function thumb(id) {
    if (!thumbR) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 160;
      const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); r.toneMapping = THREE.ACESFilmicToneMapping;
      const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#ffffff', '#b9a98f', 1.8)); const dl = new THREE.DirectionalLight('#fff4e0', 2.4); dl.position.set(3, 5, 4); sc.add(dl);
      thumbR = { r, sc, cam: new THREE.PerspectiveCamera(30, 1, 0.1, 100), cv, cache: new Map() };
    }
    const T = thumbR; if (T.cache.has(id)) return T.cache.get(id);
    const def = ITEM[id], b = new Batch(), P = itemParts(id), I = new THREE.Matrix4();
    b.addBatch(P.b, I).addBatch(P.L, I); if (def.mob) b.addBatch({ p: mobGeo(id).attributes.position.array, n: mobGeo(id).attributes.normal.array, c: mobGeo(id).attributes.color.array }, I);
    const g = new THREE.Group(); if (b.p.length) g.add(b.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })));
    if (def.anim) { const a = def.anim(); a.update(0.7); g.add(a.obj); }
    T.sc.add(g);
    const box = new THREE.Box3().setFromObject(g), sp = box.getBoundingSphere(new THREE.Sphere());
    const dist = sp.radius / Math.sin(THREE.MathUtils.degToRad(15)) * 1.02;
    T.cam.position.set(sp.center.x + dist * 0.55, sp.center.y + dist * 0.5, sp.center.z + dist * 0.67); T.cam.lookAt(sp.center);
    T.r.render(T.sc, T.cam); const url = T.cv.toDataURL('image/png');
    T.sc.remove(g); disposeGroup(g); T.cache.set(id, url); return url;
  }
  function setMode(m) {
    mode = m; world.visible = m === 'build'; isle.visible = m === 'isle';
    cam.ty = m === 'isle' ? 0.6 : 8.5; cam.zoom = 1; cam.ph = m === 'isle' ? 0.95 : 1.08;
    sun.shadow.camera.left = sun.shadow.camera.bottom = m === 'isle' ? -12 : -30; sun.shadow.camera.right = sun.shadow.camera.top = m === 'isle' ? 12 : 30; sun.shadow.camera.updateProjectionMatrix();
  }

  // ---------- 時刻・季節 ----------
  let hour = 12, skyState = sky(12);
  function setTime(h) {
    hour = h; skyState = sky(h);
    const s = skyState; night = s.night;
    if (flamingo) { s.top.lerp(new THREE.Color('#ff7fb6'), 0.42); s.bot.lerp(new THREE.Color('#ffd5e6'), 0.55); }
    const ang = (h - 6) / 12 * Math.PI, el = Math.sin(ang);
    sun.position.set(Math.cos(ang) * 45, Math.max(8, el * 55 + 6), 28 + Math.sin(ang * 0.5) * 6);
    sun.intensity = s.sun; sun.color.copy(s.sunC);
    moon.intensity = 0.55 * night;
    hemi.intensity = 1.25 - 0.8 * night; hemi.color.set('#dfeaff').lerp(new THREE.Color('#5b6bb3'), night); hemi.groundColor.set('#8a7a62').lerp(new THREE.Color('#2a2a3a'), night);
    renderer.toneMappingExposure = 1.05 - 0.15 * night;
    matL.emissiveIntensity = 1.4 * smooth(0.25, 0.8, night);
    glowMat.opacity = 0.9 * smooth(0.3, 0.85, night);
    if (opts.onSky) opts.onSky(s);
  }
  function setSeason(s) { if (s === season) return; season = s; if (current) buildCity(); isleTint(); buildTerrain(); if (isleItems.length) buildIsle(); }
  function setBuilding(id) { if (id === current) return; if (demo) { disposeGroup(demo.g); demo = null; } current = id; season = season || 'summer'; buildCity(); buildBuilding(); cam.th = id === 'eiffel' ? 0.62 : 0.75; }
  function setProgress(p) { progress = clamp(p, 0, 1); applyProgress(); }

  // ---------- ループ ----------
  const clock = new THREE.Clock();
  const tmp = V(0, 0, 0), dir = V(0, 0, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Sc = V(1, 1, 1), E = new THREE.Euler();
  const edgeFade = p => clamp((21.9 - Math.abs(p.x)) / 1.0, 0, 1) * clamp((21.9 - Math.abs(p.z)) / 1.0, 0, 1);
  let running = true;
  function frame() {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    if (t - lastInput > 6) cam.th += dt * 0.025;
    const dist = fitDist() * cam.zoom;
    camera.position.set(cam.tx + dist * Math.sin(cam.ph) * Math.sin(cam.th), cam.ty + dist * Math.cos(cam.ph), cam.tz + dist * Math.sin(cam.ph) * Math.cos(cam.th));
    camera.lookAt(cam.tx, cam.ty, cam.tz);
    if (bld) {
      const ud = bld.userData, nf = smooth(0.3, 0.8, night);
      for (const part of ud.parts) { part.mat.emissiveIntensity = (current === 'eiffel' ? 0.55 : 0.22) * nf + (flamingo ? (current === 'eiffel' ? 0.32 : 0.12) * (1 - nf) : 0); part.ghost.color.set(night > 0.5 ? '#bcd2ff' : '#ffffff'); }
      for (const c of ud.cranes) {
        const u = c.userData, h = u.h || 6;
        u.mastH = (u.mastH || h) + (h - (u.mastH || h)) * Math.min(1, dt * 1.5);
        u.mast.scale.y = (u.mastH) / 1.3; u.top.position.y = u.mastH;
        u.top.rotation.y = u.a + Math.sin(t * u.sp + u.a) * 1.2;
        const hl = 1.5 + Math.sin(t * 0.4 + u.a) * 1.0; u.hook.scale.y = hl; u.hook.position.set(3.8, -hl / 2 + 0.3, 0); u.load.position.set(3.8, -hl + 0.2, 0);
      }
      if (ud.ring) ud.ring.material.opacity = 0.5 + 0.4 * Math.sin(t * 3);
      if (ud.sparkle) {
        const on = complete && night > 0.55 && (new Date().getMinutes() < 5 || t < fwUntil);
        ud.sparkle.material.opacity = on ? 0.6 + 0.4 * Math.sin(t * 40) : 0;
        ud.sparkle.material.size = 0.4 + Math.random() * 0.6;
        ud.beamMat.opacity = complete ? 0.16 * nf : 0; ud.beam.rotation.y = t * 0.5;
      }
      if (ud.topGlow) ud.topGlow.material.opacity = complete ? 0.9 * nf : 0;
      // 火花
      const sp = ud.sparks, fi = active && !complete ? frontInfo() : null, arr = sp.geometry.attributes.position.array;
      sp.material.opacity = fi ? 1 : Math.max(0, sp.material.opacity - dt * 2);
      sp.userData.v.forEach((s, i) => {
        s.life -= dt;
        if (s.life <= 0 && fi) { const a = Math.random() * 6.28; s.p.set(fi.x + Math.cos(a) * fi.r, fi.y, fi.z + Math.sin(a) * fi.r); s.v.set(Math.cos(a) * 1.2, 1.5 + Math.random() * 1.5, Math.sin(a) * 1.2); s.life = 0.4 + Math.random() * 0.6; }
        s.v.y -= 6 * dt; s.p.addScaledVector(s.v, dt);
        arr[i * 3] = s.p.x; arr[i * 3 + 1] = s.life > 0 ? s.p.y : -99; arr[i * 3 + 2] = s.p.z;
      });
      sp.geometry.attributes.position.needsUpdate = true;
    }
    if (dyn && traffic) {
      const u = dyn.userData;
      traffic.people.forEach((p, i) => {
        p.d += p.sp * dt; const f = p.path.at(p.d, tmp, dir) * edgeFade(tmp);
        if (p.sp < 0) dir.negate();
        const bob = Math.abs(Math.sin(t * 7 + p.ph)) * 0.035;
        Q.setFromEuler(E.set(0, Math.atan2(dir.x, dir.z), 0)); Sc.setScalar(f || 0.0001);
        M.compose(V(tmp.x, tmp.y + 0.17 * f + bob, tmp.z), Q, Sc); u.body.setMatrixAt(i, M);
        M.compose(V(tmp.x, tmp.y + 0.43 * f + bob, tmp.z), Q, Sc); u.head.setMatrixAt(i, M);
      });
      u.body.instanceMatrix.needsUpdate = u.head.instanceMatrix.needsUpdate = true;
      traffic.cars.forEach((c, i) => {
        if (!demo) c.d += c.sp * dt; const f = c.path.at(c.d, tmp, dir) * edgeFade(tmp), ry = Math.atan2(-dir.z, dir.x);
        Q.setFromEuler(E.set(0, ry, 0)); Sc.setScalar(f || 0.0001);
        const put = (mesh, ox, oy) => { M.compose(V(tmp.x + dir.x * ox * f, tmp.y + oy * f, tmp.z + dir.z * ox * f), Q, Sc); mesh.setMatrixAt(i, M); };
        put(u.wheel, 0, 0.08); put(u.cbody, 0, 0.24); put(u.cab, -0.05, 0.47); put(u.lights, 0.46, 0.24); put(u.tails, -0.46, 0.24);
      });
      for (const k of ['cbody', 'cab', 'wheel', 'lights', 'tails']) u[k].instanceMatrix.needsUpdate = true;
      u.lights.material.emissiveIntensity = 0.2 + 2.2 * night; u.tails.material.emissiveIntensity = 0.2 + 1.6 * night;
      traffic.boats.forEach((b, i) => { b.d += b.sp * dt; const f = b.path.at(b.d, tmp, dir); const g = u.boats[i]; g.position.copy(tmp); g.position.y += Math.sin(t * 1.5 + i) * 0.02; g.rotation.y = Math.atan2(-dir.z, dir.x); g.scale.setScalar(Math.max(0.001, f * clamp((22 - Math.abs(tmp.x)) / 1.4, 0, 1))); g.userData.glass.material.emissiveIntensity = 1.2 * night; });
      if (u.flock.visible) u.flock.userData.list.forEach((b, i) => {
        const x = b.x + Math.sin(t * 0.12 + b.ph) * 0.7, z = b.z + Math.cos(t * 0.1 + b.ph) * 0.45;
        const hd = Math.atan2(Math.cos(t * 0.12 + b.ph) * 0.084, -Math.sin(t * 0.1 + b.ph) * 0.045);
        Q.setFromEuler(E.set(Math.max(0, Math.sin(t * 0.5 + b.ph * 3)) * 0.35, hd, 0)); Sc.setScalar(b.s);
        M.compose(V(x, b.y, z), Q, Sc); u.flock.setMatrixAt(i, M);
      });
      u.flock.instanceMatrix.needsUpdate = true;
      if (demo) updateDemo(t);
      u.birds.forEach(g => { const d = g.userData; d.a += dt * d.sp; g.position.set(Math.cos(d.a) * d.rad, d.y + Math.sin(t * 0.7 + d.rad) * 0.6, Math.sin(d.a) * d.rad); g.rotation.y = -d.a; const fl = Math.sin(t * 9 + d.rad) * 0.6; d.wl.rotation.z = fl; d.wr.rotation.z = -fl; g.visible = night < 0.6; g.scale.setScalar(flamingo ? 2.4 : 1); d.fb.visible = flamingo; d.wm.color.set(flamingo ? '#ff8fb8' : '#4a4f57'); });
    }
    if (isle.visible) {
      isleGlow.opacity = (0.25 + 0.75 * smooth(0.2, 0.8, night)) * 0.95;
      for (const a of anims) a.update(t);
      for (const mb of mobs) {
        const o = mb.mesh.position;
        if (mb.fixed) { mb.mesh.rotation.y += Math.sin(t * 0.7 + mb.hx) * dt * 0.6; o.y = mb.by + (mb.hop ? Math.max(0, Math.sin(t * 2 + mb.hz)) * 0.06 : 0); continue; }
        const gy = groundY(o.x, o.z, mb.wet) ?? mb.by;
        if (mb.wait > 0) { mb.wait -= dt; o.y = gy; continue; }
        const dx = mb.tx - o.x, dz = mb.tz - o.z, d = Math.hypot(dx, dz);
        if (d < 0.05) { mb.wait = 1 + Math.random() * 3.5; for (let k = 0; k < 6; k++) { const a = Math.random() * 6.28, r = 0.3 + Math.random() * 1.3, tx = clamp(mb.hx + Math.cos(a) * r, -ISL + 0.4, ISL - 0.4), tz = clamp(mb.hz + Math.sin(a) * r, -ISL + 0.4, ISL - 0.4), ty = groundY(tx, tz, mb.wet); if (ty !== null && Math.abs(ty - gy) <= LV + 0.01) { mb.tx = tx; mb.tz = tz; break; } } continue; }
        const st = Math.min(d, mb.sp * dt); o.x += dx / d * st; o.z += dz / d * st;
        mb.mesh.rotation.y = Math.atan2(dx, dz); o.y = gy + (mb.hop ? Math.abs(Math.sin(t * 9 + mb.hx)) * 0.12 : Math.abs(Math.sin(t * 10 + mb.hx)) * 0.015);
      }
    }
    if (city && city.userData.carousel) city.userData.carousel.rotation.y += dt * 0.6;
    // 天気
    const sn = season, pa = wg.attributes.position.array;
    const show = sn === 'winter' ? 1 : sn === 'spring' ? 1 : sn === 'autumn' ? 0.9 : night;
    wm.opacity += ((sn === 'summer' ? 0.9 * night : show * 0.95) - wm.opacity) * Math.min(1, dt * 2);
    wm.color.set(sn === 'winter' ? '#ffffff' : sn === 'spring' ? '#ffc6d6' : sn === 'autumn' ? '#e98b3a' : '#d9ff7a');
    wm.size = sn === 'winter' ? 0.32 : sn === 'summer' ? 0.5 : 0.4;
    wm.blending = sn === 'summer' ? THREE.AdditiveBlending : THREE.NormalBlending;
    const fall = sn === 'winter' ? 0.9 : sn === 'summer' ? 0 : 0.7, N = sn === 'summer' ? 90 : WN;
    for (let i = 0; i < WN; i++) {
      if (i >= N) { pa[i * 3 + 1] = -99; continue; }
      if (sn === 'summer') { if (pa[i * 3 + 1] < 0 || pa[i * 3 + 1] > 4) pa[i * 3 + 1] = 0.5 + Math.random() * 3; pa[i * 3] += Math.sin(t + wv[i]) * dt * 0.3; pa[i * 3 + 1] += Math.cos(t * 0.8 + wv[i]) * dt * 0.2; continue; }
      pa[i * 3 + 1] -= fall * dt * (0.7 + (i % 5) * 0.1);
      pa[i * 3] += Math.sin(t * 0.9 + wv[i]) * dt * (sn === 'winter' ? 0.2 : 0.6);
      if (pa[i * 3 + 1] < 0.1) { pa[i * 3 + 1] = 30 + Math.random() * 4; pa[i * 3] = (Math.random() - 0.5) * 43; pa[i * 3 + 2] = (Math.random() - 0.5) * 43; }
    }
    wg.attributes.position.needsUpdate = true;
    if (city && city.userData.water) city.userData.water.material.emissive.set('#ffcf8a'), city.userData.water.material.emissiveIntensity = 0.08 * night * (1 + Math.sin(t * 2) * 0.3);
    // 花火
    if (t < fwUntil && Math.random() < dt * 2.2) burst();
    for (let i = fireworks.length - 1; i >= 0; i--) {
      const f = fireworks[i]; f.t += dt; const a = f.pts.geometry.attributes.position.array;
      f.v.forEach((v, k) => { v.y -= 3 * dt; v.multiplyScalar(1 - dt * 0.8); a[k * 3] += v.x * dt; a[k * 3 + 1] += v.y * dt; a[k * 3 + 2] += v.z * dt; });
      f.pts.geometry.attributes.position.needsUpdate = true; f.pts.material.opacity = Math.max(0, 1 - f.t / 2.2);
      if (f.t > 2.2) { scene.remove(f.pts); f.pts.geometry.dispose(); f.pts.material.dispose(); fireworks.splice(i, 1); }
    }
    renderer.render(scene, camera);
  }

  window.addEventListener('resize', resize);
  resize(); setTime(12);
  requestAnimationFrame(frame);
  return {
    setBuilding, setProgress, setTime, setSeason,
    setActive(a) { active = a; },
    setMode, setPreview, thumb,
    itemHeight(id) {
      if (!ITEM[id]) return 0;
      if (ITEM[id].mob) { const g = mobGeo(id); g.computeBoundingBox(); return g.boundingBox.max.y; }
      const P = itemParts(id); let m = 0; for (const B of [P.b, P.L]) if (B.p.length) m = Math.max(m, B.max.y); return Math.max(0.03, m);
    },
    setGarden(items) { isleItems = items.slice(); buildIsle(); },
    setGrid(v) { gridLines.visible = v; },
    setTerrain(t) { terrain = { ...t }; buildTerrain(); },
    onTap(fn) { onTap = fn; },
    setFlamingo(v) { if (v === flamingo) return; flamingo = v; applyFlamingo(); },
    startDemo,
    demoLeft() { return demo ? Math.max(0, demo.end - (clock.elapsedTime - demo.t0)) : 0; },
    setInsets(b, t) { insetB = b; insetT = t; resize(); },
    celebrate(sec = 9) { fwUntil = clock.elapsedTime + sec; },
    resetView() { cam.zoom = 1; cam.ph = 1.08; },
    stageName(p) {
      if (current === 'eiffel') {
        if (p >= 1) return '完成';
        const h = p <= 0 ? 0 : 0.25 + 26 * Math.pow(p, 1.3);
        return [[0.45, '整地と基礎工事'], [4.6, '4本の脚を組み上げ中'], [5.1, '第1展望台をつくる'], [9.3, '4本の脚をひとつにつなぐ'], [10.3, '第2展望台をつくる'], [22.1, '塔の上部を伸ばす'], [23, '第3展望台をつくる'], [99, '頂上とアンテナ']].find(([y]) => h < y)[1];
      }
      if (p >= 1) return '完成'; let n = null; for (const part of bld.userData.parts) if (p >= part.s) n = part.name; return n; },
    pause(v) { running = !v; if (!v) { clock.getDelta(); requestAnimationFrame(frame); } },
  };
}
export { EW, THREE, Batch, V, BOX, CYL, CYL6, SPH, CONE, tree, palm, shade, flBody, flHead, rrect };
