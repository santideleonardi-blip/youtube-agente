// StickRider 13/12 — castillo de verdad (solo look real). Antes, en el patio del castillo, el portón era un rectángulo
// negro, las ventanas de la torre cuadrados negros, la alfombra una lámina roja lisa que terminaba en el piso, el trono
// unas cajas rojas con una bola amarilla y los estandartes chapas planas. Ahora:
//  - portón con arco de dovelas de piedra clara, jambas y puerta doble de tablas con bandas y clavos de hierro y aldabas;
//  - ventanas góticas (arco en punta) con marco de piedra, alféizar y vidrio emplomado en rombos que de noche se enciende;
//  - alfombra real de terciopelo con guardas doradas que sube la escalinata (pisada y contrahuella) hasta el trono;
//  - trono de madera tallada: respaldo alto en punta, patas y brazos con remates dorados, almohadón y respaldo de tela;
//  - estandartes de tela con pliegues, cola en V y barral de hierro con remates.
import * as THREE from "three";
import { Batch, lam, boxGeo, quad, V } from "./build";
import { ctex } from "./paint";
import { NIGHT_GLOW } from "./city";

const glow = (m: THREE.Material) => { if (!NIGHT_GLOW.includes(m)) NIGHT_GLOW.push(m); return m; };
export const trimStone = () => lam("trimCastleStone", () => ({ color: "#d8cfbf" }));      // piedra clara de marcos y dovelas
const iron = () => lam("ironDark", () => ({ color: "#26232a" }));
const goldM = () => lam("goldMetal", () => ({ color: "#d9a53a" }));
const doorWood = () => lam("woodDoorCastle", () => ({ color: "#5e3a22" }));
const throneWood = () => lam("woodThrone", () => ({ color: "#4a2a18" }));

/** contorno de arco (medio punto si pointed = 0; en punta si > 0) de ancho w, desde y0, como lista de puntos */
export const archPts = (w: number, y0: number, pointed: number, n = 14) => {
  const r = w / 2, pts: THREE.Vector2[] = [];
  if (!pointed) for (let i = 0; i <= n; i++) { const a = Math.PI - (i / n) * Math.PI; pts.push(new THREE.Vector2(Math.cos(a) * r, y0 + Math.sin(a) * r)); }
  else {
    // arco ojival: dos arcos de radio R centrados a ±(R - r) del eje
    const R = r * (1 + pointed), c = R - r;
    for (let i = 0; i <= n; i++) { const t = i / n; const a = Math.PI - t * Math.acos(c / R); pts.push(new THREE.Vector2(c + Math.cos(a) * R, y0 + Math.sin(a) * R)); }
    for (let i = n - 1; i >= 0; i--) { const p = pts[i]; pts.push(new THREE.Vector2(-p.x, p.y)); }
  }
  return pts;
};

/** silueta de una abertura (rectángulo + arco) como Shape, centrada en x = 0, pie en y = 0 */
export const openingShape = (w: number, h: number, pointed: number) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h);
  const a = archPts(w, h, pointed);
  for (let i = a.length - 1; i >= 0; i--) s.lineTo(a[i].x, a[i].y);
  s.lineTo(-w / 2, 0);
  return s;
};

/** marco de piedra alrededor de una abertura: jambas de bloques alternados + dovelas siguiendo el arco */
export const stoneFrame = (b: Batch, x: number, y: number, z: number, w: number, h: number, pointed: number, depth: number, t: number) => {
  const st = trimStone();
  // jambas: bloques alternados (uno sobresale más), como sillares
  const nb = Math.max(2, Math.round(h / 0.55));
  for (let i = 0; i < nb; i++) {
    const y0 = y + (i / nb) * h, y1 = y + ((i + 1) / nb) * h - 0.025, e = i % 2 ? t * 1.35 : t;
    for (const s of [-1, 1]) {
      const xi = x + s * w / 2, xo = xi + s * e;
      b.add(boxGeo(V(Math.min(xi, xo), y0, z), V(Math.max(xi, xo), y1, z + depth)), st);
    }
  }
  // dovelas: cuñas entre el arco de adentro y uno de afuera
  const inner = archPts(w, y + h, pointed, 9), outer = archPts(w + 2 * t * 1.15, y + h, pointed, 9);
  for (let i = 0; i < inner.length - 1; i++) {
    const a = inner[i], bb = inner[i + 1], c = outer[i + 1], d = outer[i];
    const sh = new THREE.Shape([a, bb, c, d].map((p) => new THREE.Vector2(p.x, p.y)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: depth + (i % 2 ? 0.04 : 0), bevelEnabled: false });
    g.translate(x, 0, z); b.add(g, st);
  }
};

