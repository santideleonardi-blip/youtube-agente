// StickRider 14/12 — barco de verdad (solo look real). Antes, en el set "sea", la vela era una chapa gris plana con
// la textura de revoque repetida, la cubierta eran las tablas rojizas del casco, la borda un listón suelto, la proa un
// cono de 4 caras y el barco de lejos una caja con un cartel. Ahora:
//  - velas de lona hinchadas por el viento (malla curva: panza, pujamen con curva, arrugas suaves), con paños
//    cosidos, relingas, fajas de rizos con sus puntos, manchas de uso; vela mayor + gavia arriba, cada una en su verga;
//  - palo con cofa, mastelero, zunchos; obenques a cada banda con flechastes (la "escalera" de cuerdas), estays a proa y
//    popa, escotas que bajan de los puños de la vela a la borda, bauprés;
//  - casco con proa curva de verdad (no un cono), borda maciza con regala y barraganetes, cubierta de tablas grises
//    gastadas (textura real de piso) que corren de proa a popa, escotilla con enjaretado y adujas de cabo;
//  - el barco de lejos es el mismo modelo, de costado.
import * as THREE from "three";
import { Batch, lam, boxGeo, V } from "./build";
import { ctex, planksHD } from "./paint";

type B = { add: (g: THREE.BufferGeometry, m: THREE.Material, mm?: THREE.Matrix4) => void };
/** un Batch que mueve todo lo que se le agrega con la matriz M */
export const moved = (b: B, M: THREE.Matrix4): B => ({ add: (g, m, mm) => b.add(g, m, mm ? M.clone().multiply(mm) : M) });

const hullM = () => lam("hull", () => ({ map: planksHD() }));
const deckM = () => lam("deckPlanks", () => ({ color: "#ffffff" }));                 // real.ts: piso de tablas gastadas
const railM = () => lam("woodDark", () => ({ color: "#8a5a3c" }));
const mastM = () => lam("woodMast", () => ({ color: "#9a6a42" }));
const ropeM = () => lam("ropeTar", () => ({ color: "#3a2f24" }));
const ropeL = () => lam("ropeHemp", () => ({ color: "#8f7a58" }));
const ironM = () => lam("ironDark", () => ({ color: "#26232a" }));

