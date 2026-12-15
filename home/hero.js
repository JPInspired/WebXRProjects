import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { framed, sizeFrame } from '../lessons/art-gallery/src/model/Props.js';
import { gpuMesh } from '../lessons/pc-builder/src/model/parts3d.js';
import { Station, LIGHT } from '../lessons/solar-system/src/model/Bodies.js';
import { BY_ID } from '../lessons/solar-system/src/data/bodies.js';
import { Cell } from '../lessons/cell-explorer/src/model/Cell.js';

// The opening of the lessons page: one 3D object turning slowly in the hero, changing to the next every few seconds.
// The pool: the Heart Lab's real heart (beating), a real skull (the Visible Human), an atom (electrons orbiting), the Bounce
// Lab's basketball, a beaker whose indicator changes colour (bubbles rising), the Art Gallery's Starry Night in its gilt frame
// the PC Builder's graphics card (its fans turning), the Solar System's Saturn (turning, with its rings), the Cell Explorer's animal
// cell, the Reef Dive's green sea turtle, ripples crossing a tank (Waves Lab), a swinging pendulum (Pendulum Lab) and a ball on a
// string (Circular Motion). The heart always comes first (the still picture shown while this loads is the heart); the others are
// shuffled on every visit. Two arrows under the object step to the one before or after. Visitors who prefer reduced motion get
// still objects that do not change by themselves (the arrows still work).
// Only the object on show is built when it is about to be needed, and nothing is drawn while the hero is off screen.

const HOLD = 12; // seconds on each object
const OUT = 0.4; // seconds to shrink away
const IN = 0.6; // seconds to grow in
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const stage = document.getElementById('stage');
const still = document.getElementById('stage-fallback');
const caption = document.getElementById('stage-caption');
const prevButton = document.getElementById('stage-prev');
const nextButton = document.getElementById('stage-next');

// ───────────── the objects ─────────────

const physical = (o) => new THREE.MeshPhysicalMaterial(o);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/** Centre a group on the origin and scale it so that its bounding box diagonal is 1. */
function fit(group) {
  const box = new THREE.Box3().setFromObject(group);
  const holder = new THREE.Group();
  group.position.sub(box.getCenter(new THREE.Vector3()));
  holder.add(group);
  holder.scale.setScalar(1 / box.getSize(new THREE.Vector3()).length());
  return holder;
}

async function buildHeart() {
  const gltf = await loader.loadAsync('lessons/heart-lab/models/heart.glb');
  const COLORS = {
    rightAtrium: 0x8c3038, leftAtrium: 0x8c3038, rightVentricle: 0x9c3434, leftVentricle: 0x9c3434, septum: 0x973032,
    pulmonaryValve: 0xf0e2c8, tricuspid: 0xf0e2c8, mitral: 0xf0e2c8, aorta: 0xd9a291, pulmonaryArtery: 0xcf9c92,
    venaCava: 0x6a4c8e, pulmonaryVeins: 0xa45064, coronaryArteries: 0xd0322c, cardiacVeins: 0x5c3c86, chordae: 0x9a3638,
  };
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const name = o.name || o.parent?.name;
    o.material = physical({ color: COLORS[name] ?? 0x9c3434, vertexColors: !!o.geometry.getAttribute('color'), roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 0.4, sheenColor: 0xffb0a0 });
    if (o.geometry.getAttribute('_fat')) {
      // the epicardial fat along the grooves (as in the Heart Lab)
      o.material.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float _fat; varying float vFat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFat = _fat;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFat;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.6, 0.28), smoothstep(0.12, 0.7, vFat) * 0.85);');
      };
    }
  });
  const group = fit(gltf.scene);
  const size = group.scale.x; // (fit() scaled it to the hero's size: the beat is a ratio on that)
  return {
    group,
    // lub-dub, about 70 beats a minute
    tick(t) {
      const ph = (t % 0.86) / 0.86;
      const beat = reduced ? 0 : Math.exp(-(((ph - 0.06) / 0.05) ** 2)) + 0.55 * Math.exp(-(((ph - 0.34) / 0.06) ** 2));
      group.scale.setScalar(size * (1 + 0.03 * beat));
    },
  };
}

