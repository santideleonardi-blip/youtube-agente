// StickRider 25/12 (mejora diaria) — el pozo del patio del castillo de verdad (solo look real).
// Antes: un cilindro abierto con la piedra del muro estirada alrededor (cada "piedra" medía casi un metro y se veían
// rayas), dos listones y un techo de pirámide de 4 caras con las tejas de la casa. Ahora:
//  - brocal de sillares: 4 hiladas trabadas de bloques de piedra (cada uno con su tono, un poco salido o metido),
//    juntas oscuras entre bloque y bloque y una corona de losas más claras arriba, que vuela un poco;
//  - adentro, oscuro y hondo, con el agua negra abajo;
//  - armazón de madera: dos postes con jabalcones, torno (rodillo) con la soga enrollada y manivela de hierro,
//    soga que baja a un balde de duelas con zunchos y asa; otro balde en el piso;
//  - techito a dos aguas de tejuelas de madera (dibujadas una por una), con cumbrera, cabios a la vista y tablas abajo.
import * as THREE from "three";
import { Batch, lam, boxGeo, quad, V } from "./build";
import { ctex, rng } from "./paint";

const stone = (k: number) => lam(`wellStone${k}`, () => ({ color: "#b8ab98" }));   // real.ts: roca real triplanar teñida
const mortar = () => lam("wellMortar", () => ({ color: "#6a6258" }));
const deep = () => lam("wellDeep", () => ({ color: "#0b0d0e", side: THREE.DoubleSide }));
const post = () => lam("wellPostWood", () => ({ color: "#5e4030" }));   // madera triplanar (con "woodDark" los cantos chicos salían blancos)
const timber = () => lam("wellBeamWood", () => ({ color: "#6e4c32" }));
const staves = () => lam("wellBucketWood", () => ({ color: "#8a6440" }));
const rope = () => lam("ropeHemp", () => ({ color: "#8f7a58" }));
const ironM = () => {
  const m = lam("wellIron", () => ({ color: "#2e2a28" })) as THREE.MeshStandardMaterial;
  return m;
};

// tejuelas de madera: hileras trabadas, cada tejuela con su tono gris-marrón (madera vieja al sol), veta, borde de
// abajo más oscuro (sombra de la de arriba) y alguna con liquen
const shingleTex = () => ctex("wellShinglesT", 512, 512, (g, r) => {
  g.fillStyle = "#3a3028"; g.fillRect(0, 0, 512, 512);
  const rows = 8, rh = 512 / rows;
  for (let j = 0; j < rows; j++) {
    let x = -(r() * 40) - (j % 2) * 20;
    while (x < 512) {
      const w = 34 + r() * 40, y = j * rh, base = 92 + r() * 46;
      const R = Math.round(base * 1.02), G = Math.round(base * 0.9), B = Math.round(base * 0.76);
      g.fillStyle = `rgb(${R},${G},${B})`; g.fillRect(x + 1.5, y, w - 3, rh + 6);
      for (let k = 0; k < 7; k++) {                                   // veta
        g.fillStyle = `rgba(${r() < 0.5 ? "40,30,20" : "200,185,160"},${0.08 + r() * 0.1})`;
        g.fillRect(x + 3 + r() * (w - 6), y + r() * 10, 1 + r() * 1.5, rh * (0.5 + r() * 0.6));
      }
      const gr = g.createLinearGradient(0, y, 0, y + rh);
      gr.addColorStop(0, "rgba(0,0,0,0.45)"); gr.addColorStop(0.3, "rgba(0,0,0,0)"); gr.addColorStop(0.92, "rgba(255,240,220,0.05)"); gr.addColorStop(1, "rgba(255,240,220,0.15)");
      g.fillStyle = gr; g.fillRect(x + 1.5, y, w - 3, rh);
      if (r() < 0.18) { g.fillStyle = `rgba(96,110,70,${0.2 + r() * 0.25})`; g.beginPath(); g.ellipse(x + w * 0.5, y + rh * 0.75, w * 0.3, rh * 0.2, 0, 0, 7); g.fill(); }
      g.fillStyle = "rgba(0,0,0,0.55)"; g.fillRect(x, y, 1.5, rh);
      x += w;
    }
    g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(0, j * rh + rh - 2, 512, 2.5);
  }
});
const shingles = () => lam("wellShingle", () => ({ map: shingleTex(), color: "#ffffff", side: THREE.DoubleSide }));

