import * as THREE from '../vendor/three.module.min.js';
import { makeBlobShadow } from './fx.js';

const FONT = '"Noto Sans Devanagari", "Nirmala UI", "Mangal", system-ui, sans-serif';
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });

function makeRand(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Tiling asphalt / dirt surface with patches, speckle and cracks.
function surfaceTexture(base, repeatX, repeatY, seed) {
  const t = canvasTex(256, 256, (g, w, h) => {
    const rnd = makeRand(seed);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = rnd() < 0.55 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.05)';
      const bw = 26 + rnd() * 84, bh = 16 + rnd() * 48;
      g.fillRect(rnd() * w, rnd() * h, bw, bh);
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.13)';
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    g.strokeStyle = 'rgba(10,10,12,0.5)'; g.lineWidth = 1.1;
    for (let i = 0; i < 5; i++) {
      let x = rnd() * w, y = rnd() * h;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 44; y += (rnd() - 0.5) * 44; g.lineTo(x, y); }
      g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  return t;
}

// Tiling paver slab texture for footpaths.
function paverTexture(base, repeatX, repeatY, seed) {
  const t = canvasTex(128, 128, (g, w, h) => {
    const rnd = makeRand(seed);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 42; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.06)';
      g.fillRect(rnd() * w, rnd() * h, 8 + rnd() * 18, 6 + rnd() * 12);
    }
    g.strokeStyle = 'rgba(38,34,28,0.42)'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.stroke();
      g.beginPath(); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke();
    }
    for (let i = 0; i < 3; i++) {
      g.fillStyle = 'rgba(28,26,22,0.2)';
      g.fillRect(Math.floor(rnd() * 4) * 32 + 1, Math.floor(rnd() * 4) * 32 + 1, 30, 30);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  return t;
}

// Torn, faded street poster.
function posterTexture(idx) {
  const p = [
    { bg: '#6e2c28', t1: 'नयापुर नाइट्स', t2: 'NAYAPUR NIGHTS', fg: '#f0e2c6' },
    { bg: '#233b54', t1: 'खोया-पाया', t2: 'LOST & FOUND', fg: '#e8e0cc' },
    { bg: '#3c5238', t1: 'चाय ₹10', t2: 'PEEPAL CHAI STALL', fg: '#efe6c8' },
  ][idx % 3];
  const t = canvasTex(128, 164, (g, w, h) => {
    const rnd = makeRand(71 + idx * 53);
    g.fillStyle = p.bg; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    for (let i = 0; i < 9; i++) g.fillRect(rnd() * w, rnd() * h, 10 + rnd() * 30, 4 + rnd() * 14);
    g.strokeStyle = p.fg; g.globalAlpha = 0.65; g.lineWidth = 3;
    g.strokeRect(6, 6, w - 12, h - 12); g.globalAlpha = 1;
    g.fillStyle = p.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 26;
    g.font = `700 ${size}px ${FONT}`;
    const tw = g.measureText(p.t1).width;
    if (tw > w - 22) { size = Math.floor(size * (w - 22) / tw); g.font = `700 ${size}px ${FONT}`; }
    g.fillText(p.t1, w / 2, h * 0.36);
    let s2 = 13;
    g.font = `600 ${s2}px ${FONT}`;
    const tw2 = g.measureText(p.t2).width;
    if (tw2 > w - 22) { s2 = Math.floor(s2 * (w - 22) / tw2); g.font = `600 ${s2}px ${FONT}`; }
    g.fillText(p.t2, w / 2, h * 0.56);
    g.globalAlpha = 0.6;
    for (let i = 0; i < 3; i++) g.fillRect(18, h * 0.68 + i * 8, w - 36, 3);
    g.globalAlpha = 1;
    // torn corner + ragged edges
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.moveTo(w, 0); g.lineTo(w - 26, 0); g.lineTo(w, 24); g.closePath(); g.fill();
    for (let i = 0; i < 6; i++) {
      const ex = rnd() * w, ey = rnd() < 0.5 ? 0 : h;
      g.beginPath(); g.ellipse(ex, ey, 7 + rnd() * 8, 5 + rnd() * 5, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  });
  return t;
}

function addPoster(scene, idx, x, y, z, w, h, rotY) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshLambertMaterial({ map: posterTexture(idx), transparent: true, alphaTest: 0.35 })
  );
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  scene.add(m);
}

function dampPatch(scene, x, z, sx, sz, op, angle, y) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = angle;
  const m = makeBlobShadow(1, op, '#1b2328');
  m.scale.set(sx, sz, 1);
  g.add(m);
  scene.add(g);
  return m.material;
}