/** The skull: the Visible Human skull from NIH 3D (bones and teeth; see home/CREDITS.md and tools/skull/convert-skull.mjs). */
async function buildSkull() {
  const gltf = await loader.loadAsync('home/skull.glb');
  const bone = physical({ color: 0xe6dcc6, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.35, sheen: 0.3, sheenColor: 0xfff2d8 });
  const teeth = physical({ color: 0xf6f1e6, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  gltf.scene.traverse((o) => { if (o.isMesh) o.material = o.name === 'teeth' ? teeth : bone; });
  return { group: fit(gltf.scene) };
}

/** An atom: a nucleus of protons and neutrons, three tilted shells, electrons orbiting. */
/** Keep an object's front towards you, swaying a little instead of turning all the way round (the turn would show its back for half of the 12 seconds). */
const facing = (group, t, sway) => { group.rotation.y = -group.parent.rotation.y + (reduced ? 0 : Math.sin(t * 0.5) * sway); };

/** The Art Gallery's Starry Night, in the gallery's own gilt frame (the picture is public domain, see home/CREDITS.md). */
async function buildPainting() {
  const texture = await new THREE.TextureLoader().loadAsync('lessons/art-gallery/paintings/starry.webp');
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const f = framed();
  sizeFrame(f, 0.921, 0.737); // the real painting: 92.1 by 73.7 cm
  f.canvas.material.map = texture;
  const group = fit(f.g);
  return {
    group,
    tick(t) {
      facing(group, t, 0.5);
      if (!reduced) group.rotation.x = Math.sin(t * 0.7) * 0.05; // and nods a little
    },
  };
}

/** The PC Builder's high-end graphics card, fan side towards you, the fans turning. */
function buildGpu() {
  const card = gpuMesh('gpu-high');
  card.rotation.x = -Math.PI / 2; // the card hangs fans-down in the PC: turn it to show them
  const holder = new THREE.Group();
  holder.add(card);
  const blades = [];
  card.traverse((o) => {
    if (o.userData.spin === 'z') blades.push(o);
    if (o.isMesh) {
      o.material = o.material.clone(); // (the card's materials are shared with the PC Builder's: reflections for the metal only here)
      o.material.envMap = envMap;
      o.material.envMapIntensity = 0.9;
    }
  });
  const group = fit(holder);
  group.scale.multiplyScalar(0.8); // (a long object: smaller, so it stays inside the stage as it sways)
  group.rotation.x = 0.35; // tipped to show the top edge and its power sockets
  return {
    group,
    tick(t) {
      facing(group, t, 0.8);
      if (!reduced) blades.forEach((b, i) => { b.rotation.z = -t * (9 + i * 0.4); });
    },
  };
}

/** The Solar System's Saturn: the lesson's own planet and rings, seen a little from above and lit from the front like the rest. */
async function buildSaturn() {
  LIGHT.value.copy(key.position).normalize(); // (the glow round the planet's edge faces the same light)
  const saturn = new Station(BY_ID.saturn);
  await saturn.init();
  const group = new THREE.Group();
  group.add(saturn.group);
  saturn.group.scale.setScalar(0.15); // (the rings reach 2.3 times the planet’s radius: about the size of the other objects)
  return { group, tick: (t, dt) => { if (!reduced) saturn.tick(t, dt); } };
}

function buildAtom() {
  const atom = new THREE.Group();
  const nucleus = new THREE.Group();
  const proton = physical({ color: 0xff5a4a, roughness: 0.3, clearcoat: 0.8, emissive: 0x4a0e08 });
  const neutron = physical({ color: 0xa9c0ff, roughness: 0.3, clearcoat: 0.8, emissive: 0x101a40 });
  const NUCLEONS = 12;
  for (let i = 0; i < NUCLEONS; i++) {
    // Fibonacci points on a small sphere, a little jittered, so the nucleus is a tight cluster
    const y = 1 - (i / (NUCLEONS - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963;
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.036, 24, 16), i % 2 ? neutron : proton);
    const k = 0.05 * (0.7 + 0.3 * ((i * 7) % 5) / 4);
    s.position.set(Math.cos(a) * r * k, y * k, Math.sin(a) * r * k);
    nucleus.add(s);
  }
  atom.add(nucleus);
  const shells = [
    { r: 0.22, n: 2, tilt: [0.0, 0.0], speed: 2.6 },
    { r: 0.36, n: 4, tilt: [1.05, 0.4], speed: 1.8 },
    { r: 0.5, n: 4, tilt: [-0.9, 1.1], speed: 1.25 },
  ];
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x9fd2ff, transparent: true, opacity: 0.5, toneMapped: false });
  const electronMat = new THREE.MeshBasicMaterial({ color: 0x8fe8ff, toneMapped: false });
  const haloMat = new THREE.MeshBasicMaterial({ color: 0x4fb8ff, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const electrons = [];
  for (const sh of shells) {
    const plane = new THREE.Group();
    plane.rotation.set(sh.tilt[0], 0, sh.tilt[1]);
    plane.add(new THREE.Mesh(new THREE.TorusGeometry(sh.r, 0.0035, 8, 96).rotateX(Math.PI / 2), ringMat));
    for (let i = 0; i < sh.n; i++) {
      const e = new THREE.Group();
      e.add(new THREE.Mesh(new THREE.SphereGeometry(0.024, 20, 14), electronMat), new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), haloMat));
      plane.add(e);
      electrons.push({ e, r: sh.r, speed: sh.speed, phase: (i / sh.n) * Math.PI * 2 });
    }
    atom.add(plane);
  }
  const place = (t) => { for (const el of electrons) el.e.position.set(Math.cos(el.phase + t * el.speed) * el.r, 0, Math.sin(el.phase + t * el.speed) * el.r); };
  place(0.6);
  const group = fit(atom);
  group.scale.multiplyScalar(1.55); // (an atom is mostly empty space: it can fill the hero more than a solid object)
  return { group, tick: (t) => { if (!reduced) place(t + 0.6); } };
}