/** sector de anillo cerrado (un sillar curvo): radios r0..r1, ángulos a0..a1, alturas y0..y1 */
const sector = (cx: number, cz: number, r0: number, r1: number, a0: number, a1: number, y0: number, y1: number, n = 3) => {
  const pos: number[] = [];
  const P = (r: number, a: number, y: number) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
  const tri = (a: number[], b: number[], c: number[]) => pos.push(...a, ...b, ...c);
  const qd = (a: number[], b: number[], c: number[], d: number[]) => { tri(a, b, c); tri(a, c, d); };
  for (let i = 0; i < n; i++) {
    const t0 = a0 + (a1 - a0) * (i / n), t1 = a0 + (a1 - a0) * ((i + 1) / n);
    qd(P(r1, t0, y0), P(r1, t0, y1), P(r1, t1, y1), P(r1, t1, y0));        // afuera
    qd(P(r0, t1, y0), P(r0, t1, y1), P(r0, t0, y1), P(r0, t0, y0));        // adentro
    qd(P(r0, t1, y1), P(r1, t1, y1), P(r1, t0, y1), P(r0, t0, y1));        // arriba
    qd(P(r0, t0, y0), P(r1, t0, y0), P(r1, t1, y0), P(r0, t1, y0));        // abajo
  }
  qd(P(r0, a0, y0), P(r0, a0, y1), P(r1, a0, y1), P(r1, a0, y0));          // cantos
  qd(P(r1, a1, y0), P(r1, a1, y1), P(r0, a1, y1), P(r0, a1, y0));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
};

/** viga entre dos puntos (sección cuadrada s) */
const beam = (b: Batch, a: THREE.Vector3, c: THREE.Vector3, s: number, m: THREE.Material) => {
  const d = new THREE.Vector3().subVectors(c, a), L = d.length();
  const g = new THREE.BoxGeometry(s, L, s);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  b.add(g.translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2), m);
};

/** balde de madera (duelas + 2 zunchos + asa) con la base en (x, y, z) */
export const woodBucket = (b: Batch, x: number, y: number, z: number, s = 1, tilt = 0) => {
  const H = 0.34 * s, R0 = 0.15 * s, R1 = 0.18 * s, M = new THREE.Matrix4().makeRotationZ(tilt).setPosition(x, y, z);
  const grp = { add: (g: THREE.BufferGeometry, m: THREE.Material) => b.add(g, m, M) };
  grp.add(new THREE.CylinderGeometry(R1, R0, H, 14, 1, true).translate(0, H / 2, 0), staves());
  grp.add(new THREE.CylinderGeometry(R1 - 0.015, R0 - 0.015, H * 0.98, 14, 1, true).translate(0, H / 2, 0), lam("barrelInside", () => ({ color: "#3a2818", side: THREE.DoubleSide })));
  grp.add(new THREE.CylinderGeometry(R0 - 0.01, R0 - 0.01, 0.02, 14).translate(0, 0.03, 0), staves());
  for (let k = 0; k < 14; k++) {                                        // ranuras entre duelas
    const a = (k / 14) * Math.PI * 2;
    grp.add(boxGeo(V(-0.004, 0, -0.004), V(0.004, H, 0.004)).translate(Math.cos(a) * ((R0 + R1) / 2 + 0.002), 0, Math.sin(a) * ((R0 + R1) / 2 + 0.002)), lam("barrelInside", () => ({ color: "#3a2818", side: THREE.DoubleSide })));
  }
  for (const t of [0.18, 0.8]) { const rr = R0 + (R1 - R0) * t + 0.004; grp.add(new THREE.CylinderGeometry(rr, rr, 0.03 * s, 18, 1, true).translate(0, t * H, 0), ironM()); }
  grp.add(new THREE.TorusGeometry(R1 + 0.005, 0.007 * s, 5, 16, Math.PI).translate(0, H, 0), ironM());
};

