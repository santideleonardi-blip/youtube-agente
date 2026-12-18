// StickRider 18/12 — capilla de verdad (set "shrine", solo look real). Antes la "capilla" era la misma casa de dos pisos
// de la calle (revoque marrón, postigos azules, cortinas dibujadas) con una caja de piedra al lado: parecía una casa.
// Ahora es una iglesita de piedra:
//  - nave de piedra (textura real triplanar), zócalo y cornisa claros, contrafuertes escalonados a los costados;
//  - fachada con hastial (triángulo) de piedra, puerta de tablas con arco de dovelas, escalinata, rosetón con vidrio
//    emplomado y tracería, y una cruz de piedra en la punta;
//  - ventanas góticas angostas en los dos costados (las mismas del castillo: de noche se encienden);
//  - techo de tejas a dos aguas con alero;
//  - campanario de piedra con 4 arcos abiertos (se ve la campana de bronce adentro), cornisas, aguja de pizarra y cruz;
//  - farol de pared junto a la puerta (de noche alumbra de verdad: LAMPS) y un cementerito con lápidas y cruces.
// Mira a +z con la fachada en z = -14 (relativo al origen del set), igual que la casa de antes.
import * as THREE from "three";
import { Batch, lam, boxGeo, quad, V } from "./build";
import { castleGate, castleWindow, stoneFrame, openingShape, trimStone, leadGlass } from "./castle";
import { NIGHT_GLOW } from "./city";

const glow = (m: THREE.Material) => { if (!NIGHT_GLOW.includes(m)) NIGHT_GLOW.push(m); return m; };
const stone = () => lam("stoneChapel", () => ({ color: "#ffffff" }));        // piedra real triplanar (real.ts)
const roofTile = () => lam("roofChapel", () => ({ color: "#e2cfc0", side: THREE.DoubleSide }));      // tejas, un poco gastadas
const slate = () => lam("roofSlate", () => ({ color: "#7a8190", side: THREE.DoubleSide }));          // aguja: tejas teñidas de pizarra
const eaveWood = () => lam("chapelEave", () => ({ color: "#4a3426", side: THREE.DoubleSide }));
const iron = () => lam("ironDark", () => ({ color: "#26232a" }));
const bronze = () => lam("bellBronze", () => ({ color: "#7a5a2e" }));
const grave = () => lam("graveMarble", () => ({ color: "#cfc9bd" }));
/** uv de una ExtrudeGeometry (en metros) a 1 repetición cada 4 m, como boxGeo(..., 4) */
const uv4 = (g: THREE.BufferGeometry) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4); return g; };

/** un Batch que antes de agregar aplica la matriz M (para usar en paredes giradas las piezas hechas para mirar a +z) */
const placed = (b: Batch, M: THREE.Matrix4) =>
  ({ add: (g: THREE.BufferGeometry, mat: THREE.Material, m?: THREE.Matrix4) => b.add(g, mat, m ? M.clone().multiply(m) : M) }) as unknown as Batch;

/** cuña (prisma triangular) para el sombrerete de los contrafuertes: base en y0, cae hacia +dir */
const wedge = (x0: number, x1: number, y0: number, zLow: number, zHigh: number, rise: number) => {
  const s = new THREE.Shape([new THREE.Vector2(zLow, 0), new THREE.Vector2(zHigh, 0), new THREE.Vector2(zHigh, rise)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false });
  // shape en (z, y) -> lo paso a (x, y, z): rotar para que la extrusión vaya por x
  g.rotateY(-Math.PI / 2); g.translate(x1, y0, 0);
  return g;
};

