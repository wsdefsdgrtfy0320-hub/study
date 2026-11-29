// わたしの島に置ける小物の一覧
// 新しい小物を足すときは ITEMS に1つ追加するだけでOK。
//   id: 半角英字の名前（保存に使うので、あとから変えない）
//   name: 表示名   cat: CATS のどれか   cost: 必要なコイン   w, d: 占めるマス（横, 奥）
//   build(c): 形を描く。c.b に箱や球を置く（中心が原点、地面が y=0、正面が +z）
//     c.L … 夜に光る部分   c.glow(x, y, z) … 光のにじみ   c.season … 'spring' など
//   mob: 生き物のとき、動く体を描く関数（ITEMSの build は空でよい）
//   anim(c): 動く部品があるとき { obj, update(t) } を返す
//   water: true … 水辺にも置ける（生き物なら水の中も歩く）
import { THREE, Batch, V, BOX, CYL, CYL6, SPH, CONE, tree, palm, shade, flBody, flHead, rrect } from './scene.js';

export const CATS = [['plant', '植物'], ['house', '家・お店'], ['park', '公園'], ['animal', '生き物'], ['light', '照明'], ['rock', '岩・道']];

const ROCK = new THREE.IcosahedronGeometry(0.5, 0);
const ROOFS = {};
function roof(b, x, y, z, w, h, len, col, ry = 0) {
  const k = `${w}|${h}|${len}`;
  if (!ROOFS[k]) { const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]); const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); ROOFS[k] = g; }
  b.put(ROOFS[k], x, y, z, 1, 1, 1, col, ry);
}
const rnd = (R, a) => (R() - 0.5) * a;
const mat = (opt) => new THREE.MeshStandardMaterial(opt);

