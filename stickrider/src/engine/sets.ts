// Reusable sets (scenery) for StickRider shorts. Each set is built once, far from the others, so one world holds
// every place a story visits and a shot just points the camera at its set. Actor / prop coordinates in the spec are
// local to the set origin (ORIGIN[set]).
import * as THREE from "three";
import { Batch, lam, house, boxGeo, quad, V } from "./build";
import { cobbleHD, grassHD, planksHD, stoneHD, roofHD, rep, ctex, rng } from "./paint";
import type { SetName, PropSpec } from "./spec";
import { REAL, SEA_SHIP } from "./real";
import { realTree, realPine, realGrass, realBush, realScrub } from "./veg";
import { realSaguaro, realBarrel, desertRock } from "./desert";
import { realBale } from "./farm";
import { realBarrel as woodBarrel, realCrate } from "./barrel";
import { realHorse } from "./horse";
import { cityBuilding, car, CAR_COLORS, NIGHT_GLOW } from "./city";
import { realShip } from "./ship";
import { realPyramid } from "./pyramid";
import { realDune, duneSandMat } from "./dune";
import { realPalm } from "./palm";
import { realChapel, CHAPEL_LAMPS } from "./chapel";
import { castleGate, castleWindow, royalCarpet, castleThrone, clothBanner, realTower } from "./castle";
import { treasureChest, cannon, moneyBags, realTable } from "./props";
import { roomCurtain, curtainRod, oilPainting, roomDoor, baseboard, roomSideboard, roomVase, roomCandlestick, roomFloorLamp, roomWainscot } from "./room";
import { realWell } from "./well";
import { snowTerrain, snowY } from "./snow";
const glow = (m: THREE.Material) => { if (!NIGHT_GLOW.includes(m)) NIGHT_GLOW.push(m); return m; };
/** 07/12: de noche en el cuarto, la lámpara de pie y la vela dan luz cálida (world.ts) */
export const ROOM_LIGHTS: [number, number, number, number][] = [[4.4, 1.7, -4.6, 1], [0.5, 1.35, -5.45, 0.25]];

export const ORIGIN: Record<SetName, [number, number]> = {
  street: [0, 0], square: [700, 0], road: [1400, 0], shrine: [2100, 0], field: [2800, 0], council: [700, 0],
  sea: [0, 1400], desert: [700, 1400], snow: [1400, 1400], room: [2100, 1400], city: [2800, 1400],
  western: [0, 2800], castle: [700, 2800],
};

const ground = (b: Batch, x0: number, x1: number, z0: number, z1: number, mat: THREE.Material, tile: number, y = 0) =>
  b.add(quad(V(x0, y, z1), V(x1, y, z1), V(x1, y, z0), V(x0, y, z0), (x1 - x0) / tile, (z1 - z0) / tile), mat);

const M = () => ({
  grass: lam("grassHD", () => ({ map: grassHD() })),
  cobble: lam("cobbleHD", () => ({ map: cobbleHD() })),
  dirt: lam("dirt", () => ({ map: ctex("dirt", 512, 512, (g, r) => {
    g.fillStyle = "#c9a46e"; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? "rgba(120,80,40,.12)" : "rgba(255,240,200,.14)"; const s = 2 + r() * 7; g.fillRect(r() * 512, r() * 512, s, s * 0.6); }
  }) })),
  planks: lam("planksHD", () => ({ map: planksHD() })),
  stone: lam("stoneHDw", () => ({ map: stoneHD("stoneHDw") })),
  wood: lam("woodDark", () => ({ color: "#8a5a3c" })),
  woodL: lam("woodLight", () => ({ color: "#c08a55" })),
  red: lam("cloth_red", () => ({ color: "#c8323a" })),
  leaf: [lam("leafA", () => ({ color: "#5aa64a" })), lam("leafB", () => ({ color: "#4a9142" })), lam("leafC", () => ({ color: "#6fb653" }))],
  hill: lam("hill", () => ({ map: rep(grassHD(), 30, 30) })),
  rock: lam("rock", () => ({ color: "#9d97a8" })),
  mtn: lam("mountainReal", () => ({ color: "#9d97a8" })),
  mtnSnow: lam("mountainSnowReal", () => ({ color: "#9d97a8" })),
  mesa: lam("mesaReal", () => ({ color: "#b8542e" })),
  snow: lam("snow", () => ({ color: "#f4f4fa" })),
  roof: lam("roofRed", () => ({ map: roofHD("#b5543f"), side: THREE.DoubleSide })),
  sand: lam("sandHD", () => ({ map: ctex("sandHD", 512, 512, (g, r) => {
    g.fillStyle = "#e9c88a"; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) { g.strokeStyle = r() < 0.5 ? "rgba(190,140,80,.22)" : "rgba(255,240,205,.3)"; g.lineWidth = 3; const y = r() * 512, x = r() * 512; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 30, y - 8, x + 70, y); g.stroke(); }
  }) })),
  snowG: lam("snowGround", () => ({ map: ctex("snowHD", 512, 512, (g, r) => {
    g.fillStyle = "#eef3fb"; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 300; i++) { g.fillStyle = r() < 0.5 ? "rgba(170,190,230,.18)" : "rgba(255,255,255,.6)"; g.beginPath(); g.ellipse(r() * 512, r() * 512, 4 + r() * 14, 2 + r() * 5, 0, 0, 7); g.fill(); }
  }) })),
  water: lam("waterFlat", () => ({ map: ctex("waterT", 512, 512, (g, r) => {
    g.fillStyle = "#2a8fc0"; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 120; i++) { g.strokeStyle = "rgba(190,240,255,.55)"; g.lineWidth = 4; const x = r() * 512, y = r() * 512; g.beginPath(); g.arc(x, y, 16 + r() * 12, 1.1 * Math.PI, 1.9 * Math.PI); g.stroke(); }
  }) })),
  asphalt: lam("asphalt", () => ({ map: ctex("asphaltT", 512, 512, (g, r) => {
    g.fillStyle = "#5a5c66"; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? "rgba(0,0,0,.12)" : "rgba(255,255,255,.08)"; g.fillRect(r() * 512, r() * 512, 3, 3); }
    g.fillStyle = "#f2e6b0"; g.fillRect(246, 0, 20, 200); g.fillRect(246, 300, 20, 200);
  }) })),
  sidewalk: lam("sidewalk", () => ({ color: "#c9c4bb" })),
  floor: lam("floorPlanks", () => ({ map: planksHD() })),
  wallpaper: lam("wallpaper", () => ({ map: ctex("wallpaperT", 512, 512, (g) => {
    g.fillStyle = "#e8d6b0"; g.fillRect(0, 0, 512, 512);
    g.fillStyle = "rgba(160,90,60,.18)"; for (let x = 0; x < 512; x += 64) g.fillRect(x, 0, 18, 512);
  }) })),
  hull: lam("hull", () => ({ map: planksHD() })),
  sail: lam("sail", () => ({ color: "#f4eedf", side: THREE.DoubleSide })),
  pine: lam("pine", () => ({ color: "#3f7a4a" })),
  glass: lam("glassBlue", () => ({ color: "#7fb0e0" })),
  bld: [lam("bldA", () => ({ color: "#c98a5a" })), lam("bldB", () => ({ color: "#8fa0b8" })), lam("bldC", () => ({ color: "#d8c49a" })), lam("bldD", () => ({ color: "#a0685a" }))],
});

const pine = (b: Batch, m: ReturnType<typeof M>, x: number, z: number, h: number, snow: boolean, far = false) => {
  if (REAL.on) { realPine(b, x, hillY(x, z), z, h, x * 17.3 + z * 5.1, snow, far); return; }   // 04/12: abeto real
  b.add(new THREE.CylinderGeometry(0.15, 0.22, h * 0.25, 6).translate(x, h * 0.125, z), m.wood);
  for (let k = 0; k < 3; k++) b.add(new THREE.ConeGeometry(h * (0.32 - k * 0.07), h * 0.4, 8).translate(x, h * (0.35 + k * 0.2), z), k === 2 && snow ? m.snow : m.pine);
};