/** The Bounce Lab's ball: orange, pebbled, with black seams. */
function buildBasketball() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#d9692a';
  g.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    const v = rnd();
    g.fillStyle = v > 0.5 ? `rgba(255,190,120,${0.1 + 0.2 * rnd()})` : `rgba(90,30,0,${0.18 + 0.3 * rnd()})`;
    g.beginPath();
    g.arc(rnd() * 256, rnd() * 256, 1.2 + rnd() * 1.6, 0, Math.PI * 2);
    g.fill();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(10, 5);
  map.anisotropy = 4;
  const bump = new THREE.CanvasTexture(c);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(10, 5);
  const R = 0.5;
  const ball = new THREE.Group();
  ball.add(new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), physical({ map, bumpMap: bump, bumpScale: 2.2, roughness: 0.72, clearcoat: 0.12 })));
  const seam = new THREE.MeshStandardMaterial({ color: 0x151210, roughness: 0.6 });
  const ring = (radius, offset, axis) => {
    const pts = [];
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      const c = Math.cos(a) * radius;
      const s = Math.sin(a) * radius;
      if (axis === 'y') pts.push(new THREE.Vector3(c, 0, s)); // the equator
      else if (axis === 'z') pts.push(new THREE.Vector3(c, s, 0)); // the circle through the poles, facing you
      else pts.push(new THREE.Vector3(offset, s, c)); // a smaller circle across the ball, to either side
    }
    return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 192, 0.0065, 8, true), seam);
  };
  ball.add(ring(R, 0, 'y'), ring(R, 0, 'z'));
  const side = Math.sqrt(R * R - 0.3 * 0.3);
  ball.add(ring(side, 0.3, 'x'), ring(side, -0.3, 'x'));
  const group = fit(ball);
  return {
    group,
    tick(t) {
      if (reduced) return;
      ball.rotation.x = t * 0.9; // tumbling as well as turning
      group.position.y = Math.sin(t * 2.2) * 0.025; // and floating a little
    },
  };
}

