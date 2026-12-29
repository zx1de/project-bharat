import * as THREE from '../vendor/three.module.min.js';
import { resolveCircle } from './player.js';
import { makeBlobShadow } from './fx.js';

const lam = (c) => new THREE.MeshLambertMaterial({ color: c });

// Original low-poly hatchback. Local forward = +Z, driver side = -X (right-hand drive).
function buildHatchback() {
  const g = new THREE.Group();
  const body = lam('#b5482f'), dark = lam('#8f3524'), trim = lam('#2c2c30');
  const glass = new THREE.MeshLambertMaterial({ color: '#38505c' });
  const lampF = new THREE.MeshBasicMaterial({ color: '#ffe9a8' });
  const lampR = new THREE.MeshBasicMaterial({ color: '#b93a2c' });

  const B = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); g.add(m); return m;
  };

  B(1.44, 0.56, 3.55, body, 0, 0.64, 0);          // lower body
  B(1.36, 0.62, 2.05, body, 0, 1.22, -0.32);      // cabin
  B(1.34, 0.06, 2.12, dark, 0, 1.56, -0.32);      // roof cap

  const ws = B(1.28, 0.52, 0.04, glass, 0, 1.24, 0.73); ws.rotation.x = -0.42;   // windshield
  const rh = B(1.28, 0.48, 0.04, glass, 0, 1.24, -1.37); rh.rotation.x = 0.42;   // rear hatch glass
  B(0.04, 0.34, 1.5, glass, 0.685, 1.29, -0.32);  // side windows
  B(0.04, 0.34, 1.5, glass, -0.685, 1.29, -0.32);

  B(1.5, 0.2, 0.16, trim, 0, 0.46, 1.79);         // bumpers
  B(1.5, 0.2, 0.16, trim, 0, 0.46, -1.79);

  B(0.28, 0.13, 0.05, lampF, 0.48, 0.8, 1.775);   // headlights
  B(0.28, 0.13, 0.05, lampF, -0.48, 0.8, 1.775);
  B(0.24, 0.15, 0.05, lampR, 0.5, 0.82, -1.775);  // tail lights
  B(0.24, 0.15, 0.05, lampR, -0.5, 0.82, -1.775);

  B(0.15, 0.1, 0.08, dark, 0.82, 1.13, 0.52);     // mirrors
  B(0.15, 0.1, 0.08, dark, -0.82, 1.13, 0.52);

  B(0.46, 0.13, 0.03, lam('#e8e2cf'), 0, 0.58, 1.88); // number plate (blank)

  // wheels: geometry axle along X, so rotation.x spins them
  const tyreGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.2, 12);
  tyreGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.21, 0.42, 0.1);
  const tyreMat = lam('#1e1e20'), hubMat = lam('#b9bcc0');

  const makeWheel = (x, z) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.31, z);
    g.add(pivot);
    const w = new THREE.Mesh(tyreGeo, tyreMat);
    pivot.add(w);
    const spoke = new THREE.Mesh(spokeGeo, hubMat);
    w.add(spoke);
    return { pivot, mesh: w };
  };
  const fl = makeWheel(-0.7, 1.1), fr = makeWheel(0.7, 1.1);
  const rl = makeWheel(-0.7, -1.15), rr = makeWheel(0.7, -1.15);

  return { group: g, front: [fl.pivot, fr.pivot], spins: [fl.mesh, fr.mesh, rl.mesh, rr.mesh] };
}

