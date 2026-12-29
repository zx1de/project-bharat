import * as THREE from '../vendor/three.module.min.js';
import { Vehicle } from './vehicle.js';
import { buildPerson } from './pedestrians.js';
import { resolveCircle } from './player.js';

const SIGHT = 18;          // police "see" Arjun within this distance
const ESCAPE_TIME = 12;    // seconds out of sight before a star drops
const WITNESS_RANGE = 14;  // civilians who can witness a crime

const lam = (c) => new THREE.MeshLambertMaterial({ color: c });

function mesh(geo, mat, x, y, z, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const boxM = (w, h, d, mat, x, y, z, parent) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);

// Original low-poly police jeep (local forward = +Z)
function buildJeep() {
  const g = new THREE.Group();
  const white = lam('#e9e9e1'), trim = lam('#2b2b2e');
  const glass = new THREE.MeshLambertMaterial({ color: '#33424d' });
  const blueBand = lam('#1c3f8f');
  const pale = new THREE.MeshBasicMaterial({ color: '#fff3c4' });
  const red = new THREE.MeshBasicMaterial({ color: '#b93a2c' });

  boxM(1.74, 0.7, 3.8, white, 0, 0.85, 0, g);        // lower body
  boxM(1.64, 0.62, 2.4, white, 0, 1.5, -0.35, g);    // cabin
  boxM(1.66, 0.07, 2.45, white, 0, 1.85, -0.35, g);  // roof
  boxM(1.76, 0.22, 3.82, blueBand, 0, 1.08, 0, g);   // blue band
  const ws = boxM(1.5, 0.5, 0.05, glass, 0, 1.5, 0.86, g); ws.rotation.x = -0.35;
  boxM(1.5, 0.44, 0.05, glass, 0, 1.52, -1.56, g);
  boxM(0.04, 0.4, 1.7, glass, 0.83, 1.54, -0.35, g);
  boxM(0.04, 0.4, 1.7, glass, -0.83, 1.54, -0.35, g);
  boxM(1.78, 0.22, 0.16, trim, 0, 0.62, 1.9, g);     // bumpers
  boxM(1.78, 0.22, 0.16, trim, 0, 0.62, -1.9, g);
  boxM(1.0, 0.26, 0.05, trim, 0, 0.95, 1.91, g);     // grille
  boxM(0.26, 0.16, 0.05, pale, 0.62, 0.95, 1.91, g); // headlights
  boxM(0.26, 0.16, 0.05, pale, -0.62, 0.95, 1.91, g);
  boxM(0.22, 0.16, 0.05, red, 0.68, 1.0, -1.91, g);  // tail lights
  boxM(0.22, 0.16, 0.05, red, -0.68, 1.0, -1.91, g);

  // roof light bar (lamps swap colours while the siren is on)
  boxM(0.94, 0.07, 0.24, trim, 0, 1.92, 0.3, g);
  const blueLamp = new THREE.MeshBasicMaterial({ color: '#102246' });
  const redLamp = new THREE.MeshBasicMaterial({ color: '#3a1516' });
  boxM(0.34, 0.13, 0.22, blueLamp, -0.25, 2.0, 0.3, g);
  boxM(0.34, 0.13, 0.22, redLamp, 0.25, 2.0, 0.3, g);

  const wg = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 12); wg.rotateZ(Math.PI / 2);
  const wm = lam('#1e1e20');
  const hub = new THREE.BoxGeometry(0.27, 0.5, 0.12);
  const makeWheel = (x, z) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.36, z);
    g.add(pivot);
    const w = new THREE.Mesh(wg, wm);
    pivot.add(w);
    w.add(new THREE.Mesh(hub, lam('#c4c7ca')));
    return { pivot, mesh: w };
  };
  const fl = makeWheel(-0.82, 1.25), fr = makeWheel(0.82, 1.25);
  const rl = makeWheel(-0.82, -1.25), rr = makeWheel(0.82, -1.25);

  return { group: g, front: [fl.pivot, fr.pivot], spins: [fl.mesh, fr.mesh, rl.mesh, rr.mesh], blueLamp, redLamp };
}

const OFF_A = { skin: '#9a6c4c', shirt: '#bfa878', lower: '#5d5a48', hair: '#191410', lowerType: 'pants', moustache: true, scale: 1.0 };
const OFF_B = { skin: '#a4764f', shirt: '#b39c6d', lower: '#54513f', hair: '#201914', lowerType: 'pants', scale: 0.97 };