// Shop sign: Hindi line + English line
export function signTexture(hi, en, bg, fg) {
  return canvasTex(512, 160, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = fg; g.globalAlpha = 0.7; g.lineWidth = 6;
    g.strokeRect(10, 10, w - 20, h - 20); g.globalAlpha = 1;
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';

    let size = 66;
    g.font = `700 ${size}px ${FONT}`;
    let tw = g.measureText(hi).width;
    if (tw > w - 56) { size = Math.floor(size * (w - 56) / tw); g.font = `700 ${size}px ${FONT}`; }
    g.fillText(hi, w / 2, h * 0.36);

    size = 34;
    g.font = `600 ${size}px ${FONT}`;
    tw = g.measureText(en).width;
    if (tw > w - 56) { size = Math.floor(size * (w - 56) / tw); g.font = `600 ${size}px ${FONT}`; }
    g.fillText(en, w / 2, h * 0.77);
  });
}

// Building facade: base wall + window grid + optional ground-floor shutters,
// with plaster stains, rain grime, AC units and street-level dirt.
function facadeTexture(base, accent, cols, floors, shutter) {
  return canvasTex(256, 256, (g, w, h) => {
    const rnd = makeRand(base.length * 977 + cols * 131 + floors * 37 + (shutter ? 7 : 3));
    g.fillStyle = base; g.fillRect(0, 0, w, h);

    g.fillStyle = accent; g.globalAlpha = 0.15;
    for (let i = 0; i < 5; i++) g.fillRect(0, (i * 53 + 17) % h, w, 3);
    g.globalAlpha = 1;

    // blotchy plaster
    for (let i = 0; i < 16; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)';
      g.fillRect(rnd() * w, rnd() * h, 10 + rnd() * 34, 8 + rnd() * 26);
    }
    // rain streaks running down from the parapet
    for (let i = 0; i < 11; i++) {
      const sx = rnd() * w, len = 22 + rnd() * 78;
      const grd = g.createLinearGradient(0, 0, 0, len);
      grd.addColorStop(0, 'rgba(26,22,17,0.25)');
      grd.addColorStop(1, 'rgba(26,22,17,0)');
      g.fillStyle = grd;
      g.fillRect(sx, 0, 3 + rnd() * 5, len);
    }
    // parapet shadow strip
    g.fillStyle = 'rgba(18,16,13,0.3)'; g.fillRect(0, 0, w, 7);

    const groundH = shutter ? Math.floor(h / (floors + 0.7)) : 0;
    const bodyH = h - groundH;
    const winFloors = Math.max(1, floors - (shutter ? 1 : 0));

    for (let f = 0; f < winFloors; f++) {
      const y0 = (f + 0.2) * (bodyH / winFloors);
      const fh = (bodyH / winFloors) * 0.56;
      for (let ci = 0; ci < cols; ci++) {
        const cw = w / cols;
        const x = ci * cw + cw * 0.2;
        const ww = cw * 0.6;
        g.fillStyle = accent; g.fillRect(x - 3, y0 - 3, ww + 6, fh + 6);
        g.fillStyle = '#222c36'; g.fillRect(x, y0, ww, fh);
        g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x, y0, ww, fh * 0.28);
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x, y0 + fh * 0.62, ww, 2);
        g.fillStyle = accent; g.fillRect(x + ww / 2 - 1.5, y0, 3, fh);
        // ledge shadow + occasional window AC unit
        g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x - 4, y0 + fh + 3, ww + 8, 3);
        if (rnd() < 0.24) {
          g.fillStyle = '#8d8b83'; g.fillRect(x + ww * 0.5, y0 + fh + 6, 15, 9);
          g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x + ww * 0.5 + 2, y0 + fh + 8, 11, 2);
          g.fillRect(x + ww * 0.5 + 2, y0 + fh + 11, 11, 2);
        }
      }
    }

    if (shutter) {
      const sh = groundH - 18;
      const sx = w * 0.08, sw = w * 0.84, sy = h - groundH + 10;
      g.fillStyle = '#474b50'; g.fillRect(sx, sy, sw, sh);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      for (let y = sy + 6; y < h - 10; y += 8) g.fillRect(sx, y, sw, 2);
      for (let i = 0; i < 6; i++) {
        g.fillStyle = 'rgba(122,70,34,0.28)';
        g.fillRect(sx + rnd() * sw, sy, 2 + rnd() * 4, 10 + rnd() * 24);
      }
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(sx - 2, sy - 4, sw + 4, 4);
    }

    // street-level dirt
    const dirt = g.createLinearGradient(0, h - 46, 0, h);
    dirt.addColorStop(0, 'rgba(24,20,15,0)');
    dirt.addColorStop(1, 'rgba(24,20,15,0.4)');
    g.fillStyle = dirt; g.fillRect(0, h - 46, w, 46);
  });
}