/** pozo con brocal de piedra, torno y techito, centrado en (x, z); el techo corre a lo largo de x */
export const realWell = (b: Batch, x: number, z: number) => {
  const r = rng(2512), R0 = 0.92, R1 = 1.3;
  // juntas: un cilindro oscuro apenas metido, que asoma entre los sillares
  b.add(new THREE.CylinderGeometry(R1 - 0.03, R1 - 0.02, 0.86, 40, 1, true).translate(x, 0.53, z), mortar());
  // zócalo de piedra oscura y rústica, más ancho, apenas asomando del piso (además tapa el serrucho de sombra que
  // aparecía al pie de los sillares claros con sol bajo)
  for (let i = 0; i < 11; i++) {
    const w = (Math.PI * 2) / 11, a0 = i * w + 0.006, a1 = (i + 1) * w - 0.006;
    b.add(sector(x, z, R0 + 0.05, R1 + 0.07 + (r() - 0.5) * 0.03, a0, a1, -0.02, 0.1 + (r() - 0.5) * 0.02), stone(4));
  }
  // 4 hiladas de sillares trabados
  const H = [0.1, 0.3, 0.52, 0.73, 0.94];
  for (let c = 0; c < 4; c++) {
    const n = 13 + (c % 2), off = (c % 2) * 0.5 + r() * 0.2;
    for (let i = 0; i < n; i++) {
      const w = (Math.PI * 2) / n, a0 = (i + off) * w + 0.0055, a1 = (i + 1 + off) * w - 0.0055 + (r() - 0.5) * 0.008;
      const out = (r() - 0.5) * 0.04, y0 = H[c] + 0.008, y1 = H[c + 1] - 0.008 + (r() - 0.5) * 0.012;
      b.add(sector(x, z, R0, R1 + out, a0, a1, y0, y1), stone(Math.floor(r() * 3)));
    }
  }
  // corona de losas claras, que vuela 6 cm hacia afuera
  const nc = 10;
  for (let i = 0; i < nc; i++) {
    const w = (Math.PI * 2) / nc, a0 = i * w + 0.25 + 0.01, a1 = (i + 1) * w + 0.25 - 0.01;
    b.add(sector(x, z, R0 - 0.04, R1 + 0.06 + (r() - 0.5) * 0.02, a0, a1, 0.94, 1.09 + (r() - 0.5) * 0.015, 4), stone(3));
  }
  // adentro: tubo oscuro y agua negra abajo
  b.add(new THREE.CylinderGeometry(R0 - 0.01, R0 - 0.01, 3.0, 28, 1, true).translate(x, -1.5 + 0.94, z), deep());
  b.add(new THREE.CircleGeometry(R0, 28).rotateX(-Math.PI / 2).translate(x, -1.4, z), lam("wellWaterDark", () => ({ color: "#05080a" })));
  // armazón: postes con base de piedra, jabalcones, travesaño de arriba
  const px = 1.12, top = 2.65;
  for (const s of [-1, 1]) {
    const X = x + s * px;
    b.add(boxGeo(V(X - 0.1, 0.9, z - 0.1), V(X + 0.1, top, z + 0.1)), post());
    beam(b, V(X - s * 0.02, top - 0.62, z), V(X - s * 0.5, top - 0.06, z), 0.08, post());      // jabalcón
    b.add(boxGeo(V(X - 0.13, 1.09, z - 0.13), V(X + 0.13, 1.17, z + 0.13)), timber());          // calzo sobre la corona
  }
  b.add(boxGeo(V(x - px - 0.24, top, z - 0.09), V(x + px + 0.24, top + 0.16, z + 0.09)), timber());   // cumbrera / travesaño
  // torno: rodillo con la soga enrollada, ejes y manivela de hierro (a la derecha)
  const ya = 1.78, ax = new THREE.CylinderGeometry(0.1, 0.1, 2 * px - 0.22, 14).rotateZ(Math.PI / 2);
  b.add(ax.translate(x, ya, z), timber());
  for (let k = -5; k <= 5; k++) b.add(new THREE.TorusGeometry(0.112, 0.016, 5, 14).rotateY(Math.PI / 2).translate(x + k * 0.034 - 0.12, ya, z), rope());
  b.add(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 8).rotateZ(Math.PI / 2).translate(x + px + 0.2, ya, z), ironM());
  b.add(boxGeo(V(x + px + 0.36, ya - 0.03, z - 0.03), V(x + px + 0.42, ya + 0.34, z + 0.03)), ironM());
  b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.24, 8).rotateZ(Math.PI / 2).translate(x + px + 0.5, ya + 0.32, z), timber());
  // soga que baja del rodillo al balde colgado sobre el agujero
  const by = 1.22;
  b.add(new THREE.CylinderGeometry(0.014, 0.014, ya - 0.1 - by - 0.34, 6).translate(x - 0.12, (ya - 0.1 + by + 0.34) / 2, z + 0.11), rope());
  woodBucket(b, x - 0.12, by, z + 0.11, 1);
  woodBucket(b, x + 1.55, 0, z + 0.85, 1.05, 0.0);                       // otro balde en el piso
  // techito a dos aguas de tejuelas: dos faldones con espesor, cabios a la vista y tablas abajo
  const ridgeY = top + 0.62, eaveY = top - 0.02, half = 1.18, L = px + 0.55;
  for (const s of [-1, 1]) {
    const zE = z + s * half, slope = Math.hypot(half, ridgeY - eaveY);
    const ang = Math.atan2(ridgeY - eaveY, half);
    const cz = (z + zE) / 2, cy = (ridgeY + eaveY) / 2, lift = 0.06;
    // uv en metros (512 px de textura = 1,4 m de techo); v = 0 en el alero
    const A = V(x - s * L, eaveY + lift, zE), B = V(x + s * L, eaveY + lift, zE), C = V(x + s * L, ridgeY + lift, z), D = V(x - s * L, ridgeY + lift, z);
    b.add(quad(A, B, C, D, 2 * L / 1.4, slope / 1.4), shingles());
    // tablas de abajo (oscuras) y canto del faldón
    const under = new THREE.BoxGeometry(2 * L, 0.04, slope + 0.05).rotateX(s * ang).translate(x, cy + 0.03, cz);
    b.add(under, lam("wellBoardWood", () => ({ color: "#4a3424" })));
    // cabios que asoman bajo el alero
    for (let k = -3; k <= 3; k++) beam(b, V(x + k * (L / 3.3), ridgeY - 0.02, z), V(x + k * (L / 3.3), eaveY - 0.08, zE + s * 0.06), 0.07, post());
    // tabla de borde (frontis) en cada punta del faldón
    for (const e of [-1, 1]) beam(b, V(x + e * (L + 0.02), ridgeY + 0.05, z), V(x + e * (L + 0.02), eaveY - 0.0, zE + s * 0.05), 0.06, timber());
  }
  b.add(boxGeo(V(x - L - 0.05, ridgeY + 0.02, z - 0.08), V(x + L + 0.05, ridgeY + 0.14, z + 0.08)), timber());   // caballete
};