// Original low-poly auto-rickshaw (lighter than the hatchback). Local forward = +Z.
// Single front wheel, two rear wheels.
export function buildAuto() {
  const g = new THREE.Group();
  const green = lam('#1f7a4a'), yellow = lam('#e8b923'), dark = lam('#262628');
  const glass = new THREE.MeshLambertMaterial({ color: '#9fc3cc', transparent: true, opacity: 0.6 });
  const lampF = new THREE.MeshBasicMaterial({ color: '#ffe9a8' });
  const lampR = new THREE.MeshBasicMaterial({ color: '#b93a2c' });

  const B = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); g.add(m); return m;
  };

  B(1.18, 0.55, 2.35, green, 0, 0.64, 0);           // floor body
  B(1.16, 1.0, 1.6, green, 0, 1.16, -0.32);         // rear cabin
  B(0.95, 0.58, 0.62, green, 0, 0.94, 0.92);        // front nose
  B(1.24, 0.09, 2.02, yellow, 0, 1.73, -0.14);      // roof
  B(0.9, 0.55, 0.05, glass, 0, 1.34, 0.64);         // windshield
  B(1.0, 0.5, 0.05, dark, 0, 1.14, -1.14);          // rear panel

  // round headlight + tail lights + blank plate
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), lampF);
  head.position.set(0, 0.84, 1.26); g.add(head);
  B(0.16, 0.1, 0.04, lampR, -0.36, 0.86, -1.18);
  B(0.16, 0.1, 0.04, lampR, 0.36, 0.86, -1.18);
  B(0.42, 0.12, 0.03, lam('#e8e2cf'), 0, 0.5, 1.26); // number plate (blank)

  B(0.05, 0.5, 0.06, dark, -0.55, 1.35, 0.58);      // front pillars
  B(0.05, 0.5, 0.06, dark, 0.55, 1.35, 0.58);

  // wheels: axle along X, so rotation.x spins them
  const tyreGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.15, 12);
  tyreGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.16, 0.32, 0.08);
  const tyreMat = lam('#1e1e20'), hubMat = lam('#b9bcc0');

  const makeWheel = (x, z) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.24, z);
    g.add(pivot);
    const w = new THREE.Mesh(tyreGeo, tyreMat);
    pivot.add(w);
    const spoke = new THREE.Mesh(spokeGeo, hubMat);
    w.add(spoke);
    return { pivot, mesh: w };
  };
  const fw = makeWheel(0, 0.92), rl = makeWheel(-0.5, -0.78), rr = makeWheel(0.5, -0.78);

  return {
    group: g,
    front: [fw.pivot],
    spins: [fw.mesh, rl.mesh, rr.mesh],
    circles: AUTO_CIRCLES,
    radius: AUTO_R,
    phys: AUTO_PHYS,
    wheelR: 0.24,
    halfLen: 1.25,
    isAuto: true,
  };
}

export const AUTO_CIRCLES = [-0.68, 0.68];
export const AUTO_R = 0.62;
const AUTO_PHYS = {
  maxF: 7.4, maxR: 3.0, acc: 8.6, brk: 14, wb: 1.65,
  lockLow: 0.78, lockHigh: 0.5, steerRate: 10, doorZ: 0.32,
};

export const CAR_CIRCLES = [-1.05, 0, 1.05]; // collision circle offsets along the car's length
export const CAR_R = 0.8;
const WHEEL_R = 0.31;
const CAR_PHYS = {
  maxF: 11, maxR: 4.2, acc: 7.0, brk: 16, wb: 2.3,
  lockLow: 0.58, lockHigh: 0.36, steerRate: 7, doorZ: 0.05,
};

export class Vehicle {
  constructor(scene, x, z, heading, world, model) {
    const built = model || buildHatchback();
    this.model = built.group;
    this.front = built.front;
    this.spins = built.spins;
    this.circles = built.circles || CAR_CIRCLES;
    this.radius = built.radius || CAR_R;
    this.phys = built.phys || CAR_PHYS;
    this.wheelR = built.wheelR || WHEEL_R;
    this.halfLen = built.halfLen || 1.8;
    this.isAuto = !!built.isAuto;
    scene.add(this.model);

    // soft contact shadow under the vehicle
    const sh = makeBlobShadow(1, 0.55);
    sh.position.set(0, 0.035, 0);
    sh.scale.set(this.radius + 0.5, this.halfLen + 0.45, 1);
    this.model.add(sh);

    this.x = x; this.z = z;
    this.y = world.groundHeight(x, z);
    this.heading = heading;
    this.v = 0;
    this.steer = 0;
    this.spin = 0;
    this.scene = scene;

    // damage / engine trouble (enabled for Arjun's vehicles by main)
    this.damageable = false;
    this.damage = 0;        // 0..100
    this.stallT = 0;        // engine cut-out timer at full damage
    this.dmgCd = 0;
    this.smokePool = null;
    this.smokeT = 0;

    this.pose();
  }