const tree = (b: Batch, m: ReturnType<typeof M>, x: number, z: number, h: number, k: number) => {
  if (REAL.on) { realTree(b, x, hillY(x, z), z, h, x * 13.1 + z * 7.7 + k, k % 4 === 3 ? "tall" : "round"); return; }   // 03/12: árbol real
  b.add(new THREE.CylinderGeometry(0.18 * h / 6, 0.26 * h / 6, h * 0.45, 8).translate(x, h * 0.225, z), m.wood);
  b.add(new THREE.SphereGeometry(h * 0.3, 12, 9).scale(1, 1.15, 1).translate(x, h * 0.68, z), m.leaf[k % 3]);
  b.add(new THREE.SphereGeometry(h * 0.2, 10, 8).translate(x + h * 0.15, h * 0.85, z - h * 0.05), m.leaf[(k + 1) % 3]);
};
// 04/12 (mejora diaria): montañas de verdad para el look "real". Antes eran conos lisos de 7 caras; ahora una malla
// con crestas y valles (ruido), laderas cóncavas, la cima corrida del centro y una capa de nieve que baja más por
// las canaletas y tiene el borde irregular. La roca usa la textura real triplanar (real.ts, clave "rock").
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x: number, y: number) => {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
};
const fbm = (x: number, y: number, o = 5) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); a *= 0.5; f *= 2.03; } return s; };
const realMountain = (b: Batch, m: ReturnType<typeof M>, x: number, z: number, r: number, h: number, snowy = false, noSnow = false) => {
  const NR = 34, NS = 72, sd = (x * 0.37 + z * 0.11) % 97;
  // 09/12: con las caras bien orientadas se ve la ladera de adelante (antes, la de atrás por dentro): se corre la
  // montaña hacia el fondo para que quede a la misma distancia que se veía y no tape todo el cielo
  z -= r * 0.8;
  const px = (hash(sd, 1) - 0.5) * r * 0.3, pz = (hash(sd, 2) - 0.5) * r * 0.2;   // cima corrida
  const P: THREE.Vector3[][] = [], snowL: number[] = [];
  for (let j = 0; j <= NS; j++) {
    const a = (j / NS) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    // crestas: el radio varía con el ángulo (aristas que bajan de la cima)
    const ridge = 0.75 + 0.5 * fbm(ca * 1.6 + sd, sa * 1.6 + sd, 4) + 0.18 * Math.abs(Math.sin(a * 3 + sd));
    snowL[j] = 0.56 + 0.16 * fbm(ca * 2.5 + 40 + sd, sa * 2.5, 3);
    const col: THREE.Vector3[] = [];
    for (let i = 0; i <= NR; i++) {
      const t = i / NR;                                   // 0 = cima, 1 = base
      const rr = r * ridge * Math.pow(t, 0.9);
      let y = h * Math.pow(1 - t, 1.35);
      const gx = ca * rr, gz = sa * rr;
      // relieve: ruido "crestado" (1 - |2n - 1|) da aristas filosas y canaletas, más fuerte a media ladera
      const rn = 1 - Math.abs(2 * fbm(gx / r * 2.2 + sd, gz / r * 2.2, 6) - 1);
      const fine = fbm(gx / r * 9 + 7, gz / r * 9 + sd, 4) - 0.5;
      const k = Math.sin(Math.PI * Math.min(1, t * 1.4));
      y += h * k * (0.26 * (rn - 0.6) + 0.07 * fine);
      col.push(V(x + gx + px * (1 - t), y - 2, z + gz + pz * (1 - t)));
    }
    P.push(col);
  }
  // normales suaves: malla con índices para calcularlas, después se copian a cada triángulo (roca y nieve)
  const grid = new THREE.BufferGeometry(), gp: number[] = [], gi: number[] = [], id = (j: number, i: number) => j * (NR + 1) + i;
  for (let j = 0; j <= NS; j++) for (let i = 0; i <= NR; i++) gp.push(P[j][i].x, P[j][i].y, P[j][i].z);
  for (let j = 0; j < NS; j++) for (let i = 0; i < NR; i++) gi.push(id(j, i), id(j + 1, i), id(j + 1, i + 1), id(j, i), id(j + 1, i + 1), id(j, i + 1));   // 09/12: hacia afuera (antes se veía el interior de la cara de atrás)
  grid.setAttribute("position", new THREE.Float32BufferAttribute(gp, 3)); grid.setIndex(gi); grid.computeVertexNormals();
  const GN = grid.getAttribute("normal") as THREE.BufferAttribute;
  // la costura (j = 0 y j = NS son el mismo borde): promedio para que no se vea una línea
  for (let i = 0; i <= NR; i++) {
    const a = id(0, i), c = id(NS, i), n = V(GN.getX(a) + GN.getX(c), GN.getY(a) + GN.getY(c), GN.getZ(a) + GN.getZ(c)).normalize();
    GN.setXYZ(a, n.x, n.y, n.z); GN.setXYZ(c, n.x, n.y, n.z);
  }
  // 09/12: la nieve ya no es una segunda malla elegida cuadradito por cuadradito (dejaba el borde en escalones):
  // la pinta el material (real.ts, macroRock) con la línea de nieve de cada vértice, que va en el uv (x = línea, y = alto)
  const p: number[] = [], n: number[] = [], uv: number[] = [];
  const put = (j: number, i: number) => {
    const v = P[j][i], k = id(j, i);
    p.push(v.x, v.y, v.z); n.push(GN.getX(k), GN.getY(k), GN.getZ(k)); uv.push(noSnow ? 1e4 : h * snowL[j] - 2, h);
  };
  for (let j = 0; j < NS; j++) for (let i = 0; i < NR; i++)
    for (const [jj, ii] of [[j, i], [j + 1, i], [j + 1, i + 1], [j, i], [j + 1, i + 1], [j, i + 1]]) put(jj, ii);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  b.add(g, snowy ? m.mtnSnow : m.mtn);
};
const mountain = (b: Batch, m: ReturnType<typeof M>, x: number, z: number, r: number, h: number, snowy = false) => {
  if (REAL.on) { realMountain(b, m, x, z, r, h, snowy); return; }
  b.add(new THREE.ConeGeometry(r, h, 7).translate(x, h / 2 - 2, z), m.rock);
  b.add(new THREE.ConeGeometry(r * 0.32, h * 0.32, 7).translate(x, h - h * 0.16 - 2 + 0.05, z), m.snow);
};
// 21/12 (mejora diaria): con el look real, en el campo, el camino y la capilla, las 1-3 montañas enormes a ~350 m
// (tapaban casi todo el cielo) pasan a ser un paisaje en capas: estribaciones bajas con bosque (sin nieve) a 300-420 m
// y detrás una cordillera de 7 picos nevados a 520-760 m, que la niebla de distancia vuelve azulada. Se ve cielo
// arriba y hay profundidad (cerca verde, medio oscuro, lejos azul). Sin azar del set (no cambia nada más).
const realRange = (b: Batch, m: ReturnType<typeof M>, ox: number, oz: number, k: number) => {
  const q = (i: number) => hash(k * 13.17 + i * 1.91, 5.3 + i * 0.7);
  // 27/12: primero lo de adelante (estribaciones) y después la cordillera: la placa dibuja en ese orden y así los
  // pedazos de montaña que quedan tapados se descartan antes de pintarlos (misma imagen, menos trabajo por cuadro)
  for (let i = 0; i < 4; i++) {   // estribaciones con bosque, más cerca
    const hh = 45 + q(i + 50) * 35;
    realMountain(b, m, ox - 270 + i * 180 + (q(i + 40) - 0.5) * 80, oz - 300 - q(i + 60) * 120, hh * (2.0 + q(i + 70) * 0.8), hh, false, true);
  }
  for (let i = 0; i < 7; i++) {   // cordillera del fondo
    const hh = 95 + q(i + 20) * 105 * (i === 3 || i === 1 ? 1.25 : 1);
    realMountain(b, m, ox - 420 + i * 140 + (q(i) - 0.5) * 70, oz - 520 - q(i + 10) * 240, hh * (0.95 + q(i + 30) * 0.5), hh);
  }
};
// 05/12 (mejora diaria): colinas reales para el look "real". Antes eran medias esferas lisas con borde duro contra
// el piso; ahora una loma que nace del piso sin escalón (perfil de campana), contorno irregular, ondulaciones,
// pasto con manchas de color (real.ts, "hillReal") y unos árboles sueltos en las laderas. HILLS guarda cada loma
// para que los árboles que caen encima se apoyen en la ladera en vez de quedar enterrados.
const HILLS: { x: number; z: number; rx: number; h: number; sd: number }[] = [];
const hillShape = (L: (typeof HILLS)[number], px: number, pz: number) => {
  const dx = (px - L.x) / (L.rx * 1.3), dz = (pz - L.z) / (L.rx * 0.7 * 1.3), a = Math.atan2(dz, dx);
  const edge = 0.85 + 0.3 * fbm(Math.cos(a) * 1.3 + L.sd, Math.sin(a) * 1.3 + L.sd, 3);      // contorno irregular
  const t = Math.hypot(dx, dz) / edge;
  if (t >= 1) return 0;
  const bell = Math.pow(0.5 + 0.5 * Math.cos(Math.PI * t), 1.25);
  const und = fbm(px / L.rx * 2.4 + L.sd, pz / L.rx * 2.4, 4) - 0.5;                         // ondulaciones
  return L.h * bell * (1 + 0.35 * und) + L.h * 0.05 * und * Math.sin(Math.PI * t);
};
export const hillY = (x: number, z: number) => { let y = snowY(x, z); for (const L of HILLS) y = Math.max(y, hillShape(L, x, z)); return y; };   // 02/01: + lomadas de nieve
const realHill = (b: Batch, x: number, z: number, rx: number, h: number) => {
  const L = { x, z, rx, h, sd: (x * 0.13 + z * 0.07) % 53 }; HILLS.push(L);
  const NR = 30, NS = 64, R = rx * 1.3 * 1.15;
  const gp: number[] = [], gi: number[] = [];
  for (let j = 0; j <= NS; j++) for (let i = 0; i <= NR; i++) {
    const a = (j / NS) * Math.PI * 2, t = Math.pow(i / NR, 0.85);
    const px = x + Math.cos(a) * R * t, pz = z + Math.sin(a) * R * t * 0.7;
    const y = hillShape(L, px, pz);
    gp.push(px, y > 0 ? y : -0.15, pz);
  }
  const id = (j: number, i: number) => j * (NR + 1) + i;
  for (let j = 0; j < NS; j++) for (let i = 0; i < NR; i++) gi.push(id(j, i), id(j + 1, i + 1), id(j, i + 1), id(j, i), id(j + 1, i), id(j + 1, i + 1));
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(gp, 3)); g.setIndex(gi);
  g.computeVertexNormals();
  const GN = g.getAttribute("normal") as THREE.BufferAttribute;
  for (let i = 0; i <= NR; i++) {   // costura
    const p = id(0, i), c = id(NS, i), n = V(GN.getX(p) + GN.getX(c), GN.getY(p) + GN.getY(c), GN.getZ(p) + GN.getZ(c)).normalize();
    GN.setXYZ(p, n.x, n.y, n.z); GN.setXYZ(c, n.x, n.y, n.z);
  }
  b.add(g, lam("hillReal", () => ({ color: "#5f8a3c" })));
  // árboles sueltos y en grupitos sobre las laderas (lejos: versión liviana)
  for (let k = 0; k < 7; k++) {
    const a = hash(L.sd, k * 3.1) * 6.28, d = 0.25 + 0.5 * hash(k * 1.7, L.sd);
    const tx = x + Math.cos(a) * rx * d, tz = z + Math.sin(a) * rx * 0.7 * d;
    realTree(b, tx, hillY(tx, tz) - 0.3, tz, 6 + hash(k, L.sd + 2) * 5, tx * 3.1 + tz, k % 3 === 2 ? "tall" : "round", true);
  }
};
const hill = (b: Batch, m: ReturnType<typeof M>, x: number, z: number, rx: number, h: number) => {
  if (REAL.on) { realHill(b, x, z, rx, h); return; }
  b.add(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(rx, h, rx * 0.7).translate(x, -0.2, z), m.hill);
};


// ---------- set dressing (StickRider 26/11: más detalle en cada lugar) ----------
const stripes = (key: string, a: string, c: string) => lam(key, () => ({ map: ctex(key + "T", 256, 256, (g) => {
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c : a; g.fillRect(i * 32, 0, 32, 256); }
}), side: THREE.DoubleSide }));
/** 08/12 (mejora diaria): faroles y antorchas con luz de verdad de noche. Cada farol/antorcha guarda dónde está su
 *  luz [x, y, z, tipo 0 = farol, 1 = antorcha]; world.ts prende de noche las luces cálidas de los más cercanos a la
 *  toma (iluminan el piso, las paredes y a los personajes) y les dibuja un halo. */
export const LAMPS: [number, number, number, number][] = [];
const lampPost = (b: Batch, m: ReturnType<typeof M>, x: number, z: number, modern = false) => {
  const iron = lam("iron", () => ({ color: "#3a3644" }));
  const glass = glow(lam("lampGlassW", () => ({ color: "#f3e6c4", emissive: new THREE.Color("#ffb45a") })));
  b.add(new THREE.CylinderGeometry(0.07, 0.1, modern ? 5.2 : 3.4, 8).translate(x, (modern ? 5.2 : 3.4) / 2, z), iron);
  if (modern) {
    b.add(boxGeo(V(x - 0.05, 5.1, z - 0.05), V(x + 0.05, 5.2, z + 0.9)), iron);
    b.add(boxGeo(V(x - 0.24, 5.02, z + 0.58), V(x + 0.24, 5.16, z + 1.07)), iron);
    b.add(boxGeo(V(x - 0.21, 4.95, z + 0.61), V(x + 0.21, 5.02, z + 1.04)), glass);
    LAMPS.push([x, 4.75, z + 0.82, 0]);
  } else {
    b.add(new THREE.CylinderGeometry(0.16, 0.2, 0.35, 8).translate(x, 0.17, z), iron);   // base
    b.add(new THREE.CylinderGeometry(0.2, 0.13, 0.45, 6).translate(x, 3.62, z), glass);
    b.add(new THREE.CylinderGeometry(0.15, 0.1, 0.08, 6).translate(x, 3.37, z), iron);   // aro de abajo
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + Math.PI / 6;   // varillas del farol
      b.add(boxGeo(V(-0.012, -0.24, -0.012), V(0.012, 0.24, 0.012)).rotateZ(-0.15).rotateY(-a).translate(x + Math.cos(a) * 0.175, 3.62, z + Math.sin(a) * 0.175), iron); }
    b.add(new THREE.ConeGeometry(0.3, 0.3, 6).translate(x, 4.0, z), iron);
    b.add(new THREE.SphereGeometry(0.05, 8, 6).translate(x, 4.2, z), iron);   // remate
    LAMPS.push([x, 3.62, z, 0]);
  }
};
const stall = (b: Batch, m: ReturnType<typeof M>, x: number, z: number, yaw: number, k: number) => {
  const g = new Batch();
  const cols = [["#d84a3a", "#f6efe0"], ["#3a7ad8", "#f6efe0"], ["#3aa860", "#f6efe0"], ["#e0a030", "#f6efe0"]][k % 4];
  g.add(boxGeo(V(-1.4, 0, -0.6), V(1.4, 1.0, 0.6), 1), m.woodL);
  for (const sx of [-1.35, 1.35]) for (const sz of [-0.55, 0.55]) g.add(boxGeo(V(sx - 0.05, 0, sz - 0.05), V(sx + 0.05, 2.4, sz + 0.05)), m.wood);
  g.add(new THREE.PlaneGeometry(3.1, 1.6).rotateX(-Math.PI / 2 + 0.35).translate(0, 2.45, 0.1), stripes(`awning${k % 4}`, cols[0], cols[1]));
  for (let i = 0; i < 5; i++) g.add(new THREE.SphereGeometry(0.16, 10, 8).translate(-1.0 + i * 0.5, 1.12, 0.15), lam(`fruit${i % 3}`, () => ({ color: ["#e04a3a", "#f0c040", "#6ab04a"][i % 3] })));
  const grp = new THREE.Group(); g.build(grp);
  grp.rotation.y = yaw; grp.position.set(x, 0, z); grp.updateMatrixWorld(true);
  grp.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh) b.add(mm.geometry.clone().applyMatrix4(mm.matrixWorld), mm.material as THREE.Material); });
};
const barrels = (b: Batch, m: ReturnType<typeof M>, x: number, z: number) => {
  if (REAL.on) {   // 12/12: barriles con duelas y zunchos, cajón de tablas (barrel.ts)
    woodBarrel(b, x, z, 0.92, 0.37, x * 1.3 + z); woodBarrel(b, x + 0.8, z + 0.1, 0.92, 0.37, x + z * 2.1 + 1);
    realCrate(b, x + 0.15, z - 0.95, 0.8, 0.8, x + z);
    return;
  }
  b.add(new THREE.CylinderGeometry(0.38, 0.38, 0.9, 12).translate(x, 0.45, z), m.woodL);
  b.add(new THREE.CylinderGeometry(0.38, 0.38, 0.9, 12).translate(x + 0.8, 0.45, z + 0.1), m.woodL);
  b.add(boxGeo(V(x + 0.15, 0, z - 0.95), V(x + 0.95, 0.8, z - 0.15), 1), m.planks);
};
/** 12/12: biblioteca del cuarto (look real): mueble abierto con fondo, costados, zócalo, cornisa y 3 estantes; en cada
 *  estante libros de alto, ancho y profundidad distintos, en colores de cuero y tela apagados, con bandas doradas en el
 *  lomo, alguno inclinado al final de la fila y pilas acostadas. Mismo lugar y tamaño que la caja de antes. */