/** lona de vela: paños verticales cosidos, relingas, fajas de rizos con sus puntos, manchas y desgaste */
const canvasTex = () => ctex("sailCloth", 512, 512, (g, r) => {
  g.fillStyle = "#ebe2cb"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {   // grano de la lona
    const v = 200 + Math.floor(r() * 45);
    g.fillStyle = `rgba(${v},${v - 8},${v - 26},0.10)`; g.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 2);
  }
  const panels = 11;
  for (let k = 0; k < panels; k++) {   // cada paño con su tono
    const x0 = (k / panels) * 512, w = 512 / panels, t = (r() - 0.5) * 16;
    g.fillStyle = t > 0 ? `rgba(255,250,235,${t / 90})` : `rgba(120,100,70,${-t / 110})`; g.fillRect(x0, 0, w, 512);
  }
  for (let k = 1; k < panels; k++) {   // costuras: doble pespunte
    const x = (k / panels) * 512;
    g.fillStyle = "rgba(150,130,95,0.55)"; g.fillRect(x - 1.5, 0, 1.4, 512);
    g.fillStyle = "rgba(255,252,240,0.45)"; g.fillRect(x + 0.4, 0, 1.2, 512);
    g.fillStyle = "rgba(150,130,95,0.35)"; g.fillRect(x + 3, 0, 1, 512);
  }
  // relingas (borde reforzado) y refuerzos en los puños
  g.fillStyle = "rgba(140,118,84,0.65)"; g.fillRect(0, 0, 512, 9); g.fillRect(0, 503, 512, 9); g.fillRect(0, 0, 8, 512); g.fillRect(504, 0, 8, 512);
  g.fillStyle = "rgba(160,140,100,0.35)";
  for (const [cx, cy] of [[0, 512], [512, 512], [0, 0], [512, 0]]) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx === 0 ? 70 : 442, cy); g.lineTo(cx, cy === 0 ? 70 : 442); g.fill(); }
  // fajas de rizos con sus puntos (cabitos colgando)
  for (const y of [88, 150]) {
    g.fillStyle = "rgba(150,128,92,0.45)"; g.fillRect(0, y - 3, 512, 6);
    for (let x = 18; x < 500; x += 24) { g.fillStyle = "rgba(95,78,55,0.8)"; g.fillRect(x, y - 2, 2, 14 + r() * 6); }
  }
  // manchas de uso: más sucia abajo, alguna mancha de agua
  const gr = g.createLinearGradient(0, 260, 0, 512); gr.addColorStop(0, "rgba(110,95,70,0)"); gr.addColorStop(1, "rgba(110,95,70,0.22)");
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14; i++) {
    const x = r() * 512, y = 120 + r() * 380, rr = 10 + r() * 40;
    const rg = g.createRadialGradient(x, y, 0, x, y, rr); rg.addColorStop(0, "rgba(120,100,70,0.12)"); rg.addColorStop(1, "rgba(120,100,70,0)");
    g.fillStyle = rg; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  // un parche cosido
  g.fillStyle = "rgba(225,212,180,1)"; g.fillRect(300, 330, 40, 34);
  g.strokeStyle = "rgba(130,110,80,0.6)"; g.lineWidth = 1.2; g.setLineDash([3, 3]); g.strokeRect(302, 332, 36, 30); g.setLineDash([]);
});
const sailM = () => lam("sailCloth", () => ({ map: canvasTex(), color: "#ffffff", side: THREE.DoubleSide }));

/** enjaretado de la escotilla: rejilla de madera con agujeros oscuros */
const gratingTex = () => ctex("hatchGrating", 256, 256, (g) => {
  g.fillStyle = "#1a1510"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 3 ? "#8a6a48" : "#7c5e40"; g.fillRect(i * 32, j * 32, 32, 9); g.fillRect(i * 32, j * 32, 9, 32); }
});

/** cilindro de p a q (cabos, palos, vergas) */
export const spar = (b: B, p: THREE.Vector3, q: THREE.Vector3, r0: number, r1: number, mat: THREE.Material, seg = 6) => {
  const d = new THREE.Vector3().subVectors(q, p), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, seg, 1, true);
  const m = new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1));
  b.add(g, mat, m);
};

/** vela cuadra colgada de una verga: arriba en yTop, alto h, ancho arriba wT y abajo wB, en el plano z = z0,
 *  hinchada hacia -z (proa) con una panza de `belly` metros. Devuelve los dos puños de abajo. */