/** portón del patio: arco de piedra + puerta doble de tablas con herrajes. Centro x, cara del muro en zWall (mira a +z) */
export const castleGate = (b: Batch, x: number, zWall: number, w = 4.6, h = 4.6) => {   // 18/12: w, h para la puerta de la capilla
  const z = zWall, big = w > 3;
  stoneFrame(b, x, 0, z, w, h, 0, big ? 0.42 : 0.3, big ? 0.55 : 0.34);
  // fondo oscuro del hueco (por si se ve entre el marco y la puerta) y la puerta, apenas metida
  const holeG = new THREE.ShapeGeometry(openingShape(w, h, 0), 16); holeG.translate(x, 0, z + 0.01);
  b.add(holeG, lam("slit", () => ({ color: "#2a2230" })));
  const wd = doorWood(), ir = iron();
  const topAt = (px: number) => {   // altura del arco a la altura px
    const r = w / 2; return h + Math.sqrt(Math.max(0, r * r - px * px));
  };
  // tablas verticales (con una ranura entre cada una), cada una hasta el arco
  const nP = big ? 12 : 7, pw = w / nP;
  for (let i = 0; i < nP; i++) {
    const x0 = -w / 2 + i * pw + 0.012, x1 = x0 + pw - 0.024;
    const top = Math.min(topAt(x0), topAt(x1)) - 0.02;
    const dz = (i * 37 % 5) * 0.004;
    b.add(boxGeo(V(x + x0, 0.02, z + 0.04 + dz), V(x + x1, top, z + 0.12 + dz)), wd);
  }
  // junta del medio
  b.add(boxGeo(V(x - 0.03, 0.02, z + 0.12), V(x + 0.03, h + w / 2 - 0.05, z + 0.15)), ir);
  // bandas de hierro horizontales con remate en flor de lis (rombo) y clavos
  for (const yb of big ? [0.7, 2.1, 3.5, 4.9] : [0.45, h * 0.62, h + w * 0.22]) for (const s of [-1, 1]) {
    const xa = s > 0 ? 0.12 : -w / 2 + 0.15, xb = s > 0 ? w / 2 - 0.15 : -0.12;
    b.add(boxGeo(V(x + xa, yb - 0.07, z + 0.13), V(x + xb, yb + 0.07, z + 0.16)), ir);
    const tip = s > 0 ? x + xa : x + xb;
    b.add(new THREE.OctahedronGeometry(0.14).scale(1.2, 1, 0.25).translate(tip, yb, z + 0.15), ir);
    for (let u = xa + 0.2; u < xb - 0.05; u += 0.38) b.add(new THREE.SphereGeometry(0.035, 6, 4).translate(x + u, yb, z + 0.165), ir);
  }
  // aldabas
  for (const s of [-1, 1]) {
    const ka = big ? 2.75 : h * 0.47, kx = big ? 0.45 : 0.22, kr = big ? 0.2 : 0.12;
    b.add(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 10).rotateX(Math.PI / 2).translate(x + s * kx, ka, z + 0.17), ir);
    b.add(new THREE.TorusGeometry(kr, 0.03, 6, 18).translate(x + s * kx, ka - kr, z + 0.2), ir);
  }
  // umbral de piedra
  if (big) b.add(boxGeo(V(x - w / 2 - 0.7, 0, z), V(x + w / 2 + 0.7, 0.14, z + 0.62)), trimStone());
};

