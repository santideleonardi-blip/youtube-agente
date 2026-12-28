import * as THREE from "three";
import { buildSets, ORIGIN } from "/home/claude/youtube-agente/stickrider/src/engine/sets";
import { REAL } from "/home/claude/youtube-agente/stickrider/src/engine/real";
import * as BB from "/home/claude/youtube-agente/stickrider/src/engine/build";
(window as any).go = (name: string, X0: number, X1: number, Z0: number, Z1: number) => {
  (REAL as any).on = true;
  const root = new THREE.Group(); buildSets(root); root.updateMatrixWorld(true);
  const [ox, oz] = (ORIGIN as any)[name]; const mats: Map<any, any> = (BB as any).mats; const names = new Map<any, string>();
  if (mats) for (const [k, m] of mats) names.set(m, k);
  const out: any[] = []; const v = new THREE.Vector3();
  root.traverse((o: any) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g.attributes.position, uv = g.attributes.uv;
    const P: number[] = [], U: number[] = [];
    for (let i = 0; i < p.count; i += 3) {
      const t: number[] = [], u: number[] = []; let ok = true;
      for (let j = 0; j < 3; j++) { v.fromBufferAttribute(p, i + j).applyMatrix4(o.matrixWorld); const x = v.x - ox, z = v.z - oz; if (x < X0 || x > X1 || z < Z0 || z > Z1) ok = false; t.push(+x.toFixed(3), +v.y.toFixed(3), +z.toFixed(3)); u.push(uv ? +uv.getX(i + j).toFixed(3) : 0, uv ? +uv.getY(i + j).toFixed(3) : 0); }
      if (ok) { P.push(...t); U.push(...u); }
    }
    if (!P.length) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    let img = ""; try { const c = m.map?.image; if (c && c.toDataURL && P.length) img = c.toDataURL("image/png"); } catch (e) {}
    out.push({ key: names.get(m) ?? m.name ?? "?", col: "#" + (m.color?.getHexString?.() ?? "ffffff"), P, U, img });
  });
  return out;
};