/** faldón de techo: superficie de tejas (uv en metros / 4 como las casas) + losa de abajo */
const roofSlope = (b: Batch, ex: number, ey: number, rx: number, ry: number, z0: number, z1: number) => {
  const L = Math.hypot(rx - ex, ry - ey), W = z1 - z0;
  const side = Math.sign(ex - rx);
  // de frente (z1) al fondo (z0) con la normal hacia afuera
  const a = V(ex, ey, z1), bq = V(ex, ey, z0), c = V(rx, ry, z0), d = V(rx, ry, z1);
  b.add(side > 0 ? quad(a, bq, c, d, W / 4, L / 4) : quad(bq, a, d, c, W / 4, L / 4), roofTile());
  // losa (espesor) apenas debajo, de madera oscura: se ve en el alero y en el borde de adelante
  const nx = (ry - ey) / L * side, ny = Math.abs(rx - ex) / L;
  const off = 0.22;
  const a2 = V(ex - nx * off, ey - ny * off, z1), d2 = V(rx - nx * off, ry - ny * off, z1);
  b.add(side > 0 ? quad(a, a2, d2, d) : quad(a2, a, d, d2), eaveWood());           // canto del frente
  const b2 = V(ex - nx * off, ey - ny * off, z0), c2 = V(rx - nx * off, ry - ny * off, z0);
  b.add(side > 0 ? quad(a2, b2, c2, d2) : quad(b2, a2, d2, c2), eaveWood());       // cara de abajo (alero)
  b.add(side > 0 ? quad(bq, b2, a2, a) : quad(b2, bq, a, a2), eaveWood());          // borde del alero
};

/** cruz de piedra o de hierro: centro del brazo en (x, y, z) */
const cross = (b: Batch, x: number, y: number, z: number, s: number, mat: THREE.Material) => {
  b.add(boxGeo(V(x - 0.09 * s, y - 0.75 * s, z - 0.09 * s), V(x + 0.09 * s, y + 0.45 * s, z + 0.09 * s)), mat);
  b.add(boxGeo(V(x - 0.38 * s, y - 0.09 * s, z - 0.09 * s), V(x + 0.38 * s, y + 0.09 * s, z + 0.09 * s)), mat);
};

/** rosetón: anillo de piedra, vidrio emplomado y tracería de 8 rayos con un círculo en el medio. Pared que mira a +z */
const roseWindow = (b: Batch, x: number, y: number, z: number, r: number) => {
  const st = trimStone();
  const ring = new THREE.Shape(); ring.absarc(0, 0, r + 0.26, 0, Math.PI * 2, false);
  const hole = new THREE.Path(); hole.absarc(0, 0, r, 0, Math.PI * 2, true); ring.holes.push(hole);
  b.add(new THREE.ExtrudeGeometry(ring, { depth: 0.26, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1, curveSegments: 40 }).translate(x, y, z), st);
  const gl = new THREE.CircleGeometry(r, 40);
  const uv = gl.attributes.uv, pos = gl.attributes.position;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 1.3 + 0.5, pos.getY(i) / 1.3 + 0.5);
  b.add(gl.translate(x, y, z + 0.05), leadGlass());
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI;
    b.add(boxGeo(V(-r, -0.045, 0), V(r, 0.045, 0.14)).rotateZ(a).translate(x, y, z + 0.05), st);
  }
  const hub = new THREE.Shape(); hub.absarc(0, 0, r * 0.3, 0, Math.PI * 2, false);
  const hh = new THREE.Path(); hh.absarc(0, 0, r * 0.22, 0, Math.PI * 2, true); hub.holes.push(hh);
  b.add(new THREE.ExtrudeGeometry(hub, { depth: 0.16, bevelEnabled: false, curveSegments: 24 }).translate(x, y, z + 0.05), st);
};

/** campana de bronce (torno) colgada de una viga: boca en y */
const bell = (b: Batch, x: number, y: number, z: number, h: number) => {
  const p = [[0.52, 0], [0.5, 0.06], [0.4, 0.2], [0.33, 0.45], [0.31, 0.7], [0.29, 0.86], [0.2, 0.97], [0.0, 1.0]].map(([r, t]) => new THREE.Vector2(r * h, t * h));
  b.add(new THREE.LatheGeometry(p, 20).translate(x, y, z), bronze());
  b.add(new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.49 * h, 0.04 * h), new THREE.Vector2(0.001, 0.25 * h)], 16).translate(x, y + 0.02, z), lam("slit", () => ({ color: "#2a2230" })));
  b.add(new THREE.SphereGeometry(0.09 * h, 8, 6).translate(x, y + 0.05 * h, z), bronze());   // badajo
};

