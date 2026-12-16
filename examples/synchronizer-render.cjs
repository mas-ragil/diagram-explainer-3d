// Three.js synchronizer exploded test — self-built scene.
// Uses the Three.js r147 copy already on this system for scene graph,
// geometry and camera math. Frames are rasterized by the small software
// renderer below because headless Chrome WebGL is blocked on this VM
// ("Hatch WebGL domain policy is required for browser startup").
// Output: raw RGB24 frames on stdout, 1280x720, 24 fps, 10 s.
const THREE = require('three');
const W = 1280, H = 720, FPS = 24, FRAMES = 240;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 100);
camera.position.set(0, 2.4, 8.6);
camera.lookAt(0, 0, 0);

const root = new THREE.Group();
root.rotation.y = -0.42;
scene.add(root);

function mesh(geo, color) {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
  m.userData.color = new THREE.Color(color);
  return m;
}
function cylX(rTop, rBot, len, color, seg = 40, open = false) {
  const g = new THREE.CylinderGeometry(rTop, rBot, len, seg, 1, open);
  g.rotateZ(Math.PI / 2); // Y axis -> X axis
  return mesh(g, color);
}
function ringTeeth(radius, count, w, h, d, color) {
  const grp = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const t = mesh(new THREE.BoxGeometry(w, h, d), color);
    t.position.set(0, Math.cos(a) * radius, Math.sin(a) * radius);
    t.rotation.x = -a;
    grp.add(t);
  }
  return grp;
}

// Shaft (static, through everything)
const shaft = cylX(0.27, 0.27, 7.6, 0x8fb6c4, 24);
root.add(shaft);

// Components: baseX = assembled, explodeX = exploded offset
const parts = [];
function part(baseX, explodeX) {
  const g = new THREE.Group();
  g.position.x = baseX;
  g.userData = { baseX, explodeX };
  root.add(g);
  parts.push(g);
  return g;
}

// Hub with splines
const hub = part(-1.15, -2.55);
hub.add(cylX(0.62, 0.62, 0.62, 0xd7e6ec));
hub.add(ringTeeth(0.66, 18, 0.6, 0.14, 0.12, 0xb9d2dc));

// Sleeve / collar with groove
const sleeve = part(-0.72, -1.55);
sleeve.add(cylX(1.04, 1.04, 0.72, 0xf2f6f8, 44, true));
const groove = mesh(new THREE.TorusGeometry(1.05, 0.07, 10, 44), 0xff8c2e);
groove.rotation.y = Math.PI / 2;
sleeve.add(groove);
sleeve.add(ringTeeth(0.9, 24, 0.66, 0.16, 0.12, 0xd7e6ec));

// Blocker ring (orange)
const blocker = part(-0.08, -0.45);
const bring = mesh(new THREE.TorusGeometry(0.8, 0.16, 12, 44), 0xff8c2e);
bring.rotation.y = Math.PI / 2;
blocker.add(bring);
blocker.add(ringTeeth(0.98, 24, 0.18, 0.14, 0.11, 0xffa04d));

// Cone
const cone = part(0.34, 0.55);
cone.add(cylX(0.52, 0.92, 0.55, 0x7fc4d8, 44, true));

// Dog teeth
const dogs = part(0.78, 1.45);
dogs.add(cylX(0.86, 0.86, 0.2, 0xd7e6ec, 44, true));
dogs.add(ringTeeth(0.9, 18, 0.3, 0.2, 0.16, 0xf2f6f8));

// Gear
const gear = part(1.35, 2.55);
gear.add(cylX(1.42, 1.42, 0.46, 0x3f7f9e, 48));
gear.add(ringTeeth(1.55, 26, 0.44, 0.26, 0.2, 0x57a3c2));
gear.add(cylX(0.55, 0.55, 0.56, 0xd7e6ec, 32));

// ---------- software rasterizer ----------
const bg = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3;
    const v = y / H;
    bg[i] = 4 + v * 6; bg[i + 1] = 34 + v * 14; bg[i + 2] = 44 + v * 16;
    if (x % 64 === 0 || y % 64 === 0) { bg[i] += 8; bg[i + 1] += 16; bg[i + 2] += 18; }
  }
}
const frame = Buffer.alloc(W * H * 3);
const zbuf = new Float32Array(W * H);
const light = new THREE.Vector3(-0.45, 0.8, 0.65).normalize();
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
const nrm = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();

function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function renderFrame(t) {
  const explode = smooth(2, 4.5, t) - 0.25 * smooth(8.5, 10, t);
  for (const p of parts) p.position.x = p.userData.baseX + p.userData.explodeX * explode;
  root.rotation.x = t * 0.32;
  root.rotation.y = -0.42 + Math.sin(t * 0.35) * 0.08;
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);

  bg.copy(frame);
  zbuf.fill(1e9);

  scene.traverse((obj) => {
    if (!obj.isMesh) return;
    let geo = obj.geometry;
    if (geo.index) { if (!obj.userData.flat) obj.userData.flat = geo.toNonIndexed(); geo = obj.userData.flat; }
    const pos = geo.attributes.position;
    const col = obj.userData.color;
    for (let i = 0; i < pos.count; i += 3) {
      vA.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      vB.fromBufferAttribute(pos, i + 1).applyMatrix4(obj.matrixWorld);
      vC.fromBufferAttribute(pos, i + 2).applyMatrix4(obj.matrixWorld);
      e1.subVectors(vB, vA); e2.subVectors(vC, vA);
      nrm.crossVectors(e1, e2);
      const nl = nrm.length(); if (nl === 0) continue;
      nrm.divideScalar(nl);
      const diff = Math.abs(nrm.dot(light));
      const shade = 0.34 + 0.66 * diff;
      const r = Math.min(255, col.r * 255 * shade);
      const g = Math.min(255, col.g * 255 * shade);
      const b = Math.min(255, col.b * 255 * shade);
      // project
      const pts = [vA, vB, vC].map((v) => {
        const p = v.clone().project(camera);
        return [(p.x * 0.5 + 0.5) * W, (0.5 - p.y * 0.5) * H, p.z];
      });
      const [x0, y0, z0] = pts[0], [x1, y1, z1] = pts[1], [x2, y2, z2] = pts[2];
      const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
      const maxX = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2)));
      const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
      const maxY = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)));
      const den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
      if (Math.abs(den) < 1e-9) continue;
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const w0 = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / den;
          const w1 = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / den;
          const w2 = 1 - w0 - w1;
          if (w0 < -0.001 || w1 < -0.001 || w2 < -0.001) continue;
          const z = w0 * z0 + w1 * z1 + w2 * z2;
          const idx = y * W + x;
          if (z >= zbuf[idx]) continue;
          zbuf[idx] = z;
          const o = idx * 3;
          frame[o] = r; frame[o + 1] = g; frame[o + 2] = b;
        }
      }
    }
  });
  return frame;
}

(async () => {
  for (let f = 0; f < FRAMES; f++) {
    const buf = renderFrame(f / FPS);
    if (!process.stdout.write(Buffer.from(buf))) {
      await new Promise((res) => process.stdout.once('drain', res));
    }
  }
})();
