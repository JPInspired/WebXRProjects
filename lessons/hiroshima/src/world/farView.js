// In the headset the city is seen only so far: beyond VIEW metres a haze covers it, and what the haze hides is not drawn at all.
// The sets that stand still (walls, roofs, trees, poles: one draw for the whole city each) keep only the places near you; every
// other shape that lies wholly beyond is moved to a layer no camera looks at. restore() puts everything back, for the computer
// view and for 8:15, which moves the houses one by one.

export const VIEW = 250; // m
export const HAZE = 1.8 / VIEW; // the fog's density that leaves about 4 % of a thing's own colour at VIEW
export const HILL_HAZE = { value: 1 }; // the mountains keep their own thin haze, or they would vanish: see City's hill material

const STEP = 12; // m walked before the places are picked again
const UNSEEN = 31;

export class FarView {
  constructor() {
    this.cut = new Map(); // instanced mesh → its whole list of places
    this.hidden = new Set();
    this.at = null;
  }

  update(roots, x, z) {
    if (this.at && this.at.root === roots[0] && Math.hypot(x - this.at.x, z - this.at.z) < STEP) return false;
    this.at = { root: roots[0], x, z };
    const reach = VIEW + STEP;
    for (const root of roots) {
      root.updateMatrixWorld();
      root.traverse((o) => {
        if (o.userData.still) this.pick(o, x, z, reach);
        else if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh) {
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          const s = o.geometry.boundingSphere, m = o.matrixWorld.elements;
          const cx = m[0] * s.center.x + m[4] * s.center.y + m[8] * s.center.z + m[12];
          const cz = m[2] * s.center.x + m[6] * s.center.y + m[10] * s.center.z + m[14];
          const far = Math.hypot(cx - x, cz - z) - s.radius * o.matrixWorld.getMaxScaleOnAxis() > reach;
          if (far) { o.layers.set(UNSEEN); this.hidden.add(o); }
          else if (this.hidden.delete(o)) o.layers.set(0);
        }
      });
    }
    return true;
  }

  /** Keep, at the front of the mesh's list, only the places within reach. */
  pick(mesh, x, z, reach) {
    let all = this.cut.get(mesh);
    if (!all) {
      all = { places: mesh.instanceMatrix.array.slice(), colours: mesh.instanceColor?.array.slice(), count: mesh.count };
      this.cut.set(mesh, all);
    }
    const to = mesh.instanceMatrix.array, from = all.places;
    let n = 0;
    for (let i = 0; i < all.count; i++) {
      const at = i * 16;
      const size = Math.max(Math.hypot(from[at], from[at + 1], from[at + 2]), Math.hypot(from[at + 8], from[at + 9], from[at + 10]));
      if (Math.hypot(from[at + 12] - x, from[at + 14] - z) - size > reach) continue;
      for (let k = 0; k < 16; k++) to[n * 16 + k] = from[at + k];
      if (all.colours) for (let k = 0; k < 3; k++) mesh.instanceColor.array[n * 3 + k] = all.colours[i * 3 + k];
      n++;
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (all.colours) mesh.instanceColor.needsUpdate = true;
  }

  restore() {
    if (!this.at) return false;
    for (const [mesh, all] of this.cut) {
      mesh.instanceMatrix.array.set(all.places);
      mesh.instanceMatrix.needsUpdate = true;
      if (all.colours) { mesh.instanceColor.array.set(all.colours); mesh.instanceColor.needsUpdate = true; }
      mesh.count = all.count;
    }
    for (const o of this.hidden) o.layers.set(0);
    this.cut.clear();
    this.hidden.clear();
    this.at = null;
    return true;
  }
}
