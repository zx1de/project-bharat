import * as THREE from '../vendor/three.module.min.js';
import { makeBlobShadow } from './fx.js';

const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);

const COL = {
  skin: 0x9a6a4a, hair: 0x1b1410, beard: 0x241a12,
  shirt: 0x2b3d6b, trousers: 0x4b4c52, shoe: 0x1f1f22,
  eye: 0x120c08,
};

// Arjun Rathore — original low-poly hero built from rounded, tapered parts.
function buildArjun() {
  const g = new THREE.Group();
  g.rotation.order = 'YXZ'; // yaw first, then forward lean
  const skin = lam(COL.skin), shirt = lam(COL.shirt), trousers = lam(COL.trousers);
  const hair = lam(COL.hair), beard = lam(COL.beard), shoe = lam(COL.shoe);
  const belt = lam('#2b2620');
  const eye = new THREE.MeshBasicMaterial({ color: COL.eye });

  const capsule = (r, len, mat, radial = 8) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 3, radial), mat);
  const cyl = (rt, rb, h, mat, seg = 10) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  const ball = (r, mat, ws = 8, hs = 6) => new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat);

  // legs, pivot at hip (y = 0.90)
  const makeLeg = (side) => {
    const p = new THREE.Group();
    p.position.set(side * 0.115, 0.90, 0);
    const leg = capsule(0.078, 0.60, trousers, 8); leg.position.y = -0.40; p.add(leg);
    const ankle = box(0.13, 0.1, 0.16, trousers); ankle.position.set(0, -0.735, 0); p.add(ankle);
    const shBody = box(0.14, 0.085, 0.27, shoe); shBody.position.set(0, -0.845, 0.055); p.add(shBody);
    const shToe = ball(0.062, shoe, 7, 5); shToe.scale.set(1.05, 0.62, 1.1); shToe.position.set(0, -0.86, 0.17); p.add(shToe);
    g.add(p);
    return p;
  };
  const legL = makeLeg(-1), legR = makeLeg(1);

  // hips + belt + tapered torso + shoulders
  const hips = cyl(0.185, 0.165, 0.22, trousers, 9); hips.scale.z = 0.62; hips.position.y = 0.94; g.add(hips);
  const beltM = cyl(0.188, 0.188, 0.05, belt, 9); beltM.scale.z = 0.64; beltM.position.y = 1.0; g.add(beltM);
  const torso = cyl(0.24, 0.18, 0.56, shirt, 10); torso.scale.z = 0.62; torso.position.y = 1.21; g.add(torso);
  const chest = cyl(0.225, 0.245, 0.18, shirt, 10); chest.scale.z = 0.64; chest.position.y = 1.4; g.add(chest);
  // chest pocket + shirt placket detail
  const placket = box(0.025, 0.42, 0.02, lam('#243358')); placket.position.set(0, 1.22, 0.152); g.add(placket);
  const pocket = box(0.09, 0.08, 0.02, lam('#243358')); pocket.position.set(-0.115, 1.3, 0.138); g.add(pocket);

  // arms, pivot at shoulder (y = 1.42)
  const makeArm = (side) => {
    const p = new THREE.Group();
    p.position.set(side * 0.285, 1.42, 0);
    const sleeve = capsule(0.065, 0.13, shirt, 8); sleeve.position.y = -0.13; p.add(sleeve);
    const fore = capsule(0.052, 0.22, skin, 8); fore.position.y = -0.41; p.add(fore);
    const hand = ball(0.056, skin, 8, 6); hand.scale.set(0.95, 1.1, 0.95); hand.position.y = -0.60; p.add(hand);
    p.rotation.z = side * 0.06;
    g.add(p);
    return p;
  };
  const armL = makeArm(-1), armR = makeArm(1);

  // pistol in the right hand (barrel along arm-local -Y, so it points forward when the arm is raised)
  const gun = new THREE.Group();
  const grip = box(0.042, 0.10, 0.05, lam('#3d2b1c')); grip.position.set(0, -0.01, 0.005); gun.add(grip);
  const slide = box(0.044, 0.22, 0.052, lam('#2c2e33')); slide.position.set(0, -0.15, 0.032); gun.add(slide);
  const muzzle = box(0.03, 0.03, 0.03, lam('#18191c')); muzzle.position.set(0, -0.27, 0.032); gun.add(muzzle);
  gun.position.set(0, -0.63, 0.03);
  armR.add(gun);

  // neck + collar + head
  const neck = cyl(0.058, 0.066, 0.12, skin, 8); neck.position.y = 1.52; g.add(neck);
  const collar = cyl(0.095, 0.11, 0.075, lam('#243358'), 9); collar.scale.z = 0.85; collar.position.y = 1.495; g.add(collar);

  const head = new THREE.Group();
  head.position.y = 1.64;

  const skull = ball(0.133, skin, 14, 10);
  skull.scale.set(0.92, 1.08, 0.97); head.add(skull);
  // jaw / chin
  const jaw = ball(0.1, skin, 10, 8); jaw.scale.set(0.95, 0.72, 0.92); jaw.position.set(0, -0.055, 0.012); head.add(jaw);

  const hairMesh = ball(0.138, hair, 14, 8);
  hairMesh.scale.set(0.97, 0.8, 1.0); hairMesh.position.set(0, 0.08, -0.012); head.add(hairMesh);
  const quiff = ball(0.07, hair, 8, 6); quiff.scale.set(1.5, 0.55, 0.85); quiff.position.set(0.01, 0.135, 0.035); head.add(quiff);
  const sideHair = box(0.025, 0.1, 0.09, hair); sideHair.position.set(-0.117, 0.045, -0.02); head.add(sideHair);
  const sideHair2 = box(0.025, 0.1, 0.09, hair); sideHair2.position.set(0.117, 0.045, -0.02); head.add(sideHair2);

  const beardMesh = ball(0.132, beard, 14, 8);
  beardMesh.scale.set(0.92, 0.56, 0.95); beardMesh.position.set(0, -0.08, 0.012); head.add(beardMesh);

  [-1, 1].forEach((s) => {
    const ear = ball(0.032, skin, 6, 5); ear.scale.set(0.6, 1, 0.8); ear.position.set(s * 0.126, 0.0, -0.005); head.add(ear);
    const e = ball(0.016, eye, 6, 5); e.position.set(s * 0.05, 0.028, 0.121); head.add(e);
    const brow = box(0.058, 0.014, 0.022, hair); brow.position.set(s * 0.05, 0.068, 0.12); brow.rotation.z = -s * 0.12; head.add(brow);
  });
  const nose = box(0.035, 0.07, 0.05, skin); nose.position.set(0, -0.004, 0.132); head.add(nose);

  g.add(head);
  return { group: g, legL, legR, armL, armR, head, gun, shirtMat: shirt, trousersMat: trousers };
}