/** vidrio emplomado: rombos de vidrio verdoso/ámbar con varillas de plomo oscuras */
const leaded = () => ctex("leadedGlassT", 256, 512, (g, r) => {
  g.fillStyle = "#1c1e22"; g.fillRect(0, 0, 256, 512);
  const cw = 64, ch = 88;
  for (let j = -1; j < 512 / ch * 2 + 2; j++) for (let i = -1; i < 256 / cw + 2; i++) {
    const cx = i * cw + (j % 2 ? cw / 2 : 0), cy = j * ch / 2;
    const tone = r();
    const col = tone < 0.6 ? `rgb(${70 + r() * 25},${88 + r() * 25},${92 + r() * 20})` : tone < 0.85 ? `rgb(${120 + r() * 30},${100 + r() * 20},${60 + r() * 15})` : `rgb(${60 + r() * 20},${70 + r() * 20},${105 + r() * 25})`;
    g.fillStyle = col;
    g.beginPath(); g.moveTo(cx, cy - ch / 2 + 4); g.lineTo(cx + cw / 2 - 4, cy); g.lineTo(cx, cy + ch / 2 - 4); g.lineTo(cx - cw / 2 + 4, cy); g.closePath(); g.fill();
    // reflejo suave arriba a la izquierda de cada vidrio
    g.fillStyle = "rgba(255,255,255,.10)"; g.beginPath(); g.moveTo(cx, cy - ch / 2 + 8); g.lineTo(cx - cw / 2 + 10, cy); g.lineTo(cx - 6, cy - 4); g.closePath(); g.fill();
  }
});

export const leadGlass = () => glow(lam("castleGlassLead", () => ({ map: leaded(), emissiveMap: leaded(), color: "#ffffff", emissive: new THREE.Color("#ffc070") })));

/** ventana gótica en una pared que mira a +z (cara en zWall): marco de piedra, alféizar, vidrio emplomado y parteluz */
export const castleWindow = (b: Batch, x: number, y: number, zWall: number, w = 1.25, h = 1.7) => {
  stoneFrame(b, x, y, zWall, w, h, 0.6, 0.28, 0.24);
  const gg = new THREE.ShapeGeometry(openingShape(w, h, 0.6), 12);
  // uv: 0..1 sobre el alto total para que los rombos no se estiren
  const pos = gg.attributes.position, uv = gg.attributes.uv, H = h + w;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / 1.3, pos.getY(i) / H * (H / 2.6));
  gg.translate(x, y, zWall + 0.06);
  b.add(gg, leadGlass());
  // parteluz (columnita del medio) y alféizar
  b.add(boxGeo(V(x - 0.05, y, zWall + 0.06), V(x + 0.05, y + h + w * 0.35, zWall + 0.16)), trimStone());
  b.add(boxGeo(V(x - w / 2 - 0.35, y - 0.16, zWall), V(x + w / 2 + 0.35, y, zWall + 0.38)), trimStone());
};

/** terciopelo rojo con guardas doradas a los costados (la textura se repite a lo largo) */
const velvet = () => ctex("royalCarpetT", 256, 512, (g, r) => {
  g.fillStyle = "#7e1820"; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? "rgba(40,0,6,.10)" : "rgba(200,60,70,.07)"; g.fillRect(r() * 256, r() * 512, 2 + r() * 3, 1 + r() * 2); }
  for (const x0 of [10, 222]) {            // guarda dorada: banda + rombos
    g.fillStyle = "#c9962e"; g.fillRect(x0, 0, 24, 512);
    g.fillStyle = "#7e1820"; g.fillRect(x0 + 4, 0, 16, 512);
    g.fillStyle = "#d8a63a";
    for (let y = 0; y < 512; y += 32) { g.beginPath(); g.moveTo(x0 + 12, y + 4); g.lineTo(x0 + 19, y + 16); g.lineTo(x0 + 12, y + 28); g.lineTo(x0 + 5, y + 16); g.closePath(); g.fill(); }
  }
  g.fillStyle = "#c9962e"; g.fillRect(0, 0, 5, 512); g.fillRect(251, 0, 5, 512);          // borde
  g.fillStyle = "rgba(216,166,58,.55)";                                                     // flores de lis chiquitas en el campo
  for (let y = 40; y < 512; y += 128) for (const x of [90, 166]) { const yy = y + (x > 128 ? 64 : 0); g.beginPath(); g.arc(x, yy, 7, 0, 7); g.fill(); g.fillRect(x - 2, yy + 6, 4, 10); }
});

/** alfombra real: desde zFar (pie de la escalinata) hasta zNear sobre el piso, y sube los escalones hasta el trono.
 *  steps: [frente z, alto y] de cada escalón de abajo hacia arriba; topZ: hasta dónde llega arriba */
