import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Walkers made in Blender (a model with a skeleton, in models/*.glb), drawn as an instanced crowd.
// A skinned mesh cannot normally be instanced, so the walk is baked once when the model loads: the pose of every bone at each of FRAMES moments of one
// step cycle goes into a small float picture (one row per moment, four pixels per bone). The vertex shader poses each vertex from that picture,
// blending the two nearest rows, so every person is one entry in an InstancedMesh with their own place in the cycle and their own pace.
// The walk comes from the model: a clip called "walk" (one step cycle, in place, recorded motion from the Microsoft Rocketbox animation library, put on each skeleton in Blender
// by tools/hiroshima/people) is sampled into the picture, and the model says how much ground one cycle covers ("walkStride").

const FRAMES = 32;
/** How far (metres) each level of detail is used: lod0, the model as it was made, within the first; lod1, a lighter copy, within the second; lod2, a very light one, beyond. */
const REACH = [6, 30];

export class SkinnedFigure {
  /** Loads a model and bakes its walk. */
  static async load(url) {
    return new SkinnedFigure(await new GLTFLoader().loadAsync(url));
  }

  constructor(gltf) {
    this.scene = gltf.scene;
    this.parts = [];
    this.lods = [[], [], []]; // the parts of each level of detail (a level with several pictures is a group called lod0, lod1 or lod2 of several parts)
    this.scene.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      let node = o;
      while (node && !/^lod[012]$/.test(node.name)) node = node.parent;
      if (!node) throw new Error('every part of the model must be in a node called lod0, lod1 or lod2, not ' + o.name);
      const level = +node.name[3];
      o.userData.level = level;
      this.parts.push(o);
      this.lods[level].push(o);
    });
    if (this.lods.some((l) => !l.length)) throw new Error('the model needs all of lod0, lod1 and lod2');
    const skeleton = this.parts[0].skeleton;
    if (this.parts.some((p) => p.skeleton !== skeleton)) throw new Error('the parts of the model must share one skeleton');
    this.skeleton = skeleton;
    this.bones = skeleton.bones.length;
    this.scene.updateMatrixWorld(true);
    skeleton.update();
    // the standing height, from the posed vertices
    const box = new THREE.Box3();
    for (const p of this.lods[0]) { p.computeBoundingBox(); box.union(p.boundingBox.clone().applyMatrix4(p.matrixWorld)); }
    this.height = box.max.y - box.min.y;
    const clip = gltf.animations.find((a) => a.name === 'walk');
    if (!clip) throw new Error('the model has no walk');
    let stride = 0;
    this.scene.traverse((o) => { if (o.userData.walkStride) stride = o.userData.walkStride; });
    if (!(stride > 0)) throw new Error('the walk of the model does not say how far one cycle goes');
    const mixer = new THREE.AnimationMixer(this.scene);
    mixer.clipAction(clip).play();
    this.stride = stride; // the ground one full cycle (two steps) covers, in the model's own size
    this.texture = this.bake((p) => mixer.setTime(clip.duration * p));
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
    this.sets = [[], [], []]; // the instanced meshes of each level of detail
    this.n = [0, 0, 0];
    this.cost = figure.lods[0].reduce((a, p) => a + (p.geometry.index ? p.geometry.index.count : p.geometry.attributes.position.count) / 3, 0); // (triangles of one person at full detail)
    this.materials = [];
    for (const part of figure.parts) {
      const src = part.material;
      const m = new THREE.MeshLambertMaterial({ map: src.map, side: src.side, alphaTest: src.transparent ? 0.5 : 0, alphaToCoverage: src.transparent }); // (hair and eyes are cut out, not blended: blending would need sorting)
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
      mesh.userData.level = part.userData.level;
      this.sets[part.userData.level].push(mesh);
      this.materials.push(m);
    }
  }

  reset() {
    for (const m of this.meshes) m.count = 0;
    this.n = [0, 0, 0];
  }

  /** Which level of detail a person at this squared distance from the eye is drawn with. */
  level(d2) {
    let l = 0;
    while (l < REACH.length && d2 > REACH[l] * REACH[l]) l++;
    return l;
  }

  /** One person, drawn: where (a matrix), how far into the cycle (0 to 1), how fast (cycles per second), a little brightness variation, and the level of detail to draw them with (see level). */
  add(matrix, phase, rate, tint, lod) {
    const i = this.n[lod]++;
    for (const m of this.sets[lod]) {
      m.setMatrixAt(i, matrix);
      m.geometry.attributes.cycle.setXY(i, phase, rate);
      m.instanceColor.setXYZ(i, tint, tint, tint);
    }
  }

  flush() {
    for (const m of this.meshes) {
      m.count = this.n[m.userData.level];
      m.visible = m.count > 0; // (an empty set still costs the processor time)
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