  pose() {
    this.model.position.set(this.x, this.y, this.z);
    this.model.rotation.y = this.heading;
  }

  // local (x, z) -> world
  toWorld(lx, lz) {
    const c = Math.cos(this.heading), s = Math.sin(this.heading);
    return { x: this.x + lx * c + lz * s, z: this.z - lx * s + lz * c };
  }

  doorPoint() { return this.toWorld(-(this.radius + 0.15), this.phys.doorZ); }

  doorDist(px, pz) {
    const d = this.doorPoint();
    return Math.hypot(px - d.x, pz - d.z);
  }

  nearDoor(px, pz) {
    return this.doorDist(px, pz) < 1.7;
  }

  // First free spot outside the vehicle (driver side preferred)
  exitPoint(world) {
    const side = this.radius + 0.65;
    const end = this.circles[this.circles.length - 1] + this.radius + 0.47;
    const cands = [[-side, 0.05], [side, 0.05], [0, -end], [0, end]];
    for (const [lx, lz] of cands) {
      const p = this.toWorld(lx, lz);
      if (Math.abs(p.x) > 19.0 || Math.abs(p.z) > 19.0) continue;
      const [rx, rz] = resolveCircle(p.x, p.z, 0.36, world, 0);
      if (Math.hypot(rx - p.x, rz - p.z) > 0.02) continue; // something solid there
      let clear = true;
      for (const off of this.circles) {
        const c = this.toWorld(0, off);
        if (Math.hypot(p.x - c.x, p.z - c.z) < this.radius + 0.36 + 0.04) { clear = false; break; }
      }
      if (clear) return p;
    }
    return this.toWorld(-side, 0.05);
  }

  // Keep Arjun from walking through the vehicle while on foot
  blockPlayer(player) {
    for (const off of this.circles) {
      const c = this.toWorld(0, off);
      const dx = player.x - c.x, dz = player.z - c.z;
      const min = this.radius + player.radius;
      const d = Math.hypot(dx, dz);
      if (d >= min) continue;
      if (d < 1e-4) {
        player.x = c.x - Math.cos(this.heading) * min;
        player.z = c.z + Math.sin(this.heading) * min;
      } else {
        player.x = c.x + dx / d * min;
        player.z = c.z + dz / d * min;
      }
    }
  }