export const royalCarpet = (b: Batch, x: number, zNear: number, steps: [number, number][], topZ: number, w = 2.2) => {
  const mat = lam("carpetRoyal", () => ({ map: velvet(), color: "#b07070" }));
  const L = 2.2;   // largo de una repetición
  const strip = (z0: number, z1: number, y: number) => b.add(quad(V(x - w / 2, y, z0), V(x + w / 2, y, z0), V(x + w / 2, y, z1), V(x - w / 2, y, z1), 1, Math.abs(z0 - z1) / L), mat);
  // en el piso, con un borde de espesor (se ve como una alfombra apoyada, no una calcomanía)
  const z0 = steps[0][0];
  strip(zNear, z0, 0.03);
  for (const s of [-1, 1]) b.add(quad(V(x + s * w / 2, 0.0, s > 0 ? z0 : zNear), V(x + s * w / 2, 0.0, s > 0 ? zNear : z0), V(x + s * w / 2, 0.03, s > 0 ? zNear : z0), V(x + s * w / 2, 0.03, s > 0 ? z0 : zNear)), lam("carpetEdge", () => ({ color: "#c9962e" })));
  b.add(quad(V(x - w / 2, 0, zNear), V(x + w / 2, 0, zNear), V(x + w / 2, 0.03, zNear), V(x - w / 2, 0.03, zNear)), lam("carpetEdge", () => ({ color: "#c9962e" })));
  let yPrev = 0;
  for (let i = 0; i < steps.length; i++) {
    const [zf, yt] = steps[i], zb = i + 1 < steps.length ? steps[i + 1][0] : topZ;
    // contrahuella (cara vertical del escalón, mirando a +z) y pisada
    b.add(quad(V(x - w / 2, yPrev, zf + 0.012), V(x + w / 2, yPrev, zf + 0.012), V(x + w / 2, yt + 0.012, zf + 0.012), V(x - w / 2, yt + 0.012, zf + 0.012), 1, (yt - yPrev) / L), mat);
    strip(zf + 0.012, zb, yt + 0.012);
    yPrev = yt;
  }
};