/** A beaker of indicator: the liquid changes colour slowly, bubbles rise. */
function buildBeaker(envMap) {
  const glassMat = physical({ color: 0xdff4ff, transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMap, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false });
  const profile = [[0, 0], [0.16, 0], [0.2, 0.04], [0.2, 0.5], [0.212, 0.512], [0.2, 0.524], [0.188, 0.512], [0.188, 0.07], [0.15, 0.03], [0, 0.03]].map(([x, y]) => new THREE.Vector2(x, y));
  const glass = new THREE.Mesh(new THREE.LatheGeometry(profile, 72), glassMat);
  glass.renderOrder = 3;
  const liquidMat = physical({ color: 0xe8458f, transparent: true, opacity: 0.8, roughness: 0.18, clearcoat: 0.6, envMap, envMapIntensity: 0.7, depthWrite: false });
  const surfaceMat = physical({ color: 0xff8fc0, transparent: true, opacity: 0.9, roughness: 0.1, envMap, envMapIntensity: 1 });
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.184, 0.3, 64), [liquidMat, surfaceMat, liquidMat]);
  liquid.position.y = 0.035 + 0.15;
  liquid.renderOrder = 1;
  const bubbleMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 0.05, envMap, envMapIntensity: 1.4, depthWrite: false });
  const N = 34;
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), bubbleMat, N);
  bubbles.renderOrder = 2;
  bubbles.frustumCulled = false;
  const seeds = Array.from({ length: N }, (_, i) => ({ a: (i * 2.399963) % (Math.PI * 2), r: 0.02 + 0.13 * ((i * 0.618) % 1), speed: 0.12 + 0.1 * ((i * 0.37) % 1), phase: (i * 0.173) % 1, size: 0.006 + 0.008 * ((i * 0.53) % 1) }));
  const beaker = new THREE.Group();
  beaker.add(liquid, bubbles, glass);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();
  const update = (t) => {
    const hue = 0.5 + 0.45 * (0.5 + 0.5 * Math.sin(t * 0.22)); // from teal, through blue and violet, to pink
    liquidMat.color.setHSL(hue, 0.7, 0.52);
    surfaceMat.color.setHSL(hue, 0.65, 0.68);
    seeds.forEach((s, i) => {
      const u = (s.phase + t * s.speed) % 1;
      const y = 0.06 + u * 0.27;
      const k = Math.min(1, (1 - u) * 6) * s.size;
      m.compose(at.set(Math.cos(s.a + u * 3) * s.r, y, Math.sin(s.a + u * 3) * s.r), q, size.set(k, k, k));
      bubbles.setMatrixAt(i, m);
    });
    bubbles.instanceMatrix.needsUpdate = true;
  };
  update(0.5);
  const group = fit(beaker);
  group.scale.multiplyScalar(0.75); // (a quarter smaller: it was too big for the stage)
  return { group, tick: (t) => { if (!reduced) update(t + 0.5); } };
}

/** The Cell Explorer's animal cell, cut open at the front so that the parts inside show (the lesson's own model). */
function buildCell() {
  const cell = new Cell('animal');
  const group = fit(cell.group);
  group.scale.multiplyScalar(1.2);
  return { group, tick(t, dt) { facing(group, t, 0.5); if (!reduced) cell.update(dt); } };
}

/** The Reef Dive's green sea turtle (the lesson's model; see home/CREDITS.md), gliding with its flippers held out. */
async function buildTurtle() {
  const gltf = await loader.loadAsync('lessons/reef-dive/models/turtle.glb');
  const group = fit(gltf.scene);
  group.scale.multiplyScalar(1.15);
  return {
    group,
    tick(t) {
      facing(group, t, 0.6);
      if (!reduced) { group.rotation.z = Math.sin(t * 0.9) * 0.08; group.position.y = Math.sin(t * 1.3) * 0.02; }
    },
  };
}