function buildOfficer(scene, look) {
  const b = buildPerson(look);
  const capMat = lam('#66582f');
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.3), capMat);
  cap.position.set(0, 0.12, 0); b.head.add(cap);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.03, 0.13), capMat);
  brim.position.set(0, 0.075, 0.18); b.head.add(brim);
  b.group.visible = false;
  scene.add(b.group);
  return {
    model: b.group, legs: b.legs, arms: b.arms,
    x: 0, z: 0, y: 0, rotY: 0, phase: 0,
    active: false, moving: false, arrestT: 0,
  };
}

function turnToward(o, target, dt, rate) {
  const d = Math.atan2(Math.sin(target - o.rotY), Math.cos(target - o.rotY));
  o.rotY += d * Math.min(1, rate * dt);
}

// Free space for a small walker circle against the world's solid boxes?
function clearAt(x, z, r, world, gy) {
  if (Math.abs(x) > 19.2 || Math.abs(z) > 19.2) return false;
  const cols = world.colliders;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (c.y1 < gy + 0.25 || c.y0 > gy + 1.6) continue;
    const nx = Math.max(c.x0, Math.min(x, c.x1));
    const nz = Math.max(c.z0, Math.min(z, c.z1));
    const dx = x - nx, dz = z - nz;
    if (dx * dx + dz * dz < r * r) return false;
  }
  return true;
}

export class Police {
  constructor(scene, world, peds, traffic) {
    this.scene = scene;
    this.peds = peds;
    this.traffic = traffic;

    this.wanted = 0;          // 0..3 stars
    this.unseenT = 0;
    this.crimeCd = 0;
    this.sirenT = 0;
    this.seenNow = false;
    this.justCaught = false;
    this.lastKnown = { x: 0, z: 0 };

    // two crews: crew 0 responds at 1 star, crew 1 (backup) joins at 2+ stars
    this.crews = [];
    for (let i = 0; i < 2; i++) {
      const built = buildJeep();
      const jeep = new Vehicle(scene, 17, -2, -Math.PI / 2, world, built);
      jeep.model.visible = false;
      const officers = i === 0
        ? [buildOfficer(scene, OFF_A), buildOfficer(scene, OFF_B)]
        : [buildOfficer(scene, OFF_B), buildOfficer(scene, OFF_A)];
      this.crews.push({
        built, jeep, officers,
        active: false, deployed: false, stuckT: 0, sx: 17.0,
      });
    }
  }

  _crewLamps(c, blueOn, redOn) {
    c.built.blueLamp.color.set(blueOn ? '#2f7bff' : '#102246');
    c.built.redLamp.color.set(redOn ? '#ff3b30' : '#3a1516');
  }

  _clearUnits() {
    for (const c of this.crews) {
      c.active = false;
      c.deployed = false;
      c.stuckT = 0;
      c.jeep.model.visible = false;
      c.jeep.v = 0;
      this._crewLamps(c, false, false);
      for (const o of c.officers) {
        o.active = false; o.arrestT = 0; o.moving = false;
        o.model.visible = false;
      }
    }
  }

  // After being caught, or when R is pressed
  clearAll() {
    this.wanted = 0;
    this.unseenT = 0;
    this.crimeCd = 0;
    this.justCaught = false;
    this._clearUnits();
  }

  // Restored from a save file: set the star count and bring units up if wanted
  restoreWanted(n, player) {
    this.clearAll();
    this.wanted = Math.max(0, Math.min(3, n | 0));
    if (this.wanted > 0) {
      this.lastKnown.x = player.x; this.lastKnown.z = player.z;
      this._spawnUnits(player);
      if (this.wanted >= 2) this._spawnBackup();
    }
  }

  _spawnCrew(idx, sx) {
    const c = this.crews[idx];
    const j = c.jeep;
    c.sx = sx;
    j.x = sx; j.z = -2.0;
    j.heading = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
    j.v = 0; j.steer = 0; j.y = 0;
    j.pose();
    j.model.visible = true;
    c.active = true;
    c.deployed = false;
    c.stuckT = 0;
    for (const o of c.officers) {
      o.active = false; o.arrestT = 0; o.moving = false;
      o.model.visible = false;
    }
  }

  _spawnUnits(player) {
    const sx = player.x < 0 ? 17.0 : -17.0;
    this._spawnCrew(0, sx);
  }

  // backup jeep comes from the opposite end of the main road
  _spawnBackup() {
    const sx = this.crews[0].sx === 17.0 ? -17.0 : 17.0;
    this._spawnCrew(1, sx);
  }