/** trono de madera tallada con remates dorados y tapizado rojo; frente mirando a +z, centro (x, y del asiento base, z) */
export const castleThrone = (b: Batch, x: number, y: number, z: number, cloth: THREE.Material) => {
  const wd = throneWood(), gd = goldM();
  const W = 1.5, D = 1.1, seat = 0.62;
  // base / cajón del asiento con zócalo
  b.add(boxGeo(V(x - W / 2 - 0.05, y, z - D / 2 - 0.05), V(x + W / 2 + 0.05, y + 0.12, z + D / 2 + 0.05)), wd);
  b.add(boxGeo(V(x - W / 2, y + 0.12, z - D / 2), V(x + W / 2, y + seat, z + D / 2)), wd);
  b.add(boxGeo(V(x - W / 2 + 0.08, y + 0.2, z + D / 2), V(x + W / 2 - 0.08, y + seat - 0.08, z + D / 2 + 0.02)), lam("woodThronePanel", () => ({ color: "#3a2012" })));
  b.add(boxGeo(V(x - W / 2 - 0.02, y + seat - 0.05, z + D / 2 - 0.02), V(x + W / 2 + 0.02, y + seat, z + D / 2 + 0.03)), gd);
  // almohadón (bordes redondeados)
  const cush = new THREE.BoxGeometry(W - 0.16, 0.18, D - 0.2, 6, 2, 6);
  const p = cush.attributes.position;
  for (let i = 0; i < p.count; i++) { const px = p.getX(i), pz = p.getZ(i), py = p.getY(i); const k = 1 - 0.12 * Math.pow(Math.max(Math.abs(px) / ((W - 0.16) / 2), Math.abs(pz) / ((D - 0.2) / 2)), 4); p.setY(i, py * k + (py > 0 ? 0.03 * (1 - Math.abs(px)) : 0)); }
  cush.computeVertexNormals(); cush.translate(x, y + seat + 0.09, z + 0.06); b.add(cush, cloth);
  // respaldo alto con remate en punta (arco ojival), panel tapizado adentro
  const bz = z - D / 2, bh = 2.3;
  const back = new THREE.ExtrudeGeometry(openingShape(W, bh, 0.9), { depth: 0.16, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
  back.translate(x, y + seat - 0.05, bz - 0.16); b.add(back, wd);
  const pad = new THREE.ShapeGeometry(openingShape(W - 0.36, bh - 0.25, 0.9), 10);
  pad.translate(x, y + seat + 0.12, bz + 0.035); b.add(pad, cloth);
  // emblema dorado en el respaldo
  b.add(new THREE.CircleGeometry(0.14, 16).translate(x, y + seat + bh + 0.25, bz + 0.04), gd);
  // postes de las esquinas del respaldo con remates (bolas doradas) y patas delanteras torneadas con brazos
  for (const s of [-1, 1]) {
    b.add(new THREE.CylinderGeometry(0.075, 0.085, seat + bh, 10).translate(x + s * (W / 2 + 0.02), y + (seat + bh) / 2, bz - 0.06), wd);
    b.add(new THREE.SphereGeometry(0.1, 12, 10).translate(x + s * (W / 2 + 0.02), y + seat + bh + 0.08, bz - 0.06), gd);
    b.add(new THREE.ConeGeometry(0.06, 0.16, 10).translate(x + s * (W / 2 + 0.02), y + seat + bh + 0.24, bz - 0.06), gd);
    // pata/poste delantero que sostiene el brazo
    const fx = x + s * (W / 2 + 0.02), fz = z + D / 2 - 0.02;
    b.add(new THREE.CylinderGeometry(0.07, 0.08, seat + 0.42, 10).translate(fx, y + (seat + 0.42) / 2, fz), wd);
    b.add(new THREE.SphereGeometry(0.09, 12, 10).translate(fx, y + seat + 0.48, fz), gd);
    // brazo: tabla con apoyo tapizado
    b.add(boxGeo(V(fx - 0.1, y + seat + 0.34, bz - 0.06), V(fx + 0.1, y + seat + 0.42, fz)), wd);
    b.add(boxGeo(V(fx - 0.075, y + seat + 0.42, bz + 0.1), V(fx + 0.075, y + seat + 0.46, fz - 0.14)), cloth);
    // costado del asiento: panel con un rombo dorado
    b.add(new THREE.OctahedronGeometry(0.1).scale(0.2, 1, 1).translate(x + s * (W / 2 + 0.01), y + 0.38, z), gd);
  }
};

/** estandarte de tela con pliegues verticales y cola en V, colgado de un barral con remates. Mira a +z antes de yaw. */
export const clothBanner = (b: Batch, x: number, y: number, z: number, yaw: number, k: number) => {
  const cols = [["#8e1c22", "#d4a23a"], ["#1f3a86", "#d4a23a"], ["#215c3a", "#efe6cf"]][k % 3];
  const mat = lam(`bannerCloth${k % 3}`, () => ({ map: ctex(`bannerClothT${k % 3}`, 256, 640, (g, r) => {
    g.clearRect(0, 0, 256, 640);
    g.fillStyle = cols[0];
    g.beginPath(); g.moveTo(0, 0); g.lineTo(256, 0); g.lineTo(256, 640); g.lineTo(128, 540); g.lineTo(0, 640); g.closePath(); g.fill();
    for (let i = 0; i < 1500; i++) { g.fillStyle = r() < 0.5 ? "rgba(0,0,0,.07)" : "rgba(255,255,255,.05)"; g.fillRect(r() * 256, r() * 600, 1 + r() * 3, 1 + r() * 2); }
    g.fillStyle = cols[1];
    g.fillRect(0, 0, 256, 26); g.fillRect(18, 0, 12, 600); g.fillRect(226, 0, 12, 600);              // banda arriba y vivos
    g.beginPath(); g.moveTo(128, 180); g.lineTo(188, 290); g.lineTo(128, 400); g.lineTo(68, 290); g.closePath(); g.fill();   // emblema
    g.fillStyle = cols[0]; g.beginPath(); g.moveTo(128, 222); g.lineTo(165, 290); g.lineTo(128, 358); g.lineTo(91, 290); g.closePath(); g.fill();
    g.fillStyle = cols[1]; g.beginPath(); g.arc(128, 290, 22, 0, 7); g.fill();
    // flecos dorados en la cola en V
    g.strokeStyle = cols[1]; g.lineWidth = 10;
    g.beginPath(); g.moveTo(0, 634); g.lineTo(128, 534); g.lineTo(256, 634); g.stroke();
  }), side: THREE.DoubleSide, alphaTest: 0.5, transparent: false }));
  const W = 1.6, H = 4;
  const geo = new THREE.PlaneGeometry(W, H, 24, 6);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / W + 0.5, v = 0.5 - p.getY(i) / H;     // v: 0 arriba, 1 abajo
    const fold = Math.sin(u * Math.PI * 5 + k) * 0.05 * (0.4 + v * 0.8) + Math.sin(u * Math.PI * 11) * 0.012;
    p.setZ(i, fold + v * v * 0.06);
  }
  geo.computeVertexNormals();
  geo.translate(0, -H / 2, 0.12);
  const ir = iron(), gd = goldM();
  const g = new Batch();
  g.add(geo, mat);
  g.add(new THREE.CylinderGeometry(0.04, 0.04, W + 0.4, 8).rotateZ(Math.PI / 2).translate(0, 0.02, 0.14), ir);
  for (const s of [-1, 1]) {
    g.add(new THREE.SphereGeometry(0.07, 10, 8).translate(s * (W / 2 + 0.22), 0.02, 0.14), gd);
    g.add(boxGeo(V(s * (W / 2 + 0.1) - 0.02, 0.02, -0.02), V(s * (W / 2 + 0.1) + 0.02, 0.06, 0.16)), ir);   // ménsula a la pared
  }
  const grp = new THREE.Group(); g.build(grp);
  grp.rotation.y = yaw; grp.position.set(x, y, z); grp.updateMatrixWorld(true);
  grp.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh) b.add(mm.geometry.clone().applyMatrix4(mm.matrixWorld), mm.material as THREE.Material); });
};

