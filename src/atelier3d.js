/* =========================================================
   Corolle — moteur 3D de l'atelier bouquet
   Fleurs, feuillages, papier et ruban modélisés par le code (three.js).
   Construit en un seul fichier : npm run build  ->  atelier3d.js
   ========================================================= */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const GOLD = 2.39996323;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rand = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

/* ---------- Pétale / feuille paramétrique ---------- */
function widthAt(shape, v) {
  switch (shape) {
    case 'point': return Math.pow(Math.sin(Math.PI * Math.min(v, 0.999)), 0.75) * (1 - 0.35 * v) + 0.05 * (1 - v);
    case 'oval': return Math.pow(Math.max(0, Math.sin(Math.PI * (0.06 + 0.94 * v))), 0.55);
    case 'disc': return Math.sqrt(Math.max(0, 1 - Math.pow(2 * v - 1, 2))) * 0.98 + 0.02;
    case 'leaf': return Math.pow(Math.sin(Math.PI * Math.min(v, 0.999)), 0.9) * (1 - 0.2 * v);
    default: { // rond (rose, pivoine, renoncule)
      const base = 0.32 + 0.68 * smooth(0, 0.42, v);
      const k = Math.max(0, (v - 0.5) / 0.52);
      return base * Math.sqrt(Math.max(0, 1 - k * k));
    }
  }
}
function petal(o) {
  const su = o.su || 12, sv = o.sv || 14;
  const w = o.w, h = o.h;
  const pos = [], col = [], idx = [], uvs = [];
  const ao = o.ao == null ? 1 : o.ao;
  const base = o.base || [0.82, 0.86, 0.7];
  const s = o.seed || 0;
  for (let j = 0; j <= sv; j++) {
    const v = j / sv;
    const wv = widthAt(o.shape, v);
    for (let i = 0; i <= su; i++) {
      const u = i / su * 2 - 1;
      const x = u * w * 0.5 * wv;
      const y = v * h;
      let z = -(o.cup || 0) * u * u * w * 0.5 * wv;
      z -= (o.incurve || 0) * v * v * h;
      z += (o.curl || 0) * Math.pow(smooth(0.6, 1, v), 2) * h * 0.55;
      z += (o.roll || 0) * u * u * smooth(0.45, 1, v) * h * 0.35;
      z += (o.ruffle || 0) * Math.sin(u * 8 + s * 3.1) * Math.sin(v * 6 + s) * v * 0.1 * h;
      if (o.midrib) z -= o.midrib * Math.exp(-u * u * 40) * 0.04 * h;
      pos.push(x, y, z);
      uvs.push(i / su, v);
      // multiplicateur de couleur : base plus sourde, bords légèrement plus clairs
      const k = smooth(0, o.baseLen || 0.35, v);
      let r = base[0] + (1 - base[0]) * k, g = base[1] + (1 - base[1]) * k, b = base[2] + (1 - base[2]) * k;
      const edge = 1 + (o.edgeLight || 0.06) * Math.abs(u) * v - (o.tipDark || 0) * smooth(0.75, 1, v);
      let sp = 1;
      if (o.spots && v > 0.12 && v < 0.55) { const n = Math.sin(u * 37.1 + v * 91.7 + s) * Math.sin(u * 13.3 - v * 57.9); if (n > 0.55) sp = 0.45; }
      if (o.midrib) { const m = Math.exp(-u * u * 60); r *= 1 - 0.15 * m; g *= 1 - 0.05 * m; b *= 1 - 0.15 * m; }
      const a2 = ao + (1 - ao) * smooth(0.2, 1, v) * 0.5;
      col.push(r * edge * sp * a2, g * edge * sp * a2, b * edge * sp * a2);
    }
  }
  for (let j = 0; j < sv; j++) for (let i = 0; i < su; i++) {
    const a = j * (su + 1) + i, b2 = a + 1, c = a + su + 1, d = c + 1;
    idx.push(a, c, b2, b2, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// place un pétale : ouverture (tilt), distance à l'axe, azimut, hauteur
function place(g, tilt, radius, az, y = 0, roll = 0) {
  const m = new THREE.Matrix4();
  m.makeRotationZ(roll);
  g.applyMatrix4(m);
  g.applyMatrix4(new THREE.Matrix4().makeRotationX(tilt));
  g.applyMatrix4(new THREE.Matrix4().makeTranslation(0, y, radius));
  g.applyMatrix4(new THREE.Matrix4().makeRotationY(az));
  return g;
}
const colorize = (g, c) => {
  const n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c[0]; arr[i * 3 + 1] = c[1]; arr[i * 3 + 2] = c[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
};
const merge = (list) => mergeGeometries(list.map((g) => {
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  ['uv1', 'uv2'].forEach((k) => { if (g.attributes[k]) g.deleteAttribute(k); });
  if (!g.attributes.color) colorize(g, [1, 1, 1]);
  if (!g.attributes.normal) g.computeVertexNormals();
  return g.index ? g : g;
}), false);
function tube(points, r, seg = 20, rs = 6, taper = false) {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, seg, r, rs, false);
  if (taper) {
    const p = g.attributes.position, n = p.count, per = rs + 1;
    for (let i = 0; i < n; i++) {
      const ring = Math.floor(i / per), t = ring / seg;
      const c = curve.getPointAt(Math.min(1, t));
      const k = 1 - 0.6 * t;
      p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k);
    }
    g.computeVertexNormals();
  }
  return colorize(g, [1, 1, 1]);
}

/* ---------- Textures de pétales (veines, marbrures, bords irréguliers) ---------- */
const TEX = {};
function petalTex(kind) {
  if (TEX[kind]) return TEX[kind];
  const S = 256, r = rand(kind.length * 977 + 3);
  const c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d');
  // dégradé : base plus sourde, milieu clair
  const g = x.createLinearGradient(0, S, 0, 0);
  g.addColorStop(0, kind === 'leaf' ? '#d8dccf' : '#dcd6d2'); g.addColorStop(0.35, '#f6f3f1'); g.addColorStop(1, '#ffffff');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  // marbrures
  for (let i = 0; i < 260; i++) {
    const px = r() * S, py = r() * S, rad = 2 + r() * 10;
    x.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '90,70,70'},${0.03 + r() * 0.04})`;
    x.beginPath(); x.ellipse(px, py, rad, rad * (1 + r() * 2), 0, 0, TAU); x.fill();
  }
  // nervures en éventail depuis la base
  const veins = kind === 'leaf' ? 0 : kind === 'tulip' ? 34 : kind === 'anemone' ? 60 : 44;
  for (let i = 0; i < veins; i++) {
    const t = i / (veins - 1), ex = t * S, k = 0.35 + r() * 0.65;
    x.strokeStyle = `rgba(80,55,60,${0.05 + r() * 0.07})`; x.lineWidth = 0.6 + r() * 1.1;
    x.beginPath(); x.moveTo(S / 2 + (t - 0.5) * 30, S);
    x.quadraticCurveTo(S / 2 + (ex - S / 2) * 0.55, S * (0.55 + r() * 0.1), S / 2 + (ex - S / 2) * k, S * (1 - k) * 0.95 + 4);
    x.stroke();
  }
  if (kind === 'leaf' || kind === 'lily') {
    x.strokeStyle = 'rgba(40,60,30,0.35)'; x.lineWidth = kind === 'leaf' ? 3 : 2;
    x.beginPath(); x.moveTo(S / 2, S); x.lineTo(S / 2, 6); x.stroke();
    if (kind === 'leaf') for (let i = 1; i < 9; i++) { const y = S - i * S / 9; x.lineWidth = 1.2; x.beginPath(); x.moveTo(S / 2, y); x.quadraticCurveTo(S * 0.3, y - 14, 8, y - 30); x.moveTo(S / 2, y); x.quadraticCurveTo(S * 0.7, y - 14, S - 8, y - 30); x.stroke(); }
  }
  // liseré légèrement plus soutenu en bord de pétale
  const rim = x.createLinearGradient(0, 0, S, 0);
  rim.addColorStop(0, 'rgba(120,80,90,0.18)'); rim.addColorStop(0.08, 'rgba(0,0,0,0)'); rim.addColorStop(0.92, 'rgba(0,0,0,0)'); rim.addColorStop(1, 'rgba(120,80,90,0.18)');
  x.fillStyle = rim; x.fillRect(0, 0, S, S);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  // masque alpha : bords et sommet légèrement irréguliers
  const a = document.createElement('canvas'); a.width = a.height = S;
  const y = a.getContext('2d');
  y.fillStyle = '#000'; y.fillRect(0, 0, S, S);
  y.fillStyle = '#fff'; y.beginPath();
  const amp = kind === 'leaf' ? 1 : kind === 'soft' ? 4 : 2.5;
  const pts = 40;
  for (let i = 0; i <= pts; i++) { const v = i / pts, n = (Math.sin(v * 31 + 1.3) * 0.5 + Math.sin(v * 13.7) * 0.5) * amp * smooth(0.25, 0.9, v); y.lineTo(Math.max(0, 2 + n + r() * 2), S - v * S); }
  for (let i = 0; i <= pts; i++) { const u = i / pts, n = (Math.sin(u * 23 + 0.4) * 0.6 + Math.sin(u * 57) * 0.4) * amp * 0.9; y.lineTo(u * S, Math.max(0, 3 + Math.abs(n) + r() * 2)); }
  for (let i = pts; i >= 0; i--) { const v = i / pts, n = (Math.sin(v * 27 + 2.1) * 0.5 + Math.sin(v * 11.3) * 0.5) * amp * smooth(0.25, 0.9, v); y.lineTo(Math.min(S, S - 2 - n - r() * 2), S - v * S); }
  y.closePath(); y.fill();
  const alphaMap = new THREE.CanvasTexture(a);
  TEX[kind] = { map, alphaMap };
  return TEX[kind];
}

/* ---------- Matériaux ---------- */
const MAT = {
  petal: (hex, sheen = 1, kind = 'rose') => { const t = petalTex(kind); return new THREE.MeshPhysicalMaterial({ color: hex, vertexColors: true, side: THREE.DoubleSide, map: t.map, alphaMap: t.alphaMap, alphaTest: 0.5, roughness: 0.55, metalness: 0, sheen: sheen * 0.75, sheenRoughness: 0.45, sheenColor: new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), 0.2), emissive: new THREE.Color(hex).multiplyScalar(0.06), envMapIntensity: 0.45 }); },
  leaf: (hex = '#4a7536') => { const t = petalTex('leaf'); return new THREE.MeshStandardMaterial({ color: hex, vertexColors: true, side: THREE.DoubleSide, map: t.map, roughness: 0.55, envMapIntensity: 0.6 }); },
  green: (hex = '#4f7a3a') => new THREE.MeshStandardMaterial({ color: hex, vertexColors: true, roughness: 0.68, side: THREE.DoubleSide, envMapIntensity: 0.5 }),
  waxy: (hex) => new THREE.MeshPhysicalMaterial({ color: hex, vertexColors: true, side: THREE.DoubleSide, roughness: 0.78, sheen: 0.35, sheenRoughness: 0.7, sheenColor: new THREE.Color('#e9f1ee'), envMapIntensity: 0.45 }),
  fuzzy: (hex) => Object.assign(new THREE.MeshPhysicalMaterial({ color: hex, roughness: 1, sheen: 1, sheenRoughness: 0.9, sheenColor: new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), 0.5), envMapIntensity: 0.35 }), { userData: { fuzzy: true } }),
  stem: (hex = '#4d7a3a') => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6, envMapIntensity: 0.5 }),
  plain: (hex, rough = 0.6) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, envMapIntensity: 0.5 })
};

/* ---------- Têtes florales ---------- */
// Chaque fonction renvoie un THREE.Group orienté vers +Y, posé à l'origine.
function sepals(n, len, tilt, col = '#4f7a3a') {
  const list = [];
  for (let i = 0; i < n; i++) list.push(place(petal({ w: 0.22, h: len, shape: 'point', cup: 0.3, curl: 0.4, su: 4, sv: 6, base: [0.85, 0.9, 0.8] }), tilt, 0.06, i / n * TAU + 0.3, -0.05));
  list.push(colorize(new THREE.SphereGeometry(0.17, 12, 8).scale(1, 0.8, 1).translate(0, -0.05, 0), [1, 1, 1]));
  return new THREE.Mesh(merge(list), MAT.green(col));
}
const HEADS = {
  rose(c) {
    const g = new THREE.Group(), list = [];
    const r = rand(11);
    for (let i = 0; i < 5; i++) list.push(place(petal({ ao: 0.45, w: 0.55, h: 0.55, cup: 0.95, incurve: 0.55, base: [0.8, 0.78, 0.72], seed: i }), 0.03, 0.04, i * GOLD, 0.06));
    const N = 18;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      list.push(place(petal({ ao: 0.32 + 0.68 * t, su: 14, sv: 16, w: 0.72 + 0.9 * t * (0.92 + 0.16 * r()), h: 0.62 + 0.62 * t, cup: 0.85 - 0.3 * t, incurve: 0.45 * (1 - t), curl: 0.08 + 0.55 * t * t, roll: 0.25 + 0.45 * t, base: [0.8, 0.82, 0.7], seed: i + r() }), 0.1 + 1.05 * Math.pow(t, 1.35), 0.05 + 0.2 * t, i * GOLD + 0.4, 0.02 - 0.08 * t));
    }
    const m = new THREE.Mesh(merge(list), MAT.petal(c, 1, 'rose'));
    g.add(m, sepals(5, 0.7, 2.1));
    g.scale.setScalar(1.05);
    return g;
  },
  pivoine(c) {
    const g = new THREE.Group(), list = [];
    const r = rand(23);
    for (let i = 0; i < 8; i++) list.push(place(petal({ w: 1.45, h: 1.25, cup: 0.85, curl: 0.12, ruffle: 0.4, base: [0.86, 0.84, 0.78], seed: i }), 0.85 + r() * 0.25, 0.25, i / 8 * TAU + r() * 0.3, -0.1));
    for (let i = 0; i < 38; i++) {
      const t = i / 37;
      list.push(place(petal({ ao: 0.62 + 0.38 * t, w: 0.55 + 0.35 * t, h: 0.6 + 0.35 * t, cup: 0.8, incurve: 0.2, ruffle: 1.4, roll: 0.3, base: [0.9, 0.86, 0.82], seed: i * 1.7 }), 0.08 + 0.7 * t + r() * 0.15, 0.04 + 0.32 * t, i * GOLD, 0.05 + 0.1 * (1 - t)));
    }
    g.add(new THREE.Mesh(merge(list), MAT.petal(c, 0.9, 'soft')), sepals(5, 0.7, 2.0));
    g.scale.setScalar(1.12);
    return g;
  },
  tulipe(c) {
    const g = new THREE.Group(), list = [];
    for (let i = 0; i < 3; i++) list.push(place(petal({ w: 1.25, h: 1.95, shape: 'oval', cup: 0.9, incurve: 0.22, curl: 0.04, base: [0.75, 0.82, 0.55], baseLen: 0.22, seed: i }), 0.16, 0.14, i / 3 * TAU));
    for (let i = 0; i < 3; i++) list.push(place(petal({ w: 1.1, h: 1.85, shape: 'oval', cup: 0.9, incurve: 0.26, base: [0.72, 0.8, 0.5], baseLen: 0.22, seed: i + 5 }), 0.1, 0.08, i / 3 * TAU + Math.PI / 3));
    g.add(new THREE.Mesh(merge(list), MAT.petal(c, 0.6, 'tulip')));
    g.add(new THREE.Mesh(colorize(new THREE.SphereGeometry(0.2, 10, 8).translate(0, 0.05, 0), [1, 1, 1]), MAT.green()));
    g.scale.setScalar(0.92);
    return g;
  },
  renoncule(c) {
    const g = new THREE.Group(), list = [];
    const N = 58;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      list.push(place(petal({ ao: 0.55 + 0.45 * t, w: 0.5 + 0.5 * t, h: 0.34 + 0.46 * t, cup: 0.95, incurve: 0.35 * (1 - t), su: 7, sv: 7, base: [0.88, 0.9, 0.8], edgeLight: 0.1, seed: i }), 0.04 + 1.0 * Math.pow(t, 1.6), 0.03 + 0.34 * t, i * GOLD, 0.06 - 0.06 * t));
    }
    g.add(new THREE.Mesh(merge(list), MAT.petal(c, 0.8, 'soft')));
    g.add(new THREE.Mesh(colorize(new THREE.SphereGeometry(0.09, 8, 6).translate(0, 0.25, 0), [1, 1, 1]), MAT.green('#7f9b4a')));
    g.add(sepals(5, 0.5, 2.2));
    return g;
  },
  lys(c) {
    const g = new THREE.Group(), list = [];
    for (let i = 0; i < 6; i++) list.push(place(petal({ w: 0.85, h: i % 2 ? 2.25 : 2.4, shape: 'point', cup: 0.35, curl: 0.95, midrib: 1, spots: true, base: [0.8, 0.9, 0.62], baseLen: 0.3, seed: i }), 1.05 + (i % 2) * 0.1, 0.1, i / 6 * TAU));
    g.add(new THREE.Mesh(merge(list), MAT.petal(c, 0.7, 'lily')));
    const fil = [], anth = [];
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + 0.3, end = new THREE.Vector3(Math.cos(a) * 0.62, 1.45, Math.sin(a) * 0.62);
      fil.push(tube([new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(Math.cos(a) * 0.2, 0.8, Math.sin(a) * 0.2), end], 0.022, 10, 5));
      anth.push(colorize(new THREE.CapsuleGeometry(0.06, 0.22, 4, 8).rotateZ(Math.PI / 2).rotateY(-a).translate(end.x, end.y + 0.05, end.z), [1, 1, 1]));
    }
    fil.push(tube([new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(0.05, 0.9, 0.05), new THREE.Vector3(0.1, 1.75, 0.12)], 0.03, 10, 5));
    fil.push(colorize(new THREE.SphereGeometry(0.08, 8, 6).translate(0.1, 1.78, 0.12), [1, 1, 1]));
    g.add(new THREE.Mesh(merge(fil), MAT.green('#b9c98a')));
    g.add(new THREE.Mesh(merge(anth), MAT.plain('#8a3b12', 0.9)));
    g.scale.setScalar(0.95);
    return g;
  },
  anemone(c) {
    const g = new THREE.Group(), list = [];
    for (let i = 0; i < 6; i++) list.push(place(petal({ w: 1.15, h: 1.1, shape: 'disc', cup: 0.3, curl: 0.05, base: [1, 1, 1], edgeLight: 0.04, seed: i }), 1.3 + (i % 2) * 0.12, 0.18, i / 6 * TAU, i % 2 ? 0.02 : 0));
    g.add(new THREE.Mesh(merge(list), MAT.petal(c, 0.7, 'anemone')));
    const ctr = [colorize(new THREE.SphereGeometry(0.3, 16, 10).scale(1, 0.75, 1).translate(0, 0.12, 0), [1, 1, 1])];
    const st = [];
    for (let i = 0; i < 46; i++) {
      const a = i * GOLD, rr = 0.36 + (i % 3) * 0.04;
      st.push(colorize(new THREE.SphereGeometry(0.035, 6, 4).translate(Math.cos(a) * rr, 0.2 + (i % 2) * 0.04, Math.sin(a) * rr), [1, 1, 1]));
    }
    g.add(new THREE.Mesh(merge(ctr), MAT.plain('#1c1a2e', 0.55)), new THREE.Mesh(merge(st), MAT.plain('#120f1c', 0.8)));
    return g;
  },
  mimosa(c) {
    const g = new THREE.Group();
    const r = rand(5), branches = [], balls = [];
    const main = [new THREE.Vector3(0, -1, 0), new THREE.Vector3(0.1, 0.4, 0), new THREE.Vector3(-0.05, 1.6, 0.05), new THREE.Vector3(0.05, 2.4, 0)];
    branches.push(tube(main, 0.035, 20, 5, true));
    const curve = new THREE.CatmullRomCurve3(main);
    for (let b = 0; b < 7; b++) {
      const t = 0.35 + b * 0.09, p = curve.getPointAt(t), a = b * 2.4;
      const end = p.clone().add(new THREE.Vector3(Math.cos(a) * 0.8, 0.5, Math.sin(a) * 0.8));
      branches.push(tube([p, p.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 0.15, 0)), end], 0.018, 8, 4));
      for (let k = 0; k < 16; k++) { const q = p.clone().lerp(end, 0.2 + k * 0.05).add(new THREE.Vector3((r() - 0.5) * 0.3, (r() - 0.3) * 0.22, (r() - 0.5) * 0.3)); balls.push(q); }
    }
    for (let k = 0; k < 18; k++) balls.push(curve.getPointAt(0.8 + k * 0.011).add(new THREE.Vector3((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3)));
    g.add(new THREE.Mesh(merge(branches), MAT.green('#6d7f55')));
    const inst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.085, 2), MAT.fuzzy(c), balls.length);
    const m = new THREE.Matrix4();
    balls.forEach((p, i) => { m.compose(p, new THREE.Quaternion(), new THREE.Vector3().setScalar(0.8 + r() * 0.4)); inst.setMatrixAt(i, m); });
    inst.castShadow = true;
    g.add(inst);
    const lv = [];
    for (let k = 0; k < 4; k++) lv.push(place(petal({ w: 0.12, h: 1.0, shape: 'point', midrib: 1, su: 4, sv: 8, base: [0.9, 0.95, 0.9] }), 0.9, 0.05, k * 1.6 + 0.4, -0.5 + k * 0.3));
    const lm = MAT.waxy('#7d9277'); lm.userData.keep = true;
    g.add(new THREE.Mesh(merge(lv), lm));
    return g;
  },
  lavande(c) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(tube([new THREE.Vector3(0, -1.2, 0), new THREE.Vector3(0.03, 0.8, 0), new THREE.Vector3(0, 2.9, 0.02)], 0.03, 16, 5), MAT.green('#6f8a5a')));
    const buds = [], r = rand(9);
    for (let w = 0; w < 16; w++) {
      const y = 1.25 + w * 0.11, k = 1 - w / 18;
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + w * 0.5; buds.push([new THREE.Vector3(Math.cos(a) * 0.09 * k, y, Math.sin(a) * 0.09 * k), a]); }
    }
    const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6).scale(1, 1.8, 1), MAT.fuzzy(c), buds.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    buds.forEach(([p, a], i) => { q.setFromEuler(new THREE.Euler(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5)); m.compose(p, q, new THREE.Vector3().setScalar(0.8 + r() * 0.4)); inst.setMatrixAt(i, m); });
    inst.castShadow = true;
    g.add(inst);
    return g;
  },
  gypsophile(c) {
    const g = new THREE.Group(), stems = [], tips = [], r = rand(3);
    const grow = (p, dir, len, depth) => {
      const end = p.clone().add(dir.clone().multiplyScalar(len));
      stems.push(tube([p, p.clone().lerp(end, 0.5).add(new THREE.Vector3((r() - 0.5) * 0.1, 0, (r() - 0.5) * 0.1)), end], 0.014 + depth * 0.004, 6, 4));
      if (depth === 0) { tips.push(end); return; }
      const n = depth === 3 ? 4 : 3;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + r();
        const nd = dir.clone().add(new THREE.Vector3(Math.cos(a) * 0.55, 0.2, Math.sin(a) * 0.55)).normalize();
        grow(end, nd, len * 0.62, depth - 1);
      }
    };
    grow(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 1, 0), 1.5, 3);
    g.add(new THREE.Mesh(merge(stems), MAT.green('#8aa080')));
    const pts = [];
    tips.forEach((t) => { for (let k = 0; k < 5; k++) pts.push(t.clone().add(new THREE.Vector3((r() - 0.5) * 0.18, (r() - 0.3) * 0.14, (r() - 0.5) * 0.18))); });
    const inst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 1), MAT.fuzzy(c), pts.length);
    const m = new THREE.Matrix4();
    pts.forEach((p, i) => { m.compose(p, new THREE.Quaternion(), new THREE.Vector3().setScalar(0.7 + r() * 0.6)); inst.setMatrixAt(i, m); });
    inst.castShadow = true;
    g.add(inst);
    return g;
  },
  eucalyptus(c) {
    const g = new THREE.Group(), r = rand(7);
    const pts = [new THREE.Vector3(0, -1.4, 0), new THREE.Vector3(0.12, 0.2, 0.05), new THREE.Vector3(-0.08, 1.4, -0.05), new THREE.Vector3(0.04, 2.4, 0)];
    const curve = new THREE.CatmullRomCurve3(pts);
    g.add(new THREE.Mesh(tube(pts, 0.035, 20, 5, true), MAT.green('#7b6a5a')));
    const leaves = [];
    for (let k = 0; k < 14; k++) {
      const t = 0.3 + k * 0.05, p = curve.getPointAt(Math.min(1, t));
      const s = 0.62 - k * 0.026;
      const a = k * 2.2 + r() * 0.4;
      const leaf = petal({ w: s, h: s, shape: 'disc', cup: 0.35, su: 8, sv: 8, base: [0.92, 0.95, 0.95], midrib: 0.6, seed: k });
      leaf.translate(0, 0.04, 0);
      leaf.applyMatrix4(new THREE.Matrix4().makeRotationX(1.25 + r() * 0.3));
      leaf.applyMatrix4(new THREE.Matrix4().makeRotationY(a));
      leaf.translate(p.x, p.y, p.z);
      leaves.push(leaf);
    }
    const em = MAT.waxy(c); em.map = petalTex('leaf').map;
    g.add(new THREE.Mesh(merge(leaves), em));
    return g;
  }
};
// profondeur de l'ancrage pour les tiges « en gerbe »
const DROP = { lavande: 1.5, eucalyptus: 1.2, gypsophile: 0.8, mimosa: 1.0 };
const KIND = { rose: 0, pivoine: 0, tulipe: 0, renoncule: 0, lys: 0, anemone: 0, mimosa: 1, lavande: 1, gypsophile: 1, eucalyptus: 2 };
const SIZE = { pivoine: 1.3, lys: 1.25, rose: 1.05, tulipe: 0.95, renoncule: 0.95, anemone: 1, mimosa: 1, lavande: 1, gypsophile: 1, eucalyptus: 1 };

function leafFor(id) {
  if (id !== 'rose' && id !== 'tulipe' && id !== 'pivoine') return null;
  const g = id === 'tulipe' ? petal({ w: 0.7, h: 2.6, shape: 'leaf', cup: 0.6, curl: 0.3, midrib: 1, base: [0.92, 0.95, 0.9] }) : petal({ w: 0.75, h: 1.2, shape: 'leaf', cup: 0.3, curl: 0.15, midrib: 1, base: [0.92, 0.95, 0.9] });
  return g;
}

/* ---------- Papier & ruban ---------- */
let paperTex = null;
function paperTexture() {
  if (paperTex) return paperTex;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
  const r = rand(17);
  for (let i = 0; i < 2600; i++) {
    const v = 100 + Math.floor(r() * 56);
    x.strokeStyle = `rgb(${v},${v},${v})`; x.globalAlpha = 0.35; x.lineWidth = 0.6 + r();
    const px = r() * 256, py = r() * 256, a = r() * TAU, l = 2 + r() * 9;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  paperTex = new THREE.CanvasTexture(c);
  paperTex.wrapS = paperTex.wrapT = THREE.RepeatWrapping;
  paperTex.repeat.set(3, 2);
  return paperTex;
}
export const WRAP_STYLES = {
  kraft: { name: 'Kraft', rough: 0.95, crinkle: 0.05, folds: 12, sheen: 0, bump: 0.03 },
  soie: { name: 'Papier de soie', rough: 0.7, crinkle: 0.13, folds: 22, sheen: 0.4, bump: 0.01 },
  coreen: { name: 'Papier coréen', rough: 0.6, crinkle: 0.03, folds: 8, sheen: 0.2, bump: 0.005 },
  feutre: { name: 'Feutrine', rough: 1, crinkle: 0.02, folds: 6, sheen: 1, bump: 0.02 }
};
function sheet(a0, a1, R, top, opt, seed, front = 0, rOff = 0) {
  const S = 44, T = 26, pos = [], uv = [], idx = [];
  const r = rand(seed);
  const ph = r() * 6;
  for (let j = 0; j <= T; j++) {
    const t = j / T * 1.62 - 0.62; // -0.62 (bas) .. 1 (bord haut)
    for (let i = 0; i <= S; i++) {
      const s = i / S, a = a0 + (a1 - a0) * s;
      const edge = Math.abs(2 * s - 1);
      let rad = t < 0 ? 0.55 + (-t) * 0.62 : 0.55 + (R - 0.55) * Math.pow(t, 0.85);
      rad += rOff;
      const tp = Math.max(0, t);
      rad += opt.crinkle * 1.6 * tp * (0.6 * Math.sin(a * opt.folds + ph) + 0.4 * Math.sin(a * opt.folds * 2.3 + j * 0.7 + ph));
      let y = t < 0 ? t * 4.2 : t * top;
      if (t > 0) y += tp * tp * (0.45 * Math.pow(edge, 2.5) + 0.12 * Math.sin(a * 3 + ph)) - front * tp * tp * Math.pow(1 - edge, 1.5);
      pos.push(Math.cos(a) * rad, y, Math.sin(a) * rad);
      uv.push(s * 2, (t + 0.62) * 1.2);
    }
  }
  for (let j = 0; j < T; j++) for (let i = 0; i < S; i++) {
    const a = j * (S + 1) + i, b = a + 1, c = a + S + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function paperMat(hex, opt) {
  const tex = paperTexture();
  return new THREE.MeshPhysicalMaterial({ color: hex, roughness: opt.rough, side: THREE.DoubleSide, bumpMap: tex, bumpScale: opt.bump * 30, sheen: opt.sheen, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.6, envMapIntensity: 0.5 });
}
function buildWrap(R, H, w) {
  const g = new THREE.Group();
  const opt = WRAP_STYLES[w.style] || WRAP_STYLES.kraft;
  const Rt = R * 0.9 + 0.9, top = Math.max(2.2, H + 0.1);
  const FRONT = Math.PI / 2; // face caméra (+Z)
  const outer = paperMat(w.outer, opt), inner = paperMat(w.inner, opt);
  // doublure intérieure (dépasse légèrement)
  g.add(new THREE.Mesh(sheet(FRONT + 0.45, FRONT + TAU - 0.45, Rt * 0.98, top + 0.2, opt, 5, 0, -0.04), inner));
  // feuille arrière
  g.add(new THREE.Mesh(sheet(FRONT + 0.55, FRONT + TAU - 0.55, Rt, top, opt, 9), outer));
  // rabats avant croisés
  g.add(new THREE.Mesh(sheet(FRONT - 1.35, FRONT + 0.2, Rt + 0.05, top - 0.3, opt, 13, 0.7, 0.04), outer));
  g.add(new THREE.Mesh(sheet(FRONT - 0.2, FRONT + 1.35, Rt + 0.1, top - 0.4, opt, 21, 0.8, 0.08), inner.clone()));
  g.children[3].material.color.set(w.style === 'coreen' ? w.inner : w.outer);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // ruban
  const rib = new THREE.MeshPhysicalMaterial({ color: w.ribbon, roughness: 0.32, clearcoat: 0.4, sheen: 0.5, sheenColor: new THREE.Color('#ffffff'), side: THREE.DoubleSide, envMapIntensity: 0.8 });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.28, 32, 1, true), rib);
  band.position.y = 0.05;
  const bow = new THREE.Group();
  const loop = (sx) => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.11, 10, 28), rib); m.scale.set(1, 0.55, 0.35); m.rotation.z = sx * 0.35; m.position.set(sx * 0.42, 0.05, 0); return m; };
  bow.add(loop(1), loop(-1));
  bow.add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10).scale(1, 1.1, 0.7), rib));
  const tail = (sx) => { const m = new THREE.Mesh(tube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(sx * 0.25, -0.6, 0.08), new THREE.Vector3(sx * 0.42, -1.3, 0.02)], 0.09, 12, 6), rib); m.scale.z = 0.3; return m; };
  bow.add(tail(1), tail(-1));
  bow.position.set(0, 0.06, 0.74);
  g.add(band, bow);
  g.userData = { Rt, top };
  return g;
}

/* ---------- Disposition ---------- */
function layoutItems(items, seed) {
  const n = items.length;
  const R = 0.55 + 0.98 * Math.sqrt(Math.max(1, n));
  const H0 = 4.2 + 0.12 * R;
  const r = rand(seed * 31 + 7);
  const auto = items.filter((it) => !it.p).map((it) => ({ it, k: KIND[it.id] + r() * 0.9 - (SIZE[it.id] > 1.1 ? 0.3 : 0) })).sort((a, b) => a.k - b.k);
  const out = {};
  auto.forEach((o, i) => {
    const rr = 0.92 * Math.sqrt((i + 0.35) / Math.max(auto.length, 1)) * (auto.length === 1 ? 0 : 1);
    const a = i * GOLD + seed * 0.9;
    out[o.it.uid] = { nx: rr * Math.cos(a) + (r() - 0.5) * 0.05, nz: rr * Math.sin(a) + (r() - 0.5) * 0.05 };
  });
  items.forEach((it) => { if (it.p) out[it.uid] = { nx: it.p.x, nz: it.p.z }; });
  const res = {};
  items.forEach((it, i) => {
    const p = out[it.uid];
    const x = p.nx * R, z = p.nz * R, rn = Math.min(1, Math.hypot(p.nx, p.nz));
    const y = H0 + 0.42 * R * (1 - rn * rn) + ((i * 7) % 5) * 0.06 - (DROP[it.id] || 0);
    const tilt = (KIND[it.id] === 2 ? 0.6 : KIND[it.id] === 1 ? 0.75 : 0.95) * rn + 0.05;
    const az = Math.atan2(z, x);
    res[it.uid] = { x, y, z, tilt, az, nx: p.nx, nz: p.nz };
  });
  return { pos: res, R, H0 };
}
function stemPoints(p) {
  const head = new THREE.Vector3(p.x, p.y, p.z);
  const dir = new THREE.Vector3(Math.cos(p.az) * Math.sin(p.tilt), Math.cos(p.tilt), Math.sin(p.az) * Math.sin(p.tilt));
  const below = head.clone().sub(dir.clone().multiplyScalar(0.9));
  const tie = new THREE.Vector3(p.x * 0.06, 0, p.z * 0.06);
  const mid = below.clone().lerp(tie, 0.55);
  const bottom = new THREE.Vector3(-p.x * 0.22, -3.9, -p.z * 0.22);
  return [head, below, mid, tie, tie.clone().lerp(bottom, 0.5), bottom];
}

/* ---------- Scène ---------- */
function makeRenderer(canvas, w, h) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  r.setSize(w, h, false);
  r.toneMapping = THREE.NeutralToneMapping;
  r.toneMappingExposure = 0.92;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  return r;
}
function makeScene(renderer) {
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight('#fff6ee', '#4a3a36', 0.22));
  const key = new THREE.DirectionalLight('#fff1e2', 2.2);
  key.position.set(-5, 15, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -9; key.shadow.camera.right = 9; key.shadow.camera.top = 12; key.shadow.camera.bottom = -6;
  key.shadow.camera.near = 1; key.shadow.camera.far = 40;
  key.shadow.bias = -0.0008; key.shadow.radius = 4;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#ffd9e4', 0.8);
  rim.position.set(-8, 6, -6);
  scene.add(rim);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.12 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -4.05; ground.receiveShadow = true;
  scene.add(ground);
  return scene;
}

class Bouquet {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.items = new Map();
    this.wrap = null;
    this.wrapKey = '';
    this.layout = { pos: {}, R: 1.5, H0: 4.4 };
  }
  build(it) {
    const head = HEADS[it.id](it.color);
    head.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.userData.uid = it.uid; } });
    const stemMat = MAT.stem(it.id === 'eucalyptus' ? '#6e6a52' : it.id === 'gypsophile' ? '#7f9675' : '#4f7d3b');
    const stem = new THREE.Mesh(new THREE.BufferGeometry(), stemMat);
    stem.castShadow = true;
    stem.userData.uid = it.uid;
    const lg = leafFor(it.id);
    let leaf = null;
    if (lg) { leaf = new THREE.Mesh(lg, MAT.leaf('#4a7536')); leaf.castShadow = true; leaf.userData.uid = it.uid; }
    const holder = new THREE.Group();
    holder.add(head);
    head.scale.multiplyScalar(1.0);
    const o = { it, head, holder, stem, leaf, cur: null, target: null, grow: 0, dying: false, color: it.color };
    this.root.add(holder, stem);
    if (leaf) this.root.add(leaf);
    return o;
  }
  sync(items, seed, wrapOpt) {
    const keep = new Set(items.map((i) => i.uid));
    this.items.forEach((o, uid) => { if (!keep.has(uid) && !o.dying) { o.dying = true; } });
    items.forEach((it) => {
      let o = this.items.get(it.uid);
      if (o && o.it.id !== it.id) { this.dispose(o); this.items.delete(it.uid); o = null; }
      if (!o) { o = this.build(it); this.items.set(it.uid, o); }
      if (o.color !== it.color) this.recolor(o, it.color);
      o.it = it;
    });
    this.layout = layoutItems(items, seed);
    items.forEach((it) => {
      const o = this.items.get(it.uid), p = this.layout.pos[it.uid];
      o.target = p;
      if (!o.cur) o.cur = { x: p.x * 0.2, y: 0.5, z: p.z * 0.2 + 0.4, tilt: 0, az: p.az };
    });
    const key = [this.layout.R.toFixed(2), wrapOpt.style, wrapOpt.outer, wrapOpt.inner, wrapOpt.ribbon, items.length ? 1 : 0].join('|');
    if (key !== this.wrapKey) {
      this.wrapKey = key;
      if (this.wrap) { this.root.remove(this.wrap); this.wrap.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); }
      this.wrap = buildWrap(items.length ? this.layout.R : 1.3, this.layout.H0, wrapOpt);
      this.root.add(this.wrap);
      this.wrap.visible = true;
    }
  }
  recolor(o, hex) {
    o.color = hex;
    o.head.traverse((m) => {
      if (!m.isMesh || !m.material) return;
      const mt = m.material;
      if (mt.isMeshPhysicalMaterial && mt.sheen > 0.3 && !mt.userData.keep) {
        mt.color.set(hex);
        mt.sheenColor.set(hex).lerp(new THREE.Color('#ffffff'), mt.userData.fuzzy ? 0.5 : 0.15);
      }
    });
  }
  dispose(o) {
    this.root.remove(o.holder, o.stem); if (o.leaf) this.root.remove(o.leaf);
    [o.holder, o.stem, o.leaf].forEach((g) => g && g.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); } }));
  }
  step(dt) {
    let moving = false;
    const k = 1 - Math.exp(-dt * 7);
    this.items.forEach((o, uid) => {
      if (o.dying) {
        o.grow -= dt * 4;
        if (o.grow <= 0) { this.dispose(o); this.items.delete(uid); return; }
      } else if (o.grow < 1) o.grow = Math.min(1, o.grow + dt * 2.2);
      const t = o.target, c = o.cur;
      if (!t) return;
      const d = Math.abs(t.x - c.x) + Math.abs(t.y - c.y) + Math.abs(t.z - c.z) + Math.abs(t.tilt - c.tilt);
      if (d > 0.002 || o.grow < 1 || o.dying || !o.built) {
        moving = true;
        c.x += (t.x - c.x) * k; c.y += (t.y - c.y) * k; c.z += (t.z - c.z) * k; c.tilt += (t.tilt - c.tilt) * k;
        let da = t.az - c.az; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU; c.az += da * k;
        this.pose(o);
        o.built = true;
      }
    });
    return moving;
  }
  pose(o) {
    const c = o.cur;
    const e = o.grow < 1 ? 1 - Math.pow(1 - Math.max(0, o.grow), 3) * (o.dying ? 1 : 1) : 1;
    const s = Math.max(0.001, o.dying ? Math.max(0, o.grow) : (o.grow < 1 ? e * (1 + 0.12 * Math.sin(e * Math.PI)) : 1));
    o.holder.position.set(c.x, c.y, c.z);
    o.holder.rotation.set(0, 0, 0);
    o.holder.rotateY(-c.az + Math.PI / 2);
    o.holder.rotateX(c.tilt);
    o.holder.scale.setScalar(s);
    const pts = stemPoints(c);
    o.stem.geometry.dispose();
    o.stem.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 26, o.it.id === 'gypsophile' || o.it.id === 'lavande' ? 0.035 : 0.06, 6, false);
    o.stem.scale.setScalar(1);
    o.stem.visible = s > 0.02;
    if (o.leaf) {
      const curve = new THREE.CatmullRomCurve3(pts);
      const p = curve.getPointAt(0.24), tg = curve.getTangentAt(0.24);
      o.leaf.position.copy(p);
      o.leaf.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tg.clone().negate().add(new THREE.Vector3(Math.cos(c.az), 0.4, Math.sin(c.az))).normalize());
      o.leaf.scale.setScalar(s);
    }
  }
  headWorld(uid) {
    const o = this.items.get(uid);
    if (!o) return null;
    const v = new THREE.Vector3(0, 0.5, 0);
    o.holder.updateMatrixWorld(true);
    return v.applyMatrix4(o.holder.matrixWorld);
  }
}

/* ---------- Instance interactive ---------- */
function create(container, opts = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'atelier3d';
  canvas.setAttribute('aria-hidden', 'true');
  container.appendChild(canvas);
  let W = container.clientWidth || 400, H = container.clientHeight || 400;
  const renderer = makeRenderer(canvas, W, H);
  const scene = makeScene(renderer);
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.5, 200);
  camera.position.set(0, 16, 26);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.enablePan = false; controls.minPolarAngle = 0.05; controls.maxPolarAngle = 1.75;
  controls.minDistance = 10; controls.maxDistance = 48;
  controls.rotateSpeed = 0.7;
  const bq = new Bouquet(scene);
  let items = [], seed = 3, wrap = { style: 'kraft', outer: '#C9A27E', inner: '#F1E6D6', ribbon: '#D9486B' };
  let view = '3d', selected = null, raf = 0, last = performance.now(), visible = true, needs = 3, camAnim = null, idleT = 0;
  const handlers = { select: () => {}, move: () => {} };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.06, 96), new THREE.MeshBasicMaterial({ color: '#D9486B', transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.visible = false;
  scene.add(ring);
  const selRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.12, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide }));
  selRing.renderOrder = 10; selRing.visible = false;
  scene.add(selRing);

  function frameCam(immediate) {
    const R = bq.layout.R, H0 = bq.layout.H0;
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    let pos, target;
    if (view === 'top') {
      target = new THREE.Vector3(0, H0, 0);
      const span = (R * 2 + 5.5) / Math.min(1, camera.aspect);
      pos = new THREE.Vector3(0, H0 + span / (2 * half), 0.001);
    } else {
      const top = H0 + 0.5 * R + 2.6, bottom = -4.1;
      target = new THREE.Vector3(0, (top + bottom) / 2 + 0.3, 0);
      const spanV = top - bottom, spanH = 2 * R + 5;
      const dist = Math.max(spanV, spanH / camera.aspect) / (2 * half) * 1.04;
      const dir = camera.position.clone().sub(controls.target).normalize();
      if (dir.y > 0.85 || !isFinite(dir.x)) dir.set(0, 0.62, 1).normalize();
      pos = target.clone().add(dir.multiplyScalar(dist));
    }
    if (immediate) { camera.position.copy(pos); controls.target.copy(target); if (view === '3d') controls.update(); else camera.lookAt(target); }
    else camAnim = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: target, k: 0 };
    needs = 2;
  }
  function apply(fit = true) {
    bq.sync(items, seed, wrap);
    ring.scale.setScalar(bq.layout.R * 1.02);
    ring.position.y = bq.layout.H0 + 0.1;
    if (fit) frameCam(false);
    needs = 3;
  }
  function resize() {
    W = container.clientWidth; H = container.clientHeight;
    if (!W || !H) return;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    frameCam(true);
  }
  const ro = new ResizeObserver(resize); ro.observe(container);
  const io = new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible) loop(); }, { threshold: 0 });
  io.observe(container);

  function pick(ev) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const objs = [];
    bq.items.forEach((o) => { if (!o.dying) { o.holder.traverse((m) => { if (m.isMesh) objs.push(m); }); objs.push(o.stem); if (o.leaf) objs.push(o.leaf); } });
    const hit = ray.intersectObjects(objs, false)[0];
    return hit ? hit.object.userData.uid : null;
  }
  function planeHit(ev, y) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const pt = new THREE.Vector3();
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), pt) ? pt : null;
  }
  let down = null;
  canvas.addEventListener('pointerdown', (ev) => {
    down = { x: ev.clientX, y: ev.clientY, uid: null, drag: false };
    if (view === 'top') {
      const uid = pick(ev);
      if (uid != null) { down.uid = uid; down.drag = true; canvas.setPointerCapture(ev.pointerId); select(uid); }
    }
  });
  canvas.addEventListener('pointermove', (ev) => {
    if (!down || !down.drag || view !== 'top') return;
    const it = items.find((i) => i.uid === down.uid);
    if (!it) return;
    const p = planeHit(ev, bq.layout.H0 + 0.3);
    if (!p) return;
    let nx = p.x / bq.layout.R, nz = p.z / bq.layout.R;
    const l = Math.hypot(nx, nz); if (l > 1) { nx /= l; nz /= l; }
    it.p = { x: +nx.toFixed(3), z: +nz.toFixed(3) };
    down.moved = true;
    apply(false);
  });
  canvas.addEventListener('pointerup', (ev) => {
    if (!down) return;
    const still = Math.hypot(ev.clientX - down.x, ev.clientY - down.y) < 6;
    if (down.drag && down.moved) { const it = items.find((i) => i.uid === down.uid); handlers.move(down.uid, it && it.p); }
    else if (still) select(pick(ev));
    down = null;
  });
  controls.addEventListener('start', () => { idleT = 0; });
  controls.addEventListener('change', () => { needs = 2; });

  function select(uid) {
    selected = uid != null && bq.items.has(uid) ? uid : null;
    needs = 2;
    handlers.select(selected);
  }
  function loop() {
    cancelAnimationFrame(raf);
    const tick = (now) => {
      if (!visible) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      idleT += dt;
      let m = bq.step(dt);
      if (camAnim) {
        camAnim.k = Math.min(1, camAnim.k + dt * 2.2);
        const e = 1 - Math.pow(1 - camAnim.k, 3);
        camera.position.lerpVectors(camAnim.p0, camAnim.p1, e);
        controls.target.lerpVectors(camAnim.t0, camAnim.t1, e);
        if (camAnim.k >= 1) camAnim = null;
        m = true;
      }
      // léger balancement au repos (vue 3D)
      const sway = view === '3d' ? Math.sin(now / 1800) * 0.06 * Math.min(1, idleT / 2) : 0;
      if (Math.abs(bq.root.rotation.y - sway) > 1e-4) { bq.root.rotation.y = sway; m = true; }
      if (selected != null) {
        const p = bq.headWorld(selected);
        if (p) {
          selRing.visible = true; selRing.position.copy(p);
          selRing.quaternion.copy(camera.quaternion);
          const sc = 1.1 + 0.08 * Math.sin(now / 200);
          selRing.scale.setScalar(sc * (SIZE[bq.items.get(selected).it.id] || 1) * 1.1);
          m = true;
        } else selRing.visible = false;
      } else selRing.visible = false;
      ring.visible = view === 'top' && items.length > 0;
      controls.enabled = view === '3d' && !camAnim;
      if (view === '3d' && !camAnim) controls.update(); else camera.lookAt(controls.target);
      if (m || needs > 0) { renderer.render(scene, camera); needs = Math.max(0, needs - 1); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  frameCam(true);
  loop();

  return {
    canvas,
    setItems(list, s) { items = list; if (s != null) seed = s; if (selected != null && !items.some((i) => i.uid === selected)) select(null); apply(true); },
    setWrap(w) { wrap = Object.assign({}, wrap, w); apply(false); },
    setView(v) { view = v; if (v === 'top') { idleT = 0; } bq.root.rotation.y = 0; frameCam(false); },
    getView: () => view,
    select,
    on(evt, fn) { handlers[evt] = fn; },
    screenPos(uid) {
      const p = bq.headWorld(uid);
      if (!p) return null;
      const v = p.clone().project(camera), r = canvas.getBoundingClientRect();
      return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
    },
    isAnimating: () => !!camAnim,
    toBouquet(cx, cy) {
      const p = planeHit({ clientX: cx, clientY: cy }, bq.layout.H0 + 0.3);
      if (!p) return null;
      let nx = p.x / bq.layout.R, nz = p.z / bq.layout.R;
      const l = Math.hypot(nx, nz); if (l > 1) { nx /= l; nz /= l; }
      return { x: +nx.toFixed(3), z: +nz.toFixed(3) };
    },
    render() { renderer.render(scene, camera); }
  };
}

/* ---------- Vignettes (rendu hors écran) ---------- */
let off = null;
function snapshot(list, wrapOpt, w = 360, h = 400, seed = 3) {
  if (!off) {
    const canvas = document.createElement('canvas');
    const renderer = makeRenderer(canvas, w, h);
    renderer.setPixelRatio(1.5);
    const scene = makeScene(renderer);
    off = { canvas, renderer, scene, camera: new THREE.PerspectiveCamera(30, w / h, 0.5, 200) };
  }
  off.renderer.setSize(w, h, false);
  off.camera.aspect = w / h; off.camera.updateProjectionMatrix();
  const bq = new Bouquet(off.scene);
  bq.sync(list, seed, wrapOpt);
  bq.items.forEach((o) => { o.grow = 1; o.cur = Object.assign({}, o.target); bq.pose(o); });
  const R = bq.layout.R, H0 = bq.layout.H0;
  const top = H0 + 0.5 * R + 2.6, bottom = -4.1;
  const target = new THREE.Vector3(0, (top + bottom) / 2 + 0.3, 0);
  const half = Math.tan(THREE.MathUtils.degToRad(15));
  const dist = Math.max(top - bottom, (2 * R + 5) / off.camera.aspect) / (2 * half) * 1.02;
  off.camera.position.copy(target).add(new THREE.Vector3(0, 0.62, 1).normalize().multiplyScalar(dist));
  off.camera.lookAt(target);
  off.renderer.render(off.scene, off.camera);
  let url = off.canvas.toDataURL('image/webp', 0.85);
  if (url.indexOf('image/webp') < 0) url = off.canvas.toDataURL('image/png');
  off.scene.remove(bq.root);
  bq.root.traverse((m) => { if (m.isMesh) m.geometry.dispose(); });
  return url;
}

function supported() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
}

window.Atelier3D = { supported: supported(), create, snapshot, WRAP_STYLES };