  // A crime seen by at least one civilian raises the wanted level by one star (max 3).
  // exclPeds / exclTraffic: the victims, who do not count as witnesses.
  crime(kind, x, z, exclPeds, exclTraffic, player) {
    if (this.crimeCd > 0) return false;
    let witnesses = 0;
    for (const p of this.peds.list) {
      if (exclPeds && exclPeds.includes(p)) continue;
      if (Math.hypot(p.x - x, p.z - z) < WITNESS_RANGE) witnesses++;
    }
    for (const c of this.traffic.list) {
      if (exclTraffic && exclTraffic.includes(c)) continue;
      if (Math.hypot(c.x - x, c.z - z) < WITNESS_RANGE) witnesses++;
    }
    if (witnesses === 0) return false;   // nobody saw it

    this.crimeCd = 1.1;
    const was = this.wanted;
    this.wanted = Math.min(3, this.wanted + 1);
    this.unseenT = 0;
    this.lastKnown.x = player.x; this.lastKnown.z = player.z;
    if (was === 0) this._spawnUnits(player);
    if (this.wanted >= 2 && !this.crews[1].active) this._spawnBackup();
    return true;
  }

  // Hit-and-run / ramming while Arjun is driving
  _carHits(player, car) {
    if (Math.abs(car.v) < 1.2) return;
    const centres = [car.toWorld(0, -1.05), car.toWorld(0, 0), car.toWorld(0, 1.05)];

    for (const p of this.peds.list) {
      if (p.stunT > 0) continue;
      for (const c of centres) {
        if (Math.hypot(p.x - c.x, p.z - c.z) < 0.85 + 0.3) {
          p.stunT = 0.9; p.look = 0; p.runNear = false;
          this.crime('ped', p.x, p.z, [p], [], player);
          break;
        }
      }
    }

    for (const t of this.traffic.list) {
      if (t.ramCd > 0) continue;
      const th = t.model.rotation.y;
      const sn = Math.sin(th), cs = Math.cos(th);
      const dx = car.x - t.x, dz = car.z - t.z;
      const f = dx * sn + dz * cs;
      const lat = dx * cs - dz * sn;
      if (Math.abs(f) < t.halfLen + 1.45 && Math.abs(lat) < t.halfWidth + 0.78) {
        t.ramCd = 2.2;
        this.crime('ram', t.x, t.z, [], [t], player);
      }
    }
  }