// ---------- 22/12 (mejora diaria): torres de verdad ----------
// Antes cada torre era un cilindro liso con la piedra estirada (cada piedra medía casi un metro: la textura daba una
// sola vuelta a todo el perímetro) y un cono azul liso de juguete encima. Ahora (solo look real):
//  - fuste con la piedra a la misma escala que la muralla (uv en metros / 3, como boxGeo(..., 3)), base en talud,
//    cordón de piedra clara a media altura y saeteras con marco claro;
//  - matacán arriba: anillo de piedra que vuela sobre ménsulas escalonadas, con cornisa clara;
//  - techo cónico de pizarra (lámina con faldón que se abre abajo, como los castillos del Loira), dibujado pizarra
//    por pizarra (canvas: hileras trabadas, tonos gris azulado, borde de abajo iluminado y sombra de la de arriba),
//    con remate de hierro, bola dorada y banderín.
const slateTex = () => ctex("slateRoofT", 512, 512, (g, r) => {
  // 512 px = 2 m de techo; hileras de 0,22 m, pizarras de 0,28 m trabadas
  g.fillStyle = "#3a4048"; g.fillRect(0, 0, 512, 512);
  const rows = 9, rh = 512 / rows, cols = 7, cw = 512 / cols;
  for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) {
    const x = i * cw + (j % 2) * cw / 2, y = j * rh;
    const t = r(), base = 66 + t * 30 + (r() < 0.08 ? 18 : 0);
    const c = (k: number, a = 1) => `rgba(${Math.round(base * k * 0.92)},${Math.round(base * k * 0.98)},${Math.round(base * k * 1.1)},${a})`;
    g.fillStyle = c(1); g.fillRect(x + 1.5, y, cw - 3, rh - 1);
    const gr = g.createLinearGradient(0, y, 0, y + rh);   // más claro abajo (el borde que asoma), sombra arriba
    gr.addColorStop(0, "rgba(0,0,0,0.38)"); gr.addColorStop(0.25, "rgba(0,0,0,0)"); gr.addColorStop(0.9, "rgba(255,255,255,0.06)"); gr.addColorStop(1, "rgba(255,255,255,0.16)");
    g.fillStyle = gr; g.fillRect(x + 1.5, y, cw - 3, rh - 1);
    if (r() < 0.25) { g.fillStyle = `rgba(110,120,96,${0.15 + r() * 0.2})`; g.fillRect(x + 2 + r() * cw * 0.5, y + rh * 0.5, cw * 0.3, rh * 0.45); }   // liquen
    g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(x, y, 1.5, rh); g.fillRect(x, y + rh - 1, cw, 1.5);
  }
});
const slate = () => lam("slateCone", () => ({ map: slateTex(), color: "#ffffff", side: THREE.DoubleSide }));
/** uv de una geometría de revolución (u 0..1 alrededor, v 0..1 a lo largo) pasadas a metros / k */
const uvM = (g: THREE.BufferGeometry, around: number, along: number, k: number) => {
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * around / k, uv.getY(i) * along / k); return g;
};
export const realTower = (b: Batch, wall: THREE.Material, x: number, z: number, r: number, h: number) => {
  const st = trimStone(), seg = 36, C = 2 * Math.PI * r;
  // base en talud + fuste
  b.add(uvM(new THREE.CylinderGeometry(r * 1.06, r * 1.16, 1.6, seg, 1, true), C * 1.1, 1.6, 3).translate(x, 0.8, z), wall);
  b.add(uvM(new THREE.CylinderGeometry(r, r * 1.04, h - 1.6, seg, 1, true), C, h - 1.6, 3).translate(x, 1.6 + (h - 1.6) / 2, z), wall);
  b.add(new THREE.CylinderGeometry(r * 1.07, r * 1.07, 0.22, seg).translate(x, 1.65, z), st);              // cordón del talud
  b.add(new THREE.CylinderGeometry(r * 1.035, r * 1.035, 0.26, seg).translate(x, h * 0.55, z), st);         // cordón a media altura
  // saeteras con marco claro (mirando a varios lados)
  for (const [a, yy] of [[0.3, 0.68], [2.4, 0.68], [4.4, 0.68], [1.3, 0.36], [3.5, 0.36], [5.4, 0.36]] as const) {
    const sx = Math.sin(a), sz = Math.cos(a), yc = h * yy;
    b.add(boxGeo(V(-0.24, -0.75, -0.06), V(0.24, 0.75, 0.06)).rotateY(a).translate(x + sx * (r + 0.01), yc, z + sz * (r + 0.01)), st);
    b.add(boxGeo(V(-0.07, -0.6, -0.05), V(0.07, 0.6, 0.05)).rotateY(a).translate(x + sx * (r + 0.07), yc, z + sz * (r + 0.07)), lam("slit", () => ({ color: "#2a2230" })));
  }
  // matacán: ménsulas escalonadas + anillo volado + cornisa
  const R2 = r + 0.5, n = Math.max(12, Math.round(C / 0.9));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    for (const [d0, d1, y0, y1] of [[0, 0.2, -1.1, -0.75], [0, 0.36, -0.75, -0.4], [0, 0.52, -0.4, 0]] as const)
      b.add(boxGeo(V(-0.16, y0, r - 0.05 + d0), V(0.16, y1, r + d1)).rotateY(a).translate(x, h, z), st);
  }
  b.add(uvM(new THREE.CylinderGeometry(R2, R2, 1.5, seg, 1, true), 2 * Math.PI * R2, 1.5, 3).translate(x, h + 0.75, z), wall);
  b.add(new THREE.CylinderGeometry(R2, r, 0.02, seg).translate(x, h + 0.01, z), wall);                     // fondo del vuelo
  b.add(new THREE.CylinderGeometry(R2 + 0.12, R2 + 0.12, 0.24, seg).translate(x, h + 1.55, z), st);        // cornisa
  // techo cónico de pizarra con faldón
  const RR = R2 + 0.6, Rm = R2 + 0.2, H = r * 2.6, y0 = h + 1.35, pts: THREE.Vector2[] = [new THREE.Vector2(RR, y0 - 0.3)];
  for (let k = 0; k <= 14; k++) { const t = k / 14; pts.push(new THREE.Vector2(Math.max(0.03, Rm * Math.pow(1 - t, 1.08)), y0 + 0.2 + (H - 0.2) * t)); }
  let slant = 0; for (let k = 1; k < pts.length; k++) slant += pts[k].distanceTo(pts[k - 1]);
  b.add(uvM(new THREE.LatheGeometry(pts, seg), 2 * Math.PI * RR, slant, 2).translate(x, 0, z), slate());
  b.add(new THREE.CylinderGeometry(RR * 0.98, RR * 0.98, 0.05, seg).translate(x, y0 - 0.27, z), lam("woodDark", () => ({ color: "#5a3a26" })));   // tapa de abajo del alero
  // remate: vara de hierro, bola dorada y banderín
  const top = y0 + H;
  b.add(new THREE.CylinderGeometry(0.05, 0.07, 2.2, 8).translate(x, top + 1.0, z), iron());
  b.add(new THREE.SphereGeometry(0.16, 12, 10).translate(x, top + 0.55, z), goldM());
  b.add(new THREE.PlaneGeometry(1.1, 0.6).translate(x + 0.58, top + 1.75, z), lam("flagRed", () => ({ color: "#c8323a", side: THREE.DoubleSide })));
};