function addSign(scene, hi, en, bg, fg, x, y, z, w, h, rotY) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: signTexture(hi, en, bg, fg) })
  );
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  scene.add(m);
  return m;
}

function building(scene, colliders, o) {
  const w = o.x1 - o.x0, d = o.z1 - o.z0;
  const floors = Math.max(1, Math.round(o.h / 2.8));
  const cols = Math.max(2, Math.round(w / 2.3));
  const side = new THREE.MeshLambertMaterial({
    map: facadeTexture(o.base, o.accent || '#6a5c4c', cols, floors, !!o.shutter),
  });
  const roof = lam('#5d5348');
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, o.h, d), [side, side, roof, roof, side, side]);
  mesh.position.set((o.x0 + o.x1) / 2, o.h / 2, (o.z0 + o.z1) / 2);
  scene.add(mesh);
  colliders.push({ x0: o.x0, y0: 0, x1: o.x1, y1: o.h, z0: o.z0, z1: o.z1 });
}

function pole(scene, colliders, x, z, gy, lamps) {
  const mat = lam('#8d887e');
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 7, 8), mat);
  p.position.set(x, gy + 3.5, z); scene.add(p);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 1.6), mat);
  arm.position.set(x, gy + 6.7, z); scene.add(arm);

  // street lamp fixture leaning over the road (lit after dark)
  const dir = z < 0 ? 1 : -1;
  const lampArm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.8), lam('#5d5a52'));
  lampArm.position.set(x, gy + 6.95, z + dir * 0.36); scene.add(lampArm);
  const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.24), lam('#4a4842'));
  lampHead.position.set(x, gy + 6.88, z + dir * 0.78); scene.add(lampHead);
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), bulbMat);
  bulb.position.set(x, gy + 6.76, z + dir * 0.78); scene.add(bulb);
  const poolMat = new THREE.MeshBasicMaterial({
    color: '#ffc46b', transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.9, 24), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(x, 0.045, z + dir * 1.9); scene.add(pool);
  if (lamps) lamps.push({ bulb: bulbMat, pool: poolMat });

  colliders.push({ x0: x - 0.16, y0: 0, x1: x + 0.16, y1: 7, z0: z - 0.16, z1: z + 0.16 });
  return { x, y: gy + 6.65, z };
}

function wire(scene, a, b, sag) {
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push(new THREE.Vector3(
      a.x + (b.x - a.x) * t,
      a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t),
      a.z + (b.z - a.z) * t
    ));
  }
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: '#22201e' })
  );
  scene.add(line);
}