const BOOK_COLS = ["#6a1e22", "#22304a", "#2e4a2e", "#5a3a22", "#8a6a3a", "#1e1c22", "#7a4a2a", "#4a2a3a", "#a88a5a", "#3a4a5a"];
const bookcase = (b: Batch, m: ReturnType<typeof M>, ox: number, oz: number) => {
  const r = rng(4242), x0 = ox - 4.3, x1 = ox - 2.4, zb = oz - 5.9, zf = oz - 5.3, H = 3.4, t = 0.05;
  const wood = m.wood, dark = lam("bookcaseBack", () => ({ color: "#4a3020" }));
  b.add(boxGeo(V(x0, 0, zb), V(x1, H, zb + 0.03)), dark);                                     // fondo
  for (const [a, c] of [[x0, x0 + t], [x1 - t, x1]]) b.add(boxGeo(V(a, 0, zb), V(c, H, zf)), wood);   // costados
  b.add(boxGeo(V(x0 - 0.04, H, zb), V(x1 + 0.04, H + 0.08, zf + 0.05)), wood);                     // cornisa
  b.add(boxGeo(V(x0, 0, zb), V(x1, 0.14, zf + 0.02)), wood);                                       // zócalo
  const levels = [0.14, 1.17, 2.22];
  for (const y of [...levels.slice(1), 3.27]) b.add(boxGeo(V(x0 + t, y - 0.04, zb), V(x1 - t, y, zf)), wood);   // estantes
  const band = lam("bookBand", () => ({ color: "#c8a24a" }));
  levels.forEach((y, li) => {
    const top = (li < 2 ? levels[li + 1] : 3.27) - 0.04, room = top - y;
    let x = x0 + t + 0.01;
    const end = x1 - t - 0.01, stackAt = li === 1 ? x0 + 0.95 : -1e9;
    while (x < end - 0.03) {
      if (Math.abs(x - stackAt) < 0.02) {   // pila de libros acostados
        let yy = y;
        for (let k = 0; k < 4; k++) {
          const w = 0.24 + r() * 0.08, h = 0.04 + r() * 0.03, d = 0.22 + r() * 0.06;
          b.add(boxGeo(V(x, yy, zb + 0.05), V(x + w, yy + h, zb + 0.05 + d)), lam(`bookC${k % BOOK_COLS.length}`, () => ({ color: BOOK_COLS[k % BOOK_COLS.length] })));
          yy += h;
        }
        x += 0.34; continue;
      }
      const w = 0.03 + r() * 0.045, h = room * (0.62 + r() * 0.3), d = 0.2 + r() * 0.14, ci = Math.floor(r() * BOOK_COLS.length);
      if (x + w > end) break;
      const mat = lam(`bookC${ci}`, () => ({ color: BOOK_COLS[ci] }));
      // el último de la fila, inclinado: la punta de arriba apoyada en el costado del mueble
      const la = end - x - w < 0.3 * h ? Math.asin(Math.max(0, Math.min(0.42, (end - x - w) / h))) : 0, lean = la > 0.08;
      const g = boxGeo(V(0, 0, 0), V(w, h, d));
      if (lean) g.rotateZ(-la);
      b.add(g.translate(x, y, zb + 0.04), mat);
      if (!lean && r() < 0.55) for (const fy of [0.12, 0.82]) b.add(boxGeo(V(x + 0.003, y + h * fy, zb + 0.04 + d), V(x + w - 0.003, y + h * fy + 0.012, zb + 0.045 + d)), band);   // bandas del lomo
      x += w + (r() < 0.12 ? 0.04 + r() * 0.08 : 0.002);
      if (lean) break;
    }
  });
};
/** 12/12: alfombra persa dibujada (borde con guarda, campo rojo con medallón central y motivos) */
const persianRug = () => ctex("persianRugT", 1024, 608, (g, r) => {
  const W = 1024, H = 608;
  g.fillStyle = "#1e2a44"; g.fillRect(0, 0, W, H);                                   // borde azul oscuro
  g.fillStyle = "#d8c49a"; g.fillRect(18, 18, W - 36, H - 36);
  g.fillStyle = "#1e2a44"; g.fillRect(30, 30, W - 60, H - 60);
  for (let x = 40; x < W - 40; x += 26) for (const y of [40, H - 64]) {           // guarda de rombos
    g.fillStyle = (x / 26) % 2 < 1 ? "#b8862e" : "#8a2a26"; g.beginPath(); g.moveTo(x + 12, y); g.lineTo(x + 24, y + 12); g.lineTo(x + 12, y + 24); g.lineTo(x, y + 12); g.fill();
  }
  for (let y = 66; y < H - 66; y += 26) for (const x of [40, W - 64]) {
    g.fillStyle = (y / 26) % 2 < 1 ? "#b8862e" : "#8a2a26"; g.beginPath(); g.moveTo(x + 12, y); g.lineTo(x + 24, y + 12); g.lineTo(x + 12, y + 24); g.lineTo(x, y + 12); g.fill();
  }
  g.fillStyle = "#d8c49a"; g.fillRect(72, 72, W - 144, H - 144);
  g.fillStyle = "#8a1e22"; g.fillRect(80, 80, W - 160, H - 160);                    // campo rojo
  for (let i = 0; i < 70; i++) {                                                    // motivos chicos
    const x = 100 + r() * (W - 200), y = 100 + r() * (H - 200);
    g.fillStyle = ["#1e2a44", "#d8c49a", "#b8862e", "#5a1418"][i % 4];
    g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 7, y); g.lineTo(x, y + 9); g.lineTo(x - 7, y); g.fill();
  }
  const cx = W / 2, cy = H / 2;                                                     // medallón
  for (const [rx, ry, c] of [[230, 150, "#d8c49a"], [214, 136, "#1e2a44"], [170, 104, "#b8862e"], [150, 88, "#8a1e22"], [70, 44, "#1e2a44"], [36, 22, "#d8c49a"]] as const) {
    g.fillStyle = c; g.beginPath(); g.moveTo(cx - rx, cy); g.lineTo(cx, cy - ry); g.lineTo(cx + rx, cy); g.lineTo(cx, cy + ry); g.closePath(); g.fill();
  }
  for (const [qx, qy] of [[80, 80], [W - 80, 80], [80, H - 80], [W - 80, H - 80]]) {   // esquinas
    g.fillStyle = "#1e2a44"; g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx + (qx < cx ? 120 : -120), qy); g.lineTo(qx, qy + (qy < cy ? 80 : -80)); g.fill();
  }
  g.globalAlpha = 0.08;                                                             // desgaste y pelo
  for (let i = 0; i < 4000; i++) { g.fillStyle = r() < 0.5 ? "#000" : "#fff"; g.fillRect(r() * W, r() * H, 2, 2); }
  g.globalAlpha = 1;
});
const fence = (b: Batch, m: ReturnType<typeof M>, x: number, z0: number, z1: number) => {
  for (let z = z0; z > z1; z -= 2.2) b.add(boxGeo(V(x - 0.07, 0, z - 0.07), V(x + 0.07, 1.1, z + 0.07)), m.wood);
  for (const y of [0.45, 0.9]) b.add(boxGeo(V(x - 0.04, y, z1), V(x + 0.04, y + 0.1, z0)), m.woodL);
};
const haystack = (b: Batch, x: number, z: number, r: number) => {
  if (REAL.on) {   // 12/12: fardos redondos de verdad (farm.ts); de a uno, de a dos o tres apilados en fila
    const yaw = (x * 1.7 + z * 0.9) % 3.14, n = r > 1.9 ? 3 : r > 1.6 ? 2 : 1;
    for (let k = 0; k < n; k++) realBale(b, x + Math.sin(yaw) * k * 1.62, z + Math.cos(yaw) * k * 1.62, yaw + (k % 2) * 0.08, x + z + k);
    return;
  }
  b.add(new THREE.SphereGeometry(r, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.1, 1).translate(x, 0, z), lam("hay", () => ({ color: "#e0bb5a" })));
};
const palm = (b: Batch, m: ReturnType<typeof M>, x: number, z: number, h: number) => {
  if (REAL.on) { realPalm(b, x, z, h, x * 0.31 + z * 0.17); return; }   // 17/12: palmera datilera de verdad (palm.ts)
  b.add(new THREE.CylinderGeometry(0.16, 0.26, h, 8).translate(x, h / 2, z), lam("palmTrunk", () => ({ color: "#a07850" })));
  for (let i = 0; i < 6; i++) b.add(new THREE.ConeGeometry(0.35, 2.6, 4).rotateZ(Math.PI / 2 - 0.5).translate(1.2, 0, 0).rotateY((i / 6) * Math.PI * 2).translate(x, h, z), m.leaf[i % 3]);
};
const fountain = (b: Batch, m: ReturnType<typeof M>, x: number, z: number) => {
  b.add(new THREE.CylinderGeometry(2.2, 2.3, 0.7, 20).translate(x, 0.35, z), m.stone);
  b.add(new THREE.CylinderGeometry(1.9, 1.9, 0.05, 20).translate(x, 0.66, z), m.water);
  b.add(new THREE.CylinderGeometry(0.3, 0.4, 1.8, 10).translate(x, 1.2, z), m.stone);
  b.add(new THREE.CylinderGeometry(0.9, 0.5, 0.3, 14).translate(x, 2.1, z), m.stone);
};