export function resolveCircle(px, pz, r, world, py) {
  const cols = world.colliders;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (c.y1 < py + 0.25 || c.y0 > py + 1.65) continue; // outside body height
      const nx = Math.max(c.x0, Math.min(px, c.x1));
      const nz = Math.max(c.z0, Math.min(pz, c.z1));
      const dx = px - nx, dz = pz - nz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        px = nx + dx / d * r; pz = nz + dz / d * r;
      } else {
        const l = px - c.x0, rr = c.x1 - px, t = pz - c.z0, b = c.z1 - pz;
        const m = Math.min(l, rr, t, b);
        if (m === l) px = c.x0 - r;
        else if (m === rr) px = c.x1 + r;
        else if (m === t) pz = c.z0 - r;
        else pz = c.z1 + r;
      }
    }
  }
  return [px, pz];
}

export class Player {
  constructor(scene) {
    const built = buildArjun();
    this.model = built.group;
    this.legL = built.legL; this.legR = built.legR;
    this.armL = built.armL; this.armR = built.armR;
    this.gun = built.gun;
    this.shirtMat = built.shirtMat;
    this.trousersMat = built.trousersMat;
    scene.add(this.model);

    // contact shadow kept flat on the ground (not parented, so falls/dodges stay grounded)
    this.shadow = makeBlobShadow(0.58, 0.55);
    scene.add(this.shadow);

    this.radius = 0.34;
    this.WALK = 2.3;
    this.RUN = 5.3;
    this.x = 0; this.y = 0; this.z = 0;
    this.vx = 0; this.vz = 0; this.vy = 0;
    this.grounded = true;
    this.rotY = 0;
    this.phase = 0;
    this.time = 0;

    // combat state
    this.maxHp = 100;
    this.hp = 100;
    this.punchDur = 0.42;
    this.punchT = 0;
    this.punchHit = true;
    this.attackCd = 0;
    this.blocking = false;
    this.dodgeDur = 0.3;
    this.dodgeT = 0;
    this.dodgeCd = 0;
    this.dodgeInv = 0;
    this.dodgeX = 0; this.dodgeZ = 0; this.dodgeRoll = 1;
    this.stunT = 0;
    this.downT = 0;
    this.hurtT = 0;

    // pistol state
    this.magSize = 8;
    this.ammo = this.magSize;
    this.reloadT = 0;
    this.fireCd = 0;
    this.fireDur = 0.16;
    this.fireT = 0;
    this.aiming = false;
  }