// Peepal Chai Stall — the P01 goal
function chaiStall(scene, colliders) {
  const g = new THREE.Group();
  g.position.set(3.4, 0, 14.0);
  const wood = lam('#8a5a33'), woodDark = lam('#6b4426'), steel = lam('#9a9fa3'), dark = lam('#2a2a2c');

  const add = (geo, mat, px, py, pz) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); g.add(m); return m;
  };

  add(new THREE.BoxGeometry(2.0, 0.95, 0.8), wood, 0, 0.475, 0.4);           // counter
  add(new THREE.BoxGeometry(2.06, 0.08, 0.86), woodDark, 0, 0.99, 0.4);     // counter top
  add(new THREE.BoxGeometry(2.0, 0.5, 0.04), woodDark, 0, 0.45, 0.0);       // front panel

  for (const px of [-0.95, 0.95]) {
    for (const pz of [0.08, 0.74]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.35, 6), woodDark);
      p.position.set(px, 1.17, pz); g.add(p);
    }
  }
  const roof = add(new THREE.BoxGeometry(2.3, 0.06, 1.25), lam('#3e6b8c'), 0, 2.42, 0.42);
  roof.rotation.x = 0.08;

  add(new THREE.BoxGeometry(0.36, 0.14, 0.36), dark, 0.45, 1.04, 0.45);     // stove
  add(new THREE.CylinderGeometry(0.12, 0.14, 0.24, 10), steel, 0.45, 1.24, 0.45); // kettle
  add(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 8), steel, 0.45, 1.38, 0.45);

  [-0.4, -0.24, -0.08].forEach((px, i) => {
    add(new THREE.CylinderGeometry(0.045, 0.035, 0.09, 8), lam('#d9d2c4'), px, 1.08, 0.36 + (i % 2) * 0.12);
  });

  const jar = add(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 10),
    new THREE.MeshLambertMaterial({ color: '#cfe0da', transparent: true, opacity: 0.55 }), -0.78, 1.16, 0.42);
  jar.renderOrder = 1;

  // hanging bulb + warm ground pool (lit after dark)
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0 });
  add(new THREE.SphereGeometry(0.09, 8, 6), bulbMat, 0, 2.16, 0.3);
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 5), dark, 0, 2.3, 0.3);
  const poolMat = new THREE.MeshBasicMaterial({
    color: '#ffc46b', transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const pool = add(new THREE.CircleGeometry(2.4, 24), poolMat, 0, 0.045, -1.2);
  pool.rotation.x = -Math.PI / 2;

  // Sign board above the canopy, facing the lane (-Z)
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 0.56),
    new THREE.MeshBasicMaterial({ map: signTexture('पीपल चाय स्टॉल', 'PEEPAL CHAI', '#f2c21a', '#3a1d0a') })
  );
  sign.position.set(0, 2.9, -0.02);
  sign.rotation.y = Math.PI;
  g.add(sign);
  add(new THREE.BoxGeometry(2.3, 0.64, 0.05), woodDark, 0, 2.9, 0.05);

  scene.add(g);
  colliders.push({ x0: 2.36, y0: 0, x1: 4.44, y1: 1.05, z0: 13.94, z1: 14.86 });
  return { bulb: bulbMat, pool: poolMat };
}