export const ITEMS = [
  // ---- 植物 ----
  { id: 'tree', name: 'ふつうの木', cat: 'plant', cost: 1, build: c => tree(c.b, 0, 0, 1.5, c.season, c.R, 0) },
  { id: 'sakura', name: '桜の木', cat: 'plant', cost: 2, build: c => {
    c.b.beam(V(0, 0, 0), V(0.05, 0.9, 0), 0.14, '#6d5340'); c.b.beam(V(0.05, 0.8, 0), V(0.4, 1.15, 0.1), 0.08, '#6d5340');
    for (let i = 0; i < 7; i++) c.b.sph(rnd(c.R, 0.9), 1.05 + c.R() * 0.5, rnd(c.R, 0.9), 0.28 + c.R() * 0.12, ['#f6b6cb', '#f9d0dc', '#f3a3bd'][i % 3]);
    for (let i = 0; i < 6; i++) c.b.box(rnd(c.R, 0.9), 0, rnd(c.R, 0.9), 0.06, 0.01, 0.06, '#f9c7d6');
  } },
  { id: 'palm', name: 'ヤシの木', cat: 'plant', cost: 1, build: c => palm(c.b, 0, 0, 0.8, c.season, c.R, 0) },
  { id: 'flowers', name: '花壇', cat: 'plant', cost: 1, build: c => {
    c.b.box(0, 0, 0, 0.9, 0.16, 0.9, '#9a7352'); c.b.box(0, 0.16, 0, 0.78, 0.02, 0.78, '#5a3f2e');
    for (let i = 0; i < 14; i++) { const x = rnd(c.R, 0.65), z = rnd(c.R, 0.65); c.b.cyl(x, 0.17, z, 0.012, 0.14, '#4f8a3f', CYL6); c.b.sph(x, 0.33, z, 0.06, ['#e75a7c', '#f3c443', '#f6f0f2', '#b778d6', '#ff8a5c'][i % 5]); }
  } },
  { id: 'sunflower', name: 'ひまわり', cat: 'plant', cost: 1, build: c => {
    for (const [x, z, h] of [[-0.2, -0.1, 0.9], [0.18, 0.05, 1.1], [0, 0.25, 0.75]]) { c.b.cyl(x, 0, z, 0.025, h, '#4f8a3f', CYL6); c.b.put(CYL, x, h + 0.02, z + 0.03, 0.34, 0.04, 0.34, '#f5c518', 0, Math.PI / 2.4); c.b.put(CYL, x, h + 0.03, z + 0.05, 0.16, 0.05, 0.16, '#6b4423', 0, Math.PI / 2.4); c.b.put(SPH, x + 0.07, h * 0.5, z, 0.16, 0.03, 0.1, '#5a9a45'); }
  } },
  { id: 'hedge', name: '生け垣', cat: 'plant', cost: 1, build: c => { c.b.box(0, 0, 0, 0.96, 0.55, 0.45, c.season === 'winter' ? '#c9d6cf' : '#3f7a3d'); c.b.box(0, 0.55, 0, 0.9, 0.06, 0.4, c.season === 'winter' ? '#f4f7fa' : '#4c8a45'); } },
  { id: 'bush', name: 'しげみ', cat: 'plant', cost: 1, build: c => { for (const [x, z, r] of [[-0.18, 0, 0.28], [0.17, 0.05, 0.25], [0, -0.15, 0.22]]) c.b.sph(x, r * 0.8, z, r, '#5a9a4c'); for (let i = 0; i < 5; i++) c.b.sph(rnd(c.R, 0.6), 0.25 + c.R() * 0.2, rnd(c.R, 0.5) + 0.1, 0.04, '#e0574f'); } },
  { id: 'cactus', name: 'サボテン', cat: 'plant', cost: 1, build: c => { c.b.fr(0, 0, 0, 0.4, 0.4, 0.25, 1.2, '#c96f4a'); c.b.cyl(0, 0.25, 0, 0.1, 0.6, '#4f9a5a'); c.b.sph(0, 0.85, 0, 0.1, '#4f9a5a'); c.b.beam(V(0.08, 0.5, 0), V(0.22, 0.5, 0), 0.08, '#4f9a5a'); c.b.cyl(0.22, 0.5, 0, 0.05, 0.22, '#4f9a5a'); c.b.sph(0, 0.97, 0, 0.05, '#ff7fa8'); } },
  // ---- 家・お店 ----
  { id: 'house', name: '小さな家', cat: 'house', cost: 3, w: 2, d: 2, build: c => {
    const b = c.b; b.box(0, 0, -0.1, 1.5, 1.0, 1.3, '#f3e6d0'); roof(b, 0, 1.0, -0.1, 1.75, 0.75, 1.5, '#c9533f', Math.PI / 2);
    b.box(0.45, 1.2, 0.1, 0.18, 0.5, 0.18, '#8a5a44'); b.box(-0.3, 0, 0.56, 0.32, 0.6, 0.04, '#7a4e33');
    c.L.box(0.35, 0.45, 0.56, 0.32, 0.3, 0.04, '#2e3b4d'); c.L.box(0.76, 0.45, -0.1, 0.04, 0.3, 0.4, '#2e3b4d'); c.L.box(-0.76, 0.45, -0.1, 0.04, 0.3, 0.4, '#2e3b4d');
    b.box(0.35, 0.42, 0.6, 0.4, 0.04, 0.08, '#ffffff'); for (let i = 0; i < 4; i++) b.sph(0.2 + i * 0.1, 0.47, 0.62, 0.04, ['#e75a7c', '#f3c443'][i % 2]);
    for (let i = 0; i < 5; i++) b.box(-0.8 + i * 0.4, 0, 0.92, 0.05, 0.25, 0.05, '#ffffff'); b.box(0, 0.18, 0.92, 1.6, 0.04, 0.03, '#ffffff');
    c.glow(0.35, 0.6, 0.7);
  } },
  { id: 'cafe', name: 'カフェ', cat: 'house', cost: 4, w: 2, d: 2, build: c => {
    const b = c.b; b.box(0, 0, -0.45, 1.6, 0.95, 0.9, '#efe1cc'); b.box(0, 0.95, -0.45, 1.7, 0.08, 1.0, '#6b4a3a');
    c.L.box(-0.35, 0.18, 0.01, 0.6, 0.5, 0.04, '#2e3b4d'); b.box(0.45, 0, 0.01, 0.3, 0.62, 0.04, '#3e6b4b');
    for (let i = 0; i < 8; i++) b.put(BOX, -0.7 + i * 0.2, 0.78, 0.2, 0.2, 0.03, 0.42, i % 2 ? '#ffffff' : '#d9453b', 0, -0.35);
    b.box(0, 1.03, -0.05, 0.8, 0.22, 0.04, '#2f2b28'); b.box(0, 1.09, -0.02, 0.5, 0.04, 0.01, '#f3c443');
    for (const x of [-0.45, 0.45]) { b.cyl(x, 0, 0.6, 0.02, 0.38, '#3a3633', CYL6); b.cyl(x, 0.38, 0.6, 0.16, 0.03, '#ffffff'); b.cyl(x, 0.38, 0.6, 0.015, 0.5, '#bbb', CYL6); b.cone(x, 0.85, 0.6, 0.35, 0.18, x < 0 ? '#2f6b55' : '#d9453b'); for (const s of [-1, 1]) b.box(x + s * 0.25, 0, 0.6, 0.12, 0.22, 0.12, '#8a5a44'); }
    c.glow(-0.35, 0.45, 0.15); c.glow(0, 0.75, 0.3);
  } },
  { id: 'bakery', name: 'パン屋', cat: 'house', cost: 4, w: 2, d: 2, build: c => {
    const b = c.b; b.box(0, 0, -0.2, 1.5, 1.0, 1.2, '#f6e2c0'); roof(b, 0, 1.0, -0.2, 1.7, 0.6, 1.4, '#7a4b33');
    c.L.box(-0.3, 0.2, 0.41, 0.6, 0.45, 0.04, '#3b3630'); b.box(0.45, 0, 0.41, 0.3, 0.65, 0.04, '#7a4e33');
    for (let i = 0; i < 3; i++) b.put(SPH, -0.45 + i * 0.15, 0.27, 0.42, 0.12, 0.07, 0.07, '#d39a52');
    b.box(0, 0.75, 0.43, 0.7, 0.2, 0.04, '#5b3a29'); b.put(SPH, 0, 0.85, 0.47, 0.32, 0.12, 0.08, '#e2a35c');
    b.box(0.5, 1.15, -0.35, 0.16, 0.45, 0.16, '#8a5a44');
    b.box(-0.6, 0, 0.75, 0.25, 0.3, 0.25, '#c9a16c'); b.cyl(0.0, 0, 0.75, 0.15, 0.32, '#8a5a44');
    c.glow(-0.3, 0.45, 0.5);
  } },
  { id: 'windmill', name: '風車', cat: 'house', cost: 5, w: 2, d: 2, build: c => {
    c.b.fr(0, 0, 0, 1.1, 1.1, 1.6, 0.55, '#efe6d6'); c.b.cone(0, 1.6, 0, 0.45, 0.45, '#8a4a3a'); c.b.box(0, 0, 0.5, 0.25, 0.4, 0.06, '#7a4e33'); c.L.box(0, 0.9, 0.38, 0.16, 0.2, 0.04, '#2e3b4d');
  }, anim: () => {
    const g = new THREE.Group(), bb = new Batch(); g.position.set(0, 1.55, 0.55);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; bb.put(BOX, Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0, 1.0, 0.18, 0.02, '#f6f1e4', 0, 0, a); bb.put(BOX, Math.cos(a) * 0.55, Math.sin(a) * 0.55, -0.02, 1.05, 0.03, 0.03, '#7a4e33', 0, 0, a); }
    bb.sph(0, 0, 0.02, 0.08, '#5b3a29');
    const m = bb.mesh(mat({ vertexColors: true })); g.add(m);
    return { obj: g, update: t => { m.rotation.z = -t * 0.8; } };
  } },
  { id: 'hut', name: '木の小屋', cat: 'house', cost: 2, build: c => { c.b.box(0, 0, 0, 0.8, 0.6, 0.7, '#a87b52'); for (let i = 0; i < 4; i++) c.b.box(0, 0.12 + i * 0.14, 0.355, 0.8, 0.02, 0.01, '#8a6142'); roof(c.b, 0, 0.6, 0, 0.95, 0.4, 0.85, '#5f4a3a', Math.PI / 2); c.b.box(0.15, 0, 0.36, 0.22, 0.42, 0.02, '#6d4a33'); c.L.box(-0.2, 0.3, 0.36, 0.16, 0.14, 0.02, '#2e3b4d'); } },
  { id: 'tent', name: 'テント', cat: 'house', cost: 2, build: c => { roof(c.b, 0, 0, -0.05, 0.85, 0.7, 0.8, '#e98a3a'); c.b.box(0, 0, 0.36, 0.3, 0.35, 0.01, '#5b3a29'); c.b.cyl(0, 0.7, -0.05, 0.015, 0.2, '#888', CYL6); c.b.box(0.06, 0.82, -0.05, 0.12, 0.07, 0.01, '#e0453a'); } },
  // ---- 公園 ----
  { id: 'bench', name: 'ベンチ', cat: 'park', cost: 1, build: c => { for (let i = 0; i < 3; i++) c.b.box(0, 0.24, -0.08 + i * 0.09, 0.8, 0.03, 0.07, '#a8743f'); c.b.put(BOX, 0, 0.42, -0.2, 0.8, 0.18, 0.03, '#a8743f', 0, -0.2); for (const x of [-0.33, 0.33]) c.b.box(x, 0, 0, 0.05, 0.24, 0.3, '#2f3134'); } },
  { id: 'lamp', name: '街灯', cat: 'park', cost: 1, build: c => { c.b.cyl(0, 0, 0, 0.08, 0.12, '#2b3038', CYL6); c.b.cyl(0, 0, 0, 0.035, 1.3, '#2b3038', CYL6); c.b.fr(0, 1.3, 0, 0.2, 0.2, 0.08, 1.3, '#2b3038'); c.L.sph(0, 1.25, 0, 0.1, '#fff1c8'); c.glow(0, 1.25, 0, 1.6); } },
  { id: 'fountain', name: '噴水', cat: 'park', cost: 3, w: 2, d: 2, build: c => {
    c.b.cyl(0, 0, 0, 0.9, 0.22, '#d8d0c0', new THREE.CylinderGeometry(0.5, 0.5, 1, 18)); c.b.cyl(0, 0.05, 0, 0.8, 0.2, '#5a9cc4', new THREE.CylinderGeometry(0.5, 0.5, 1, 18));
    c.b.cyl(0, 0, 0, 0.12, 0.6, '#d8d0c0'); c.b.cyl(0, 0.6, 0, 0.35, 0.08, '#d8d0c0'); c.b.cyl(0, 0.62, 0, 0.3, 0.07, '#5a9cc4'); c.b.cyl(0, 0.65, 0, 0.06, 0.3, '#d8d0c0');
  }, anim: () => {
    const g = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), mat({ color: '#bfe6ff', transparent: true, opacity: 0.55, roughness: 0.1 }));
    g.add(m); return { obj: g, update: t => { const s = 0.18 + Math.sin(t * 6) * 0.03; m.scale.set(s, 0.5 + Math.sin(t * 3) * 0.08, s); m.position.y = 1.1; } };
  } },
  { id: 'swing', name: 'ブランコ', cat: 'park', cost: 2, w: 2, d: 1, build: c => {
    for (const x of [-0.85, 0.85]) { c.b.beam(V(x, 0, -0.3), V(x, 1.1, 0), 0.06, '#d9453b'); c.b.beam(V(x, 0, 0.3), V(x, 1.1, 0), 0.06, '#d9453b'); }
    c.b.beam(V(-0.9, 1.1, 0), V(0.9, 1.1, 0), 0.07, '#3a6fb0');
  }, anim: () => {
    const g = new THREE.Group(); const sw = [];
    for (const x of [-0.4, 0.4]) { const p = new THREE.Group(), bb = new Batch(); p.position.set(x, 1.1, 0); bb.box(-0.13, -0.75, 0, 0.015, 0.75, 0.015, '#888'); bb.box(0.13, -0.75, 0, 0.015, 0.75, 0.015, '#888'); bb.box(0, -0.8, 0, 0.32, 0.04, 0.16, x < 0 ? '#f2c14e' : '#5aa04a'); p.add(bb.mesh(mat({ vertexColors: true }))); g.add(p); sw.push(p); }
    return { obj: g, update: t => sw.forEach((p, i) => { p.rotation.x = Math.sin(t * 1.8 + i * 1.7) * 0.45; }) };
  } },
  { id: 'pond', name: '池', cat: 'park', cost: 2, w: 2, d: 2, build: c => {
    const g = new THREE.ExtrudeGeometry(rrect(1.7, 1.5, 0.6), { depth: 0.04, bevelEnabled: false }); g.rotateX(-Math.PI / 2);
    c.b.put(g, 0, 0, 0, 1, 1, 1, '#c7bba3'); c.b.put(g, 0, 0.01, 0, 0.88, 1, 0.86, c.season === 'winter' ? '#bcd7e8' : '#3f86a6');
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; c.b.put(ROCK, Math.cos(a) * 0.82, 0.05, Math.sin(a) * 0.72, 0.2, 0.14, 0.18, '#9a9590', a); }
    for (const [x, z] of [[-0.3, 0.1], [0.25, -0.2], [0.1, 0.3]]) { c.b.cyl(x, 0.05, z, 0.1, 0.01, '#5a9a45'); c.b.sph(x + 0.04, 0.08, z, 0.03, '#ff9cc6'); }
  } },
  { id: 'post', name: 'ポスト', cat: 'park', cost: 1, build: c => { c.b.box(0, 0, 0, 0.12, 0.25, 0.12, '#2f3134'); c.b.cyl(0, 0.25, 0, 0.17, 0.5, '#d9302b'); c.b.sph(0, 0.75, 0, 0.17, '#d9302b', 0.5); c.b.box(0, 0.6, 0.16, 0.18, 0.03, 0.03, '#2f3134'); } },
  // ---- 生き物 ----
  { id: 'dog', name: '犬', cat: 'animal', cost: 2, build: () => {}, mob: { speed: 0.9, make: b => { b.box(0, 0.18, 0, 0.22, 0.18, 0.42, '#c48a4a'); b.box(0, 0.3, 0.24, 0.18, 0.17, 0.18, '#c48a4a'); b.box(0, 0.27, 0.35, 0.09, 0.07, 0.08, '#3a2a22'); for (const s of [-1, 1]) { b.box(s * 0.08, 0.38, 0.22, 0.05, 0.1, 0.05, '#7a5030'); b.box(s * 0.08, 0, 0.13, 0.05, 0.18, 0.05, '#a87440'); b.box(s * 0.08, 0, -0.14, 0.05, 0.18, 0.05, '#a87440'); } b.put(BOX, 0, 0.34, -0.26, 0.04, 0.16, 0.04, '#c48a4a', 0, -0.6); } } },
  { id: 'cat', name: '猫', cat: 'animal', cost: 2, build: () => {}, mob: { speed: 0.6, make: b => { b.box(0, 0.12, 0, 0.16, 0.14, 0.32, '#8a8f99'); b.sph(0, 0.28, 0.17, 0.11, '#8a8f99'); for (const s of [-1, 1]) { b.cone(s * 0.05, 0.32, 0.17, 0.035, 0.08, '#8a8f99'); b.box(s * 0.05, 0, 0.1, 0.04, 0.12, 0.04, '#7a7f89'); b.box(s * 0.05, 0, -0.1, 0.04, 0.12, 0.04, '#7a7f89'); } b.beam(V(0, 0.18, -0.16), V(0, 0.42, -0.24), 0.035, '#8a8f99'); b.sph(0.04, 0.3, 0.27, 0.015, '#222'); b.sph(-0.04, 0.3, 0.27, 0.015, '#222'); } } },
  { id: 'rabbit', name: 'ウサギ', cat: 'animal', cost: 2, build: () => {}, mob: { speed: 0.7, hop: true, make: b => { b.sph(0, 0.14, 0, 0.14, '#f7f5f0', 1.0); b.sph(0, 0.27, 0.11, 0.09, '#f7f5f0'); for (const s of [-1, 1]) b.put(SPH, s * 0.035, 0.42, 0.09, 0.05, 0.18, 0.04, '#f7f5f0', 0, -0.2); b.sph(0, 0.14, -0.14, 0.05, '#ffffff'); b.sph(0, 0.26, 0.2, 0.015, '#ff8fb0'); } } },
  { id: 'flamingo', name: 'フラミンゴ', cat: 'animal', cost: 2, water: true, build: () => {}, mob: { speed: 0.5, make: b => { flBody(b, 0.17); flHead(b, 0.43); } } },
  { id: 'duck', name: 'アヒル', cat: 'animal', cost: 2, water: true, build: () => {}, mob: { speed: 0.5, make: b => { b.put(SPH, 0, 0.13, 0, 0.24, 0.18, 0.32, '#f7f5f0'); b.sph(0, 0.28, 0.12, 0.08, '#f7f5f0'); b.put(BOX, 0, 0.27, 0.21, 0.07, 0.03, 0.08, '#f0a030'); b.put(SPH, 0, 0.18, -0.15, 0.08, 0.06, 0.1, '#f7f5f0'); for (const s of [-1, 1]) b.box(s * 0.05, 0, 0.02, 0.06, 0.04, 0.07, '#f0a030'); } } },
  { id: 'sheep', name: 'ひつじ', cat: 'animal', cost: 2, build: () => {}, mob: { speed: 0.35, make: b => { for (const [x, y, z] of [[0, 0.24, 0], [0.08, 0.27, 0.1], [-0.08, 0.27, -0.08], [0.07, 0.25, -0.1], [-0.07, 0.25, 0.1]]) b.sph(x, y, z, 0.14, '#f4f1ea'); b.box(0, 0.24, 0.24, 0.12, 0.13, 0.12, '#2f2b28'); for (const s of [-1, 1]) { b.box(s * 0.07, 0, 0.1, 0.04, 0.15, 0.04, '#2f2b28'); b.box(s * 0.07, 0, -0.1, 0.04, 0.15, 0.04, '#2f2b28'); } } } },
  // ---- 照明 ----
  { id: 'toro', name: '石灯籠', cat: 'light', cost: 1, build: c => { const s = '#b8b2a6'; c.b.box(0, 0, 0, 0.36, 0.08, 0.36, s); c.b.cyl(0, 0.08, 0, 0.07, 0.38, s, CYL6); c.b.box(0, 0.46, 0, 0.3, 0.05, 0.3, s); c.L.box(0, 0.51, 0, 0.2, 0.17, 0.2, '#f2e2b8'); c.b.fr(0, 0.68, 0, 0.42, 0.42, 0.14, 0.2, s); c.b.sph(0, 0.85, 0, 0.05, s); c.glow(0, 0.6, 0, 1.3); } },
  { id: 'uplight', name: '足元ライト', cat: 'light', cost: 1, build: c => { for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) { c.b.cyl(x, 0, z, 0.06, 0.08, '#2f3134', CYL6); c.L.cyl(x, 0.08, z, 0.045, 0.02, '#fff1c8', CYL6); c.glow(x, 0.12, z, 0.9); } } },
  { id: 'garland', name: 'ガーランドライト', cat: 'light', cost: 2, w: 2, d: 1, build: c => { for (const x of [-0.9, 0.9]) c.b.cyl(x, 0, 0, 0.03, 1.15, '#6d5340', CYL6); let prev = V(-0.9, 1.12, 0); for (let i = 1; i <= 10; i++) { const x = -0.9 + i * 0.18, y = 1.12 - Math.sin(i / 10 * Math.PI) * 0.28, p = V(x, y, 0); c.b.beam(prev, p, 0.012, '#333'); prev = p; if (i < 10) { c.L.sph(x, y - 0.05, 0, 0.04, ['#fff1c8', '#ffd0e0', '#d0f0ff'][i % 3]); c.glow(x, y - 0.05, 0, 0.7); } } } },
  { id: 'campfire', name: 'たき火', cat: 'light', cost: 2, build: c => { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; c.b.put(ROCK, Math.cos(a) * 0.3, 0.04, Math.sin(a) * 0.3, 0.14, 0.1, 0.14, '#8d8880', a); } for (let i = 0; i < 3; i++) c.b.put(CYL6, 0, 0.06, 0, 0.07, 0.42, 0.07, '#6d4a33', i * 1.05, 0, Math.PI / 2); c.L.cone(0, 0.08, 0, 0.13, 0.32, '#ff9a3a'); c.L.cone(0.05, 0.08, 0.03, 0.07, 0.22, '#ffd36a'); c.glow(0, 0.25, 0, 1.6); for (const x of [-0.55, 0.55]) c.b.box(x, 0, 0, 0.18, 0.16, 0.36, '#8a6142'); } },
  { id: 'lantern', name: 'ランタン', cat: 'light', cost: 1, build: c => { c.b.cyl(0, 0, 0, 0.03, 1.0, '#2f3134', CYL6); c.b.beam(V(0, 0.98, 0), V(0.28, 0.98, 0), 0.025, '#2f3134'); c.b.box(0.28, 0.72, 0, 0.012, 0.24, 0.012, '#2f3134'); c.L.box(0.28, 0.56, 0, 0.13, 0.16, 0.13, '#ffd890'); c.b.box(0.28, 0.72, 0, 0.16, 0.03, 0.16, '#2f3134'); c.glow(0.28, 0.64, 0, 1.1); } },
  // ---- 岩・道 ----
  { id: 'rock', name: '小さな岩', cat: 'rock', cost: 1, build: c => { c.b.put(ROCK, 0, 0.12, 0, 0.5, 0.32, 0.42, '#9a958d', 0.4); c.b.put(ROCK, 0.25, 0.06, 0.18, 0.22, 0.16, 0.2, '#8a857d', 1.2); } },
  { id: 'bigrock', name: '大きな岩', cat: 'rock', cost: 2, build: c => { c.b.put(ROCK, 0, 0.35, 0, 0.95, 0.75, 0.85, '#8f8a82', 0.7); c.b.put(ROCK, 0.05, 0.62, -0.05, 0.55, 0.25, 0.5, c.season === 'winter' ? '#f4f7fa' : '#6f9a55', 0.7); c.b.put(ROCK, -0.32, 0.1, 0.32, 0.3, 0.2, 0.28, '#9a958d', 2); } },
  { id: 'stones', name: '飛び石', cat: 'rock', cost: 1, build: c => { for (const [x, z] of [[-0.25, -0.25], [0.2, 0.0], [-0.1, 0.3]]) c.b.cyl(x, 0, z, 0.17, 0.05, '#b9b3a8'); } },
  { id: 'gravel', name: '砂利道', cat: 'rock', cost: 1, build: c => { c.b.box(0, 0, 0, 1.0, 0.03, 1.0, '#dccdae'); for (let i = 0; i < 10; i++) c.b.sph(rnd(c.R, 0.9), 0.03, rnd(c.R, 0.9), 0.025, '#b9ab90'); } },
  { id: 'deck', name: 'ウッドデッキ', cat: 'rock', cost: 1, build: c => { for (let i = 0; i < 5; i++) c.b.box(0, 0, -0.4 + i * 0.2, 1.0, 0.06, 0.18, i % 2 ? '#b98a5c' : '#c49565'); } },
];
export const ITEM = Object.fromEntries(ITEMS.map(it => [it.id, { w: 1, d: 1, ...it }]));
