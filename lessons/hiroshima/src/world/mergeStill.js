import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The headset is told to draw each separate thing one at a time, for each eye, so many small still things cost far more than one big one.
// This joins the still meshes under `root` that look alike (same material, same shadows) and stand in the same square of the city into one.

const SQUARE = 256; // (metres: things further apart stay apart, so that what is behind you can still be left out)

const signature = (g) => Object.entries(g.attributes).map(([name, a]) => `${name}:${a.itemSize}:${a.array.constructor.name}:${a.normalized}`).sort().join();

/** `keep` holds the objects to leave alone, with everything inside them: whatever is moved, hidden or swapped later. */
export function mergeStill(root, keep = []) {
  const left = new Set(keep);
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const alike = new Map();
  const visit = (o) => {
    if (left.has(o) || !o.visible) return;
    for (const child of o.children) visit(child);
    const m = o.material;
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.children.length || Array.isArray(m) || m.transparent || m.isShaderMaterial) return;
    const matrix = toRoot.clone().multiply(o.matrixWorld);
    if (matrix.determinant() < 0) return; // (mirrored: joining it would turn it inside out)
    const geometry = o.geometry.clone().applyMatrix4(matrix);
    geometry.clearGroups();
    geometry.computeBoundingBox();
    const at = geometry.boundingBox.getCenter(new THREE.Vector3());
    const key = [m.uuid, o.castShadow, o.receiveShadow, o.renderOrder, !!geometry.index, signature(geometry), Math.floor(at.x / SQUARE), Math.floor(at.z / SQUARE)].join('|');
    if (!alike.has(key)) alike.set(key, []);
    alike.get(key).push({ mesh: o, geometry });
  };
  visit(root);
  for (const list of alike.values()) {
    if (list.length > 1) {
      const first = list[0].mesh;
      const joined = new THREE.Mesh(mergeGeometries(list.map((item) => item.geometry), false), first.material);
      joined.castShadow = first.castShadow;
      joined.receiveShadow = first.receiveShadow;
      joined.renderOrder = first.renderOrder;
      root.add(joined);
      for (const item of list) item.mesh.removeFromParent();
    }
    for (const item of list) item.geometry.dispose(); // (the working copies)
  }
}