export function buildWorld(scene) {
  const colliders = [];
  const wetMats = [];      // ground/road/footpath materials that darken in the rain
  const puddleMats = [];   // damp patches that swell in the rain
  const G = 0.15; // footpath height

  const puddle = (...a) => {
    const m = dampPatch(scene, ...a);
    m.userData.baseOp = m.opacity;
    puddleMats.push(m);
  };

  // ---------- ground + roads (procedural gritty surfaces) ----------
  const groundMat = new THREE.MeshLambertMaterial({ map: surfaceTexture('#756c5e', 14, 14, 3) });
  wetMats.push(groundMat);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; scene.add(ground);

  const roadMat = new THREE.MeshLambertMaterial({ map: surfaceTexture('#34363b', 10, 2, 5) });
  wetMats.push(roadMat);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(40, 8), roadMat);
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0.006, 0); scene.add(road);

  const laneMat = new THREE.MeshLambertMaterial({ map: surfaceTexture('#3b3d41', 1.2, 4.2, 9) });
  wetMats.push(laneMat);
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 16), laneMat);
  lane.rotation.x = -Math.PI / 2; lane.position.set(3.25, 0.008, 12); scene.add(lane);

  const footpath = (x0, x1, z0, z1, seed) => {
    const mat = new THREE.MeshLambertMaterial({
      map: paverTexture('#978f81', (x1 - x0) / 1.2, (z1 - z0) / 1.2, seed),
    });
    wetMats.push(mat);
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, G, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, G / 2, (z0 + z1) / 2); scene.add(m);
  };
  footpath(-20, 1, 4, 6.5, 21);
  footpath(5.5, 20, 4, 6.5, 22);
  footpath(-20, 20, -6.5, -4, 23);

  // raised loading bay off the north-east footpath (the delivery truck parks here)
  const bayMat = new THREE.MeshLambertMaterial({ map: surfaceTexture('#8a8479', 2.4, 0.55, 57) });
  wetMats.push(bayMat);
  const bay = new THREE.Mesh(new THREE.BoxGeometry(4.7, G, 1.0), bayMat);
  bay.position.set(17.15, G / 2, -3.5); scene.add(bay);

  // kerb stones along the road edges
  const curbMat = lam('#8a8478');
  const curb = (x0, x1, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.19, 0.18), curbMat);
    m.position.set((x0 + x1) / 2, 0.095, z); scene.add(m);
  };
  curb(-20, 1, 4.12);
  curb(5.5, 20, 4.12);
  curb(-20, 20, -4.12);

  // ---------- road markings (worn paint) ----------
  const mark = new THREE.MeshLambertMaterial({
    color: '#c6bfae', transparent: true, opacity: 0.72,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const stripe = (x, z, w, d) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mark);
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); scene.add(m);
  };
  for (let x = -18; x <= 18; x += 4) stripe(x, 0, 1.8, 0.14);          // main road dashes
  for (let z = 8.4; z <= 15.4; z += 2.2) stripe(3.25, z, 0.12, 1.1);   // lane dashes
  for (let i = 0; i < 5; i++) stripe(6.6 + i * 0.62, 0, 0.34, 7.2);    // zebra crossing

  // manhole covers
  const manhole = (mx, mz) => {
    const mh = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18), lam('#2c2f32'));
    mh.rotation.x = -Math.PI / 2; mh.position.set(mx, 0.024, mz); scene.add(mh);
    const inner = new THREE.Mesh(new THREE.RingGeometry(0.27, 0.31, 16), lam('#3b3e41'));
    inner.rotation.x = -Math.PI / 2; inner.position.set(mx, 0.026, mz); scene.add(inner);
  };
  manhole(-6.5, 0.9);
  manhole(11.2, -1.2);

  // damp patches / puddles on the tarmac
  puddle(-8.6, 2.6, 1.7, 1.05, 0.42, 0.3, 0.03);
  puddle(2.4, -2.4, 1.45, 0.9, 0.38, 1.2, 0.03);
  puddle(14.4, 2.1, 1.8, 1.0, 0.4, 2.1, 0.03);
  puddle(4.65, 9.2, 0.7, 1.2, 0.34, 0.4, 0.03);
  puddle(-12.8, 9.0, 1.05, 0.75, 0.36, 0.7, G + 0.02); // oil stain inside the garage

  // ---------- south side buildings (front face z = 6.5, facing -Z) ----------
  building(scene, colliders, { x0: -9, x1: 1.0, z0: 6.5, z1: 14, h: 6.6, base: '#c2b69c', shutter: true });
  building(scene, colliders, { x0: 5.5, x1: 12, z0: 6.5, z1: 14, h: 5.4, base: '#b9947e', shutter: true });
  building(scene, colliders, { x0: 12, x1: 19.6, z0: 6.5, z1: 15, h: 9.2, base: '#9ba898' });
  building(scene, colliders, { x0: 1.0, x1: 5.5, z0: 16, z1: 20, h: 5.6, base: '#b0a28b', shutter: true });

  addSign(scene, 'शर्मा जनरल स्टोर', 'SHARMA GENERAL STORE', '#145a3c', '#fff3dd', -4.0, 3.8, 6.44, 5.2, 1.3, Math.PI);
  addSign(scene, 'मेहर प्रिंटर्स', 'MEHER PRINTERS', '#8a1f1f', '#ffe9c9', 8.75, 3.2, 6.44, 4.0, 1.0, Math.PI);
  addSign(scene, 'साई अपार्टमेंट्स', 'SAI APARTMENTS', '#2f2f5e', '#ffffff', 15.8, 4.4, 6.44, 4.2, 1.05, Math.PI);
  addSign(scene, 'गुप्ता क्लोथ स्टोर', 'GUPTA CLOTH STORE', '#b5651d', '#fff3dd', 3.25, 3.4, 15.94, 3.6, 0.9, Math.PI);
  addSign(scene, 'पीपल गली', 'PEEPAL GALI', '#1c4f8a', '#ffffff', 5.46, 2.8, 8.0, 1.5, 0.5, -Math.PI / 2);

  // torn posters on the walls
  addPoster(scene, 0, -2.3, 1.6, 6.46, 0.55, 0.72, Math.PI);
  addPoster(scene, 1, -7.4, 1.55, 6.46, 0.5, 0.66, Math.PI);
  addPoster(scene, 2, 5.44, 1.55, 8.35, 0.46, 0.6, -Math.PI / 2);

  // ---------- north side buildings (front face z = -6.5, facing +Z) ----------
  building(scene, colliders, { x0: -19.6, x1: -11, z0: -16, z1: -6.5, h: 6.2, base: '#b8a284', shutter: true });
  building(scene, colliders, { x0: -11, x1: -2.2, z0: -16, z1: -6.5, h: 8.4, base: '#93a1a9', shutter: true });
  building(scene, colliders, { x0: -2.2, x1: 6.2, z0: -16, z1: -6.5, h: 5.2, base: '#b39586', shutter: true });
  building(scene, colliders, { x0: 6.2, x1: 19.6, z0: -16, z1: -6.5, h: 10.2, base: '#ab9c80', shutter: true });

  addSign(scene, 'बालाजी ऑटो पार्ट्स', 'BALAJI AUTO PARTS', '#1d3f66', '#fff3dd', -15.3, 3.6, -6.44, 4.8, 1.2, 0);
  addSign(scene, 'नयापुर बैंक', 'NAYAPUR BANK', '#0f4c81', '#ffffff', -6.6, 3.7, -6.44, 4.4, 1.1, 0);
  addSign(scene, 'अम्मा किराना', 'AMMA KIRANA', '#7a3b12', '#fff3dd', 2.0, 3.3, -6.44, 4.2, 1.05, 0);
  addSign(scene, 'होटल सूर्या', 'HOTEL SURYA', '#6b1f2a', '#ffe9c9', 13.0, 3.9, -6.44, 5.0, 1.25, 0);

  addPoster(scene, 1, -10.3, 1.55, -6.46, 0.5, 0.66, 0);
  addPoster(scene, 0, 4.9, 1.5, -6.46, 0.52, 0.68, 0);

  // rooftop clutter: water tanks and stair heads for a lived-in skyline
  const tankMat = lam('#3c3f43');
  const tank = (x, y, z) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.5, 12), tankMat);
    m.position.set(x, y + 0.78, z); scene.add(m);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.79, 0.79, 0.12, 12), lam('#2e3134'));
    cap.position.set(x, y + 1.59, z); scene.add(cap);
    colliders.push({ x0: x - 0.79, y0: y, x1: x + 0.79, y1: y + 1.65, z0: z - 0.79, z1: z + 0.79 });
  };
  tank(8.2, 5.4, 11.2);
  tank(-15.2, 6.2, -11.5);
  tank(14.5, 10.2, -11.0);
  const stairHead = (x, y, z, w, h, d) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam('#665f55'));
    m.position.set(x, y + h / 2, z); scene.add(m);
    colliders.push({ x0: x - w / 2, y0: y, x1: x + w / 2, y1: y + h, z0: z - d / 2, z1: z + d / 2 });
  };
  stairHead(15.6, 9.2, 10.4, 1.5, 1.3, 1.6);
  stairHead(-6.6, 8.4, -11.4, 1.4, 1.2, 1.5);

  // ---------- Arjun's garage (open-front shell) ----------
  const gx0 = -17, gx1 = -9, gz0 = 6.5, gz1 = 12, gh = 3.2;
  const wallMat = lam('#b3a288'), roofMat = lam('#5c554b');

  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(gx1 - gx0, G, gz1 - gz0),
    new THREE.MeshLambertMaterial({ map: surfaceTexture('#8e887c', 3.5, 2.4, 41) })
  );
  slab.position.set((gx0 + gx1) / 2, G / 2, (gz0 + gz1) / 2); scene.add(slab);

  const wall = (x, z, w, d, h) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    m.position.set(x, G + h / 2, z); scene.add(m);
    colliders.push({ x0: x - w / 2, y0: G, x1: x + w / 2, y1: G + h, z0: z - d / 2, z1: z + d / 2 });
  };
  wall(gx0 - 0.1, (gz0 + gz1) / 2, 0.2, gz1 - gz0, gh);          // left
  wall(gx1 + 0.1, (gz0 + gz1) / 2, 0.2, gz1 - gz0, gh);          // right
  wall((gx0 + gx1) / 2, gz1 + 0.1, gx1 - gx0 + 0.4, 0.2, gh);    // back

  const roof = new THREE.Mesh(new THREE.BoxGeometry(gx1 - gx0 + 0.5, 0.22, gz1 - gz0 + 0.3), roofMat);
  roof.position.set((gx0 + gx1) / 2, G + gh + 0.11, (gz0 + gz1) / 2); scene.add(roof);
  colliders.push({ x0: gx0 - 0.25, y0: G + gh, x1: gx1 + 0.3, y1: G + gh + 0.22, z0: gz0 - 0.15, z1: gz1 + 0.3 });

  addSign(scene, 'अर्जुन ऑटो वर्क्स', 'ARJUN AUTO WORKS', '#16355c', '#f5e9c8', -13, 3.55, 6.33, 4.4, 0.9, Math.PI);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.75, 10), lam('#7c2f25'));
  barrel.position.set(-16.2, G + 0.375, 11.2); scene.add(barrel);
  colliders.push({ x0: -16.55, y0: G, x1: -15.85, y1: G + 0.75, z0: 10.85, z1: 11.55 });

  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 0.6), lam('#6f5439'));
  bench.position.set(-11.2, G + 0.45, 11.35); scene.add(bench);
  colliders.push({ x0: -12.55, y0: G, x1: -9.85, y1: G + 0.9, z0: 11.0, z1: 11.7 });

  // ---------- street props (drivable autos are created in main) ----------

  const lamps = [];
  const poleTop = (x, z, gy) => pole(scene, colliders, x, z, gy, lamps);
  const northX = [-15, -7, 1, 9, 17];
  let prev = null;
  for (const x of northX) {
    const top = poleTop(x, -4.45, G);
    if (prev) {
      for (const off of [-0.7, 0.7]) {
        wire(scene, { x: prev.x, y: prev.y, z: prev.z + off }, { x: top.x, y: top.y, z: top.z + off }, 0.55);
      }
    }
    prev = top;
  }
  const southA = poleTop(-5, 4.45, G);
  const southB = poleTop(12.5, 4.45, G);
  wire(scene, { x: 9, y: 6.8, z: -4.45 }, { x: southB.x, y: southB.y, z: southB.z }, 0.8);
  wire(scene, { x: -7, y: 6.8, z: -4.45 + 0.7 }, { x: southA.x, y: southA.y, z: southA.z }, 0.7);
  wire(scene, { x: 1, y: 6.8, z: -4.45 }, { x: 3.2, y: 5.62, z: 15.95 }, 0.5);

  // ---------- chai stall + goal ----------
  const chaiLights = chaiStall(scene, colliders);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.18, 36),
    new THREE.MeshBasicMaterial({ color: '#f2a03d', transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(3.4, 0.03, 12.3);
  scene.add(ring);

  // ---------- queries ----------
  const groundHeight = (x, z) => {
    if (x > -20 && x < 20) {
      if (z >= 4 && z <= 6.5 && !(x > 1 && x < 5.5)) return G;  // south footpath (gap at lane mouth)
      if (z >= -6.5 && z <= -4) return G;                       // north footpath
      if (x > 14.8 && x < 19.5 && z > -4.0 && z < -3.0) return G; // east loading bay
    }
    if (x > gx0 && x < gx1 && z >= gz0 && z <= gz1) return G;   // garage floor
    return 0;
  };

  return {
    colliders,
    groundHeight,
    lamps,
    chaiLights,
    wetMats,
    puddleMats,
    spawn: { x: -13, z: 9.6, yaw: Math.PI },
    camYaw: 0,
    goal: { x: 3.4, z: 12.3, r: 1.15, ring },
  };
}
