import * as THREE from '../vendor/three.module.min.js';

// Full day (morning -> afternoon -> dusk -> night) in about six minutes of play.
const CYCLE = 360;
const START_HOUR = 8;

// Keyframes by hour: sky/fog, hemi sky, hemi ground, hemi intensity,
// sun colour, sun intensity, night factor (0 = day, 1 = full night).
// Muted, overcast-leaning palette with enough intensity for ACES tone mapping.
const KEYS = [
  [0,    '#10182a', '#5c6d94', '#2b2624', 1.35, '#b8c6ff', 0.75, 1],
  [4.8,  '#10182a', '#5c6d94', '#2b2624', 1.35, '#b8c6ff', 0.75, 1],
  [6.3,  '#b08a6b', '#e6c3a6', '#786455', 2.05, '#ffae6e', 2.05, 0.25],
  [8.0,  '#a9b4b5', '#dfe7ee', '#837a6f', 2.70, '#fff0d8', 2.95, 0],
  [16.5, '#a9b4b5', '#dfe7ee', '#837a6f', 2.70, '#fff0d8', 2.95, 0],
  [18.2, '#c98a56', '#f2c095', '#6b5849', 2.10, '#ff9440', 2.25, 0.15],
  [19.3, '#343149', '#6d6784', '#2d2624', 1.40, '#cfa0b8', 0.90, 0.85],
  [20.3, '#10182a', '#5c6d94', '#2b2624', 1.35, '#b8c6ff', 0.75, 1],
  [24,   '#10182a', '#5c6d94', '#2b2624', 1.35, '#b8c6ff', 0.75, 1],
];

export class DayNight {
  // vehicleModels: [{ model: THREE.Group, halfLen: number }] — gets a headlight pool
  constructor(scene, world, hemi, sun, vehicleModels, clockEl) {
    this.scene = scene;
    this.world = world;
    this.hemi = hemi;
    this.sun = sun;
    this.clockEl = clockEl;
    this.hours = START_HOUR;
    this.night = 0;
    this.rain = 0;
    this.flash = 0;
    this.fogAmt = 0;
    this._lastClock = '';
    this.vehiclePools = [];
    this.fogNear = scene.fog.near;
    this.fogFar = scene.fog.far;

    this._overcastDay = new THREE.Color('#69727a');
    this._overcastNight = new THREE.Color('#1b232d');
    this._overcast = new THREE.Color();
    this._rainGrey = new THREE.Color('#98a2aa');
    this._rainSun = new THREE.Color('#c8d1d7');
    this._white = new THREE.Color('#ffffff');
    this._wetTint = new THREE.Color('#a3adb6');
    this._flashColor = new THREE.Color('#e8f0ff');
    this._haze = new THREE.Color('#b7bfc1');
    this._fogGrey = new THREE.Color('#b8c0c4');

    this._keys = KEYS.map((k) => ({
      h: k[0],
      sky: new THREE.Color(k[1]),
      hemiSky: new THREE.Color(k[2]),
      hemiGround: new THREE.Color(k[3]),
      hemiI: k[4],
      sunCol: new THREE.Color(k[5]),
      sunI: k[6],
      night: k[7],
    }));
    this._sky = new THREE.Color();
    this._hSky = new THREE.Color();
    this._hGround = new THREE.Color();
    this._sunCol = new THREE.Color();

    for (const v of vehicleModels) this._addHeadlight(v.model, v.halfLen);

    this.apply();
  }

  _addHeadlight(group, halfLen) {
    const mat = new THREE.MeshBasicMaterial({
      color: '#ffe3a0', transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 20), mat);
    m.rotation.x = Math.PI / 2;
    m.position.set(0, 0.06, halfLen + 2.3);
    m.scale.set(1.05, 2.1, 1);
    group.add(m);
    this.vehiclePools.push(mat);
  }

  setRain(r) {
    this.rain = Math.max(0, Math.min(1, r));
  }

  // lightning flash (0..1), set by the weather system during rain
  setFlash(v) {
    this.flash = Math.max(0, Math.min(1, v));
  }

  // morning fog spell intensity (0..1), set by the weather system
  setFog(v) {
    this.fogAmt = Math.max(0, Math.min(1, v));
  }

  update(dt) {
    this.hours = (this.hours + (dt * 24) / CYCLE) % 24;
    this.apply();
  }

