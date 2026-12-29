import * as THREE from '../vendor/three.module.min.js';

let _blobTex = null;

// Soft radial alpha disc (white so the material colour can tint it).
function blobTexture() {
  if (_blobTex) return _blobTex;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 3, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  _blobTex = new THREE.CanvasTexture(c);
  return _blobTex;
}

// Cheap contact shadow / damp patch: flat soft ellipse, no lighting cost.
export function makeBlobShadow(radius, opacity = 0.5, color = '#000000') {
  const mat = new THREE.MeshBasicMaterial({
    map: blobTexture(), color, transparent: true, opacity,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const m = new THREE.Mesh(new THREE.CircleGeometry(radius, 16), mat);
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 1;
  return m;
}
