import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Walkers made in Blender (a model with a skeleton, in models/*.glb), drawn as an instanced crowd.
// A skinned mesh cannot normally be instanced, so the walk is baked once when the model loads: the pose of every bone at each of FRAMES moments of one
// step cycle goes into a small float picture (one row per moment, four pixels per bone). The vertex shader poses each vertex from that picture,
// blending the two nearest rows, so every person is one entry in an InstancedMesh with their own place in the cycle and their own pace.
// The walk comes from the model when it carries one: a clip called "walk" (one step cycle, in place, from the Microsoft Rocketbox animation library, put on the skeleton in
// Blender) is sampled into the picture, and the model says how much ground one cycle covers ("walkStride"). A model without a clip is walked by WalkRig below, which makes the
// walk from the skeleton: joint angles through one step cycle, as people really walk, with the feet kept on the ground by lifting or lowering the pelvis.

const FRAMES = 32;
const D2R = Math.PI / 180;

// The joint angles of a walking old man across one step cycle (heel strike of the left foot at 0, all in degrees). The shapes follow how people really
// walk: the knee bends a little as the weight lands, stays nearly straight in the middle of the step, bends sharply as the foot leaves the ground and
// swings the lower leg forward, and the ankle lets the foot roll flat and then push off. Smaller and slower than a young person's walk.
const HIP = { mid: 8, amp: 21 }; // the thigh swings from 29 degrees forward to 13 back
const KNEE = [[0, 8], [0.12, 22], [0.3, 10], [0.45, 16], [0.6, 55], [0.72, 78], [0.85, 38], [1, 8]]; // knee bend (the foot is lifted clear of the ground as the leg swings through)
const ANKLE = [[0, 0], [0.08, -8], [0.25, 7], [0.45, 12], [0.6, -20], [0.7, -4], [0.85, 8], [1, 0]]; // toes up is positive
const ARM = 16; // how far each arm swings (against the opposite leg)

/** A smooth curve through keys [[phase, value], ...] for a phase between 0 and 1. */
function curve(keys, p) {
  p -= Math.floor(p);
  for (let i = 1; i < keys.length; i++) {
    if (p <= keys[i][0]) {
      const [a, va] = keys[i - 1], [b, vb] = keys[i], t = (p - a) / (b - a);
      return va + (vb - va) * (t * t * (3 - 2 * t));
    }
  }
  return keys[keys.length - 1][1];
}

/** Poses the skeleton of a loaded figure for any moment of the step cycle (`p`, from 0 to 1). */
class WalkRig {
  constructor(root) {
    this.root = root;
    root.updateMatrixWorld(true);
    const bone = (n) => root.getObjectByName(n);
    const at = (n) => bone(n).getWorldPosition(new THREE.Vector3());
    // the directions, read from the rest pose, so the figure may face and stand any way the model was made
    this.up = at('head').sub(at('pelvis')).normalize();
    this.side = at('thigh_l').sub(at('thigh_r')).normalize(); // (towards the figure's left)
    this.fwd = at('ball_l').sub(at('foot_l'));
    this.fwd.addScaledVector(this.up, -this.fwd.dot(this.up)).normalize();
    // positive angles swing a hanging limb forward
    const probe = this.up.clone().negate().applyAxisAngle(this.side, 0.3);
    this.axis = this.side.clone().multiplyScalar(Math.sign(probe.dot(this.fwd)));
    this.rest = {};
    for (const n of ['pelvis', 'spine_03', 'neck_01', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r']) {
      const b = bone(n);
      this.rest[n] = { bone: b, q: b.quaternion.clone(), p: b.position.clone(), parent: b.parent.getWorldQuaternion(new THREE.Quaternion()) };
    }
    this.qa = new THREE.Quaternion();
    this.qb = new THREE.Quaternion();
    this.v = new THREE.Vector3();
    // the points of each foot that touch the ground: heel, ball and toe, found in the rest pose and kept in the foot's own frame
    const ballY = at('ball_l').y;
    this.contacts = [];
    for (const s of ['l', 'r']) {
      const foot = bone('foot_' + s), ball = bone('ball_' + s), ankle = at('foot_' + s), bw = at('ball_' + s);
      this.contacts.push(
        { bone: foot, local: foot.worldToLocal(ankle.clone().addScaledVector(this.fwd, -0.055).addScaledVector(this.up, ballY - ankle.y)) },
        { bone: ball, local: ball.worldToLocal(bw.clone()) },
        { bone: ball, local: ball.worldToLocal(bw.clone().addScaledVector(this.fwd, 0.065)) },
      );
    }
    this.floor = this.lowest();
    // the arms rest held out from the body: swing them in until they hang (the sign that brings the hand nearer the middle)
    this.hang = {};
    for (const s of ['l', 'r']) {
      const upper = at('upperarm_' + s), lower = at('lowerarm_' + s), hand = at('hand_' + s);
      const out = (a, b) => { const d = b.clone().sub(a); return Math.atan2(Math.abs(d.dot(this.side)), -d.dot(this.up)) / D2R; }; // degrees out from straight down
      const upperOut = out(upper, lower), lowerOut = out(lower, hand);
      const dir = Math.sign(lower.clone().sub(upper).dot(this.side)) || 1; // which side the arm sticks out to
      const sign = Math.sign(probe.dot(this.fwd)) * dir; // (a turn about the forward axis: which way brings it in is settled below)
      this.hang[s] = { sign, upper: Math.max(0, upperOut - 12), lower: 0, lowerOut };
      this.hang[s].lower = Math.max(0, lowerOut - this.hang[s].upper - 4); // (the forearm hangs along the upper arm's turn already: only what is left)
    }
    this.checkHang();
  }

  /** Makes sure each arm is turned the way that brings it in (tries one way and keeps it if the hand comes nearer the middle). */
  checkHang() {
    for (const s of ['l', 'r']) {
      const h = this.hang[s];
      const handDist = () => { this.root.updateMatrixWorld(true); return Math.abs(this.root.getObjectByName('hand_' + s).getWorldPosition(this.v).dot(this.side)); };
      const before = handDist();
      this.swing('upperarm_' + s, h.upper, this.fwd.clone().multiplyScalar(h.sign));
      const after = handDist();
      if (after > before) h.sign = -h.sign;
      this.rest['upperarm_' + s].bone.quaternion.copy(this.rest['upperarm_' + s].q);
    }
    this.root.updateMatrixWorld(true);
  }

  /** Where a bone is in the world. */
  at(n) {
    return this.root.getObjectByName(n).getWorldPosition(new THREE.Vector3());
  }

  /** Turns bone `n` by `deg` degrees about a world axis, whatever the bone's own orientation is. */
  swing(n, deg, axis = this.axis) {
    const R = this.rest[n];
    this.qa.setFromAxisAngle(axis, deg * D2R);
    this.qb.copy(R.parent).invert().multiply(this.qa).multiply(R.parent);
    R.bone.quaternion.copy(this.qb).multiply(R.q);
  }

  /** Turns bone `n` a further `deg` degrees about a world axis, on top of whatever it is already doing (whatever the bone's own orientation is). */
  turn(n, axis, deg) {
    const R = this.rest[n];
    this.qa.setFromAxisAngle(axis, deg * D2R);
    this.qb.copy(R.parent).invert().multiply(this.qa).multiply(R.parent);
    R.bone.quaternion.premultiply(this.qb);
  }

  /** The height of the lowest of the heel, ball and toe points of both feet. */
  lowest() {
    let low = Infinity;
    for (const c of this.contacts) low = Math.min(low, c.bone.localToWorld(this.v.copy(c.local)).y);
    return low;
  }

  /** Where a foot's ankle is along the walking direction. */
  ankle(side) {
    return this.root.getObjectByName('foot_' + side).getWorldPosition(this.v).dot(this.fwd);
  }

  pose(p) {
    const R = this.rest, arm = { l: 0, r: 0 };
    for (const [s, off] of [['l', 0], ['r', 0.5]]) {
      const q = p + off, hip = HIP.mid + HIP.amp * Math.cos(2 * Math.PI * q), knee = curve(KNEE, q), ankle = curve(ANKLE, q);
      this.swing('thigh_' + s, hip);
      this.swing('calf_' + s, -knee);
      this.swing('foot_' + s, ankle); // (relative to the shin: so the foot lands heel first and rolls flat)
      arm[s] = -ARM * Math.cos(2 * Math.PI * (q + 0.5)) * (HIP.amp / 16); // (the arm goes forward with the opposite leg)
    }
    for (const s of ['l', 'r']) {
      const h = this.hang[s];
      this.swing('upperarm_' + s, arm[s]);
      // the arm hangs in from its resting pose, then swings; the elbow bends more as the arm comes forward
      this.turn('upperarm_' + s, this.fwd.clone().multiplyScalar(h.sign), h.upper);
      // the forearm hangs nearly straight down, bending forward only a little (more as the arm comes forward): measured, since the model's own forearm rests bent
      this.swing('lowerarm_' + s, 0);
      this.root.updateMatrixWorld(true);
      const e = this.at('lowerarm_' + s), d = this.at('hand_' + s).sub(e);
      this.swing('lowerarm_' + s, 8 + 10 * Math.max(0, arm[s] / ARM) - Math.atan2(d.dot(this.fwd), -d.dot(this.up)) / D2R);
      this.turn('lowerarm_' + s, this.fwd.clone().multiplyScalar(h.sign), h.lower);
    }
    // the body: the shoulders turn against the hips, the head stays facing the way they walk, and a slight stoop
    const twist = Math.sin(2 * Math.PI * p);
    this.swing('pelvis', -4 * twist, this.up);
    this.swing('spine_03', 5 * twist, this.up);
    this.swing('neck_01', 0, this.up);
    // the pelvis: sways over the foot it stands on, and rises and falls so that the lowest foot is always on the ground
    const pelvis = R.pelvis;
    this.root.updateMatrixWorld(true);
    const sway = 0.018 * Math.sin(2 * Math.PI * (p - 0.05)); // (towards the left foot while it is on the ground)
    const lift = this.floor - this.lowest();
    this.v.copy(this.up).multiplyScalar(lift).addScaledVector(this.side, sway).applyQuaternion(this.qb.copy(pelvis.parent).invert());
    pelvis.bone.position.copy(pelvis.p).add(this.v);
  }

  /** The ground one full cycle covers (two steps): how far the planted foot goes back while the foot is flat on the ground. */
  stride() {
    const at = (p) => { this.pose(p); this.root.updateMatrixWorld(true); return this.ankle('l'); };
    return (at(0.12) - at(0.45)) / 0.33;
  }
}

export class SkinnedFigure {
  /** Loads a model and bakes its walk. */
  static async load(url) {
    return new SkinnedFigure(await new GLTFLoader().loadAsync(url));
  }

  constructor(gltf) {
    this.scene = gltf.scene;
    this.parts = [];
    this.scene.traverse((o) => { if (o.isSkinnedMesh) this.parts.push(o); });
    if (!this.parts.length) throw new Error('the model has no skinned mesh');
    const skeleton = this.parts[0].skeleton;
    if (this.parts.some((p) => p.skeleton !== skeleton)) throw new Error('the parts of the model must share one skeleton');
    this.skeleton = skeleton;
    this.bones = skeleton.bones.length;
    this.scene.updateMatrixWorld(true);
    skeleton.update();
    // the standing height, from the posed vertices
    const box = new THREE.Box3();
    for (const p of this.parts) { p.computeBoundingBox(); box.union(p.boundingBox.clone().applyMatrix4(p.matrixWorld)); }
    this.height = box.max.y - box.min.y;
    const clip = gltf.animations.find((a) => a.name === 'walk');
    if (clip) {
      let stride = 0;
      this.scene.traverse((o) => { if (o.userData.walkStride) stride = o.userData.walkStride; });
      if (!(stride > 0)) throw new Error('the walk of the model does not say how far one cycle goes');
      const mixer = new THREE.AnimationMixer(this.scene);
      mixer.clipAction(clip).play();
      this.stride = stride; // the ground one full cycle (two steps) covers, in the model's own size
      this.texture = this.bake((p) => mixer.setTime(clip.duration * p));
    } else {
      this.rig = new WalkRig(this.scene);
      this.stride = this.rig.stride();
      this.texture = this.bake((p) => this.rig.pose(p));
    }
  }

  /** The pose of each bone at each of FRAMES moments of the cycle, as a float picture (`pose(p)` puts the skeleton at moment p, from 0 to 1, of the cycle). */
  bake(pose) {
    const width = this.bones * 4, data = new Float32Array(width * 4 * FRAMES);
    for (let f = 0; f < FRAMES; f++) {
      pose(f / FRAMES);
      this.scene.updateMatrixWorld(true);
      this.skeleton.update();
      data.set(this.skeleton.boneMatrices.subarray(0, this.bones * 16), f * width * 4);
    }
    const t = new THREE.DataTexture(data, width, FRAMES, THREE.RGBAFormat, THREE.FloatType);
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  }

  /**
   * A crowd of this figure: one InstancedMesh for each part (skin, suit, shoes and so on). `time` is the shared clock in seconds; each person has their own
   * phase (0 to 1, where they are in the cycle) and rate (cycles per second).
   */
  crowd(count, time) {
    return new FigureCrowd(this, count, time);
  }

  dispose() {
    this.texture.dispose();
  }
}

/** The instanced meshes of one figure for one crowd. Fill it each frame with reset(), add() for everyone who is drawn, and flush(). */
export class FigureCrowd {
  constructor(figure, count, time) {
    this.group = new THREE.Group();
    this.meshes = [];
    this.materials = [];
    for (const part of figure.parts) {
      const src = part.material;
      const m = new THREE.MeshLambertMaterial({ map: src.map, side: src.side, alphaTest: src.transparent ? 0.5 : 0 }); // (hair and eyes are cut out, not blended: blending would need sorting)
      m.onBeforeCompile = (sh) => {
        sh.uniforms.boneTex = { value: figure.texture };
        sh.uniforms.frames = { value: FRAMES };
        sh.uniforms.bindM = { value: part.bindMatrix };
        sh.uniforms.bindMInv = { value: part.bindMatrixInverse };
        sh.uniforms.partM = { value: part.matrixWorld };
        sh.uniforms.time = time;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', `#include <common>
            uniform highp sampler2D boneTex; uniform float frames; uniform mat4 bindM; uniform mat4 bindMInv; uniform mat4 partM; uniform float time;
            attribute vec4 skinIndex; attribute vec4 skinWeight; attribute vec2 cycle;
            mat4 boneAt(float b, float row) {
              int x = int(b) * 4, y = int(row);
              return mat4(texelFetch(boneTex, ivec2(x, y), 0), texelFetch(boneTex, ivec2(x + 1, y), 0), texelFetch(boneTex, ivec2(x + 2, y), 0), texelFetch(boneTex, ivec2(x + 3, y), 0));
            }
            mat4 poseMatrix() {
              float t = fract(cycle.x + time * cycle.y) * frames, r0 = floor(t), r1 = mod(r0 + 1.0, frames), f = t - r0;
              mat4 m = mat4(0.0);
              for (int i = 0; i < 4; i++) m += skinWeight[i] * (boneAt(skinIndex[i], r0) * (1.0 - f) + boneAt(skinIndex[i], r1) * f);
              return partM * bindMInv * m * bindM;
            }`)
          .replace('#include <beginnormal_vertex>', `mat4 pose = poseMatrix();
            vec3 objectNormal = normalize(mat3(pose) * vec3(normal));`)
          .replace('#include <begin_vertex>', 'vec3 transformed = (pose * vec4(position, 1.0)).xyz;');
      };
      const geometry = part.geometry.clone(); // (each crowd needs its own, since the per-person cycle lives on the geometry)
      geometry.setAttribute('cycle', new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2));
      const mesh = new THREE.InstancedMesh(geometry, m, count);
      mesh.frustumCulled = false;
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
      mesh.count = 0;
      this.group.add(mesh);
      this.meshes.push(mesh);
      this.materials.push(m);
    }
  }

  reset() {
    for (const m of this.meshes) m.count = 0;
    this.n = 0;
  }

  /** One person, drawn: where (a matrix), how far into the cycle (0 to 1), how fast (cycles per second) and a little brightness variation. */
  add(matrix, phase, rate, tint) {
    const i = this.n++;
    for (const m of this.meshes) {
      m.setMatrixAt(i, matrix);
      m.geometry.attributes.cycle.setXY(i, phase, rate);
      m.instanceColor.setXYZ(i, tint, tint, tint);
    }
  }

  flush() {
    for (const m of this.meshes) {
      m.count = this.n;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
      m.geometry.attributes.cycle.needsUpdate = true;
    }
  }

  dispose() {
    for (const m of this.meshes) m.geometry.dispose();
    for (const m of this.materials) m.dispose();
  }
}