  // ctrl: { throttle: -1..1, steer: -1..1 (+right), handbrake: bool }
  update(dt, ctrl, world) {
    const P = this.phys;
    let th = Math.max(-1, Math.min(1, ctrl.throttle));
    const st = Math.max(-1, Math.min(1, ctrl.steer));
    let v = this.v;

    // engine cut-out after full damage: no throttle for a few seconds, then it restarts
    if (this.stallT > 0) {
      this.stallT = Math.max(0, this.stallT - dt);
      th = 0;
    }
    this.dmgCd = Math.max(0, this.dmgCd - dt);
    // top speed drops as damage grows
    const maxF = P.maxF * (1 - 0.55 * (this.damage / 100));

    if (ctrl.handbrake) {
      const d = 22 * dt;
      if (v > 0) v = Math.max(0, v - d);
      else if (v < 0) v = Math.min(0, v + d);
    } else if (th > 0.05) {
      if (v < -0.3) v = Math.min(0, v + P.brk * th * dt);          // braking out of reverse
      else v = Math.min(maxF, v + P.acc * th * dt);
    } else if (th < -0.05) {
      if (v > 0.3) v = Math.max(0, v + P.brk * th * dt);           // brake from forward
      else v = Math.max(-P.maxR, v + P.acc * 0.7 * th * dt);       // reverse
    } else {
      const d = (1.8 + Math.abs(v) * 0.28) * dt;                 // coast drag
      if (v > 0) v = Math.max(0, v - d);
      else if (v < 0) v = Math.min(0, v + d);
    }
    if (v > maxF) v = Math.max(maxF, v - 3.5 * dt);

    // steering angle: less lock at high speed
    const frac = Math.min(1, Math.abs(v) / P.maxF);
    const steerTarget = st * (P.lockLow - (P.lockLow - P.lockHigh) * frac);
    this.steer += (steerTarget - this.steer) * Math.min(1, P.steerRate * dt);

    if (Math.abs(v) > 0.05) {
      this.heading -= (v / P.wb) * Math.tan(this.steer) * dt;
    }

    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    let nx = this.x + fx * v * dt;
    let nz = this.z + fz * v * dt;
    let hit = false;
    const impact = Math.abs(v);

    // collision: circles along the vehicle's length against world boxes
    for (const off of this.circles) {
      const cx = nx + fx * off, cz = nz + fz * off;
      const [rx, rz] = resolveCircle(cx, cz, this.radius, world, this.y);
      if (rx !== cx || rz !== cz) { nx += rx - cx; nz += rz - cz; hit = true; }
    }

    const bx = Math.max(-18.9, Math.min(18.9, nx));
    const bz = Math.max(-18.9, Math.min(18.9, nz));
    if (bx !== nx || bz !== nz) { nx = bx; nz = bz; hit = true; }

    if (hit) {
      // hitting a wall, pole or prop above a modest speed raises the damage value
      if (this.damageable && impact > 3.0 && this.dmgCd <= 0) {
        this.applyDamage(Math.min(45, Math.round((impact - 2.5) * 4.5)));
      }
      v = impact > 1.2 ? -v * 0.2 : 0; // small bounce, no body deformation
    }

    this.x = nx; this.z = nz; this.v = v;

    const gy = world.groundHeight(this.x, this.z);
    this.y += (gy - this.y) * Math.min(1, 10 * dt);

    this.spin += (v * dt) / this.wheelR;
    for (const w of this.spins) w.rotation.x = this.spin;
    for (const p of this.front) p.rotation.y = -this.steer;

    this.pose();
  }

  applyDamage(amount) {
    if (!this.damageable || amount <= 0) return;
    this.damage = Math.min(100, this.damage + amount);
    this.dmgCd = 0.4;
    if (this.damage >= 100 && this.stallT <= 0) this.stallT = 4;
  }

  _ensureSmoke() {
    if (this.smokePool) return;
    this.smokePool = [];
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#7b7e82', transparent: true, opacity: 0, depthWrite: false });
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), mat);
      m.visible = false;
      m.renderOrder = 2;
      this.scene.add(m);
      this.smokePool.push({ mesh: m, mat, life: 0, maxLife: 1.1, vx: 0, vy: 0, vz: 0 });
    }
    this.smokeT = 0;
  }

  // Gray engine smoke from the bonnet once damage is above half, while driven.
  updateSmoke(dt, engineOn) {
    if (engineOn && this.damageable && this.damage > 50) {
      this._ensureSmoke();
      this.smokeT -= dt;
      if (this.smokeT <= 0) {
        this.smokeT = 0.2;
        let puff = null;
        for (const p of this.smokePool) { if (p.life <= 0) { puff = p; break; } }
        if (puff) {
          const hp = this.toWorld(0, this.halfLen * 0.5);
          puff.mesh.position.set(
            hp.x + (Math.random() - 0.5) * 0.12,
            this.y + 0.92,
            hp.z + (Math.random() - 0.5) * 0.12
          );
          puff.life = puff.maxLife;
          puff.vx = -0.15 + (Math.random() - 0.5) * 0.25;
          puff.vy = 0.85 + Math.random() * 0.35;
          puff.vz = 0.1 + (Math.random() - 0.5) * 0.25;
          puff.mesh.visible = true;
          puff.mesh.scale.setScalar(0.55);
        }
      }
    }
    if (!this.smokePool) return;
    for (const p of this.smokePool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.mesh.visible = false; p.mat.opacity = 0; continue; }
      const k = 1 - p.life / p.maxLife;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(0.55 + k * 1.15);
      p.mat.opacity = 0.42 * (1 - k);
    }
  }
}