  apply() {
    const h = this.hours;
    const ks = this._keys;
    let a = ks[ks.length - 2], b = ks[ks.length - 1];
    for (let i = 0; i < ks.length - 1; i++) {
      if (h >= ks[i].h && h <= ks[i + 1].h) { a = ks[i]; b = ks[i + 1]; break; }
    }
    let t = b.h > a.h ? (h - a.h) / (b.h - a.h) : 0;
    t = t * t * (3 - 2 * t); // smoothstep between keyframes

    this._sky.copy(a.sky).lerp(b.sky, t);
    this._hSky.copy(a.hemiSky).lerp(b.hemiSky, t);
    this._hGround.copy(a.hemiGround).lerp(b.hemiGround, t);
    this._sunCol.copy(a.sunCol).lerp(b.sunCol, t);
    this.night = a.night + (b.night - a.night) * t;

    // rain: overcast sky, cooler light, denser haze
    const r = this.rain;
    if (r > 0.001) {
      this._overcast.copy(this._overcastDay).lerp(this._overcastNight, this.night);
      this._sky.lerp(this._overcast, r * 0.8);
      this._hSky.lerp(this._rainGrey, r * 0.45);
      this._sunCol.lerp(this._rainSun, r * 0.5);
    }
    // lightning: brief bright flash across sky, fog and ambient light
    const fl = this.flash;
    if (fl > 0.001) {
      this._sky.lerp(this._flashColor, fl * 0.8);
      this._hSky.lerp(this._flashColor, fl * 0.6);
    }
    // morning fog: pale grey haze, soft light
    const fg = this.fogAmt;
    if (fg > 0.001) {
      this._sky.lerp(this._haze, fg * 0.78);
      this._hSky.lerp(this._fogGrey, fg * 0.55);
      this._sunCol.lerp(this._fogGrey, fg * 0.6);
    }

    this.scene.background.copy(this._sky);
    this.scene.fog.color.copy(this._sky);
    let fNear = this.fogNear - 7 * r;
    let fFar = this.fogFar - 18 * r;
    if (fg > 0.001) {
      fNear += (8 - fNear) * fg;
      fFar += (30 - fFar) * fg;
    }
    this.scene.fog.near = fNear;
    this.scene.fog.far = fFar;
    this.hemi.color.copy(this._hSky);
    this.hemi.groundColor.copy(this._hGround);
    this.hemi.intensity = (a.hemiI + (b.hemiI - a.hemiI) * t) * (1 - 0.28 * r) * (1 - 0.2 * fg) * (1 + 1.5 * fl);
    this.sun.color.copy(this._sunCol);
    this.sun.intensity = (a.sunI + (b.sunI - a.sunI) * t) * (1 - 0.55 * r) * (1 - 0.65 * fg) * (1 + 0.5 * fl);
    this.sun.position.set(18, 8 + 24 * (1 - this.night), 10);

    // wet road surfaces and fuller puddles
    if (this.world.wetMats) {
      for (const m of this.world.wetMats) m.color.copy(this._white).lerp(this._wetTint, r);
    }
    if (this.world.puddleMats) {
      for (const p of this.world.puddleMats) {
        const base = p.userData.baseOp || 0.35;
        p.opacity = Math.min(0.85, base * (1 + 0.85 * r));
      }
    }

    const n = this.night;
    // lamps, headlights and the chai stall glow a little stronger in rain or fog
    const extra = Math.max(r, fg);
    const lampsOn = Math.min(1, Math.max(n, extra * 0.4));
    const boost = 1 + 0.4 * extra;
    for (const l of this.world.lamps) {
      l.bulb.opacity = Math.min(1, lampsOn * boost);
      l.pool.opacity = Math.min(0.9, lampsOn * 0.5 * boost);
    }
    if (this.world.chaiLights) {
      this.world.chaiLights.bulb.opacity = Math.min(1, lampsOn * boost);
      this.world.chaiLights.pool.opacity = Math.min(0.9, lampsOn * 0.45 * boost);
    }
    for (const mat of this.vehiclePools) mat.opacity = Math.min(0.85, lampsOn * 0.55 * boost);

    // clock chip (24h HH:MM)
    const totalMin = Math.floor(this.hours * 60);
    const txt = `${String(Math.floor(totalMin / 60) % 24).padStart(2, '0')}:${String(totalMin % 60).padStart(2, '0')}`;
    if (txt !== this._lastClock) {
      this._lastClock = txt;
      if (this.clockEl) this.clockEl.textContent = txt;
    }
  }
}