const dress = (b: Batch, m: ReturnType<typeof M>, r: () => number) => {
  { // street: faroles, barriles y cajones junto a las puertas, un carro
    const [ox, oz] = ORIGIN.street;
    for (let z = 10; z > -80; z -= 11) { lampPost(b, m, ox - 3.0, oz + z); lampPost(b, m, ox + 3.0, oz + z - 5.5); }
    for (const [x, z] of [[-2.6, -6], [2.4, -14], [-2.5, -24], [2.3, -33], [-2.6, -45]]) barrels(b, m, ox + x, oz + z);
  }
  { // square: puestos de mercado con toldos, fuente, faroles, árboles
    const [ox, oz] = ORIGIN.square;
    for (let k = 0; k < 4; k++) { stall(b, m, ox - 19, oz - 14 + k * 7, Math.PI / 2, k); stall(b, m, ox + 19, oz - 12 + k * 7, -Math.PI / 2, k + 1); }
    fountain(b, m, ox - 11, oz - 17);
    for (const [x, z] of [[-6, -20], [6, -20], [-14, 6], [14, 6], [-24, -24], [24, -24]]) lampPost(b, m, ox + x, oz + z);
    for (const [x, z] of [[-23, 14], [23, 14], [-23, -26], [23, -26]]) tree(b, m, ox + x, oz + z, 7, Math.abs(x + z));
    barrels(b, m, ox + 9, oz - 22);
  }
  { // road: cercas, fardos de heno
    const [ox, oz] = ORIGIN.road;
    fence(b, m, ox - 3.6, oz + 30, oz - 120); fence(b, m, ox + 3.6, oz + 30, oz - 120);
    for (let k = 0; k < 10; k++) haystack(b, ox + (k % 2 ? 1 : -1) * (9 + r() * 20), oz + 10 - k * 14, 1.4 + r() * 0.8);
  }
  { // field: cerca, heno, una casita de campo
    const [ox, oz] = ORIGIN.field;
    fence(b, m, ox - 8, oz + 10, oz - 40);
    for (let k = 0; k < 8; k++) haystack(b, ox + (r() - 0.5) * 50, oz - 10 - r() * 50, 1.3 + r() * 0.8);
    house(b, ox + 16, oz - 30, -0.4, 7, 7, 5.5, 3);
  }
  { // desert: palmeras, tiendas
    const [ox, oz] = ORIGIN.desert;
    for (const [x, z, h] of [[-9, -10, 6], [-11, -14, 7.5], [10, -12, 6.5], [13, -18, 8], [-18, -30, 7], [20, -34, 6]]) palm(b, m, ox + x, oz + z, h);
  }
  { // snow: cabaña de troncos, cerca
    const [ox, oz] = ORIGIN.snow;
    house(b, ox - 14, oz - 18, 0.5, 7, 6, 4.5, 6);
    fence(b, m, ox + 7, oz + 6, oz - 30);
  }
  { // sea: barriles y cajones en cubierta, un barco lejano
    const [ox, oz] = ORIGIN.sea;
    if (REAL.on) {   // 14/12: barriles y cajón sobre la cubierta (antes quedaban metidos adentro del casco) y el barco de lejos de verdad
      const up = new THREE.Matrix4().makeTranslation(0, 1.2, 0);
      barrels({ add: (g: THREE.BufferGeometry, mt: THREE.Material, mm?: THREE.Matrix4) => b.add(g, mt, mm ? up.clone().multiply(mm) : up) } as unknown as Batch, m, ox - 3.0, oz + 5.0);
      realShip(b, new THREE.Matrix4().compose(V(ox + 68, 0, oz - 157), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -1.25), V(1, 1, 1)), true);
    } else {
      barrels(b, m, ox - 3.1, oz + 5.5);
      b.add(boxGeo(V(ox + 2.4, 1.2, oz + 6.5), V(ox + 3.4, 2.1, oz + 7.5), 1), m.planks);
      b.add(boxGeo(V(ox + 60, -2, oz - 160), V(ox + 76, 2, oz - 154)), m.hull);
      b.add(boxGeo(V(ox + 67.8, 2, oz - 157.2), V(ox + 68.2, 14, oz - 156.8)), m.wood);
      b.add(boxGeo(V(ox + 64, 5, oz - 157.1), V(ox + 72, 12, oz - 157)), m.sail);
    }
  }
  { // room: alfombra, estante con libros, cuadro, lámpara, sillas
    const [ox, oz] = ORIGIN.room;
    if (REAL.on) b.add(boxGeo(V(ox - 2.2, 0.01, oz - 3.2), V(ox + 2.2, 0.025, oz - 0.6)), lam("rugPersian", () => ({ map: persianRug(), color: "#ffffff" })));   // 12/12: alfombra persa
    else b.add(boxGeo(V(ox - 2.2, 0.01, oz - 3.2), V(ox + 2.2, 0.03, oz - 0.6)), lam("rug", () => ({ map: stripes("rugT", "#8a3a3a", "#a85a3a").map ?? undefined, color: "#ffffff" })));
    // la cámara medium ve ~3,5 m de la pared del fondo: los muebles van cerca de la ventana para que se vean
    if (REAL.on) roomWainscot(b, ox, oz - 5.99, [[-1.0, 1.0]]);   // 28/12: boiserie con tableros en relieve (room.ts)
    else {
      b.add(boxGeo(V(ox - 6, 0, oz - 5.99), V(ox + 6, 1.05, oz - 5.9)), m.wood);                       // zócalo de madera
      b.add(boxGeo(V(ox - 6, 1.05, oz - 5.99), V(ox + 6, 1.13, oz - 5.86)), m.woodL);                 // moldura
    }
    if (REAL.on) {   // 23/12: cortinas de terciopelo con pliegues, recogidas con cordón y borla; barral con argollas (room.ts)
      for (const sx of [-1, 1]) roomCurtain(b, ox, oz - 5.86, sx, sx > 0 ? 1 : 0);
      curtainRod(b, ox, 3.6, oz - 5.66, 2.2);
    } else {
      for (const sx of [-1, 1]) {                                                                     // cortinas + barral
        b.add(boxGeo(V(ox + sx * 1.62 - 0.36, 0.95, oz - 5.86), V(ox + sx * 1.62 + 0.36, 3.55, oz - 5.74)), m.red);
        b.add(boxGeo(V(ox + sx * 1.62 - 0.38, 1.9, oz - 5.73), V(ox + sx * 1.62 + 0.38, 1.98, oz - 5.7)), lam("tieback", () => ({ color: "#e0b040" })));
      }
      b.add(new THREE.CylinderGeometry(0.035, 0.035, 4.4, 8).rotateZ(Math.PI / 2).translate(ox, 3.6, oz - 5.8), lam("iron", () => ({ color: "#3a3644" })));
    }
    if (REAL.on) {   // 28/12: aparador de nogal con cajones y puertas, florero de Delft, candelero de bronce (room.ts)
      roomSideboard(b, ox, oz - 5.88);
      roomVase(b, ox - 0.55, 0.86, oz - 5.6);
      realBush(b, ox - 0.55, 1.14, oz - 5.6, 0.38, 31);
      roomCandlestick(b, ox + 0.5, 0.86, oz - 5.6);
      b.add(new THREE.SphereGeometry(0.014, 8, 6).scale(1, 2.4, 1).translate(ox + 0.5, 1.315, oz - 5.6), glow(lam("candleFlame", () => ({ color: "#ffd070", emissive: "#ffa030" }))));
    } else {
      b.add(boxGeo(V(ox - 1.0, 0, oz - 5.86), V(ox + 1.0, 0.85, oz - 5.35), 1), m.woodL);           // aparador bajo la ventana
      b.add(boxGeo(V(ox - 0.95, 0.85, oz - 5.86), V(ox + 0.95, 0.9, oz - 5.3)), m.wood);
      b.add(new THREE.CylinderGeometry(0.12, 0.09, 0.32, 10).translate(ox - 0.55, 1.06, oz - 5.6), lam("vase", () => ({ color: "#3a6ab0" })));
      b.add(new THREE.SphereGeometry(0.24, 10, 8).translate(ox - 0.55, 1.36, oz - 5.6), m.leaf[0]);
      b.add(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 12).translate(ox + 0.5, 0.93, oz - 5.6), lam("candleBase", () => ({ color: "#e0b040" })));
      b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 8).translate(ox + 0.5, 1.1, oz - 5.6), lam("candle", () => ({ color: "#fff6e0" })));
      b.add(new THREE.SphereGeometry(0.03, 8, 6).scale(1, 2, 1).translate(ox + 0.5, 1.3, oz - 5.6), glow(lam("candleFlame", () => ({ color: "#ffd070", emissive: "#ffa030" }))));   // 07/12
    }
    if (REAL.on) bookcase(b, m, ox, oz);   // 12/12: biblioteca de verdad (estantes abiertos, libros de todos los tamaños)
    else {
      b.add(boxGeo(V(ox - 4.3, 0, oz - 5.9), V(ox - 2.4, 3.4, oz - 5.3), 1), m.wood);                 // biblioteca
      for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++)
        b.add(boxGeo(V(ox - 4.2 + j * 0.3, 0.3 + i * 1.05, oz - 5.75), V(ox - 3.98 + j * 0.3, 1.0 + i * 1.05 - (j % 3) * 0.08, oz - 5.28)), lam(`book${(i + j) % 4}`, () => ({ color: ["#c8323a", "#3a6ab0", "#e0b040", "#3a9a5a"][(i + j) % 4] })));
    }
    if (REAL.on) oilPainting(b, ox + 2.45, ox + 4.05, 1.6, 2.95, oz - 6);   // 23/12: óleo de paisaje en marco dorado (room.ts)
    else {
      b.add(boxGeo(V(ox + 2.45, 1.6, oz - 5.98), V(ox + 4.05, 3.0, oz - 5.86)), m.woodL);             // cuadro
      b.add(boxGeo(V(ox + 2.6, 1.75, oz - 5.86), V(ox + 3.9, 2.85, oz - 5.82)), lam("painting", () => ({ map: ctex("paintingT", 256, 160, (g) => {
        g.fillStyle = "#8fc0e0"; g.fillRect(0, 0, 256, 160); g.fillStyle = "#5a9a4a"; g.fillRect(0, 100, 256, 60);
        g.fillStyle = "#f0d060"; g.beginPath(); g.arc(190, 45, 22, 0, 7); g.fill();
      }) })));
    }
    if (REAL.on) roomFloorLamp(b, ox + 4.4, oz - 4.6, glow);   // 28/12: lámpara de pie de bronce con pantalla de lino plisada (room.ts)
    else {
      b.add(new THREE.CylinderGeometry(0.05, 0.08, 1.7, 8).translate(ox + 4.4, 0.85, oz - 4.6), lam("iron", () => ({ color: "#3a3644" })));
      b.add(new THREE.ConeGeometry(0.4, 0.45, 12, 1, true).translate(ox + 4.4, 1.85, oz - 4.6), glow(lam("lampShade", () => ({ color: "#f0e0b0", emissive: "#ffb050", side: THREE.DoubleSide }))));
      b.add(new THREE.SphereGeometry(0.09, 10, 8).translate(ox + 4.4, 1.72, oz - 4.6), glow(lam("lampBulb", () => ({ color: "#fff0c0", emissive: "#ffc070" }))));
    }
  }
  { // city: faroles, árboles en la vereda, autos estacionados
    const [ox, oz] = ORIGIN.city;
    for (let z = 30; z > -200; z -= 14) { lampPost(b, m, ox - 6.2, oz + z, true); lampPost(b, m, ox + 6.2, oz + z - 7, true); }
    for (let z = 23; z > -200; z -= 14) { tree(b, m, ox - 7.4, oz + z, 5.5, Math.abs(z)); tree(b, m, ox + 7.4, oz + z - 7, 5.5, Math.abs(z) + 1); }
    // 06/12: cordón de la vereda y autos estacionados (lejos de la acción: la gente camina entre z = +5 y -20)
    const curb = lam("cityCurb", () => ({ color: "#b9b4ab" }));
    for (const s of [-1, 1]) b.add(boxGeo(V(ox + s * 5 - (s > 0 ? 0 : 0.25), 0, oz - 300), V(ox + s * 5 + (s > 0 ? 0.25 : 0), 0.15, oz + 60)), curb);
    let k = 0;
    for (const s of [-1, 1]) for (let z = -26 - r() * 4; z > -210; z -= 5.6 + r() * 4, k++) {
      if (r() < 0.25) continue;
      car(b, ox + s * 3.95, oz + z, s < 0 ? Math.PI : 0, CAR_COLORS[k % CAR_COLORS.length], String(k % CAR_COLORS.length));
    }
  }
};

// ---------- western (StickRider 01/12): pueblo del Viejo Oeste ----------
/** wooden false-front facade painted on a canvas: planks, door, windows and a sign board (w x h metres) */
const westFacade = (key: string, w: number, h: number, wall: string, sign: string, saloon: boolean) => ctex(key, 512, Math.round(512 * h / w), (g, r) => {
  const W = 512, H = Math.round(512 * h / w), py = (m: number) => H - (m / h) * H, px = (m: number) => (m / w) * W + W / 2;
  g.fillStyle = wall; g.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 26) { g.fillStyle = `rgba(0,0,0,${0.06 + r() * 0.08})`; g.fillRect(x, 0, 3, H); g.fillStyle = "rgba(255,240,210,.07)"; g.fillRect(x + 4, 0, 8, H); }
  g.fillStyle = "rgba(40,25,15,.55)"; g.fillRect(0, 0, W, 14);                                                   // remate
  const sb = [px(-w * 0.4), py(h - 0.25), px(w * 0.4) - px(-w * 0.4), (1.2 / h) * H];                              // cartel
  g.fillStyle = "#3a2a1c"; g.fillRect(sb[0] - 6, sb[1] - 6, sb[2] + 12, sb[3] + 12);
  g.fillStyle = "#e9d8a6"; g.fillRect(sb[0], sb[1], sb[2], sb[3]);
  g.fillStyle = "#3a2216"; g.textAlign = "center"; g.textBaseline = "middle";
  let fs = sb[3] * 0.72; g.font = `bold ${fs}px Georgia, 'DejaVu Serif', serif`;
  while (g.measureText(sign).width > sb[2] * 0.9 && fs > 10) { fs -= 2; g.font = `bold ${fs}px Georgia, 'DejaVu Serif', serif`; }
  g.fillText(sign, W / 2, sb[1] + sb[3] / 2 + 2);
  const win = (cx: number, y0: number, ww: number, wh: number) => {
    g.fillStyle = "#3a2a1c"; g.fillRect(px(cx - ww / 2) - 5, py(y0 + wh) - 5, (ww / w) * W + 10, (wh / h) * H + 10);
    g.fillStyle = "#7fa8c8"; g.fillRect(px(cx - ww / 2), py(y0 + wh), (ww / w) * W, (wh / h) * H);
    g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(px(cx - ww / 2) + 6, py(y0 + wh) + 6, 10, (wh / h) * H * 0.5);
    g.fillStyle = "#3a2a1c"; g.fillRect(px(cx) - 3, py(y0 + wh), 6, (wh / h) * H); g.fillRect(px(cx - ww / 2), py(y0 + wh / 2) - 3, (ww / w) * W, 6);
  };
  const dw = saloon ? 1.5 : 1.1;
  g.fillStyle = "#3a2a1c"; g.fillRect(px(-dw / 2) - 6, py(2.4) - 6, (dw / w) * W + 12, (2.4 / h) * H + 6);
  g.fillStyle = saloon ? "#2a1c14" : "#6a4a2c"; g.fillRect(px(-dw / 2), py(2.4), (dw / w) * W, (2.4 / h) * H);
  for (const s of [-1, 1]) win(s * w * 0.3, 1.0, Math.min(1.4, w * 0.2), 1.3);
  if (h > 5.5) for (const s of [-1, 0, 1]) win(s * w * 0.3, 3.4, Math.min(1.1, w * 0.16), 1.2);
});
/** copy a local batch into the main one, rotated by yaw and moved to (x, z) */
const placeIn = (b: Batch, g: Batch, x: number, z: number, yaw: number) => {
  const grp = new THREE.Group(); g.build(grp);
  grp.rotation.y = yaw; grp.position.set(x, 0, z); grp.updateMatrixWorld(true);
  grp.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh) b.add(mm.geometry.clone().applyMatrix4(mm.matrixWorld), mm.material as THREE.Material); });
};
/** a false-front building; local frame: facade on z = 0 facing +z, w wide, d deep, h tall (facade), porch in front */
const westBuilding = (b: Batch, m: ReturnType<typeof M>, x: number, z: number, yaw: number, w: number, d: number, h: number, k: number, sign: string) => {
  const g = new Batch(), walls = ["#b07a4a", "#c9a26a", "#8f6a4a", "#a8584a", "#d4b88a", "#7a8a8a"], wall = walls[k % walls.length];
  const saloon = sign === "SALOON";
  g.add(boxGeo(V(-w / 2, 0, -d), V(w / 2, h - 1.6, -0.05)), lam("westBody" + (k % 6), () => ({ color: wall })));
  g.add(new THREE.PlaneGeometry(w + 0.4, d).rotateX(-Math.PI / 2 + 0.12).translate(0, h - 1.5, -d / 2), lam("westRoof", () => ({ color: "#6a5a4a", side: THREE.DoubleSide })));
  g.add(quad(V(-w / 2, 0, 0), V(w / 2, 0, 0), V(w / 2, h, 0), V(-w / 2, h, 0)),
    lam(`westF_${k}_${sign}`, () => ({ map: westFacade(`westFT_${k}_${sign}`, w, h, wall, sign, saloon) })));
  g.add(boxGeo(V(-w / 2, h - 0.05, -0.15), V(w / 2, h + 0.12, 0.08)), m.wood);                               // remate
  g.add(boxGeo(V(-w / 2, 0, 0), V(w / 2, 0.22, 2.2), 1), m.planks);                                            // vereda de tablas
  for (const sx of [-w / 2 + 0.15, w / 2 - 0.15]) g.add(boxGeo(V(sx - 0.08, 0, 2.0), V(sx + 0.08, 3.0, 2.16)), m.wood);
  g.add(new THREE.PlaneGeometry(w + 0.2, 2.4).rotateX(-Math.PI / 2 + 0.18).translate(0, 3.1, 1.1), lam("westAwning", () => ({ color: "#7a5a3a", side: THREE.DoubleSide })));
  if (saloon) for (const s of [-1, 1])                                                                           // puertas batientes
    g.add(boxGeo(V(s * 0.72 - (s > 0 ? 0.64 : 0), 0.7, 0.04), V(s * 0.72 + (s < 0 ? 0.64 : 0), 1.75, 0.1)), m.woodL);
  if (h > 5.5) {                                                                                                 // balcón
    g.add(boxGeo(V(-w / 2, 3.18, 0), V(w / 2, 3.3, 1.6)), m.planks);
    for (let xx = -w / 2 + 0.2; xx <= w / 2; xx += 0.5) g.add(boxGeo(V(xx - 0.03, 3.3, 1.5), V(xx + 0.03, 4.1, 1.56)), m.woodL);
    g.add(boxGeo(V(-w / 2, 4.05, 1.48), V(w / 2, 4.15, 1.6)), m.wood);
  }
  placeIn(b, g, x, z, yaw);
};
const cactus = (b: Batch, x: number, z: number, h: number, k: number, far = false) => {
  if (REAL.on) { realSaguaro(b, x, z, h, k + x * 0.37 + z * 0.11, far); return; }   // 12/12: saguaro de verdad (desert.ts)
  const c = lam("cactus", () => ({ color: "#4f8a4a" }));
  b.add(new THREE.CapsuleGeometry(0.28, h - 0.56, 4, 10).translate(x, h / 2, z), c);
  for (const [s, y0, len] of [[-1, 0.35, 0.3], [1, 0.55, 0.22]] as const) {
    if (k % 3 === 2 && s > 0) continue;
    const ax = x + s * 0.6, ay = h * y0;
    b.add(new THREE.CapsuleGeometry(0.2, 0.5, 4, 8).rotateZ(Math.PI / 2).translate(x + s * 0.35, ay, z), c);
    b.add(new THREE.CapsuleGeometry(0.2, h * len, 4, 8).translate(ax, ay + h * len / 2, z), c);
  }
};
/** 10/12: meseta de verdad (look real): cima plana con borde irregular, paredón casi vertical con contrafuertes y
 *  entrantes, y un talud de escombros cóncavo que baja hasta el piso. Material macroRock en modo desierto (real.ts). */
