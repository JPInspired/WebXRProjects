// Freeing what a removed object used on the graphics card. Taking a mesh out of the scene does not free its
// geometry (vertex buffers), materials (compiled shaders) or textures: they stay in the headset's memory until
// .dispose() is called, so anything built again and again (a computer rebuilt part by part, a used test strip, a
// classmate who leaves) must be disposed when it goes, or a long lesson slowly runs the headset out of memory.
//
//   disposeTree(root, { keep, geometries, materials, textures })   free everything under root
//   removeAndDispose(obj, options)                                  take it out of the scene, then free it
//   inUse(root)                                                     a Set of what root uses (pass as keep, to
//                                                                   spare resources a lesson shares)
// Freeing something that is in fact still shown is not fatal: three.js uploads it again when next drawn (a brief
// cost), which is why lessons that share materials pass keep, or materials: false.

const TEX_KEYS = ['map', 'alphaMap', 'aoMap', 'bumpMap', 'displacementMap', 'emissiveMap', 'envMap', 'lightMap', 'metalnessMap', 'normalMap', 'roughnessMap', 'specularMap', 'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap', 'sheenColorMap', 'sheenRoughnessMap', 'transmissionMap', 'thicknessMap', 'iridescenceMap', 'gradientMap', 'matcap'];

export function inUse(root) {
  const set = new Set();
  root?.traverse?.((o) => {
    if (o.geometry) set.add(o.geometry);
    for (const m of [].concat(o.material ?? [])) {
      set.add(m);
      for (const k of TEX_KEYS) if (m[k]?.isTexture) set.add(m[k]);
      for (const u of Object.values(m.uniforms ?? {})) if (u?.value?.isTexture) set.add(u.value);
    }
  });
  return set;
}

export function disposeTree(root, { keep = null, geometries = true, materials = true, textures = true } = {}) {
  if (!root?.traverse) return;
  const done = new Set();
  const free = (x) => {
    if (!x || done.has(x) || keep?.has(x) || x.userData?.shared) return;
    done.add(x);
    x.dispose?.();
  };
  root.traverse((o) => {
    if (geometries && o.geometry) free(o.geometry);
    if (o.isInstancedMesh && geometries) o.dispose?.();
    for (const m of [].concat(o.material ?? [])) {
      if (textures) {
        for (const k of TEX_KEYS) if (m[k]?.isTexture) free(m[k]);
        for (const u of Object.values(m.uniforms ?? {})) if (u?.value?.isTexture) free(u.value);
      }
      if (materials) free(m);
    }
  });
}

export function removeAndDispose(obj, options) {
  if (!obj) return;
  obj.removeFromParent();
  disposeTree(obj, options);
}
