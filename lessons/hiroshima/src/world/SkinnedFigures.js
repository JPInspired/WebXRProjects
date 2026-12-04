import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Walkers made in Blender (a model with a skeleton, in models/*.glb), drawn as an instanced crowd.
// A skinned mesh cannot normally be instanced, so the walk is baked once when the model loads: the pose of every bone at each of FRAMES moments of one
// step cycle goes into a small float picture (one row per moment, four pixels per bone). The vertex shader poses each vertex from that picture,
// blending the two nearest rows, so every person is one entry in an InstancedMesh with their own place in the cycle and their own pace.
// The walk itself is made here from the skeleton (the models carry no animation): the legs and arms swing about the body's left-to-right axis.

const FRAMES = 32;
const SWING = 24; // degrees each thigh swings forward and back
const KNEE = 52; // degrees a knee bends as its leg comes forward

/** Poses the skeleton of a loaded figure for any moment of the step cycle (`phi`, in radians). */
class WalkRig {
  constructor(root) {
    this.root = root;
    root.updateMatrixWorld(true);
    const at = (n) => root.getObjectByName(n).getWorldPosition(new THREE.Vector3());
    // the directions, read from the rest pose, so the figure may face and stand any way the model was made
    this.up = at('head').sub(at('pelvis')).normalize();
    const side = at('thigh_l').sub(at('thigh_r')).normalize();
    const fwd = at('ball_l').sub(at('foot_l'));
    fwd.addScaledVector(this.up, -fwd.dot(this.up)).normalize();
    // positive angles swing a hanging limb forward
    const probe = this.up.clone().negate().applyAxisAngle(side, 0.3);
    this.axis = side.multiplyScalar(Math.sign(probe.dot(fwd)));
    this.hipHeight = at('thigh_l').y;
    this.rest = {};
    for (const n of ['pelvis', 'spine_03', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r']) {
      const b = root.getObjectByName(n);
      this.rest[n] = { bone: b, q: b.quaternion.clone(), p: b.position.clone(), parent: b.parent.getWorldQuaternion(new THREE.Quaternion()) };
    }
    this.qa = new THREE.Quaternion();
    this.qb = new THREE.Quaternion();
    this.v = new THREE.Vector3();
  }

  /** Turns bone `n` by `deg` degrees about a world axis, whatever the bone's own orientation is. */
  swing(n, deg, axis = this.axis) {
    const R = this.rest[n];
    this.qa.setFromAxisAngle(axis, THREE.MathUtils.degToRad(deg));
    this.qb.copy(R.parent).invert().multiply(this.qa).multiply(R.parent);
    R.bone.quaternion.copy(this.qb).multiply(R.q);
  }

  pose(phi) {
    const hl = SWING * Math.cos(phi), hr = -hl;
    const bend = (p) => 5 + KNEE * Math.pow(Math.max(0, -Math.sin(p)), 1.2); // a knee bends while its leg travels forward
    const kl = bend(phi), kr = bend(phi + Math.PI);
    this.swing('thigh_l', hl); this.swing('thigh_r', hr);
    this.swing('calf_l', -kl); this.swing('calf_r', -kr);
    this.swing('foot_l', -(hl - kl) * 0.85); this.swing('foot_r', -(hr - kr) * 0.85); // (the feet stay nearly flat)
    this.swing('upperarm_l', -0.55 * hl); this.swing('upperarm_r', -0.55 * hr); // (the arms swing against the legs)
    this.swing('lowerarm_l', 12 + 14 * Math.max(0, 0.5 - (0.5 * hl) / SWING)); this.swing('lowerarm_r', 12 + 14 * Math.max(0, 0.5 - (0.5 * hr) / SWING));
    const bob = 0.012 * (Math.abs(Math.cos(phi)) - 0.5); // (the body rises as the legs come together)
    const pelvis = this.rest.pelvis;
    pelvis.bone.position.copy(pelvis.p).addScaledVector(this.v.copy(this.up).applyQuaternion(this.qb.copy(pelvis.parent).invert()), bob);
    this.swing('spine_03', 4 * Math.sin(phi), this.up); this.swing('pelvis', -3 * Math.sin(phi), this.up); // (the shoulders turn against the hips)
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
    this.rig = new WalkRig(this.scene);
    this.stride = 4 * this.rig.hipHeight * Math.sin(THREE.MathUtils.degToRad(SWING)); // ground covered by one full cycle (two steps), in the model's own size
    this.texture = this.bake();
  }

  /** The pose of each bone at each of FRAMES moments of the cycle, as a float picture. */
  bake() {
    const width = this.bones * 4, data = new Float32Array(width * 4 * FRAMES);
    for (let f = 0; f < FRAMES; f++) {
      this.rig.pose((2 * Math.PI * f) / FRAMES);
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