const realMesa = (b: Batch, m: ReturnType<typeof M>, x: number, z: number, r: number, h: number) => {
  const NS = 96, sd = (x * 0.29 + z * 0.13) % 89;
  // perfil (u = 0 centro, 1 pie): [radio relativo, alto relativo]
  const prof: [number, number][] = [[0, 1], [0.25, 1], [0.45, 1], [0.54, 0.995], [0.57, 0.98], [0.585, 0.94], [0.595, 0.85], [0.605, 0.72],
    [0.615, 0.6], [0.625, 0.5], [0.64, 0.42], [0.67, 0.34], [0.72, 0.26], [0.78, 0.18], [0.85, 0.11], [0.92, 0.05], [1, 0]];
  const NR = prof.length - 1, P: THREE.Vector3[][] = [];
  for (let j = 0; j <= NS; j++) {
    const a = (j / NS) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    // contorno: lóbulos grandes + contrafuertes y entrantes chicos del paredón
    const lobe = 0.72 + 0.55 * fbm(ca * 1.3 + sd, sa * 1.3 + sd, 4);
    const notch = 0.1 * (fbm(ca * 6 + sd * 2, sa * 6, 3) - 0.5) + 0.05 * Math.abs(Math.sin(a * 11 + sd));
    const col: THREE.Vector3[] = [];
    for (let i = 0; i <= NR; i++) {
      const [ru, hu] = prof[i], cliff = ru >= 0.54 && ru <= 0.7 ? 1 : 0;
      const rr = r * ru * (lobe + notch * (cliff ? 1.6 : ru > 0.7 ? 0.8 : 0.4)) * (ru > 0.7 ? 1 + 0.12 * (fbm(ca * 3 + 5, sa * 3 + sd, 3) - 0.5) : 1);
      const gx = ca * rr, gz = sa * rr;
      let yy = h * hu;
      if (hu >= 0.99) yy += h * 0.025 * (fbm(gx / r * 3 + sd, gz / r * 3, 3) - 0.5);          // cima casi plana
      else if (hu < 0.5) yy += h * 0.06 * hu * (fbm(gx / r * 5 + 3, gz / r * 5 + sd, 4) - 0.5) * 2;   // talud desparejo
      col.push(V(x + gx, yy - 0.6, z + gz));
    }
    P.push(col);
  }
  const grid = new THREE.BufferGeometry(), gp: number[] = [], gi: number[] = [], id = (j: number, i: number) => j * (NR + 1) + i;
  for (let j = 0; j <= NS; j++) for (let i = 0; i <= NR; i++) gp.push(P[j][i].x, P[j][i].y, P[j][i].z);
  for (let j = 0; j < NS; j++) for (let i = 0; i < NR; i++) gi.push(id(j, i), id(j + 1, i), id(j + 1, i + 1), id(j, i), id(j + 1, i + 1), id(j, i + 1));
  grid.setAttribute("position", new THREE.Float32BufferAttribute(gp, 3)); grid.setIndex(gi); grid.computeVertexNormals();
  const GN = grid.getAttribute("normal") as THREE.BufferAttribute;
  for (let i = 0; i <= NR; i++) {
    const a = id(0, i), c = id(NS, i), n = V(GN.getX(a) + GN.getX(c), GN.getY(a) + GN.getY(c), GN.getZ(a) + GN.getZ(c)).normalize();
    GN.setXYZ(a, n.x, n.y, n.z); GN.setXYZ(c, n.x, n.y, n.z);
  }
  const p: number[] = [], n: number[] = [], uv: number[] = [];
  for (let j = 0; j < NS; j++) for (let i = 0; i < NR; i++)
    for (const [jj, ii] of [[j, i], [j + 1, i], [j + 1, i + 1], [j, i], [j + 1, i + 1], [j, i + 1]]) {
      const v = P[jj][ii], k = id(jj, ii);
      p.push(v.x, v.y, v.z); n.push(GN.getX(k), GN.getY(k), GN.getZ(k)); uv.push(1e5, h);   // uv: sin nieve; y = alto (talud)
    }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  b.add(g, m.mesa);
};
const mesa = (b: Batch, x: number, z: number, r: number, h: number, k: number) =>
  b.add(new THREE.CylinderGeometry(r * 0.82, r, h, 9).translate(x, h / 2 - 0.5, z), lam(`mesa${k % 2}`, () => ({ color: ["#b8542e", "#a3462a"][k % 2] })));
const waterTower = (b: Batch, m: ReturnType<typeof M>, x: number, z: number) => {
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.add(boxGeo(V(x + sx * 1.3 - 0.1, 0, z + sz * 1.3 - 0.1), V(x + sx * 1.3 + 0.1, 6, z + sz * 1.3 + 0.1)), m.wood);
  b.add(new THREE.CylinderGeometry(2.0, 2.0, 3.2, 16).translate(x, 7.6, z), m.woodL);
  b.add(new THREE.ConeGeometry(2.3, 1.2, 16).translate(x, 9.8, z), lam("westRoof", () => ({ color: "#6a5a4a", side: THREE.DoubleSide })));
  for (const y of [6.6, 8.6]) b.add(new THREE.CylinderGeometry(2.04, 2.04, 0.12, 16).translate(x, y, z), lam("iron", () => ({ color: "#3a3644" })));
};
const horse = (b: Batch, x: number, z: number, yaw: number, k: number) => {
  if (REAL.on) { const g = new Batch(); realHorse(g, k); placeIn(b, g, x, z, yaw); return; }   // 11/12: caballo de verdad (horse.ts)
  const g = new Batch(), col = lam(`horse${k % 3}`, () => ({ color: ["#8a5a34", "#4a3426", "#b07a4a"][k % 3] })), dark = lam("horseHair", () => ({ color: "#2a1e18" }));
  g.add(new THREE.CapsuleGeometry(0.42, 1.1, 4, 12).rotateZ(Math.PI / 2).translate(0, 1.35, 0), col);
  for (const [lx, lz] of [[-0.6, -0.2], [-0.6, 0.2], [0.6, -0.2], [0.6, 0.2]]) g.add(new THREE.CylinderGeometry(0.09, 0.07, 1.1, 8).translate(lx, 0.55, lz), col);
  g.add(new THREE.CylinderGeometry(0.2, 0.28, 0.9, 10).rotateZ(-0.7).translate(1.0, 1.85, 0), col);
  g.add(new THREE.CapsuleGeometry(0.17, 0.5, 4, 10).rotateZ(Math.PI / 2 + 0.5).translate(1.38, 2.15, 0), col);
  g.add(new THREE.ConeGeometry(0.12, 0.7, 6).rotateZ(-2.6).translate(-1.05, 1.2, 0), dark);
  g.add(boxGeo(V(-0.35, 1.72, -0.44), V(0.35, 1.8, 0.44)), lam("saddle", () => ({ color: "#6a2a1c" })));
  placeIn(b, g, x, z, yaw);
};
const hitchRail = (b: Batch, m: ReturnType<typeof M>, x: number, z: number) => {
  for (const dz of [-1.2, 1.2]) b.add(boxGeo(V(x - 0.07, 0, z + dz - 0.07), V(x + 0.07, 1.1, z + dz + 0.07)), m.wood);
  b.add(boxGeo(V(x - 0.05, 1.0, z - 1.3), V(x + 0.05, 1.1, z + 1.3)), m.woodL);
};
const buildWestern = (b: Batch, m: ReturnType<typeof M>, r: () => number, gb: Batch) => {
  const [ox, oz] = ORIGIN.western;
  ground(b, ox - 400, ox + 400, oz - 400, oz + 400, REAL.on ? lam("desertFloor", () => ({ color: "#b88c62" })) : m.sand, 5);
  ground(b, ox - 7, ox + 7, oz - 120, oz + 40, m.dirt, 4, 0.01);
  const L = ["SALOON", "SHERIFF", "BANK", "HOTEL", "GENERAL STORE", "BARBER", "POST OFFICE", "SALOON", "STABLES"];
  let z = oz + 26, i = 0;
  while (z > oz - 110) {
    const w = 7 + Math.floor(r() * 3), d = 9, hL = i % 3 === 0 ? 6.4 : 5.0, hR = i % 3 === 1 ? 6.4 : 5.0;
    westBuilding(b, m, ox - 9, z - w / 2, Math.PI / 2, w, d, hL, i, L[(2 * i) % L.length]);
    westBuilding(b, m, ox + 9, z - w / 2 - 1.5, -Math.PI / 2, w, d, hR, i + 3, L[(2 * i + 1) % L.length]);
    z -= w + 1.2; i++;
  }
  for (const [x, zz] of [[-6.2, 4], [6.2, -9], [-6.2, -22], [6.2, -40]]) hitchRail(b, m, ox + x, oz + zz);
  horse(b, ox - 5.4, oz + 4.6, -Math.PI / 2, 0); horse(b, ox + 5.4, oz - 8.4, Math.PI / 2, 1); horse(b, ox - 5.4, oz - 21.4, -Math.PI / 2, 2);
  for (const [x, zz] of [[-6.4, -3], [6.4, -16], [-6.4, -33]]) barrels(b, m, ox + x, oz + zz);
  waterTower(b, m, ox + 22, oz - 70);
  for (let k = 0; k < 14; k++) { const x = (r() < 0.5 ? -1 : 1) * (22 + r() * 40); cactus(b, ox + x, oz + 20 - r() * 140, 2.6 + r() * 2.2, k, Math.abs(x) > 36); }
  if (REAL.on) {   // 12/12: el desierto al final de la calle (antes una franja de arena clara y vacía) — desert.ts
    const d = rng(1212);
    for (const [x, zz, h] of [[-9, -124, 5.2], [11, -128, 4.4], [-21, -138, 6.2], [6, -142, 3.4], [24, -150, 5.6], [-13, -156, 4.0],
      [-34, -148, 5.0], [36, -134, 4.8], [-4, -168, 5.8], [16, -176, 4.2], [-28, -184, 6.4], [44, -170, 5.4], [-48, -130, 4.6]])
      realSaguaro(b, ox + x, oz + zz, h, x * 3.1 + zz, Math.abs(zz) > 160);
    for (let k = 0; k < 9; k++) {   // cactus barril chicos a los costados y al final de la calle
      const s = k % 2 ? 1 : -1, z0 = k < 5 ? -114 - d() * 18 : 18 - d() * 120;
      realBarrel(b, ox + s * (k < 5 ? 3 + d() * 12 : 7.4 + d() * 0.6), oz + z0, 0.4 + d() * 0.4, k * 13 + 5);
    }
    for (let k = 0; k < 22; k++) {   // piedras de arenisca sueltas
      const s = k % 2 ? 1 : -1, far = k < 14;
      desertRock(b, ox + s * (far ? 2.5 + d() * 40 : 7.1 + d() * 0.7), oz + (far ? -116 - d() * 60 : 20 - d() * 125), far ? 0.3 + d() * 0.9 : 0.18 + d() * 0.25, k * 7 + 1);
    }
    realScrub(gb, ox - 60, ox + 60, oz - 180, oz - 112, 520, 1213, (x) => Math.abs(x - ox) < 1.9);           // matas secas
    realScrub(gb, ox - 6.9, ox + 6.9, oz - 112, oz + 30, 90, 1214, (x) => Math.abs(x - ox) < 5.2);          // al borde de la calle
  }
  if (REAL.on)   // 10/12: mesetas de arenisca de verdad, más lejos y más anchas (antes: cilindros rojos lisos)
    for (const [x, zz, rr, hh] of [[-70, -190, 34, 26], [55, -215, 40, 34], [135, -175, 24, 18], [-5, -300, 60, 40], [-150, -260, 40, 30]]) realMesa(b, m, ox + x, oz + zz, rr, hh);
  else for (const [x, zz, rr, hh, k] of [[-55, -150, 20, 15, 0], [42, -165, 24, 19, 1], [95, -140, 14, 11, 0], [-5, -200, 28, 21, 1]]) mesa(b, ox + x, oz + zz, rr, hh, k);
};


