import * as THREE from '../vendor/three.module.min.js';
import { buildPerson } from './pedestrians.js';
import { signTexture } from './world.js';

const coarse = window.matchMedia('(pointer: coarse)').matches;
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });

const SPOT = { x: -3.0, z: 5.85 };  // counter centre outside Sharma General Store
const REACH = 2.0;
const PRICE = 120;

const SHOP_LOOK = {
  skin: '#9c6c4a', shirt: '#d8cfb8', lower: '#4a4a52', hair: '#1c1612',
  lowerType: 'pants', moustache: true, scale: 1.0,
};

export class AmmoCounter {
  constructor(scene, world, mission, showToast) {
    this.mission = mission;
    this.showToast = showToast;
    const G = 0.15;

    // wooden counter with a top slab
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.95, 0.5), lam('#6f5337'));
    body.position.set(SPOT.x, G + 0.475, SPOT.z); scene.add(body);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.06, 0.58), lam('#4d3a26'));
    top.position.set(SPOT.x, G + 0.98, SPOT.z); scene.add(top);

    // ammo boxes on the counter
    const boxes = [
      [-3.42, 0.12, -0.08, '#4a5a32'],
      [-3.16, -0.06, 0.02, '#7a3b2c'],
      [-3.44, -0.2, 0.1, '#7a3b2c'],
    ];
    for (const [bx, dx, dz, col] of boxes) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.16), lam(col));
      m.position.set(SPOT.x + (bx - SPOT.x), G + 1.07, SPOT.z + dz);
      m.position.x = bx;
      scene.add(m);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.03, 0.17), lam('#2f3327'));
      lid.position.set(bx, G + 1.145, SPOT.z + dz);
      scene.add(lid);
    }

    // counter price board facing the street
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(0.64, 0.26),
      new THREE.MeshBasicMaterial({ map: signTexture('गोलियाँ', 'AMMO · ₹120', '#3f4a32', '#f5e9c8') })
    );
    board.position.set(SPOT.x, G + 0.62, 5.585);
    board.rotation.y = Math.PI;
    scene.add(board);

    // shopkeeper behind the counter
    const keeper = buildPerson(SHOP_LOOK);
    keeper.group.position.set(SPOT.x, world.groundHeight(SPOT.x, 6.32), 6.32);
    keeper.group.rotation.y = Math.PI;
    scene.add(keeper.group);

    // counter is solid for Arjun, vehicles and bullets
    world.colliders.push({ x0: -3.85, y0: G, x1: -2.15, y1: G + 1.01, z0: 5.58, z1: 6.12 });
  }

  _near(player) {
    return Math.hypot(player.x - SPOT.x, player.z - SPOT.z) < REACH;
  }

  nearestAction(player) {
    if (!this._near(player)) return null;
    return { key: 'ammo', label: coarse ? 'AMMO' : 'E dabao · goliyan kharido (₹120)' };
  }

  interact(player) {
    if (!this._near(player)) return;
    let card;
    if (player.ammo >= player.magSize) {
      card = {
        sp: 'शर्मा स्टोर · SHARMA STORE',
        hi: 'तेरी मैगज़ीन तो भरी है — पहले आठ गोली चला आ।',
        en: 'Your magazine is already full — fire eight rounds first.',
      };
    } else if (this.mission.money < PRICE) {
      card = {
        sp: 'शर्मा स्टोर · SHARMA STORE',
        hi: 'पैसे कम हैं, अर्जुन — ₹120 लगेंगे।',
        en: 'Not enough cash, Arjun — it will be ₹120.',
      };
    } else {
      this.mission.money -= PRICE;
      this.mission.moneyVal.textContent = String(this.mission.money);
      player.ammo = player.magSize;
      card = {
        sp: 'शर्मा स्टोर · SHARMA STORE',
        hi: 'यह रही आठ गोलियाँ — ₹120. संभाल कर रखना।',
        en: 'Here are eight rounds — ₹120. Keep them safe.',
      };
    }
    if (this.mission.openCards) this.mission.openCards([card]);
  }
}