/** lápida de borde redondeado, algo torcida */
const headstone = (b: Batch, x: number, z: number, w: number, h: number, yaw: number, lean: number) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); s.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 10 });
  g.translate(0, -0.1, -0.06); g.rotateX(lean); g.rotateY(yaw); g.translate(x, 0, z);
  b.add(g, grave());
};

/** la capilla entera. (ox, oz) = origen del set shrine */
export const realChapel = (b: Batch, ox: number, oz: number) => {
  const T = new THREE.Matrix4().makeTranslation(ox, 0, oz);
  const L = placed(b, T);                        // todo en coordenadas del set
  const st = stone(), tr = trimStone();
  const hw = 4, zF = -14, zB = -26, H = 6.2, ridge = 10.4;
  // ---- nave ----
  L.add(boxGeo(V(-hw, 0, zB), V(hw, H, zF), 4), st);
  L.add(boxGeo(V(-hw - 0.12, -0.05, zB - 0.12), V(hw + 0.12, 0.55, zF - 0.5)), tr);             // zócalo (adelante, cortado en la puerta)
  for (const sx of [-1, 1]) L.add(boxGeo(V(sx < 0 ? -hw - 0.12 : 1.4, -0.05, zF - 0.5), V(sx < 0 ? -1.4 : hw + 0.12, 0.55, zF + 0.12)), tr);
  for (const z of [zF, zB]) {                                                                    // hastiales (frente y fondo)
    const s = new THREE.Shape([new THREE.Vector2(-hw, H), new THREE.Vector2(hw, H), new THREE.Vector2(0, ridge)]);
    L.add(uv4(new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false })).translate(0, 0, z - (z === zF ? 0.5 : 0)), st);
  }
  // cornisa a la altura del alero (costados) y moldura inclinada en los hastiales de adelante
  for (const sx of [-1, 1]) L.add(boxGeo(V(sx < 0 ? -hw - 0.18 : hw, H - 0.3, zB), V(sx < 0 ? -hw : hw + 0.18, H - 0.05, zF)), tr);
  {
    const len = Math.hypot(hw + 0.3, ridge - H + 0.3), ang = Math.atan2(ridge - H, hw);
    for (const sx of [-1, 1]) L.add(boxGeo(V(-len / 2, -0.12, 0), V(len / 2, 0.12, 0.2)).rotateZ(sx * -ang).translate(sx * hw / 2, (H + ridge) / 2 + 0.12, zF), tr);
  }
  // techo a dos aguas (alero de 0,5 m a los costados, 0,35 m adelante y atrás)
  for (const sx of [-1, 1]) roofSlope(L, sx * (hw + 0.5), H - 0.42, 0, ridge + 0.32, zB - 0.35, zF + 0.35);
  L.add(new THREE.CylinderGeometry(0.13, 0.13, zF - zB + 0.7, 8).rotateX(Math.PI / 2).translate(0, ridge + 0.34, (zF + zB) / 2), roofTile());   // cumbrera
  // contrafuertes escalonados a los costados y en las esquinas de adelante
  const buttress = (x0: number, x1: number, z0: number, z1: number, out: number) => {
    // out: +1 si sobresale hacia +x, -1 hacia -x, 0 si sobresale hacia +z (los del frente)
    L.add(boxGeo(V(x0, 0, z0), V(x1, 3.2, z1), 4), st);
    if (out === 0) {
      L.add(boxGeo(V(x0, 3.2, z0), V(x1, 4.9, z1 - 0.3), 4), st);
      L.add(wedge(x0, x1, 3.2, z1, z1 - 0.3, 0.4), tr);
      L.add(wedge(x0, x1, 4.9, z1 - 0.3, z0, 0.55), tr);
    } else {
      const inner = out > 0 ? x0 : x1, step = out > 0 ? x1 - 0.3 : x0 + 0.3;
      L.add(boxGeo(V(Math.min(inner, step), 3.2, z0), V(Math.max(inner, step), 5.0, z1), 4), st);
      for (const [y, xa, xb] of [[3.2, out > 0 ? x1 : x0, step], [5.0, step, inner]] as [number, number, number][]) {
        const s = new THREE.Shape([new THREE.Vector2(xa, 0), new THREE.Vector2(xb, 0), new THREE.Vector2(xb, out > 0 ? 0.45 : 0.45)]);
        L.add(new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).translate(0, y, z0), tr);
      }
    }
  };
  for (const z of [-17.4, -21.2, -25.0]) { buttress(hw, hw + 0.75, z - 0.35, z + 0.35, 1); buttress(-hw - 0.75, -hw, z - 0.35, z + 0.35, -1); }
  for (const sx of [-1, 1]) buttress(sx * hw - 0.35 - (sx > 0 ? 0.0 : 0), sx * hw + 0.35, zF, zF + 0.7, 0);
  // ---- fachada ----
  castleGate(placed(b, T.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.3, 0))), 0, zF, 1.9, 2.35);   // puerta 30 cm arriba
  for (let k = 0; k < 3; k++) L.add(boxGeo(V(-1.6 + k * 0.1, 0, zF), V(1.6 - k * 0.1, 0.1 * (k + 1), zF + 1.0 - k * 0.32)), tr);   // escalinata (llega al umbral)
  roseWindow(L, 0, 7.55, zF, 1.05);
  cross(L, 0, ridge + 1.25, zF - 0.25, 1.15, tr);
  // nicho / placa de piedra sobre la puerta y faroles de pared a los dos lados
  L.add(boxGeo(V(-1.3, 4.75, zF), V(1.3, 4.95, zF + 0.22)), tr);
  for (const sx of [-1, 1]) {
    const x = sx * 1.75, y = 2.75;
    L.add(boxGeo(V(x - 0.03, y - 0.05, zF), V(x + 0.03, y + 0.05, zF + 0.4)), iron());
    L.add(new THREE.CylinderGeometry(0.15, 0.11, 0.36, 6).translate(x, y - 0.2, zF + 0.4), glow(lam("lampGlassW", () => ({ color: "#f3e6c4", emissive: new THREE.Color("#ffb45a") }))));
    L.add(new THREE.ConeGeometry(0.21, 0.2, 6).translate(x, y + 0.06, zF + 0.4), iron());
    L.add(new THREE.CylinderGeometry(0.1, 0.12, 0.05, 6).translate(x, y - 0.4, zF + 0.4), iron());
  }
  // ventanas góticas en los costados (entre contrafuertes): giradas para que miren a ±x
  for (const sx of [-1, 1]) {
    const M = T.clone().multiply(new THREE.Matrix4().makeRotationY(sx * Math.PI / 2));
    const W = placed(b, M);
    for (const z of [-15.6, -19.3, -23.1]) castleWindow(W, sx > 0 ? -z : z, 2.3, hw, 0.85, 1.75);
  }
  // ---- campanario (a la derecha, adelante) ----
  const tx0 = 5.0, tx1 = 8.2, tz0 = -17.0, tz1 = -13.8, tcx = (tx0 + tx1) / 2, tcz = (tz0 + tz1) / 2, tw = tx1 - tx0;
  L.add(boxGeo(V(tx0, 0, tz0), V(tx1, 9.2, tz1), 4), st);
  L.add(boxGeo(V(tx0 - 0.12, -0.05, tz0 - 0.12), V(tx1 + 0.12, 0.55, tz1 + 0.12)), tr);
  L.add(boxGeo(V(tx0 - 0.14, 9.2, tz0 - 0.14), V(tx1 + 0.14, 9.45, tz1 + 0.14)), tr);         // cornisa de abajo del campanario
  // 4 caras del campanario con arco abierto (pared con agujero) + marco de dovelas
  const ow = 1.5, oh = 1.25, oy = 9.45 + 0.25, top = 12.4;
  for (let f = 0; f < 4; f++) {
    const M = T.clone().multiply(new THREE.Matrix4().makeTranslation(tcx, 0, tcz)).multiply(new THREE.Matrix4().makeRotationY((f * Math.PI) / 2));
    const F = placed(b, M);
    const s = new THREE.Shape([new THREE.Vector2(-tw / 2, 9.45), new THREE.Vector2(tw / 2, 9.45), new THREE.Vector2(tw / 2, top), new THREE.Vector2(-tw / 2, top)]);
    const hole = openingShape(ow, oh, 0);   // forma del hueco
    const hp = new THREE.Path(hole.getPoints(12).map((p) => new THREE.Vector2(p.x, p.y + oy)).reverse());
    s.holes.push(hp);
    F.add(uv4(new THREE.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: false, curveSegments: 12 })).translate(0, 0, tw / 2 - 0.42), st);
    stoneFrame(F, 0, oy, tw / 2, ow, oh, 0, 0.08, 0.2);
    F.add(boxGeo(V(-ow / 2 - 0.25, oy - 0.14, tw / 2 - 0.1), V(ow / 2 + 0.25, oy, tw / 2 + 0.22)), tr);   // antepecho
    // ventanita angosta abajo en las caras de adelante y del costado
    if (f <= 1) F.add(new THREE.ShapeGeometry(openingShape(0.36, 0.9, 0), 8).translate(0, 4.6, tw / 2 + 0.01), lam("slit", () => ({ color: "#2a2230" })));
  }
  L.add(boxGeo(V(tx0 + 0.42, 9.45, tz0 + 0.42), V(tx1 - 0.42, 9.5, tz1 - 0.42)), eaveWood());          // piso del campanario
  L.add(boxGeo(V(tx0 + 0.3, 11.75, tcz - 0.1), V(tx1 - 0.3, 11.95, tcz + 0.1)), eaveWood());            // viga
  bell(L, tcx, 10.15, tcz, 1.6);
  L.add(boxGeo(V(tx0 - 0.18, top, tz0 - 0.18), V(tx1 + 0.18, top + 0.3, tz1 + 0.18)), tr);             // cornisa de arriba
  // aguja de pizarra (pirámide de 4 caras, uv en metros)
  {
    const g = new THREE.ConeGeometry(tw * 0.74, 6.2, 4, 3).rotateY(Math.PI / 4);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3.2, uv.getY(i) * 1.6);
    L.add(g.translate(tcx, top + 0.3 + 3.1, tcz), slate());
    cross(L, tcx, top + 0.3 + 6.2 + 0.85, tcz, 0.9, iron());
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) L.add(new THREE.SphereGeometry(0.16, 8, 6).translate(tcx + dx * (tw / 2 + 0.05), top + 0.45, tcz + dz * (tw / 2 + 0.05)), tr);   // pináculos
  }
  // ---- cementerito a la izquierda del camino ----
  const gr: [number, number, number, number, number, number][] = [
    [-7.2, -15.6, 0.55, 0.85, 0.12, 0.05], [-8.6, -15.2, 0.5, 0.7, -0.1, -0.08], [-10.1, -15.8, 0.6, 0.95, 0.05, 0.1],
    [-7.6, -12.6, 0.5, 0.75, -0.15, -0.06], [-9.2, -12.3, 0.55, 0.8, 0.2, 0.07], [-10.8, -12.9, 0.45, 0.65, -0.05, -0.12],
  ];
  for (const [x, z, w, h, yaw, lean] of gr) headstone(L, x, z, w, h, yaw, lean);
  for (const [x, z, s] of [[-11.6, -14.2, 0.9], [-6.4, -13.9, 0.75]]) { cross(L, x, 1.05 * s + 0.2, z, s, grave()); L.add(boxGeo(V(x - 0.22 * s, 0, z - 0.22 * s), V(x + 0.22 * s, 0.12, z + 0.22 * s)), grave()); }
};

/** dónde están las luces de los faroles de la puerta (para LAMPS) */
export const CHAPEL_LAMPS: [number, number, number][] = [[-1.75, 2.55, -13.6], [1.75, 2.55, -13.6]];