// ---------- castle (StickRider 01/12): patio de un castillo, para historias de reyes, reinas y nobles ----------
const banner = (b: Batch, x: number, y: number, z: number, yaw: number, k: number) => {
  if (REAL.on) { clothBanner(b, x, y, z, yaw, k); return; }   // 13/12: tela con pliegues y cola en V
  const cols = [["#b8282e", "#f2c23a"], ["#2a4aa8", "#f2c23a"], ["#2a7a4a", "#f4eedf"]][k % 3];
  const mat = lam(`bannerM${k % 3}`, () => ({ map: ctex(`bannerT${k % 3}`, 128, 320, (g) => {
    g.fillStyle = cols[0]; g.fillRect(0, 0, 128, 320);
    g.fillStyle = cols[1]; g.fillRect(0, 0, 128, 14); g.fillRect(10, 0, 8, 320); g.fillRect(110, 0, 8, 320);
    g.beginPath(); g.moveTo(64, 90); g.lineTo(96, 150); g.lineTo(64, 210); g.lineTo(32, 150); g.closePath(); g.fill();   // emblema
    g.fillStyle = cols[0]; g.beginPath(); g.moveTo(0, 320); g.lineTo(64, 270); g.lineTo(128, 320); g.fill();             // punta
  }), side: THREE.DoubleSide }));
  const g = new Batch();
  g.add(new THREE.PlaneGeometry(1.6, 4).translate(0, -2, 0.08), mat);
  g.add(new THREE.CylinderGeometry(0.06, 0.06, 2, 6).rotateZ(Math.PI / 2).translate(0, 0.05, 0.1), lam("iron", () => ({ color: "#3a3644" })));
  const grp = new THREE.Group(); g.build(grp);
  grp.rotation.y = yaw; grp.position.set(x, y, z); grp.updateMatrixWorld(true);
  grp.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh) b.add(mm.geometry.clone().applyMatrix4(mm.matrixWorld), mm.material as THREE.Material); });
};
const torch = (b: Batch, x: number, y: number, z: number) => {
  b.add(new THREE.CylinderGeometry(0.06, 0.04, 0.7, 6).translate(x, y, z), lam("woodDark", () => ({ color: "#8a5a3c" })));
  b.add(new THREE.ConeGeometry(0.16, 0.45, 8).translate(x, y + 0.55, z), lam("flame", () => ({ color: "#ffb43a", emissive: new THREE.Color("#c05a10") })));
  LAMPS.push([x, y + 0.6, z, 1]);
};
/** wall from (x0,z0) to (x1,z1), axis-aligned, thickness t, height h, with merlons on top */
const castleWall = (b: Batch, mat: THREE.Material, x0: number, z0: number, x1: number, z1: number, t: number, h: number) => {
  const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  const [ax0, ax1] = alongX ? [Math.min(x0, x1), Math.max(x0, x1)] : [x0 - t / 2, x0 + t / 2];
  const [az0, az1] = alongX ? [z0 - t / 2, z0 + t / 2] : [Math.min(z0, z1), Math.max(z0, z1)];
  b.add(boxGeo(V(ax0, 0, az0), V(ax1, h, az1), 3), mat);
  const len = alongX ? ax1 - ax0 : az1 - az0;
  for (let u = 0.5; u < len - 0.5; u += 2) {
    if (alongX) b.add(boxGeo(V(ax0 + u, h, az0), V(ax0 + u + 1, h + 1, az1), 3), mat);
    else b.add(boxGeo(V(ax0, h, az0 + u), V(ax1, h + 1, az0 + u + 1), 3), mat);
  }
};
const castleTower = (b: Batch, mat: THREE.Material, roof: THREE.Material, x: number, z: number, r: number, h: number) => {
  if (REAL.on) { realTower(b, mat, x, z, r, h); return; }   // 22/12: piedra a escala, matacán y techo de pizarra
  b.add(new THREE.CylinderGeometry(r, r * 1.08, h, 18).translate(x, h / 2, z), mat);
  b.add(new THREE.CylinderGeometry(r * 1.12, r * 1.12, 0.6, 18).translate(x, h + 0.3, z), mat);
  b.add(new THREE.ConeGeometry(r * 1.25, r * 2.2, 18).translate(x, h + 0.6 + r * 1.1, z), roof);
  b.add(boxGeo(V(x - 0.04, h + 0.6 + r * 2.2, z - 0.04), V(x + 0.04, h + 2.4 + r * 2.2, z + 0.04)), lam("iron", () => ({ color: "#3a3644" })));
  b.add(new THREE.PlaneGeometry(1.2, 0.7).translate(x + 0.62, h + 2.0 + r * 2.2, z), lam("flagRed", () => ({ color: "#c8323a", side: THREE.DoubleSide })));
  for (const a of [0.3, 2.4, 4.4]) b.add(boxGeo(V(-0.18, -0.6, -0.05), V(0.18, 0.6, 0.05)).rotateY(-a).translate(x + Math.sin(a) * (r + 0.02), h * 0.6, z + Math.cos(a) * (r + 0.02)), lam("slit", () => ({ color: "#2a2230" })));
};
const buildCastle = (b: Batch, m: ReturnType<typeof M>, r: () => number) => {
  const [ox, oz] = ORIGIN.castle;
  const wall = lam("castleStone", () => ({ map: stoneHD("castleStoneT", ["#b9b2a6", "#aaa296", "#c4bdb0", "#9f978b"], "#7d766c") }));
  const roofBlue = lam("castleRoof", () => ({ color: "#3a4f9a" }));
  const dark = lam("slit", () => ({ color: "#2a2230" }));
  ground(b, ox - 400, ox + 400, oz - 400, oz + 400, m.grass, 4);
  ground(b, ox - 22, ox + 22, oz - 32, oz + 34, m.cobble, 4, 0.01);
  // murallas: fondo, costados (el frente queda abierto detrás de la cámara)
  castleWall(b, wall, ox - 22, oz - 32, ox + 22, oz - 32, 2.4, 9);
  for (const s of [-1, 1]) castleWall(b, wall, ox + s * 22, oz - 32, ox + s * 22, oz + 34, 2.4, 9);
  for (const [x, z] of [[-22, -32], [22, -32], [-22, 34], [22, 34]]) castleTower(b, wall, roofBlue, ox + x, oz + z, 3.4, 15);
  // torre del homenaje (al fondo, sobre la muralla) con portón y ventanas
  const kx = ox, kz = oz - 38;
  b.add(boxGeo(V(kx - 9, 0, kz - 7), V(kx + 9, 20, kz + 7), 3), wall);
  for (let u = -8.5; u < 8.5; u += 2) b.add(boxGeo(V(kx + u, 20, kz + 6), V(kx + u + 1, 21.2, kz + 7)), wall);
  castleTower(b, wall, roofBlue, kx - 9, kz + 6, 2.6, 24); castleTower(b, wall, roofBlue, kx + 9, kz + 6, 2.6, 24);
  if (REAL.on) {   // 13/12: portón con arco de piedra y puerta de tablas con herrajes; ventanas góticas emplomadas
    castleGate(b, kx, oz - 30.8);
    for (const x of [-5.5, 5.5]) for (const y of [10.6, 14.8]) castleWindow(b, kx + x, y, kz + 7);
  } else {
  b.add(boxGeo(V(kx - 2.4, 0, oz - 30.7), V(kx + 2.4, 5.2, oz - 30.6)), dark);                                     // portón
  b.add(new THREE.CylinderGeometry(2.4, 2.4, 0.1, 20, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(kx, 5.2, oz - 30.65), dark);
  b.add(boxGeo(V(kx - 2.6, 0, oz - 30.55), V(kx + 2.6, 0.25, oz - 30.5)), m.wood);
  for (const x of [-5.5, 5.5]) for (const y of [11, 15]) b.add(boxGeo(V(kx + x - 0.6, y, kz + 7.01), V(kx + x + 0.6, y + 2, kz + 7.05)), dark);
  }
  // trono sobre una tarima, alfombra roja hasta el centro del patio
  const gold = lam("gold", () => ({ color: "#f2c23a" }));
  for (let k = 0; k < 3; k++) b.add(boxGeo(V(ox - 3.2 + k * 0.5, 0, oz - 27 + k * 0.4), V(ox + 3.2 - k * 0.5, 0.3 + k * 0.3, oz - 23.6 - k * 0.4)), wall);
  if (REAL.on) {   // 13/12: trono tallado y alfombra de terciopelo que sube la escalinata
    castleThrone(b, ox, 0.9, oz - 25.4, lam("throneVelvet", () => ({ color: "#8e1c26" })));
    royalCarpet(b, ox, oz + 8, [[oz - 23.6, 0.3], [oz - 24.0, 0.6], [oz - 24.4, 0.9]], oz - 24.75);
  } else {
  b.add(boxGeo(V(ox - 0.8, 0.9, oz - 26.2), V(ox + 0.8, 1.5, oz - 24.8)), m.red);
  b.add(boxGeo(V(ox - 0.8, 1.5, oz - 26.4), V(ox + 0.8, 4.0, oz - 26.1)), m.red);
  for (const s of [-1, 1]) b.add(boxGeo(V(ox + s * 0.9 - 0.12, 0.9, oz - 26.4), V(ox + s * 0.9 + 0.12, 2.3, oz - 24.8)), gold);
  b.add(new THREE.SphereGeometry(0.32, 12, 10).translate(ox, 4.15, oz - 26.25), gold);
  b.add(quad(V(ox - 1.1, 0.02, oz + 8), V(ox + 1.1, 0.02, oz + 8), V(ox + 1.1, 0.02, oz - 23.6), V(ox - 1.1, 0.02, oz - 23.6), 1, 6), lam("carpet", () => ({ color: "#a8202a" })));
  }
  // estandartes y antorchas en las murallas
  for (const [x, k] of [[-16, 0], [-4, 1], [4, 1], [16, 0]] as const) banner(b, ox + x, 8.6, oz - 30.5, 0, k);
  for (let z = -24; z < 30; z += 10) for (const s of [-1, 1]) {
    banner(b, ox + s * 20.8, 8.2, oz + z, -s * Math.PI / 2, (z / 10 + (s > 0 ? 1 : 0)) & 1 ? 2 : 0);
    torch(b, ox + s * 20.7, 3.2, oz + z + 5);
  }
  // detalles del patio: pozo, barriles, carreta de heno, árboles
  if (REAL.on) realWell(b, ox + 11, oz - 8);   // 25/12: pozo de sillares con torno, balde y techito de tejuelas (well.ts)
  else {
  b.add(new THREE.CylinderGeometry(1.3, 1.4, 1.0, 16, 1, true).translate(ox + 11, 0.5, oz - 8), wall);
  for (const s of [-1, 1]) b.add(boxGeo(V(ox + 11 + s * 1.2 - 0.08, 0, oz - 8.08), V(ox + 11 + s * 1.2 + 0.08, 2.6, oz - 7.92)), m.wood);
  b.add(new THREE.ConeGeometry(1.8, 1.0, 4).rotateY(Math.PI / 4).translate(ox + 11, 3.0, oz - 8), m.roof);
  }
  barrels(b, m, ox - 16, oz - 18); barrels(b, m, ox + 16, oz + 6);
  haystack(b, ox - 15, oz + 10, 1.4);
  hill(b, m, ox - 90, oz - 160, 70, 26); hill(b, m, ox + 100, oz - 180, 80, 30);
  for (let k = 0; k < 18; k++) { const x = (r() < 0.5 ? -1 : 1) * (32 + r() * 60); tree(b, m, ox + x, oz + 30 - r() * 120, 6 + r() * 4, k); }
  // 22/12: con el look real, paisaje en capas (estribaciones con bosque + cordillera azulada), como field/road/shrine
  if (REAL.on) realRange(b, m, ox, oz, 4);
  else { mountain(b, m, ox - 60, oz - 330, 110, 170); mountain(b, m, ox + 90, oz - 360, 120, 200); }
};

// 27/12 (mejora diaria): campiña entre el pueblo y las montañas (street, square). Antes, detrás de las casas había
// una llanura verde plana y vacía hasta las montañas; ahora lomas bajas y bosquecitos de árboles reales a 110-260 m.
// Azar propio (hash), así el resto del set no cambia. Solo look real.
const countryside = (b: Batch, m: ReturnType<typeof M>, ox: number, oz: number, k: number, z0: number) => {
  const q = (i: number) => hash(k * 7.31 + i * 2.17, 9.1 + i * 0.37);
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1;
    hill(b, m, ox + side * (40 + q(i) * 90), oz + z0 - 60 - q(i + 5) * 110, 45 + q(i + 9) * 30, 10 + q(i + 13) * 10);
  }
  let n = 0;
  for (let c = 0; c < 7; c++) {   // bosquecitos de 2-4 árboles
    const cx = ox + (q(c + 20) - 0.5) * 300, cz = oz + z0 - 25 - q(c + 30) * 150;
    if (Math.abs(cx - ox) < 18) continue;   // la vista por la calle queda libre
    const nn = 2 + Math.floor(q(c + 40) * 3);
    for (let t = 0; t < nn; t++, n++) tree(b, m, cx + (q(n + 60) - 0.5) * 14, cz + (q(n + 80) - 0.5) * 10, 7 + q(n + 100) * 5, n);
  }
};
export const buildSets = (root: THREE.Object3D) => {
  const b = new Batch(), m = M(), r = rng(5);
  HILLS.length = 0;
  const gb = new Batch();   // 04/12: pasto 3D en primer plano (look real), sin sombra propia
  // ---------- street: a narrow cobbled lane between gabled houses (runs along z) ----------
  {
    const [ox, oz] = ORIGIN.street;
    ground(b, ox - 400, ox + 400, oz - 400, oz + 400, m.grass, 4);
    ground(b, ox - 3.2, ox + 3.2, oz - 90, oz + 30, m.cobble, 4, 0.01);
    ground(b, ox - 9, ox + 9, oz - 90, oz + 30, m.cobble, 4, 0.005);
    let z = oz + 24, i = 0;
    while (z > oz - 88) {
      const w = 6 + Math.floor(r() * 3), d = 8, h = 5.6 + Math.floor(r() * 3) * 1.4;
      house(b, ox - 3.4 - d / 2, z - w / 2, Math.PI / 2, w, d, h, i);
      house(b, ox + 3.4 + d / 2, z - w / 2 - 1, -Math.PI / 2, w, d, h + (i % 2 ? 1.4 : 0), i + 3);
      z -= w + 0.3; i++;
    }
    // 27/12 (mejora diaria): con el look real, las 2 montañas grandes y lisas del fondo pasan al paisaje en capas
    if (REAL.on) { countryside(b, m, ox, oz, 5, -95); realRange(b, m, ox, oz, 5); }
    else { mountain(b, m, ox - 120, oz - 330, 90, 120); mountain(b, m, ox + 80, oz - 360, 110, 150); }
  }
  // ---------- square: the market square, houses on three sides, open to +z ----------
  {
    const [ox, oz] = ORIGIN.square;
    ground(b, ox - 400, ox + 400, oz - 400, oz + 400, m.grass, 4);
    ground(b, ox - 26, ox + 26, oz - 26, oz + 40, m.cobble, 4, 0.01);
    for (const k of [0, 1, 4, 5]) house(b, ox - 22.5 + k * 9, oz - 30, 0, 8.4, 8, 7 + (k % 3) * 1.4, k + 1);
    for (let k = 0; k < 6; k++) {
      house(b, ox - 30, oz - 21 + k * 9, Math.PI / 2, 8.4, 8, 7 + (k % 2) * 1.4, k + 2);
      house(b, ox + 30, oz - 21 + k * 9, -Math.PI / 2, 8.4, 8, 7 + ((k + 1) % 2) * 1.4, k + 4);
    }
    // town hall: wide, tall, red banner
    house(b, ox, oz - 32, 0, 16, 10, 11, 2);
    if (REAL.on) { countryside(b, m, ox, oz, 6, -45); realRange(b, m, ox, oz, 6); }   // 27/12: paisaje en capas (antes 2 montañas enormes y lisas)
    else { mountain(b, m, ox - 150, oz - 330, 100, 140); mountain(b, m, ox + 120, oz - 380, 120, 170); }
  }
  // ---------- road: a dirt road through fields and hills, mountains ahead (runs along -z) ----------
  {
    const [ox, oz] = ORIGIN.road;
    ground(b, ox - 400, ox + 400, oz - 400, oz + 400, m.grass, 4);
    ground(b, ox - 2.4, ox + 2.4, oz - 260, oz + 40, m.dirt, 4, 0.01);
    hill(b, m, ox - 70, oz - 120, 50, 18); hill(b, m, ox + 80, oz - 160, 60, 24); hill(b, m, ox - 20, oz - 230, 70, 20);
    for (let k = 0; k < 40; k++) {
      const side = k % 2 ? 1 : -1, x = ox + side * (6 + r() * 30), z = oz + 20 - k * 7 - r() * 4;
      tree(b, m, x, z, 5 + r() * 4, k);
    }
    if (REAL.on) realGrass(gb, ox, oz - 2, 14, 32, 101, (x) => Math.abs(x - ox) < 2.9);
    if (REAL.on) realRange(b, m, ox, oz, 1);
    else { mountain(b, m, ox - 60, oz - 330, 90, 160); mountain(b, m, ox + 70, oz - 300, 80, 130); mountain(b, m, ox + 10, oz - 380, 120, 200); }
  }
  // ---------- shrine: a chapel on a green hilltop, mountains behind ----------
  {
    const [ox, oz] = ORIGIN.shrine;
    ground(b, ox - 400, ox + 400, oz - 400, oz + 400, m.grass, 4);
    ground(b, ox - 2.2, ox + 2.2, oz - 12, oz + 40, m.dirt, 4, 0.01);
    // 18/12: con el look real, capilla de verdad (chapel.ts): nave de piedra con contrafuertes, rosetón, ventanas góticas,
    // puerta de tablas con arco, campanario con campana y aguja, faroles en la puerta y cementerito. Antes era una casa.
    if (REAL.on) {
      realChapel(b, ox, oz);
      for (const [x, y, z] of CHAPEL_LAMPS) LAMPS.push([ox + x, y, oz + z, 0]);
    } else {
      house(b, ox, oz - 20, 0, 9, 12, 7, 5);
      // bell tower
      const tx = ox + 6.6;
      b.add(boxGeo(V(tx - 1.6, 0, oz - 17), V(tx + 1.6, 13, oz - 13.8), 2), m.stone);
      b.add(new THREE.ConeGeometry(2.6, 4, 4).rotateY(Math.PI / 4).translate(tx, 15, oz - 15.4), m.roof);
      b.add(boxGeo(V(tx - 0.08, 17, oz - 15.48), V(tx + 0.08, 19.2, oz - 15.32)), m.wood);
      b.add(boxGeo(V(tx - 0.7, 18.2, oz - 15.48), V(tx + 0.7, 18.36, oz - 15.32)), m.wood);
    }
    for (let k = 0; k < 14; k++) tree(b, m, ox + (k % 2 ? 1 : -1) * (10 + r() * 25), oz - 10 - r() * 40, 5 + r() * 3, k);
    if (REAL.on) realGrass(gb, ox, oz - 2, 14, 32, 202, (x, z) => (Math.abs(x - ox) < 2.7 && z > oz - 13) ||
      (Math.abs(x - ox) < 5.8 && z > oz - 26.5 && z < oz - 13.5) || (Math.abs(x - ox - 6.6) < 2 && z > oz - 17.5 && z < oz - 13.3));
    if (REAL.on) realRange(b, m, ox, oz, 2);
    else { mountain(b, m, ox - 80, oz - 260, 110, 180); mountain(b, m, ox + 90, oz - 300, 120, 210); mountain(b, m, ox, oz - 360, 140, 240); }
  }
  // ---------- field: open countryside ----------
  {
    const [ox, oz] = ORIGIN.field;
    ground(b, ox - 400, ox + 400, oz - 400, oz + 400, m.grass, 4);
    hill(b, m, ox - 60, oz - 140, 60, 20); hill(b, m, ox + 70, oz - 150, 70, 26);
    for (let k = 0; k < 25; k++) tree(b, m, ox + (r() - 0.5) * 160, oz - 20 - r() * 120, 5 + r() * 4, k);
    if (REAL.on) realRange(b, m, ox, oz, 3); else mountain(b, m, ox, oz - 340, 130, 190);
    if (REAL.on) realGrass(gb, ox, oz - 2, 14, 32, 303);
  }
  // ---------- sea: open water, a wooden ship deck at the origin (deck top y = 1.2), coast far away ----------
  {
    const [ox, oz] = ORIGIN.sea;
    // 15/12: con el look real, mar de verdad (real.ts seaWater: olas que se mueven, espuma contra el casco)
    if (REAL.on) SEA_SHIP.value.set(ox, oz);
    ground(b, ox - 500, ox + 500, oz - 500, oz + 500, REAL.on ? lam("seaReal", () => ({ color: "#1f6f96" })) : m.water, 6, -1.2);
    // deck (x -4..4, z -9..9) with rails, mast and sail
    if (REAL.on) {   // 14/12: barco de verdad (ship.ts): casco con proa curva, borda, cubierta de tablas, velas de lona hinchadas, jarcia
      b.add(boxGeo(V(ox - 3.9, -3, oz - 9), V(ox + 3.9, 1.2, oz + 9), 2), m.hull);   // relleno del casco (debajo de la cubierta)
      realShip(b, new THREE.Matrix4().makeTranslation(ox, 0, oz));
    } else {
      b.add(boxGeo(V(ox - 4, -3, oz - 9), V(ox + 4, 1.2, oz + 9), 2), m.hull);
      b.add(new THREE.ConeGeometry(4, 6, 4, 1).rotateX(-Math.PI / 2).rotateZ(Math.PI / 4).scale(1, 0.55, 1).translate(ox, -0.3, oz - 12), m.hull);
      for (const sx of [-1, 1]) b.add(boxGeo(V(ox + sx * 4 - 0.12, 1.2, oz - 9), V(ox + sx * 4 + 0.12, 2.1, oz + 9)), m.woodL);
      b.add(new THREE.CylinderGeometry(0.22, 0.28, 16, 10).translate(ox, 9.2, oz - 3), m.wood);
      b.add(boxGeo(V(ox - 3.5, 5, oz - 3.25), V(ox + 3.5, 13, oz - 3.15)), m.sail);
      b.add(boxGeo(V(ox - 3.8, 13, oz - 3.35), V(ox + 3.8, 13.25, oz - 3.05)), m.wood);
    }
    mountain(b, m, ox - 200, oz - 420, 120, 90); mountain(b, m, ox + 150, oz - 450, 100, 70);
  }
  // ---------- desert: dunes, pyramids, a few rocks ----------
  {
    const [ox, oz] = ORIGIN.desert;
    ground(b, ox - 400, ox + 400, oz - 400, oz + 400, REAL.on ? duneSandMat() : m.sand, 5);
    // 17/12: con el look real, dunas de verdad (dune.ts): lomo suave, cresta filosa y cara de avalancha, todas al
    // mismo viento; antes eran medias esferas lisas ("bollos"). Mismo azar consumido que antes (no cambia el resto).
    if (REAL.on) for (let k = 0; k < 8; k++) {
      const L = 25 + r() * 30, hh = 5 + r() * 6, Wd = 20 + r() * 20, dx = (r() - 0.5) * 260, dz = -40 - r() * 200;
      realDune(b, ox + dx, oz + dz, L * 1.5, Wd * 2.2, hh * 1.1, k + 1);
    }
    else for (let k = 0; k < 8; k++) b.add(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(25 + r() * 30, 5 + r() * 6, 20 + r() * 20).translate(ox + (r() - 0.5) * 260, -0.3, oz - 40 - r() * 200), lam("sandDune", () => ({ map: (m.sand as THREE.MeshLambertMaterial).map ?? undefined })));
    // 16/12: con el look real, pirámides de verdad (pyramid.ts): hiladas escalonadas de bloques gastados, la de
    // adelante con el revestimiento liso arriba (como Kefrén), arena contra la base y bloques caídos
    if (REAL.on) for (const [px, pz, sz, k] of [[-60, -200, 70, 1], [30, -260, 90, 2], [110, -230, 50, 3]]) realPyramid(b, ox + px, oz + pz, sz * 0.78, sz * 0.95, k, k === 1);
    else for (const [px, pz, sz] of [[-60, -200, 70], [30, -260, 90], [110, -230, 50]]) b.add(new THREE.ConeGeometry(sz, sz * 0.8, 4).rotateY(Math.PI / 4).translate(ox + px, sz * 0.4 - 0.5, oz + pz), lam("pyramidStone", () => ({ map: (m.sand as THREE.MeshLambertMaterial).map ?? undefined })));
    for (let k = 0; k < 10; k++) {   // 12/12: con el look real, piedras de arenisca redondeadas (antes poliedros negros)
      const rs = 0.6 + r() * 1.4, rx = ox + (r() - 0.5) * 60, rz = oz - 8 - r() * 40;
      if (REAL.on) desertRock(b, rx, rz, rs, k + 70, true); else b.add(new THREE.DodecahedronGeometry(rs).translate(rx, 0.3, rz), m.rock);
    }
  }
  // ---------- snow: snowy plain, pine forest, mountains ----------
  {
    const [ox, oz] = ORIGIN.snow;
    // 02/01/2027: con el look real, nieve de verdad (snow.ts): lomadas de nieve acumulada, surcos del viento y destellos
    if (REAL.on) snowTerrain(b, ox, oz); else ground(b, ox - 400, ox + 400, oz - 400, oz + 400, m.snowG, 5);
    for (let k = 0; k < 50; k++) { const x = ox + (r() - 0.5) * 140, z = oz - 12 - r() * 120; if (Math.abs(x - ox) < 6 && z > oz - 30) continue; pine(b, m, x, z, 6 + r() * 6, true, z < oz - 70); }
    mountain(b, m, ox - 70, oz - 300, 120, REAL.on ? 140 : 200, true); mountain(b, m, ox + 90, oz - 330, 130, REAL.on ? 165 : 230, true);
  }
  // ---------- room: an interior 12 x 10 m, window on the back wall, door, open to +z ----------
  // 07/12 (mejora diaria): la ventana ahora es un hueco de verdad en la pared, con vidrio y un jardín afuera
  // (árboles, arbustos, cerco, lomas); el techo tiene cara de abajo (antes se veía el cielo desde adentro).
  {
    const [ox, oz] = ORIGIN.room, rr = rng(77);
    ground(b, ox - 200, ox + 200, oz - 200, oz + 200, m.grass, 4, -0.02);
    ground(b, ox - 6, ox + 6, oz - 6, oz + 6, m.floor, 2, 0.01);
    const WX = 1.6, WY0 = 1.2, WY1 = 3.2, Z0 = oz - 6.3, Z1 = oz - 6;
    b.add(boxGeo(V(ox - 6, 0, Z0), V(ox - WX, 4.2, Z1)), m.wallpaper);                 // pared del fondo con hueco
    b.add(boxGeo(V(ox + WX, 0, Z0), V(ox + 6, 4.2, Z1)), m.wallpaper);
    b.add(boxGeo(V(ox - WX, 0, Z0), V(ox + WX, WY0, Z1)), m.wallpaper);
    b.add(boxGeo(V(ox - WX, WY1, Z0), V(ox + WX, 4.2, Z1)), m.wallpaper);
    for (const sx of [-1, 1]) b.add(boxGeo(V(ox + sx * 6 - 0.15, 0, oz - 6), V(ox + sx * 6 + 0.15, 4.2, oz + 6)), m.wallpaper);
    // marco de la ventana: jambas, dintel y alféizar de madera en el espesor de la pared
    const fr = m.woodL, t = 0.08;
    for (const sx of [-1, 1]) b.add(boxGeo(V(ox + sx * WX - (sx > 0 ? t : 0), WY0, Z0 - 0.02), V(ox + sx * WX + (sx > 0 ? 0 : t), WY1, Z1 + 0.02), 0, true), fr);
    b.add(boxGeo(V(ox - WX, WY1 - t, Z0 - 0.02), V(ox + WX, WY1, Z1 + 0.02), 0, true), fr);
    b.add(boxGeo(V(ox - WX - 0.1, WY0 - 0.06, Z0 - 0.14), V(ox + WX + 0.1, WY0, Z1 + 0.06), 0, true), fr);
    // vidrio (casi transparente, refleja un poco) y travesaños
    b.add(quad(V(ox - WX, WY0, oz - 6.16), V(ox + WX, WY0, oz - 6.16), V(ox + WX, WY1, oz - 6.16), V(ox - WX, WY1, oz - 6.16)),
      lam("windowGlass", () => ({ color: "#dfe8ee", transparent: true, opacity: 0.12 })));
    for (const x of [0]) b.add(boxGeo(V(ox + x - 0.05, WY0, oz - 6.2), V(ox + x + 0.05, WY1, oz - 6.1), 0, true), fr);
    b.add(boxGeo(V(ox - WX, 2.17, oz - 6.2), V(ox + WX, 2.23, oz - 6.1), 0, true), fr);
    if (REAL.on) {   // 23/12: puerta de 6 tableros con contramarco y picaporte, zócalo en las paredes de los costados
      roomDoor(b, ox + 5.85, oz - 1.3);
      baseboard(b, ox + 5.85, 1, oz - 5.86, oz - 1.92); baseboard(b, ox + 5.85, 1, oz - 0.68, oz + 6); baseboard(b, ox - 5.85, -1, oz - 5.86, oz + 6);
    } else b.add(boxGeo(V(ox + 5.84, 0, oz - 2), V(ox + 5.88, 2.6, oz - 0.6)), m.wood);
    b.add(boxGeo(V(ox - 6, 4.2, oz - 6.3), V(ox + 6, 4.35, oz + 6), 0, true), lam("ceiling", () => ({ color: "#f0e6d0" })));
    for (let k = 0; k < 5; k++) b.add(boxGeo(V(ox - 6, 3.98, oz - 5 + k * 2.4), V(ox + 6, 4.2, oz - 4.8 + k * 2.4), 0, true), m.wood);   // vigas
    // afuera: jardín con cerco, arbustos, árboles y lomas (se ve por la ventana)
    for (let x = -14; x <= 14; x += 0.5) b.add(boxGeo(V(ox + x - 0.06, 0, oz - 13.05), V(ox + x + 0.06, 1.1, oz - 12.95)), m.woodL);
    for (const y of [0.35, 0.85]) b.add(boxGeo(V(ox - 14, y, oz - 13.12), V(ox + 14, y + 0.09, oz - 13.06)), m.woodL);
    if (REAL.on) {
      for (let k = 0; k < 9; k++) realBush(b, ox - 8 + k * 2 + (rr() - 0.5), 0, oz - 12 + (rr() - 0.5) * 0.8, 1.0 + rr() * 0.6, 900 + k);
      for (let k = 0; k < 4; k++) realBush(b, ox - 3.5 + k * 2.3, 0, oz - 7.4 - rr() * 0.6, 0.7 + rr() * 0.3, 950 + k);
    }
    const yard: [number, number, number][] = [[-5, -17, 8], [2.5, -21, 10], [7, -16, 7.5], [-1.5, -30, 11], [-9, -26, 9], [9, -32, 12], [4, -40, 10], [-6, -42, 12]];
    yard.forEach(([x, z, h], k) => tree(b, m, ox + x, oz + z, h, k + 2));
    hill(b, m, ox - 30, oz - 110, 60, 16); hill(b, m, ox + 40, oz - 130, 70, 22);
  }
  // ---------- city: a modern street (runs along z), sidewalks, blocks of buildings ----------
  {
    const [ox, oz] = ORIGIN.city;
    ground(b, ox - 400, ox + 400, oz - 400, oz + 400, m.sidewalk, 4);
    ground(b, ox - 5, ox + 5, oz - 300, oz + 60, m.asphalt, 10, 0.01);
    let z = oz + 40, k = 0;
    while (z > oz - 260) {
      const w = 12 + Math.floor(r() * 3) * 4, h = 12 + Math.floor(r() * 6) * 4;
      cityBuilding(b, ox - 9, z - w / 2, w, h, k, -1);                 // 06/12: edificios realistas (city.ts)
      cityBuilding(b, ox + 9, z - w / 2 - 2, w, h + (k % 3) * 4, k + 2, 1);
      z -= w + 1; k++;
    }
  }
  dress(b, m, r);
  buildWestern(b, m, r, gb);
  buildCastle(b, m, r);
  b.build(root);
  { const gg = new THREE.Group(); gb.build(gg, false); gg.traverse((o) => { o.receiveShadow = false; }); root.add(gg); }
};

