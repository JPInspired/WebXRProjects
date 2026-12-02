import * as THREE from 'three';

// Updating a line's points every frame (a pendulum string, a rope, a trail) without leaking graphics memory.
//
// geometry.setFromPoints(points) makes a NEW position attribute each time it is called, and three.js never frees the
// graphics-card buffer of the attribute it replaced: called every frame, it leaks one buffer per frame (thousands a
// minute on a headset). setLinePoints() keeps one attribute and rewrites its numbers; the buffer is only made again,
// after freeing the old one, if the line needs to hold more points than before.

/** Set a line geometry's points (Vector3s or {x, y, z}) in place. */
export function setLinePoints(geometry, points) {
  const n = points.length;
  let attr = geometry.getAttribute('position');
  if (!attr || attr.array.length < n * 3) {
    if (attr) geometry.dispose(); // (frees the old buffer; the geometry is registered again the next time it is drawn)
    attr = new THREE.BufferAttribute(new Float32Array(Math.max(n, 2) * 3 * (attr ? 2 : 1)), 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', attr);
  }
  const a = attr.array;
  for (let i = 0; i < n; i++) {
    const p = points[i];
    a[i * 3] = p.x;
    a[i * 3 + 1] = p.y;
    a[i * 3 + 2] = p.z;
  }
  attr.needsUpdate = true;
  geometry.setDrawRange(0, n);
  geometry.computeBoundingSphere(); // (so the line is not hidden by a stale bounding sphere)
}

// the same four-number scratch used for two-point lines (a string from a pivot to a weight)
const _two = [new THREE.Vector3(), new THREE.Vector3()];
/** A straight line between two points. */
export function setLineEnds(geometry, a, b) {
  _two[0].copy(a);
  _two[1].copy(b);
  setLinePoints(geometry, _two);
}

/** A straight dashed line (its dash distances are updated in place too, where computeLineDistances would make a new buffer). */
export function setDashedEnds(geometry, a, b) {
  setLineEnds(geometry, a, b);
  let d = geometry.getAttribute('lineDistance');
  if (!d || d.array.length < 2) {
    d = new THREE.BufferAttribute(new Float32Array(2), 1);
    geometry.setAttribute('lineDistance', d);
  }
  d.array[0] = 0;
  d.array[1] = a.distanceTo(b);
  d.needsUpdate = true;
}
