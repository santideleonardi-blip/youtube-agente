// StickRider 12/12 (sesión con Santi) — barriles y cajones de madera de verdad (look real).
// Antes: dos cilindros lisos y una caja (parecían de cartón). Ahora:
//  - barril: 18 duelas separadas por una ranura fina, panza abultada, 4 zunchos de hierro en relieve, tapa hundida
//    de tablas con el borde de las duelas sobresaliendo; cada duela con su tono de madera.
//  - cajón: tablas con rendija, marco en las aristas y travesaño en diagonal.
import * as THREE from "three";
import { Batch, lam, boxGeo, V } from "./build";
import { rng } from "./paint";

const mats = new Map<string, THREE.Material>();
const iron = () => {
  let m = mats.get("iron");
  if (!m) { m = new THREE.MeshStandardMaterial({ color: "#3b3532", roughness: 0.55, metalness: 0.65 }); mats.set("iron", m); }
  return m;
};
const STAVE = ["#b08458", "#a07650", "#bd9466", "#94704c"];
const staveMat = (k: number) => lam(`barrelStave${k}`, () => ({ color: STAVE[k] }));   // real.ts: madera triplanar

/** radio del barril a la altura t (0 abajo, 1 arriba): panza */
const bulge = (R: number, t: number) => R * (0.86 + 0.14 * Math.sin(t * Math.PI));

/** barril parado en (x, z), alto H, radio de panza R */
export const realBarrel = (b: Batch, x: number, z: number, H = 0.92, R = 0.36, seed = 0) => {
  const r = rng(Math.abs(Math.floor(seed * 9137)) % 200000 + 17);
  const N = 18, NT = 10, yaw = r() * 6.28, gap = 0.004, th = 0.028;
  for (let s = 0; s < N; s++) {
    const a0 = yaw + (s / N) * Math.PI * 2 + gap / R, a1 = yaw + ((s + 1) / N) * Math.PI * 2 - gap / R, NA = 3;
    const pos: number[] = [], idx: number[] = [];
    const ring = (t: number, rr: number) => { for (let k = 0; k <= NA; k++) { const a = a0 + (a1 - a0) * (k / NA); pos.push(x + Math.cos(a) * rr, t * H, z + Math.sin(a) * rr); } };
    for (let i = 0; i <= NT; i++) ring(i / NT, bulge(R, i / NT));            // cara de afuera
    for (let i = 0; i <= NT; i++) ring(i / NT, bulge(R, i / NT) - th);       // cara de adentro
    const W = NA + 1, inner = (NT + 1) * W;
    for (let i = 0; i < NT; i++) for (let k = 0; k < NA; k++) {
      const p = i * W + k, q = p + W;
      idx.push(p, q, p + 1, p + 1, q, q + 1);                                 // afuera
      idx.push(inner + p, inner + p + 1, inner + q, inner + p + 1, inner + q + 1, inner + q);
    }
    for (let k = 0; k < NA; k++) {                                            // canto de arriba
      const p = NT * W + k; idx.push(p, inner + p, p + 1, p + 1, inner + p, inner + p + 1);
    }
    for (let i = 0; i < NT; i++) {                                            // costados de la duela (la ranura)
      const p = i * W, q = p + W; idx.push(p, inner + p, q, q, inner + p, inner + q);
      const p2 = i * W + NA, q2 = p2 + W; idx.push(p2, q2, inner + p2, q2, inner + q2, inner + p2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const ng = g.toNonIndexed(); ng.computeVertexNormals();
    b.add(ng, staveMat(Math.floor(r() * STAVE.length)));
  }
  // adentro oscuro (que no se vea a través de las ranuras), tapa hundida
  b.add(new THREE.CylinderGeometry(bulge(R, 0.5) - th - 0.005, R * 0.86 - th - 0.005, H * 0.96, 18, 1, true).translate(x, H * 0.48, z), lam("barrelInside", () => ({ color: "#3a2818", side: THREE.DoubleSide })));
  b.add(new THREE.CylinderGeometry(bulge(R, 0.97) - th, bulge(R, 0.97) - th, 0.03, 20).translate(x, H - 0.05, z), lam("barrelLid", () => ({ color: "#9a7050" })));
  for (let k = -1; k <= 1; k++) b.add(boxGeo(V(x - 0.006 + k * 0.1, H - 0.036, z - R * 0.8), V(x + 0.006 + k * 0.1, H - 0.03, z + R * 0.8)), iron());   // juntas de las tablas
  // zunchos
  for (const t of [0.1, 0.29, 0.71, 0.88]) {
    const rr = bulge(R, t) + 0.004;
    b.add(new THREE.CylinderGeometry(rr, rr, 0.04, 28, 1, true).translate(x, t * H, z), iron());
  }
};

/** cajón de madera de lado L apoyado en (x, z) (esquina mínima en x0, z0) */
export const realCrate = (b: Batch, x0: number, z0: number, L = 0.8, H = 0.8, seed = 0) => {
  const r = rng(Math.abs(Math.floor(seed * 5233)) % 200000 + 29);
  const k = Math.floor(r() * 3), wood = lam(`crateWood${k}`, () => ({ color: ["#b08a5e", "#a27c54", "#c29a6a"][k] }));
  const frame = lam("crateFrame", () => ({ color: "#8a6644" }));
  const x1 = x0 + L, z1 = z0 + L, inset = 0.02, n = 4, gap = 0.012;
  // tablas horizontales (con rendija) en las 4 caras, un poco hundidas
  for (let i = 0; i < n; i++) {
    const y0 = (i / n) * H + gap / 2, y1 = ((i + 1) / n) * H - gap / 2;
    b.add(boxGeo(V(x0 + inset, y0, z0 + inset), V(x1 - inset, y1, z1 - inset)), wood);
  }
  b.add(boxGeo(V(x0 + inset, H - 0.03, z0 + inset), V(x1 - inset, H - 0.005, z1 - inset)), wood);   // tapa
  // marco en las aristas verticales y en los bordes de arriba y abajo
  const f = 0.07;
  for (const [ax, az] of [[x0, z0], [x1 - f, z0], [x0, z1 - f], [x1 - f, z1 - f]]) b.add(boxGeo(V(ax, 0, az), V(ax + f, H, az + f)), frame);
  for (const y of [0, H - f]) {
    b.add(boxGeo(V(x0, y, z0 - 0.005), V(x1, y + f, z0 + 0.03)), frame); b.add(boxGeo(V(x0, y, z1 - 0.03), V(x1, y + f, z1 + 0.005)), frame);
    b.add(boxGeo(V(x0 - 0.005, y, z0), V(x0 + 0.03, y + f, z1)), frame); b.add(boxGeo(V(x1 - 0.03, y, z0), V(x1 + 0.005, y + f, z1)), frame);
  }
  // travesaño en diagonal en las caras de adelante y atrás (+z / -z) y de los costados
  const diag = Math.hypot(L - 2 * f, H - 2 * f), ang = Math.atan2(H - 2 * f, L - 2 * f);
  const brace = new THREE.BoxGeometry(diag, f * 0.9, 0.03);
  for (const zz of [z0 - 0.01, z1 + 0.01]) b.add(brace.clone().rotateZ(ang).translate((x0 + x1) / 2, H / 2, zz), frame);
  for (const xx of [x0 - 0.01, x1 + 0.01]) b.add(brace.clone().rotateZ(-ang).rotateY(Math.PI / 2).translate(xx, H / 2, (z0 + z1) / 2), frame);
};
