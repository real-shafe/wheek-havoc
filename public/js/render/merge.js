// Merges meshes that share a material into one draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { _m1 } from '../vectors.js';

/* merge meshes that share a material into one draw call */
function mergeMeshList(list, toLocal) {
  // list: meshes sharing one material; toLocal: matrix that maps each mesh's world matrix into the target space
  const geos = [];
  let indexed = list.every((m) => m.geometry.index);
  for (const m of list) {
    let g = m.geometry.clone();
    if (!indexed && g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) return null;
    g.applyMatrix4(_m1.multiplyMatrices(toLocal, m.matrixWorld));
    geos.push(g);
  }
  try {
    return mergeGeometries(geos, false);
  } catch (e) {
    return null;
  }
}

export function consolidate(root, isDyn, cache = null, cacheKey = '') {
  root.updateMatrixWorld(true);
  // containers: every Object3D that has mesh children
  const containers = new Set();
  root.traverse((o) => {
    if (o.isMesh && o.parent && !isDyn(o)) containers.add(o.parent);
  });
  let ci = 0;
  for (const c of containers) {
    ci++;
    const inv = new THREE.Matrix4().copy(c.matrixWorld).invert();
    const byMat = new Map();
    for (const ch of c.children) {
      if (!ch.isMesh || isDyn(ch) || ch.isInstancedMesh || ch.children.length) continue;
      const key = ch.material.uuid + (ch.castShadow ? 'c' : '') + (ch.receiveShadow ? 'r' : '');
      if (!byMat.has(key)) byMat.set(key, []);
      byMat.get(key).push(ch);
    }
    let slot = 0;
    for (const [key, list] of byMat) {
      slot++;
      if (list.length < 2) continue;
      const ck = cacheKey && `${cacheKey}:${ci}:${slot}:${list.length}`;
      let geo = ck && cache && cache.get(ck);
      if (!geo) {
        geo = mergeMeshList(list, inv);
        if (!geo) continue;
        if (ck && cache) cache.set(ck, geo);
      }
      const mm = new THREE.Mesh(geo, list[0].material);
      mm.castShadow = list[0].castShadow;
      mm.receiveShadow = list[0].receiveShadow;
      list.forEach((m) => c.remove(m));
      c.add(mm);
    }
  }
}