  reset(spawn, world) {
    this.x = spawn.x; this.z = spawn.z;
    this.y = world.groundHeight(spawn.x, spawn.z);
    this.vx = 0; this.vz = 0; this.vy = 0;
    this.grounded = true;
    this.rotY = spawn.yaw;
    this.hp = this.maxHp;
    this.punchT = 0; this.punchHit = true; this.attackCd = 0; this.blocking = false;
    this.dodgeT = 0; this.dodgeCd = 0; this.dodgeInv = 0;
    this.stunT = 0; this.downT = 0; this.hurtT = 0;
    this.ammo = this.magSize; this.reloadT = 0; this.fireCd = 0; this.fireT = 0;
    this.aiming = false;
    this.gun.visible = true;
    this.shadow.visible = true;
    this.model.rotation.x = 0;
    this.model.rotation.z = 0;
    this._place(0);
  }

  // Barber shop outfits: recolour the shirt / lower materials only (no body changes)
  setOutfit(shirtHex, trousersHex) {
    this.shirtMat.color.set(shirtHex);
    this.trousersMat.color.set(trousersHex);
  }

  faceTo(x, z) {
    this.rotY = Math.atan2(x - this.x, z - this.z);
  }

  startPunch() {
    if (this.downT > 0 || this.stunT > 0 || this.dodgeT > 0 || this.punchT > 0 || this.attackCd > 0) return false;
    this.punchT = this.punchDur;
    this.punchHit = false;
    this.attackCd = 0.5;
    return true;
  }

  startReload() {
    if (this.downT > 0 || this.reloadT > 0 || this.ammo >= this.magSize) return false;
    this.reloadT = 1.1;
    return true;
  }

  // returns 'shot', 'empty' or null (not aiming / busy)
  tryFire() {
    if (!this.aiming || this.downT > 0 || this.stunT > 0 || this.dodgeT > 0) return null;
    if (this.reloadT > 0 || this.fireCd > 0) return null;
    if (this.ammo <= 0) return 'empty';
    this.ammo -= 1;
    this.fireCd = 0.32;
    this.fireT = this.fireDur;
    return 'shot';
  }

  startDodge(dx, dz) {
    if (this.downT > 0 || this.stunT > 0 || this.dodgeT > 0 || this.dodgeCd > 0) return false;
    const m = Math.hypot(dx, dz);
    if (m < 0.01) return false;
    this.dodgeX = dx / m; this.dodgeZ = dz / m;
    this.dodgeT = this.dodgeDur;
    this.dodgeInv = 0.34;
    this.dodgeCd = 0.75;
    this.punchT = 0;
    const rx = -Math.cos(this.rotY), rz = Math.sin(this.rotY);
    this.dodgeRoll = (this.dodgeX * rx + this.dodgeZ * rz) >= 0 ? 1 : -1;
    return true;
  }

  // returns 'miss' (dodged), 'blocked' or 'hit'
  takeHit(dmg, fromX, fromZ) {
    if (this.downT > 0 || this.dodgeInv > 0) return 'miss';
    const dx = this.x - fromX, dz = this.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    const nx = dx / d, nz = dz / d;
    const fx = Math.sin(this.rotY), fz = Math.cos(this.rotY);

    if (this.blocking && (-nx * fx - nz * fz) > 0.25) {
      this.hp = Math.max(0, this.hp - 2);   // blocked: tiny chip damage
      this.vx += nx * 1.2; this.vz += nz * 1.2;
      if (this.hp <= 0) this._goDown();
      return 'blocked';
    }

    this.hp = Math.max(0, this.hp - dmg);
    this.hurtT = 0.35;
    this.punchT = 0;
    this.stunT = 0.32;
    this.vx = nx * 3.2; this.vz = nz * 3.2;
    if (this.hp <= 0) this._goDown();
    return 'hit';
  }

  _goDown() {
    this.downT = 1.6;
    this.stunT = 0;
    this.vx *= 0.7; this.vz *= 0.7;
  }