  update(dt, player, flags, world, car) {
    if (this.crimeCd > 0) this.crimeCd -= dt;
    for (const c of this.traffic.list) if (c.ramCd > 0) c.ramCd -= dt;

    if (flags.inCar) this._carHits(player, car);

    // ---- sight & escape ----
    const ax = player.x, az = player.z;
    let seen = false;
    if (this.wanted > 0) {
      for (const c of this.crews) {
        if (c.active && Math.hypot(c.jeep.x - ax, c.jeep.z - az) < SIGHT) { seen = true; break; }
        for (const o of c.officers) {
          if (o.active && Math.hypot(o.x - ax, o.z - az) < SIGHT) { seen = true; break; }
        }
        if (seen) break;
      }
      if (seen) {
        this.unseenT = 0;
        this.lastKnown.x = ax; this.lastKnown.z = az;
      } else {
        this.unseenT += dt;
        if (this.unseenT >= ESCAPE_TIME) {
          this.unseenT = 0;
          this.wanted -= 1;
          if (this.wanted <= 0) { this.wanted = 0; this._clearUnits(); }
        }
      }
    }
    this.seenNow = seen;
    if (this.wanted <= 0) return;

    // siren blink on every active jeep
    this.sirenT += dt;
    const flip = Math.floor(this.sirenT / 0.16) % 2 === 0;
    for (const c of this.crews) {
      if (c.active) this._crewLamps(c, flip, !flip);
    }

    const tx = seen ? ax : this.lastKnown.x;
    const tz = seen ? az : this.lastKnown.z;

    for (const crew of this.crews) {
      if (!crew.active) continue;

      // ---- police jeep ----
      const j = crew.jeep;
      const liveDist = Math.hypot(ax - j.x, az - j.z);
      let sx, sz;   // road stand-off point nearest the target
      if (Math.abs(tz) <= 3.6) { sx = tx; sz = tz; }
      else { sx = Math.max(-16.5, Math.min(16.5, tx)); sz = tz > 0 ? 2.2 : -2.2; }
      if (crew === this.crews[1]) {
        // backup jeep takes the opposite side / an offset stand-off so both don't stack
        sx = Math.max(-16.5, Math.min(16.5, sx + (crew.sx > 0 ? -3.0 : 3.0)));
        if (Math.abs(tz) > 3.6) sz = -sz;
      }
      const distS = Math.hypot(sx - j.x, sz - j.z);

      if (!crew.deployed) {
        if (distS > 3.2 && liveDist > 7.5) {
          const ang = Math.atan2(sx - j.x, sz - j.z);
          const diff = Math.atan2(Math.sin(ang - j.heading), Math.cos(ang - j.heading));
          const steer = Math.max(-1, Math.min(1, -diff * 1.8));
          let throttle = Math.abs(diff) > 1.1 ? 0.45 : 1;
          if (distS < 7) throttle *= 0.6;
          j.update(dt, { throttle, steer, handbrake: false }, world);
          if (Math.abs(j.v) < 0.25) crew.stuckT += dt; else crew.stuckT = 0;
          if (crew.stuckT > 1.4) { crew.deployed = true; crew.stuckT = 0; }
        } else {
          j.update(dt, { throttle: 0, steer: 0, handbrake: true }, world);
          crew.deployed = true;
        }
      } else {
        j.update(dt, { throttle: 0, steer: 0, handbrake: true }, world);
        if (liveDist > 16) { crew.deployed = false; crew.stuckT = 0; }
      }

      // officers get out once this crew's jeep has stopped
      if (crew.deployed && !crew.officers[0].active) {
        const spots = [j.toWorld(-1.45, 0.2), j.toWorld(1.45, 0.2)];
        crew.officers.forEach((o, i) => {
          const p = spots[i];
          const [rx, rz] = resolveCircle(p.x, p.z, 0.32, world, 0);
          o.x = rx; o.z = rz;
          o.y = world.groundHeight(rx, rz);
          o.phase = i * 1.4;
          o.arrestT = 0;
          o.rotY = j.heading;
          o.active = true;
          o.moving = false;
          o.model.visible = true;
          o.model.position.set(o.x, o.y, o.z);
          o.model.rotation.y = o.rotY;
        });
      }

      // ---- officers on foot: chase and try to arrest ----
      for (const o of crew.officers) {
        if (!o.active) continue;

        const ddx = tx - o.x, ddz = tz - o.z;
        const dd = Math.hypot(ddx, ddz);
        const rdx = ax - o.x, rdz = az - o.z;
        const rd = Math.hypot(rdx, rdz);
        const gy = world.groundHeight(o.x, o.z);

        if (dd > 1.25) {
          const base = Math.atan2(ddx, ddz);
          const angs = [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6];
          o.moving = false;
          for (let k = 0; k < angs.length; k++) {
            const a = base + angs[k];
            const nx = Math.sin(a), nz = Math.cos(a);
            if (clearAt(o.x + nx * 0.55, o.z + nz * 0.55, 0.28, world, gy) &&
                clearAt(o.x + nx * 1.15, o.z + nz * 1.15, 0.28, world, gy)) {
              const [rx, rz] = resolveCircle(o.x + nx * 3.4 * dt, o.z + nz * 3.4 * dt, 0.3, world, gy);
              o.x = rx; o.z = rz;
              turnToward(o, Math.atan2(nx, nz), dt, 10);
              o.moving = true;
              break;
            }
          }
        } else {
          o.moving = false;
          turnToward(o, Math.atan2(ddx, ddz), dt, 12);
        }

        // arrest: Arjun is down (zero health) and an officer is right beside him
        if (player.downT > 0 && rd < 2.3) {
          o.arrestT += dt;
          if (o.arrestT >= 0.75) this.justCaught = true;
        } else {
          o.arrestT = 0;
        }
        if (rd < 2.1 && player.downT <= 0) {
          turnToward(o, Math.atan2(rdx, rdz), dt, 10);
        }

        // animation
        o.y += (world.groundHeight(o.x, o.z) - o.y) * Math.min(1, 12 * dt);
        o.phase += dt * (o.moving ? 9.0 : 2.0);
        const amp = o.moving ? 0.85 : 0.08;
        const s = Math.sin(o.phase);
        if (o.legs) { o.legs[0].rotation.x = s * amp; o.legs[1].rotation.x = -s * amp; }
        o.arms[0].rotation.x = -s * amp * 0.8;
        o.arms[1].rotation.x = s * amp * 0.8;
        if (rd < 2.1) {
          // arms out, trying to grab him
          o.arms[0].rotation.x = -0.9;
          o.arms[1].rotation.x = -1.45 - 0.15 * Math.sin(o.phase * 2);
        }
        o.arms[0].rotation.z = -0.06;
        o.arms[1].rotation.z = 0.06;
        o.model.position.set(o.x, o.y, o.z);
        o.model.rotation.y = o.rotY;
      }
    }
  }
}