/** The Waves Lab's ripple tank: two dippers sending circular ripples across a round tank of water. */
function buildRipples() {
  const tank = new THREE.Group();
  const RINGS = 56;
  const SEG = 112;
  const R = 0.5;
  // a round sheet of water made of rings (so that the edge is a true circle and every ring can ripple)
  const geo = new THREE.BufferGeometry();
  const rest = new Float32Array((RINGS * SEG + 1) * 3);
  const index = [];
  for (let r = 1; r <= RINGS; r++) {
    for (let k = 0; k < SEG; k++) {
      const a = (k / SEG) * Math.PI * 2;
      const i = 1 + (r - 1) * SEG + k;
      rest[i * 3] = Math.cos(a) * (r / RINGS) * R;
      rest[i * 3 + 2] = Math.sin(a) * (r / RINGS) * R;
      const next = 1 + (r - 1) * SEG + ((k + 1) % SEG);
      if (r === 1) index.push(0, next, i);
      else {
        const inner = 1 + (r - 2) * SEG + k;
        const innerNext = 1 + (r - 2) * SEG + ((k + 1) % SEG);
        index.push(inner, innerNext, i, innerNext, next, i);
      }
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(rest.slice(), 3));
  geo.setIndex(index);
  const pos = geo.getAttribute('position');
  const water = new THREE.Mesh(geo, physical({ color: 0x3aa0d8, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMap, envMapIntensity: 1.5, transparent: true, opacity: 0.92 }));
  // the round dish: a glass wall and a thick base
  const dish = new THREE.Mesh(new THREE.LatheGeometry([[0, -0.07], [R + 0.03, -0.07], [R + 0.03, 0.07], [R + 0.012, 0.07], [R + 0.012, -0.05], [0, -0.05]].map(([x, y]) => new THREE.Vector2(x, y)), 96), physical({ color: 0xdff4ff, roughness: 0.05, clearcoat: 1, envMap, envMapIntensity: 1.4, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
  const sources = [new THREE.Vector2(-0.2, 0.1), new THREE.Vector2(0.2, 0.1)];
  const dippers = sources.map((s) => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.018, 16, 12), physical({ color: 0xd9402a, roughness: 0.3, clearcoat: 0.6 }));
    d.position.set(s.x, 0.02, s.y);
    return d;
  });
  tank.add(water, dish, ...dippers);
  const update = (t) => {
    for (let i = 0; i < pos.count; i++) {
      const x = rest[i * 3];
      const z = rest[i * 3 + 2];
      let y = 0;
      for (const s of sources) {
        const d = Math.hypot(x - s.x, z - s.y);
        y += Math.sin(d * 52 - t * 4.2) * 0.011 / (1 + d * 3.2);
      }
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
    water.geometry.computeVertexNormals();
    dippers.forEach((d, i) => { d.position.y = 0.02 + Math.sin(t * 4.2 + i * 0.3) * 0.006; });
  };
  update(1.2);
  const group = fit(tank);
  group.scale.multiplyScalar(1.1);
  group.rotation.x = 0.55; // tipped towards you so that the ripples show
  return { group, tick(t) { facing(group, t, 0.5); if (!reduced) update(t + 1.2); } };
}

/** The Pendulum Lab's pendulum: a steel bob on a string from a stand, swinging past a protractor. */
function buildPendulum() {
  const metal = physical({ color: 0xb9c0cc, metalness: 0.85, roughness: 0.3, envMap, envMapIntensity: 1.1 });
  const stand = new THREE.Group();
  const post = (x) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 20), metal); p.position.set(x, 0.45, 0); return p; };
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.56, 20).rotateZ(Math.PI / 2), metal);
  beam.position.set(0, 0.9, 0);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.02, 0.18), physical({ color: 0x2b3a67, roughness: 0.5 }));
  foot.position.y = -0.01;
  stand.add(post(-0.28), post(0.28), beam, foot);
  // the protractor behind the swing
  const proto = new THREE.Mesh(new THREE.CircleGeometry(0.42, 64, Math.PI, Math.PI), physical({ color: 0xf2c84b, roughness: 0.4, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  proto.position.set(0, 0.9, -0.03);
  proto.rotation.z = 0;
  stand.add(proto);
  const arm = new THREE.Group(); // swings about the beam
  arm.position.set(0, 0.9, 0);
  const L = 0.72;
  arm.add(new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, L, 8).translate(0, -L / 2, 0), physical({ color: 0x222222, roughness: 0.6 })));
  const bob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 40, 28), physical({ color: 0xc9ced8, metalness: 0.9, roughness: 0.18, envMap, envMapIntensity: 1.4 }));
  bob.position.y = -L - 0.045;
  arm.add(bob);
  stand.add(arm);
  const swing = (t) => { arm.rotation.z = 0.7 * Math.cos(t * 2.1); };
  swing(0.4);
  const group = fit(stand);
  group.scale.multiplyScalar(0.92);
  return { group, tick(t) { facing(group, t, 0.55); if (!reduced) swing(t + 0.4); } };
}