  _place(bob) {
    this.model.position.set(this.x, this.y + bob, this.z);
    this.model.rotation.y = this.rotY;
    this.shadow.position.set(this.x, this.y + 0.035, this.z);
  }

  update(dt, input, camYaw, world) {
    // --- combat timers ---
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    this.dodgeInv = Math.max(0, this.dodgeInv - dt);
    this.hurtT = Math.max(0, this.hurtT - dt);
    if (this.punchT > 0) this.punchT = Math.max(0, this.punchT - dt);
    if (this.stunT > 0) this.stunT = Math.max(0, this.stunT - dt);
    if (this.downT > 0) this.downT = Math.max(0, this.downT - dt);
    this.fireCd = Math.max(0, this.fireCd - dt);
    if (this.fireT > 0) this.fireT = Math.max(0, this.fireT - dt);
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) { this.reloadT = 0; this.ammo = this.magSize; }
    }

    const locked = this.stunT > 0 || this.downT > 0 || this.dodgeT > 0;
    this.aiming = !locked && this.punchT <= 0 && !!input.aimHeld;
    this.blocking = !locked && !this.aiming && this.punchT <= 0 && input.blockHeld;

    // --- camera-relative move input ---
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    let dx = rx * input.moveX + fx * input.moveY;
    let dz = rz * input.moveX + fz * input.moveY;
    const mag = Math.min(1, Math.hypot(dx, dz));

    if (this.dodgeT > 0) {
      // quick dodge burst
      this.dodgeT = Math.max(0, this.dodgeT - dt);
      const t = 1 - this.dodgeT / this.dodgeDur;
      const spd = 8.4 * (1 - 0.55 * t);
      this.vx = this.dodgeX * spd;
      this.vz = this.dodgeZ * spd;
    } else if (locked) {
      const dec = Math.exp(-7 * dt);
      this.vx *= dec; this.vz *= dec;
    } else {
      let tvx = 0, tvz = 0;
      if (mag > 0.02) {
        const n = Math.hypot(dx, dz) || 1;
        dx /= n; dz /= n;
        const running = input.run && !this.blocking && !this.aiming && this.punchT <= 0;
        let speed = (running ? this.RUN : this.WALK) * mag;
        if (this.aiming) speed *= 0.55;              // aiming: slow walk only
        if (this.punchT > 0) speed *= 0.35;
        else if (this.blocking) speed *= 0.6;
        tvx = dx * speed; tvz = dz * speed;
        if (!this.aiming) {
          const target = Math.atan2(dx, dz);
          const diff = Math.atan2(Math.sin(target - this.rotY), Math.cos(target - this.rotY));
          const turn = this.punchT > 0 ? 4 : this.blocking ? 7 : 13;
          this.rotY += diff * Math.min(1, turn * dt);
        }
      }
      const k = 1 - Math.exp(-14 * dt);
      this.vx += (tvx - this.vx) * k;
      this.vz += (tvz - this.vz) * k;
    }

    // while aiming, face the camera's forward direction (crosshair line)
    if (this.aiming) {
      const aimTarget = Math.atan2(-Math.sin(camYaw), -Math.cos(camYaw));
      const adiff = Math.atan2(Math.sin(aimTarget - this.rotY), Math.cos(aimTarget - this.rotY));
      this.rotY += adiff * Math.min(1, 16 * dt);
    }

    let nx = this.x + this.vx * dt;
    let nz = this.z + this.vz * dt;
    [nx, nz] = resolveCircle(nx, nz, this.radius, world, this.y);
    nx = Math.max(-33.2, Math.min(33.2, nx));
    nz = Math.max(-21.4, Math.min(21.4, nz));
    this.x = nx; this.z = nz;

    // --- vertical: ground follow + jump ---
    const g = world.groundHeight(this.x, this.z);
    if (this.grounded && input.jumpPressed && !locked && this.punchT <= 0 && !this.aiming) {
      this.vy = 6.9;
      this.grounded = false;
    }
    if (!this.grounded) {
      this.vy -= 20 * dt;
      this.y += this.vy * dt;
      if (this.vy <= 0 && this.y <= g) { this.y = g; this.vy = 0; this.grounded = true; }
    } else {
      const dy = g - this.y;
      if (dy < -0.4) { this.grounded = false; }
      else this.y += dy * Math.min(1, 18 * dt);
    }

    // --- procedural animation ---
    this.time += dt;
    const speed = Math.hypot(this.vx, this.vz);
    let bob = 0;
    let pitch = 0.07 * Math.min(1, speed / this.RUN);
    let roll = 0;
    let lift = 0;

    if (!this.grounded) {
      this.legL.rotation.x = -0.5; this.legR.rotation.x = 0.35;
      this.armL.rotation.x = -0.8; this.armR.rotation.x = -0.5;
    } else {
      this.phase += dt * (5.2 + speed * 2.1);
      const amp = Math.min(0.95, speed * 0.21);
      const s = Math.sin(this.phase);
      this.legL.rotation.x = s * amp;
      this.legR.rotation.x = -s * amp;
      this.armL.rotation.x = -s * amp * 0.85;
      this.armR.rotation.x = s * amp * 0.85;
      if (speed < 0.25) bob = Math.sin(this.time * 2) * 0.005;
    }
    this.armL.rotation.z = -0.06; this.armR.rotation.z = 0.06;

    // --- combat poses override the walk cycle ---
    if (this.downT > 0) {
      const p = Math.min(1, (1.6 - this.downT) / 0.32);
      pitch = -1.48 * p; lift = 0.1 * p; bob = 0;
      this.armL.rotation.x = -0.25; this.armR.rotation.x = -0.15;
      this.armL.rotation.z = -0.45; this.armR.rotation.z = 0.45;
      this.legL.rotation.x = 0.08; this.legR.rotation.x = -0.06;
    } else if (this.dodgeT > 0) {
      const k = this.dodgeT / this.dodgeDur;
      roll = this.dodgeRoll * 0.55 * k; pitch = 0.18; bob = 0;
      this.armL.rotation.x = -0.75; this.armR.rotation.x = -0.75;
      this.legL.rotation.x = 0.45 * k; this.legR.rotation.x = -0.35 * k;
    } else if (this.stunT > 0) {
      const k = this.stunT / 0.32;
      pitch = -0.32 * k; bob = 0;
      this.armL.rotation.x = 0.35 * k; this.armR.rotation.x = 0.45 * k;
      this.armL.rotation.z = -0.3; this.armR.rotation.z = 0.3;
      this.legL.rotation.x = -0.15 * k; this.legR.rotation.x = 0.2 * k;
    } else if (this.punchT > 0) {
      const el = this.punchDur - this.punchT;
      let a;
      if (el < 0.09) a = 0.55 * (el / 0.09);                         // pull back
      else if (el < 0.19) a = 0.55 - 2.3 * ((el - 0.09) / 0.10);     // strike
      else if (el < 0.27) a = -1.75;                                 // hold
      else a = -1.75 * Math.max(0, 1 - (el - 0.27) / (this.punchDur - 0.27)); // retract
      this.armR.rotation.x = a;
      this.armR.rotation.z = -0.15;
      this.armL.rotation.x = -0.8;
      this.armL.rotation.z = 0.3;
      this.legL.rotation.x = 0.15; this.legR.rotation.x = -0.2;
      pitch = 0.13; bob = 0;
    } else if (this.reloadT > 0) {
      const wob = Math.sin(this.reloadT * 16) * 0.1;
      this.armR.rotation.x = -0.95; this.armR.rotation.z = -0.28;
      this.armL.rotation.x = -1.15 + wob; this.armL.rotation.z = 0.55;
      this.legL.rotation.x = 0.1; this.legR.rotation.x = -0.12;
      pitch = 0.06; bob = 0;
    } else if (this.aiming) {
      const kick = this.fireT > 0 ? this.fireT / this.fireDur : 0;
      this.armR.rotation.x = -1.5 - 0.26 * kick;
      this.armR.rotation.z = -0.16;
      this.armL.rotation.x = -1.34 + 0.08 * kick;
      this.armL.rotation.z = 0.42;
      this.legL.rotation.x = 0.12; this.legR.rotation.x = -0.14;
      pitch = 0.05; bob = 0;
    } else if (this.blocking) {
      this.armL.rotation.x = -1.75; this.armR.rotation.x = -1.85;
      this.armL.rotation.z = 0.38; this.armR.rotation.z = -0.38;
      this.legL.rotation.x = 0.15; this.legR.rotation.x = -0.15;
      pitch = 0.1; bob = 0;
    }

    // pistol is tucked out of sight during punches, dodges and hits
    this.gun.visible = this.downT <= 0 && this.stunT <= 0 && this.dodgeT <= 0 && this.punchT <= 0;

    this.model.rotation.x = pitch;
    this.model.rotation.z = roll;
    this._place(bob + lift);
  }
}