// ---------- props (per shot, built on demand and cached by key) ----------
const propCache = new Map<string, THREE.Object3D>();
export const propObject = (p: PropSpec): THREE.Object3D | null => {
  const key = p.kind;
  let o = propCache.get(key);
  if (!o) {
    const b = new Batch(), m = M(), g = new THREE.Group();
    // 15/12: con el look real, los objetos que nombra el relato son de verdad (props.ts, barrel.ts, desert.ts)
    const real = REAL.on && ["chest", "barrel", "crate", "rock", "table", "cannon", "coins", "well"].includes(p.kind);
    if (real) {
      if (p.kind === "chest") treasureChest(b);
      else if (p.kind === "barrel") { woodBarrel(b, 0, 0, 0.92, 0.36, 3); woodBarrel(b, 0.62, -0.35, 0.92, 0.36, 5); }
      else if (p.kind === "crate") { realCrate(b, -0.45, -0.45, 0.9, 0.9, 2); realCrate(b, 0.55, -0.3, 0.7, 0.7, 7); }
      else if (p.kind === "rock") desertRock(b, 0, 0, 0.9, 13);
      else if (p.kind === "table") realTable(b);
      else if (p.kind === "cannon") cannon(b);
      else if (p.kind === "coins") moneyBags(b);
      else if (p.kind === "well") realWell(b, 0, 0);
    } else if (p.kind === "cannon" || p.kind === "coins" || p.kind === "well") {
      return null;
    } else if (p.kind === "stage") {
      b.add(boxGeo(V(-5, 0, -2.5), V(5, 1.1, 2.5), 2), m.planks);
      for (let k = 0; k < 3; k++) b.add(boxGeo(V(-1.2, 0, 2.5 + k * 0.4), V(1.2, 0.85 - k * 0.3, 2.9 + k * 0.4)), m.woodL);
      for (const x of [-4.8, 4.8]) b.add(boxGeo(V(x - 0.12, 1.1, -2.4), V(x + 0.12, 4.2, -2.16)), m.wood);
      b.add(boxGeo(V(-5, 3.9, -2.4), V(5, 4.4, -2.2)), m.red);
    } else if (p.kind === "wagon") {
      b.add(boxGeo(V(-1.1, 0.8, -1.8), V(1.1, 1.0, 1.8), 1), m.planks);
      for (const s of [-1, 1]) b.add(boxGeo(V(s * 1.1 - 0.06, 1.0, -1.8), V(s * 1.1 + 0.06, 1.55, 1.8)), m.woodL);
      b.add(boxGeo(V(-1.1, 1.0, -1.86), V(1.1, 1.55, -1.74)), m.woodL);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 16).rotateZ(Math.PI / 2).translate(sx * 1.2, 0.55, sz * 1.2), m.wood);
      b.add(boxGeo(V(-0.06, 0.7, 1.8), V(0.06, 0.82, 3.6)), m.wood);
    } else if (p.kind === "table") {
      b.add(boxGeo(V(-2.5, 0.85, -0.8), V(2.5, 0.95, 0.8), 1), m.planks);
      for (const sx of [-2.3, 2.3]) for (const sz of [-0.6, 0.6]) b.add(boxGeo(V(sx - 0.07, 0, sz - 0.07), V(sx + 0.07, 0.85, sz + 0.07)), m.wood);
    } else if (p.kind === "statue") {
      b.add(boxGeo(V(-0.6, 0, -0.6), V(0.6, 1.2, 0.6), 1), m.stone);
      b.add(new THREE.CylinderGeometry(0.28, 0.42, 1.5, 10).translate(0, 1.95, 0), m.stone);
      b.add(new THREE.SphereGeometry(0.26, 12, 10).translate(0, 2.95, 0), m.stone);
    } else if (p.kind === "barrel") {
      b.add(new THREE.CylinderGeometry(0.42, 0.42, 1.0, 14).translate(0, 0.5, 0), m.woodL);
      for (const y of [0.15, 0.85]) b.add(new THREE.CylinderGeometry(0.44, 0.44, 0.08, 14).translate(0, y, 0), m.rock);
    } else if (p.kind === "crate") {
      b.add(boxGeo(V(-0.5, 0, -0.5), V(0.5, 1, 0.5), 1), m.planks);
    } else if (p.kind === "chest") {
      b.add(boxGeo(V(-0.6, 0, -0.4), V(0.6, 0.6, 0.4), 1), m.woodL);
      b.add(new THREE.CylinderGeometry(0.4, 0.4, 1.2, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, 0.6, 0), m.wood);
      b.add(boxGeo(V(-0.1, 0.4, 0.4), V(0.1, 0.65, 0.44)), lam("gold", () => ({ color: "#f2c23a" })));
    } else if (p.kind === "car") {
      car(b, 0, 0, 0, "#9e1f26", "Red");                                  // 06/12: auto de verdad (city.ts)
    } else if (p.kind === "tent") {
      b.add(new THREE.ConeGeometry(2.2, 2.8, 4).rotateY(Math.PI / 4).translate(0, 1.4, 0), lam("tentCloth", () => ({ color: "#d8c8a0" })));
    } else if (p.kind === "rock") {
      b.add(new THREE.DodecahedronGeometry(1).scale(1.2, 0.8, 1).translate(0, 0.5, 0), m.rock);
    } else if (!real) return null;
    b.build(g);
    o = g; propCache.set(key, o);
  }
  return o;
};