/** The Circular Motion Lab's kit: a ball whirled on a string round a tube, a weight hanging below to give the pull. */
function buildCircular() {
  const kit = new THREE.Group();
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 32), physical({ color: 0x2b6fd6, roughness: 0.35, clearcoat: 0.6 }));
  tube.position.y = 0.3;
  const clip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.025, 28), physical({ color: 0xd9402a, roughness: 0.4 }));
  clip.position.y = 0.0;
  const weight = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.07, 32), physical({ color: 0xd4a83a, metalness: 0.8, roughness: 0.28, envMap, envMapIntensity: 1 }));
  weight.position.y = -0.18;
  const hang = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.2, 6), physical({ color: 0x222222 }));
  hang.position.y = -0.07;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 36, 24), physical({ color: 0xd9402a, roughness: 0.3, clearcoat: 0.7 }));
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 1, 6).translate(0, 0.5, 0), physical({ color: 0x222222 }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.0018, 8, 128).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8a96b0, transparent: true, opacity: 0.45 }));
  ring.position.y = 0.62;
  kit.add(tube, clip, hang, weight, ball, string, ring);
  const place = (t) => {
    const a = t * 3.2;
    const R = 0.34;
    ball.position.set(Math.cos(a) * R, 0.62, Math.sin(a) * R);
    const top = new THREE.Vector3(0, 0.62, 0);
    const dir = ball.position.clone().sub(top);
    string.position.copy(top);
    string.scale.set(1, dir.length(), 1);
    string.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  };
  place(0.5);
  const group = fit(kit);
  group.scale.multiplyScalar(1.1);
  group.rotation.x = 0.3; // tipped towards you, so that the ball's circle opens out
  return { group, tick(t) { facing(group, t, 0.5); if (!reduced) place(t + 0.5); } };
}

// ───────────── the scene ─────────────

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.localClippingEnabled = true; // (the cut-away animal cell)
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
scene.add(new THREE.HemisphereLight(0xfff4ec, 0x3a2a3a, 1.6));
const key = new THREE.DirectionalLight(0xffffff, 2.6);
key.position.set(2, 3, 4);
const rim = new THREE.DirectionalLight(0x9fb6ff, 2.2);
rim.position.set(-3, 1, -2);
scene.add(key, rim);
camera.position.set(0, 0.08, 1.75);
camera.lookAt(0, 0, 0);
const pivot = new THREE.Group();
scene.add(pivot);

const pmrem = new THREE.PMREMGenerator(renderer);
const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; // (reflections for the glass beaker only)

const POOL = [
  { thing: 'heart', name: 'Heart Lab', note: 'real anatomy from BodyParts3D', build: buildHeart },
  { thing: 'skull', name: 'Identifying Organs', note: 'a real skull, from the Visible Human scan', build: buildSkull },
  { thing: 'atom', name: 'Atom Scale Lab', note: 'electrons in their shells', build: buildAtom },
  { thing: 'basketball', name: 'Bounce Lab', note: 'energy in a bouncing ball', build: buildBasketball },
  { thing: 'beaker', name: 'Acid Lab', note: 'acids, bases and indicators', build: () => buildBeaker(envMap) },
  { thing: 'painting', name: 'Art Gallery', note: 'The Starry Night, Vincent van Gogh (1889)', build: buildPainting },
  { thing: 'graphics card', name: 'PC Builder', note: 'a graphics card, its fans turning', build: buildGpu },
  { thing: 'Saturn', name: 'Solar System', note: 'Saturn and its rings, one of thirteen worlds to explore', build: buildSaturn },
  { thing: 'animal cell', name: 'Cell Explorer', note: 'an animal cell, cut open to show its parts', build: buildCell },
  { thing: 'sea turtle', name: 'Reef Dive', note: 'a green sea turtle, at home on the reef', build: buildTurtle },
  { thing: 'ripples', name: 'Waves Lab', note: 'ripples from two sources crossing a tank', build: buildRipples },
  { thing: 'pendulum', name: 'Pendulum Lab', note: 'a steel bob swinging past a protractor', build: buildPendulum },
  { thing: 'ball on a string', name: 'Circular Motion', note: 'a ball whirled on a string, with a weight to pull it', build: buildCircular },
];
// the heart first (its still picture is already on show), the rest in a new order each visit
const order = [POOL[0], ...POOL.slice(1).sort(() => Math.random() - 0.5)];
const made = new Map(); // object → its (promised) build

