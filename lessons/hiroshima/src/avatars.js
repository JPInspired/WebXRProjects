import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// The others in a class session, drawn in the city as plain coloured figures that stand where they stand and turn as they turn.
// The figure is Kenney's "Blocky Characters" (CC0: see CREDITS.md), 72 triangles, jointed, with idle and walk movements; the picture file
// is taken out (tools/hiroshima/make-figure.cjs) and each person is one colour, the one the class list shows beside their name.
// The teacher is taller, white, and wears a gold ring above the head, so a student can always find them.

const STUDENT_HEIGHT = 1.55;
const TEACHER_HEIGHT = 1.8;
const TEACHER_COLOUR = 0xf4f1ea;
const RING_GOLD = 0xffc94d;
const SNAP = 30; // metres: further than this in one step is a jump (a teleport), not a walk

export class Avatars {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'classmates';
    scene.add(this.group);
    this.figures = new Map();
    this.ready = new GLTFLoader().loadAsync(new URL('../models/figure.glb', import.meta.url).toString()).then((gltf) => {
      this.source = gltf.scene;
      this.clips = new Map(gltf.animations.map((c) => [c.name, c]));
      const box = new THREE.Box3().setFromObject(gltf.scene);
      this.height = box.max.y - box.min.y;
      this.foot = box.min.y;
    });
    this.ring = new THREE.TorusGeometry(0.27, 0.045, 8, 24);
    this.ring.rotateX(Math.PI / 2);
    this.visor = new THREE.BoxGeometry(5.6, 1.5, 0.5); // (in the head's own units: the head is 8 wide) a dark band across the front, so you can see which way they face
    this.visorMaterial = new THREE.MeshBasicMaterial({ color: 0x1d222b });
  }

  /** One figure for one person: colour, size and the ring come from who they are. */
  make(peer) {
    const body = new THREE.MeshLambertMaterial({ color: peer.host ? TEACHER_COLOUR : peer.color });
    const head = new THREE.MeshLambertMaterial({ color: new THREE.Color(peer.host ? TEACHER_COLOUR : peer.color).lerp(new THREE.Color(0xffffff), 0.4) });
    const model = this.source.clone(true);
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.name.toLowerCase().includes('head') || o.parent?.name === 'head' ? head : body;
      o.castShadow = true;
    });
    const front = new THREE.Mesh(this.visor, this.visorMaterial);
    front.position.set(0, 4.6, 4.1); // (the figure faces +z)
    model.getObjectByName('head').add(front);
    const height = peer.host ? TEACHER_HEIGHT : STUDENT_HEIGHT;
    const scale = height / this.height;
    model.scale.setScalar(scale);
    model.position.y = -this.foot * scale;
    const root = new THREE.Group();
    root.add(model);
    const f = { root, model, body, head, host: !!peer.host, color: peer.color, height, speed: 0, yaw: 0, fresh: true };
    if (f.host) {
      f.ring = new THREE.Mesh(this.ring, new THREE.MeshBasicMaterial({ color: RING_GOLD, fog: false }));
      f.ring.position.y = height + 0.3;
      root.add(f.ring);
    }
    f.mixer = new THREE.AnimationMixer(model);
    f.idle = f.mixer.clipAction(this.clips.get('idle'));
    f.walk = f.mixer.clipAction(this.clips.get('walk'));
    f.idle.play();
    f.walk.play();
    f.walk.setEffectiveWeight(0);
    this.group.add(root);
    return f;
  }

  /** The name above a head: white on a dark pill, always facing the viewer. */
  label(f, name) {
    f.name = name;
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 96;
    const g = c.getContext('2d');
    g.font = '600 52px system-ui, sans-serif';
    const text = name.length > 18 ? name.slice(0, 17) + '…' : name;
    const w = Math.min(496, g.measureText(text).width + 48);
    g.fillStyle = 'rgba(16, 20, 32, 0.78)';
    g.beginPath();
    g.roundRect((512 - w) / 2, 8, w, 80, 40);
    g.fill();
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 256, 50);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    if (!f.sprite) {
      f.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false, transparent: true }));
      f.sprite.scale.set(1.3, 1.3 * 96 / 512, 1);
      f.sprite.position.y = f.height + (f.host ? 0.62 : 0.3);
      f.root.add(f.sprite);
    } else {
      f.sprite.material.map.dispose();
      f.sprite.material.map = t;
    }
  }

  drop(id) {
    const f = this.figures.get(id);
    if (!f) return;
    this.group.remove(f.root);
    f.body.dispose();
    f.head.dispose();
    f.ring?.material.dispose();
    f.sprite?.material.map.dispose();
    f.sprite?.material.dispose();
    this.figures.delete(id);
  }

  /** Every frame: peers is the class (presence.peers); show is false while the blast runs (nobody is drawn in it). */
  update(dt, peers, show) {
    if (!this.source) return;
    for (const id of [...this.figures.keys()]) if (!peers?.has(id)) this.drop(id);
    for (const [id, p] of peers ?? []) {
      const w = p.pose?.w;
      let f = this.figures.get(id);
      if (f && (f.host !== !!p.host || f.color !== p.color)) {
        this.drop(id); // (the teacher was only decided after they joined: draw them again as the teacher)
        f = null;
      }
      if (!w || p.away || !show) {
        if (f) f.root.visible = false;
        continue;
      }
      f ??= this.make(p);
      if (!this.figures.has(id)) this.figures.set(id, f);
      const [x, y, z, yaw] = w;
      if (f.fresh || Math.hypot(x - f.root.position.x, z - f.root.position.z) > SNAP) {
        f.root.position.set(x, y, z);
        f.yaw = yaw;
        f.fresh = false;
      }
      f.root.visible = true;
      if (f.name !== p.name) this.label(f, p.name);
      const k = 1 - Math.exp(-12 * dt);
      const before = f.root.position.clone();
      f.root.position.x += (x - f.root.position.x) * k;
      f.root.position.y += (y - f.root.position.y) * k;
      f.root.position.z += (z - f.root.position.z) * k;
      const moved = Math.hypot(f.root.position.x - before.x, f.root.position.z - before.z) / Math.max(dt, 1e-3);
      f.speed += (moved - f.speed) * (1 - Math.exp(-6 * dt));
      let turn = yaw - f.yaw;
      turn -= Math.PI * 2 * Math.round(turn / (Math.PI * 2));
      f.yaw += turn * k;
      f.root.rotation.y = f.yaw;
      const walking = Math.min(1, Math.max(0, (f.speed - 0.2) / 0.5));
      f.walk.setEffectiveWeight(walking);
      f.idle.setEffectiveWeight(1 - walking);
      f.walk.timeScale = Math.min(2, Math.max(0.6, f.speed / 1.4));
      f.mixer.update(dt);
      if (f.ring) f.ring.rotation.y += dt * 1.5;
    }
  }
}
