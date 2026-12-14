import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// The things on the tutorial's bench. Heights are in the lab's own space, whose middle is at chest height; the bench
// top is at BENCH.

export const BENCH = -0.3;
export const BALL_R = 0.04;
export const BASKET_R = 0.2; // the basket's mouth
export const BASKET_H = 0.34;

const std = (color, rough = 0.45, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });

/** A wooden bench top with a darker edge and four legs down to the floor. */
export function makeBench() {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new RoundedBoxGeometry(0.8, 0.035, 0.42, 3, 0.012), std(0xb98a5c, 0.55));
  top.position.y = BENCH - 0.0175;
  const rim = new THREE.Mesh(new RoundedBoxGeometry(0.82, 0.02, 0.44, 3, 0.008), std(0x6d4a2f, 0.6));
  rim.position.y = BENCH - 0.035;
  g.add(rim, top);
  return g;
}

// the three shapes, each with a colour of its own (its pad has the same)
export const SHAPES = [
  { id: 'cube', color: 0xd1495b, geo: () => new RoundedBoxGeometry(0.07, 0.07, 0.07, 4, 0.01), half: 0.035 },
  { id: 'ball', color: 0x2e86ab, geo: () => new THREE.IcosahedronGeometry(0.042, 0), half: 0.036 },
  { id: 'ring', color: 0xe0a526, geo: () => new THREE.TorusGeometry(0.03, 0.014, 20, 40).rotateX(Math.PI / 2), half: 0.014 },
];

export function makeShape(spec) {
  const m = new THREE.Mesh(spec.geo(), std(spec.color, 0.3, 0.15));
  m.name = spec.id;
  return m;
}

/** A flat round pad on the bench: a soft disc with a bright ring. */
export function makePad(color) {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.055, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, depthWrite: false }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.004, 8, 48).rotateX(-Math.PI / 2), std(color, 0.4));
  disc.position.y = 0.002;
  ring.position.y = 0.003;
  g.add(disc, ring);
  return g;
}

export function makeThrowBall() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#f4f1e8';
  x.fillRect(0, 0, 256, 128);
  x.fillStyle = '#2f6fd6';
  for (let i = 0; i < 6; i++) x.fillRect(i * 43, 0, 18, 128);
  x.fillStyle = '#e24a33';
  x.fillRect(0, 56, 256, 16);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 32, 24), new THREE.MeshStandardMaterial({ map, roughness: 0.45 }));
}

/** An open wire basket that stands on the floor. */
export function makeBasket() {
  const g = new THREE.Group();
  const wire = std(0x4b5563, 0.35, 0.8);
  const hoop = (r, y, t) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 10, 48).rotateX(Math.PI / 2), wire);
    m.position.y = y;
    g.add(m);
  };
  hoop(BASKET_R, BASKET_H, 0.012);
  hoop(BASKET_R * 0.88, BASKET_H * 0.55, 0.005);
  hoop(BASKET_R * 0.76, 0.01, 0.008);
  const rod = new THREE.CylinderGeometry(0.004, 0.004, 1, 6);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const from = new THREE.Vector3(Math.cos(a) * BASKET_R * 0.76, 0.01, Math.sin(a) * BASKET_R * 0.76);
    const to = new THREE.Vector3(Math.cos(a) * BASKET_R, BASKET_H, Math.sin(a) * BASKET_R);
    const m = new THREE.Mesh(rod, wire);
    m.position.copy(from).add(to).multiplyScalar(0.5);
    m.scale.y = from.distanceTo(to);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    g.add(m);
  }
  const base = new THREE.Mesh(new THREE.CircleGeometry(BASKET_R * 0.76, 40).rotateX(-Math.PI / 2), std(0x374151, 0.6, 0.4));
  base.position.y = 0.008;
  g.add(base);
  return g;
}

/** A light to look for: a ball with a soft glow round it. */
export function makeBeacon() {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.07, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffc247 }));
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const r = x.createRadialGradient(64, 64, 8, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,0.9)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = r;
  x.fillRect(0, 0, 128, 128);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: 0xffc247, transparent: true, depthWrite: false }));
  glow.scale.setScalar(0.4);
  g.add(core, glow);
  g.userData.colour = (hex) => { core.material.color.set(hex); glow.material.color.set(hex); };
  return g;
}