const ensure = (o) => {
  if (!made.has(o)) made.set(o, Promise.resolve().then(() => o.build()));
  return made.get(o);
};

prevButton.addEventListener('click', () => go((current - 1 + order.length) % order.length));
nextButton.addEventListener('click', () => go((current + 1) % order.length));

let current = -1; // index in `order` of the object on show
let active = null; // its { group, tick }
let trans = null; // { phase: 'out' | 'in', t, target, next }
let hold = 0;

function show(i, item) {
  if (active) pivot.remove(active.group);
  active = item;
  pivot.add(active.group);
  current = i;
  caption.replaceChildren(Object.assign(document.createElement('b'), { textContent: order[i].name }), ` · ${order[i].note}`);
  hold = 0;
  ensure(order[(i + 1) % order.length]).catch(() => {}); // (the next object is made while this one is on show)
}

async function go(i) {
  if (trans || i === current) return;
  trans = { phase: 'wait' };
  try {
    const next = await ensure(order[i]);
    trans = { phase: 'out', t: 0, target: i, next };
  } catch (e) {
    console.warn(`3D ${order[i].thing} not shown:`, e.message);
    trans = null;
    hold = 0;
  }
}

const ease = (k) => k * k * (3 - 2 * k);
const back = (k) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; // grows a little past its size, then settles

function advance(dt) {
  if (trans?.phase === 'out') {
    trans.t += dt;
    const k = Math.min(1, trans.t / OUT);
    pivot.scale.setScalar(Math.max(0.001, 1 - ease(k)));
    if (k >= 1) {
      show(trans.target, trans.next);
      trans = { phase: 'in', t: 0 };
    }
  } else if (trans?.phase === 'in') {
    trans.t += dt;
    const k = Math.min(1, trans.t / IN);
    pivot.scale.setScalar(Math.max(0.001, back(k)));
    if (k >= 1) {
      pivot.scale.setScalar(1);
      trans = null;
    }
  } else if (!trans && !reduced) {
    hold += dt;
    if (hold >= HOLD) go((current + 1) % order.length);
  }
}

const resize = () => {
  const r = stage.getBoundingClientRect();
  renderer.setSize(r.width, r.height, false);
  camera.aspect = r.width / r.height;
  camera.updateProjectionMatrix();
};

try {
  const first = await ensure(order[0]);
  stage.appendChild(renderer.domElement);
  resize();
  addEventListener('resize', resize);
  show(0, first);
  // follow the pointer a little
  let tx = 0;
  let ty = 0;
  addEventListener('pointermove', (e) => {
    tx = (e.clientX / innerWidth - 0.5) * 0.5;
    ty = (e.clientY / innerHeight - 0.5) * 0.3;
  });
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(stage);
  const clock = new THREE.Clock();
  let spin = 0.6;
  let rx = 0;
  let ry = 0;
  renderer.setAnimationLoop(() => {
    if (!visible || document.hidden) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!reduced) spin += dt * 0.25;
    rx += (ty - rx) * 0.05;
    ry += (tx - ry) * 0.05;
    pivot.rotation.set(0.12 + rx, spin + ry, 0);
    advance(dt);
    active.tick?.(clock.elapsedTime, dt);
    renderer.render(scene, camera);
  });
  still.style.opacity = '0';
  still.style.transition = 'opacity 0.6s';
} catch (e) {
  console.warn('3D heart not shown:', e.message);
}