const squareSail = (b: B, yTop: number, h: number, wT: number, wB: number, z0: number, belly: number, seed: number) => {
  const NU = 22, NV = 18, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const P = (u: number, v: number) => {
    const half = (wT + (wB - wT) * v) / 2, x = (u - 0.5) * 2 * half;
    const su = Math.sin(Math.PI * u);
    let y = yTop - v * h + 0.42 * su * Math.pow(v, 6);                        // pujamen con curva hacia arriba
    const fv = Math.sin(v * Math.PI * 0.72) / Math.sin(0.72 * Math.PI);       // la panza crece hacia abajo
    let z = z0 - belly * Math.pow(su, 0.75) * fv;
    // arrugas suaves (diagonales desde los puños) y algo de flameo
    z += 0.05 * Math.sin(9 * u + 6 * v + seed) * su * v + 0.035 * Math.sin(17 * u - 11 * v + seed * 2) * su;
    y += 0.03 * Math.sin(13 * u + seed) * v;
    return [x, y, z];
  };
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    const u = i / NU, v = j / NV; pos.push(...P(u, v)); uv.push(u, 1 - v);
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
    const a = j * (NU + 1) + i, c = a + NU + 1;
    idx.push(a, c, a + 1, a + 1, c, c + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  b.add(g, sailM());
  // relinga de abajo (cabo que bordea el pujamen)
  for (let i = 0; i < NU; i += 2) { const p0 = P(i / NU, 1), p1 = P(Math.min(1, (i + 2) / NU), 1); spar(b, V(p0[0], p0[1], p0[2]), V(p1[0], p1[1], p1[2]), 0.025, 0.025, ropeL(), 4); }
  const l = P(0, 1), r = P(1, 1);
  return [V(l[0], l[1], l[2]), V(r[0], r[1], r[2])];
};

/** media manga del casco a la altura de z (proa curva de z = -9 a z = -14.5) */
// 15/12: proa en punta (parábola: sale tangente al costado y termina en ángulo). Antes era media elipse y, vista
// desde afuera en el plano de presentación, la proa parecía una bañera redonda.
const halfW = (z: number) => (z >= -9 ? 4 : 4 * Math.max(0, 1 - Math.pow((-9 - z) / 5.5, 1.7)));
const BOW: number[] = []; for (let k = 0; k <= 12; k++) BOW.push(-9 - 5.5 * Math.pow(k / 12, 0.8));

/** el barco entero, con la cubierta en y = 1.2 y el palo en z = -3, en coordenadas locales (b ya movido) */
export const realShip = (b0: B, M: THREE.Matrix4, far = false) => {
  const b = moved(b0, M);
  const DY = 1.2, BUL = 1.0;                       // cubierta y alto de la borda
  // ---- contorno de la cubierta: popa (z = 9) a proa (z = -14.5) ----
  const zs = [9, 6, 3, 0, -3, -6, ...BOW];
  // ---- casco: costados de y = -3 a la regala, con tablas (UV en metros) ----
  for (const s of [-1, 1]) {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    let arc = 0;
    zs.forEach((z, k) => {
      if (k) arc += Math.hypot(z - zs[k - 1], halfW(z) - halfW(zs[k - 1]));
      const w = halfW(z), sheer = 0.25 * Math.pow(Math.max(0, -z - 4) / 10.5, 2);   // arrufo: la proa sube
      for (const [y, kk] of [[-3, 0.86], [DY + BUL + sheer, 1]] as const) { pos.push(s * w * kk, y, z); uv.push(arc / 2, (y + 3) / 2); }
    });
    for (let k = 0; k < zs.length - 1; k++) { const a = k * 2; idx.push(...(s > 0 ? [a, a + 2, a + 1, a + 1, a + 2, a + 3] : [a, a + 1, a + 2, a + 1, a + 3, a + 2])); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    b.add(g, hullM());
    // cara de adentro de la borda (un poco más adentro) y regala arriba
    const pin: number[] = [], uin: number[] = [], iin: number[] = [];
    zs.forEach((z, k) => {
      const w = halfW(z) - 0.12, sheer = 0.25 * Math.pow(Math.max(0, -z - 4) / 10.5, 2);
      for (const y of [DY, DY + BUL + sheer]) { pin.push(s * Math.max(0, w), y, z); uin.push(z / 2, y / 2); }
      if (k && w > 0.05) {
        const w0 = halfW(zs[k - 1]) - 0.12, y0 = DY + BUL + 0.25 * Math.pow(Math.max(0, -zs[k - 1] - 4) / 10.5, 2);
        spar(b, V(s * (w0 + 0.05), y0 + 0.04, zs[k - 1]), V(s * (w + 0.05), DY + BUL + sheer + 0.04, z), 0.11, 0.11, railM(), 4);   // regala
      }
    });
    for (let k = 0; k < zs.length - 1; k++) { const a = k * 2; iin.push(...(s < 0 ? [a, a + 2, a + 1, a + 1, a + 2, a + 3] : [a, a + 1, a + 2, a + 1, a + 3, a + 2])); }
    const gi = new THREE.BufferGeometry();
    gi.setAttribute("position", new THREE.Float32BufferAttribute(pin, 3)); gi.setAttribute("uv", new THREE.Float32BufferAttribute(uin, 2));
    gi.setIndex(iin); gi.computeVertexNormals();
    b.add(gi, railM());
    // barraganetes: postes de la borda por dentro
    if (!far) for (let z = 8; z > -12.5; z -= 1.3) {
      const w = halfW(z) - 0.17;
      if (w < 0.4) continue;
      b.add(boxGeo(V(s * w - 0.06, DY, z - 0.07), V(s * w + 0.06, DY + BUL + 0.02, z + 0.07)), railM());
    }
    // cinta: una franja oscura a lo largo del casco, por afuera
    for (let k = 1; k < zs.length; k++) {
      const z0 = zs[k - 1], z1 = zs[k];
      spar(b, V(s * (halfW(z0) * 0.995 + 0.04), DY - 0.15, z0), V(s * (halfW(z1) * 0.995 + 0.04), DY - 0.15, z1), 0.09, 0.09, lam("hullWale", () => ({ color: "#2e2620" })), 4);
    }
  }
  // ---- cubierta: tablas que corren de proa a popa (UV en metros, 1 foto = 1,4 m) ----
  {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    zs.forEach((z) => { const w = halfW(z) - 0.1; for (const s of [-1, 1]) { pos.push(s * Math.max(0, w), DY + 0.005, z); uv.push(s * w / 1.4, z / 1.4); } });
    for (let k = 0; k < zs.length - 1; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    b.add(g, deckM());
  }
  // ---- arboladura: palo, cofa, mastelero, vergas y velas ----
  const MZ = -3, top = DY + 16;
  spar(b, V(0, DY, MZ), V(0, DY + 10.6, MZ), 0.27, 0.22, mastM(), 12);
  b.add(new THREE.CylinderGeometry(1.05, 0.9, 0.16, 14).translate(0, DY + 10.6, MZ), railM());        // cofa
  spar(b, V(0, DY + 10.2, MZ), V(0, top + 0.6, MZ), 0.15, 0.1, mastM(), 10);                         // mastelero
  for (const y of [2.5, 4.5, 6.5, 8.5]) b.add(new THREE.CylinderGeometry(0.285, 0.285, 0.09, 12).translate(0, DY + y, MZ), ironM());   // zunchos
  const yard = (y: number, half: number) => {
    spar(b, V(-half, y, MZ - 0.35), V(0, y, MZ - 0.35), 0.06, 0.13, mastM(), 8);
    spar(b, V(0, y, MZ - 0.35), V(half, y, MZ - 0.35), 0.13, 0.06, mastM(), 8);
  };
  yard(DY + 9.6, 4.6); yard(DY + 15.2, 3.4);
  const [cl, cr] = squareSail(b, DY + 9.5, 6.4, 8.6, 9.0, MZ - 0.42, 1.25, 1.3);       // vela mayor
  const [tl, tr] = squareSail(b, DY + 15.1, 4.9, 6.3, 8.2, MZ - 0.42, 0.95, 4.1);      // gavia
  // escotas: de los puños de la mayor a la borda; brazas de la gavia a los penoles de la verga de abajo
  spar(b, cl, V(-3.75, DY + BUL, 0.5), 0.022, 0.022, ropeL(), 4);
  spar(b, cr, V(3.75, DY + BUL, 0.5), 0.022, 0.022, ropeL(), 4);
  spar(b, tl, V(-4.4, DY + 9.6, MZ - 0.35), 0.02, 0.02, ropeL(), 4);
  spar(b, tr, V(4.4, DY + 9.6, MZ - 0.35), 0.02, 0.02, ropeL(), 4);
  // ---- jarcia firme: obenques con flechastes a cada banda, estays ----
  for (const s of [-1, 1]) {
    const head = V(s * 0.3, DY + 10.5, MZ), feet = [-4.6, -3.4, -2.2, -1.0].map((z) => V(s * 4.1, DY + BUL - 0.05, z));
    const tops = feet.map((f, k) => V(s * 0.32, DY + 10.5 - k * 0.04, MZ + (f.z - MZ) * 0.08));
    feet.forEach((f, k) => spar(b, tops[k], f, 0.028, 0.028, ropeM(), 4));
    if (!far) for (let y = DY + BUL + 0.45; y < DY + 9.9; y += 0.42) {    // flechastes
      const t = (y - (DY + BUL)) / (head.y - (DY + BUL));
      const a = tops[0].clone().lerp(feet[0], 1 - t), c = tops[3].clone().lerp(feet[3], 1 - t);
      spar(b, a, c, 0.014, 0.014, ropeM(), 3);
    }
    // obenques del mastelero a la cofa
    spar(b, V(s * 0.12, top - 0.6, MZ), V(s * 1.0, DY + 10.68, MZ + 0.3), 0.02, 0.02, ropeM(), 4);
    spar(b, V(s * 0.12, top - 0.6, MZ), V(s * 1.0, DY + 10.68, MZ - 0.3), 0.02, 0.02, ropeM(), 4);
    // brandales hacia popa
    spar(b, V(s * 0.1, top - 0.2, MZ), V(s * 3.95, DY + BUL, 6.5), 0.02, 0.02, ropeM(), 4);
  }
  // bauprés y estays a proa
  const bowTip = V(0, DY + 1.35, -14.4), bsEnd = V(0, DY + 3.6, -21);
  spar(b, bowTip.clone().add(V(0, -0.3, 2.5)), bsEnd, 0.15, 0.07, railM(), 10);
  spar(b, V(0, DY + 10.4, MZ - 0.2), bowTip.clone().add(V(0, 0.4, -0.8)), 0.035, 0.035, ropeM(), 4);
  spar(b, V(0, top, MZ - 0.1), bsEnd, 0.028, 0.028, ropeM(), 4);
  if (far) {   // de lejos: espejo de popa y relleno del casco (el barco principal no los lleva: la cámara está justo detrás de la popa)
    b.add(boxGeo(V(-3.9, -3, -9), V(3.9, DY, 9), 2), hullM());
    b.add(boxGeo(V(-4, -3, 8.9), V(4, DY + BUL + 0.1, 9.15), 2), hullM());
    b.add(boxGeo(V(-4.05, DY + BUL + 0.1, 8.85), V(4.05, DY + BUL + 0.25, 9.2)), railM());
    return;
  }
  // ---- en cubierta: escotilla con enjaretado (entre el palo y la proa) y adujas de cabo ----
  b.add(boxGeo(V(-1.1, DY, -7.6), V(1.1, DY + 0.42, -5.6)), railM());
  b.add(boxGeo(V(-0.98, DY + 0.42, -7.48), V(0.98, DY + 0.44, -5.72)), lam("hatchGrating", () => ({ map: gratingTex(), color: "#ffffff" })));
  for (const [x, z] of [[0.75, -2.2], [-0.8, -3.9], [3.1, -1.7]]) {
    for (let k = 0; k < 4; k++) b.add(new THREE.TorusGeometry(0.3 - k * 0.045, 0.035, 5, 18).rotateX(Math.PI / 2).translate(x, DY + 0.035 + k * 0.05, z), ropeL());
  }
  // cabilla: barra con cabillas al pie del palo
  b.add(boxGeo(V(-0.8, DY + 0.75, MZ + 0.5), V(0.8, DY + 0.85, MZ + 0.62)), railM());
  for (const x of [-0.7, -0.4, 0.4, 0.7]) b.add(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 5).translate(x, DY + 0.82, MZ + 0.56), railM());
  for (const x of [-0.75, 0.75]) b.add(boxGeo(V(x - 0.06, DY, MZ + 0.5), V(x + 0.06, DY + 0.85, MZ + 0.62)), railM());
};
