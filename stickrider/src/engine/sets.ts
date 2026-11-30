// Reusable sets (scenery) for StickRider shorts. Each set is built once, far from the others, so one world holds
// every place a story visits and a shot just points the camera at its set. Actor / prop coordinates in the spec are
// local to the set origin (ORIGIN[set]).
import * as THREE from "three";
import { Batch, lam, house, boxGeo, quad, V } from "./build";
import { cobbleHD, grassHD, planksHD, stoneHD, roofHD, rep, ctex, rng } from "./paint";
import type { SetName, PropSpec } from "./spec";

export const ORIGIN: Record<SetName, [number, number]> = {
  street: [0, 0], square: [700, 0], road: [1400, 0], shrine: [2100, 0], field: [2800, 0], council: [700, 0],
  sea: [0, 1400], desert: [700, 1400], snow: [1400, 1400], room: [2100, 1400], city: [2800, 1400],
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

/** modern building: a box with a window grid painted on */
const winTex = (key: string, wall: string, cols: number, rows: number) => ctex(key, 512, 1024, (g) => {
  g.fillStyle = wall; g.fillRect(0, 0, 512, 1024);
  const cw = 512 / cols, rh = 1024 / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    g.fillStyle = (i * 7 + j * 3) % 5 === 0 ? "#ffe9a8" : "#5b7fb0"; g.fillRect(i * cw + cw * 0.2, j * rh + rh * 0.2, cw * 0.6, rh * 0.55);
    g.strokeStyle = "rgba(30,20,40,.7)"; g.lineWidth = 4; g.strokeRect(i * cw + cw * 0.2, j * rh + rh * 0.2, cw * 0.6, rh * 0.55);
  }
});
const building = (b: Batch, x: number, z: number, w: number, d: number, h: number, k: number) => {
  const walls = ["#c98a5a", "#8fa0b8", "#d8c49a", "#a0685a", "#9a8ab0"], wall = walls[k % walls.length];
  const m = lam(`bld_${k % 5}_${Math.round(h)}`, () => ({ map: winTex(`bldT_${k % 5}_${Math.round(h)}`, wall, Math.max(2, Math.round(w / 3)), Math.max(2, Math.round(h / 3.2))) }));
  b.add(boxGeo(V(x - w / 2, 0, z - d / 2), V(x + w / 2, h, z + d / 2)), m);
  b.add(boxGeo(V(x - w / 2 - 0.2, h, z - d / 2 - 0.2), V(x + w / 2 + 0.2, h + 0.5, z + d / 2 + 0.2)), lam("roofTrim", () => ({ color: "#6a6470" })));
};
const pine = (b: Batch, m: ReturnType<typeof M>, x: number, z: number, h: number, snow: boolean) => {
  b.add(new THREE.CylinderGeometry(0.15, 0.22, h * 0.25, 6).translate(x, h * 0.125, z), m.wood);
  for (let k = 0; k < 3; k++) b.add(new THREE.ConeGeometry(h * (0.32 - k * 0.07), h * 0.4, 8).translate(x, h * (0.35 + k * 0.2), z), k === 2 && snow ? m.snow : m.pine);
};

const tree = (b: Batch, m: ReturnType<typeof M>, x: number, z: number, h: number, k: number) => {
  b.add(new THREE.CylinderGeometry(0.18 * h / 6, 0.26 * h / 6, h * 0.45, 8).translate(x, h * 0.225, z), m.wood);
  b.add(new THREE.SphereGeometry(h * 0.3, 12, 9).scale(1, 1.15, 1).translate(x, h * 0.68, z), m.leaf[k % 3]);
  b.add(new THREE.SphereGeometry(h * 0.2, 10, 8).translate(x + h * 0.15, h * 0.85, z - h * 0.05), m.leaf[(k + 1) % 3]);
};
const mountain = (b: Batch, m: ReturnType<typeof M>, x: number, z: number, r: number, h: number) => {
  b.add(new THREE.ConeGeometry(r, h, 7).translate(x, h / 2 - 2, z), m.rock);
  b.add(new THREE.ConeGeometry(r * 0.32, h * 0.32, 7).translate(x, h - h * 0.16 - 2 + 0.05, z), m.snow);
};
const hill = (b: Batch, m: ReturnType<typeof M>, x: number, z: number, rx: number, h: number) =>
  b.add(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(rx, h, rx * 0.7).translate(x, -0.2, z), m.hill);


// ---------- set dressing (StickRider 26/11: más detalle en cada lugar) ----------
const stripes = (key: string, a: string, c: string) => lam(key, () => ({ map: ctex(key + "T", 256, 256, (g) => {
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c : a; g.fillRect(i * 32, 0, 32, 256); }
}), side: THREE.DoubleSide }));
const lampPost = (b: Batch, m: ReturnType<typeof M>, x: number, z: number, modern = false) => {
  const iron = lam("iron", () => ({ color: "#3a3644" }));
  b.add(new THREE.CylinderGeometry(0.07, 0.1, modern ? 5.2 : 3.4, 8).translate(x, (modern ? 5.2 : 3.4) / 2, z), iron);
  if (modern) {
    b.add(boxGeo(V(x - 0.05, 5.1, z - 0.05), V(x + 0.05, 5.2, z + 0.9)), iron);
    b.add(boxGeo(V(x - 0.22, 4.95, z + 0.6), V(x + 0.22, 5.1, z + 1.05)), lam("lampGlass", () => ({ color: "#fff1b0", emissive: new THREE.Color("#6a5a20") })));
  } else {
    b.add(new THREE.CylinderGeometry(0.22, 0.14, 0.45, 6).translate(x, 3.62, z), lam("lampGlass", () => ({ color: "#fff1b0", emissive: new THREE.Color("#6a5a20") })));
    b.add(new THREE.ConeGeometry(0.3, 0.3, 6).translate(x, 4.0, z), iron);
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
  b.add(new THREE.CylinderGeometry(0.38, 0.38, 0.9, 12).translate(x, 0.45, z), m.woodL);
  b.add(new THREE.CylinderGeometry(0.38, 0.38, 0.9, 12).translate(x + 0.8, 0.45, z + 0.1), m.woodL);
  b.add(boxGeo(V(x + 0.15, 0, z - 0.95), V(x + 0.95, 0.8, z - 0.15), 1), m.planks);
};
const fence = (b: Batch, m: ReturnType<typeof M>, x: number, z0: number, z1: number) => {
  for (let z = z0; z > z1; z -= 2.2) b.add(boxGeo(V(x - 0.07, 0, z - 0.07), V(x + 0.07, 1.1, z + 0.07)), m.wood);
  for (const y of [0.45, 0.9]) b.add(boxGeo(V(x - 0.04, y, z1), V(x + 0.04, y + 0.1, z0)), m.woodL);
};
const haystack = (b: Batch, x: number, z: number, r: number) =>
  b.add(new THREE.SphereGeometry(r, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.1, 1).translate(x, 0, z), lam("hay", () => ({ color: "#e0bb5a" })));
const palm = (b: Batch, m: ReturnType<typeof M>, x: number, z: number, h: number) => {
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
    barrels(b, m, ox - 3.1, oz + 5.5);
    b.add(boxGeo(V(ox + 2.4, 1.2, oz + 6.5), V(ox + 3.4, 2.1, oz + 7.5), 1), m.planks);
    b.add(boxGeo(V(ox + 60, -2, oz - 160), V(ox + 76, 2, oz - 154)), m.hull);
    b.add(boxGeo(V(ox + 67.8, 2, oz - 157.2), V(ox + 68.2, 14, oz - 156.8)), m.wood);
    b.add(boxGeo(V(ox + 64, 5, oz - 157.1), V(ox + 72, 12, oz - 157)), m.sail);
  }
  { // room: alfombra, estante con libros, cuadro, lámpara, sillas
    const [ox, oz] = ORIGIN.room;
    b.add(boxGeo(V(ox - 2.2, 0.01, oz - 3.2), V(ox + 2.2, 0.03, oz - 0.6)), lam("rug", () => ({ map: stripes("rugT", "#8a3a3a", "#a85a3a").map ?? undefined, color: "#ffffff" })));
    // la cámara medium ve ~3,5 m de la pared del fondo: los muebles van cerca de la ventana para que se vean
    b.add(boxGeo(V(ox - 6, 0, oz - 5.99), V(ox + 6, 1.05, oz - 5.9)), m.wood);                       // zócalo de madera
    b.add(boxGeo(V(ox - 6, 1.05, oz - 5.99), V(ox + 6, 1.13, oz - 5.86)), m.woodL);                 // moldura
    for (const sx of [-1, 1]) {                                                                     // cortinas + barral
      b.add(boxGeo(V(ox + sx * 1.62 - 0.36, 0.95, oz - 5.86), V(ox + sx * 1.62 + 0.36, 3.55, oz - 5.74)), m.red);
      b.add(boxGeo(V(ox + sx * 1.62 - 0.38, 1.9, oz - 5.73), V(ox + sx * 1.62 + 0.38, 1.98, oz - 5.7)), lam("tieback", () => ({ color: "#e0b040" })));
    }
    b.add(new THREE.CylinderGeometry(0.035, 0.035, 4.4, 8).rotateZ(Math.PI / 2).translate(ox, 3.6, oz - 5.8), lam("iron", () => ({ color: "#3a3644" })));
    b.add(boxGeo(V(ox - 1.0, 0, oz - 5.86), V(ox + 1.0, 0.85, oz - 5.35), 1), m.woodL);           // aparador bajo la ventana
    b.add(boxGeo(V(ox - 0.95, 0.85, oz - 5.86), V(ox + 0.95, 0.9, oz - 5.3)), m.wood);
    b.add(new THREE.CylinderGeometry(0.12, 0.09, 0.32, 10).translate(ox - 0.55, 1.06, oz - 5.6), lam("vase", () => ({ color: "#3a6ab0" })));
    b.add(new THREE.SphereGeometry(0.24, 10, 8).translate(ox - 0.55, 1.36, oz - 5.6), m.leaf[0]);
    b.add(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 12).translate(ox + 0.5, 0.93, oz - 5.6), lam("candleBase", () => ({ color: "#e0b040" })));
    b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 8).translate(ox + 0.5, 1.1, oz - 5.6), lam("candle", () => ({ color: "#fff6e0" })));
    b.add(boxGeo(V(ox - 4.3, 0, oz - 5.9), V(ox - 2.4, 3.4, oz - 5.3), 1), m.wood);                 // biblioteca
    for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++)
      b.add(boxGeo(V(ox - 4.2 + j * 0.3, 0.3 + i * 1.05, oz - 5.75), V(ox - 3.98 + j * 0.3, 1.0 + i * 1.05 - (j % 3) * 0.08, oz - 5.28)), lam(`book${(i + j) % 4}`, () => ({ color: ["#c8323a", "#3a6ab0", "#e0b040", "#3a9a5a"][(i + j) % 4] })));
    b.add(boxGeo(V(ox + 2.45, 1.6, oz - 5.98), V(ox + 4.05, 3.0, oz - 5.86)), m.woodL);             // cuadro
    b.add(boxGeo(V(ox + 2.6, 1.75, oz - 5.86), V(ox + 3.9, 2.85, oz - 5.82)), lam("painting", () => ({ map: ctex("paintingT", 256, 160, (g) => {
      g.fillStyle = "#8fc0e0"; g.fillRect(0, 0, 256, 160); g.fillStyle = "#5a9a4a"; g.fillRect(0, 100, 256, 60);
      g.fillStyle = "#f0d060"; g.beginPath(); g.arc(190, 45, 22, 0, 7); g.fill();
    }) })));
    b.add(new THREE.CylinderGeometry(0.05, 0.08, 1.7, 8).translate(ox + 4.4, 0.85, oz - 4.6), lam("iron", () => ({ color: "#3a3644" })));
    b.add(new THREE.ConeGeometry(0.4, 0.45, 12, 1, true).translate(ox + 4.4, 1.85, oz - 4.6), lam("lampShade", () => ({ color: "#f0e0b0", side: THREE.DoubleSide })));
  }
  { // city: faroles, árboles en la vereda, autos estacionados
    const [ox, oz] = ORIGIN.city;
    for (let z = 30; z > -200; z -= 14) { lampPost(b, m, ox - 6.2, oz + z, true); lampPost(b, m, ox + 6.2, oz + z - 7, true); }
    for (let z = 23; z > -200; z -= 14) { tree(b, m, ox - 7.4, oz + z, 5.5, Math.abs(z)); tree(b, m, ox + 7.4, oz + z - 7, 5.5, Math.abs(z) + 1); }
  }
};

export const buildSets = (root: THREE.Object3D) => {
  const b = new Batch(), m = M(), r = rng(5);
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
    mountain(b, m, ox - 120, oz - 330, 90, 120);
    mountain(b, m, ox + 80, oz - 360, 110, 150);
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
    mountain(b, m, ox - 150, oz - 330, 100, 140);
    mountain(b, m, ox + 120, oz - 380, 120, 170);
  }
  // ---------- road: a dirt road through fields and hills, mountains ahead (runs along -z) ----------
  {
    const [ox, oz] = ORIGIN.road;
    ground(b, ox - 400, ox + 400, oz - 400, oz + 400, m.grass, 4);
    ground(b, ox - 2.4, ox + 2.4, oz - 260, oz + 40, m.dirt, 4, 0.01);
    for (let k = 0; k < 40; k++) {
      const side = k % 2 ? 1 : -1, x = ox + side * (6 + r() * 30), z = oz + 20 - k * 7 - r() * 4;
      tree(b, m, x, z, 5 + r() * 4, k);
    }
    hill(b, m, ox - 70, oz - 120, 50, 18); hill(b, m, ox + 80, oz - 160, 60, 24); hill(b, m, ox - 20, oz - 230, 70, 20);
    mountain(b, m, ox - 60, oz - 330, 90, 160); mountain(b, m, ox + 70, oz - 300, 80, 130); mountain(b, m, ox + 10, oz - 380, 120, 200);
  }
  // ---------- shrine: a chapel on a green hilltop, mountains behind ----------
  {
    const [ox, oz] = ORIGIN.shrine;
    ground(b, ox - 400, ox + 400, oz - 400, oz + 400, m.grass, 4);
    ground(b, ox - 2.2, ox + 2.2, oz - 12, oz + 40, m.dirt, 4, 0.01);
    house(b, ox, oz - 20, 0, 9, 12, 7, 5);
    // bell tower
    const tx = ox + 6.6;
    b.add(boxGeo(V(tx - 1.6, 0, oz - 17), V(tx + 1.6, 13, oz - 13.8), 2), m.stone);
    b.add(new THREE.ConeGeometry(2.6, 4, 4).rotateY(Math.PI / 4).translate(tx, 15, oz - 15.4), m.roof);
    b.add(boxGeo(V(tx - 0.08, 17, oz - 15.48), V(tx + 0.08, 19.2, oz - 15.32)), m.wood);
    b.add(boxGeo(V(tx - 0.7, 18.2, oz - 15.48), V(tx + 0.7, 18.36, oz - 15.32)), m.wood);
    for (let k = 0; k < 14; k++) tree(b, m, ox + (k % 2 ? 1 : -1) * (10 + r() * 25), oz - 10 - r() * 40, 5 + r() * 3, k);
    mountain(b, m, ox - 80, oz - 260, 110, 180); mountain(b, m, ox + 90, oz - 300, 120, 210); mountain(b, m, ox, oz - 360, 140, 240);
  }
  // ---------- field: open countryside ----------
  {
    const [ox, oz] = ORIGIN.field;
    ground(b, ox - 400, ox + 400, oz - 400, oz + 400, m.grass, 4);
    for (let k = 0; k < 25; k++) tree(b, m, ox + (r() - 0.5) * 160, oz - 20 - r() * 120, 5 + r() * 4, k);
    hill(b, m, ox - 60, oz - 140, 60, 20); hill(b, m, ox + 70, oz - 150, 70, 26);
    mountain(b, m, ox, oz - 340, 130, 190);
  }
  // ---------- sea: open water, a wooden ship deck at the origin (deck top y = 1.2), coast far away ----------
  {
    const [ox, oz] = ORIGIN.sea;
    ground(b, ox - 500, ox + 500, oz - 500, oz + 500, m.water, 6, -1.2);
    // deck (x -4..4, z -9..9) with rails, mast and sail
    b.add(boxGeo(V(ox - 4, -3, oz - 9), V(ox + 4, 1.2, oz + 9), 2), m.hull);
    b.add(new THREE.ConeGeometry(4, 6, 4, 1).rotateX(-Math.PI / 2).rotateZ(Math.PI / 4).scale(1, 0.55, 1).translate(ox, -0.3, oz - 12), m.hull);
    for (const sx of [-1, 1]) b.add(boxGeo(V(ox + sx * 4 - 0.12, 1.2, oz - 9), V(ox + sx * 4 + 0.12, 2.1, oz + 9)), m.woodL);
    b.add(new THREE.CylinderGeometry(0.22, 0.28, 16, 10).translate(ox, 9.2, oz - 3), m.wood);
    b.add(boxGeo(V(ox - 3.5, 5, oz - 3.25), V(ox + 3.5, 13, oz - 3.15)), m.sail);
    b.add(boxGeo(V(ox - 3.8, 13, oz - 3.35), V(ox + 3.8, 13.25, oz - 3.05)), m.wood);
    mountain(b, m, ox - 200, oz - 420, 120, 90); mountain(b, m, ox + 150, oz - 450, 100, 70);
  }
  // ---------- desert: dunes, pyramids, a few rocks ----------
  {
    const [ox, oz] = ORIGIN.desert;
    ground(b, ox - 400, ox + 400, oz - 400, oz + 400, m.sand, 5);
    for (let k = 0; k < 8; k++) b.add(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(25 + r() * 30, 5 + r() * 6, 20 + r() * 20).translate(ox + (r() - 0.5) * 260, -0.3, oz - 40 - r() * 200), m.sand);
    for (const [px, pz, sz] of [[-60, -200, 70], [30, -260, 90], [110, -230, 50]]) b.add(new THREE.ConeGeometry(sz, sz * 0.8, 4).rotateY(Math.PI / 4).translate(ox + px, sz * 0.4 - 0.5, oz + pz), m.sand);
    for (let k = 0; k < 10; k++) b.add(new THREE.DodecahedronGeometry(0.6 + r() * 1.4).translate(ox + (r() - 0.5) * 60, 0.3, oz - 8 - r() * 40), m.rock);
  }
  // ---------- snow: snowy plain, pine forest, mountains ----------
  {
    const [ox, oz] = ORIGIN.snow;
    ground(b, ox - 400, ox + 400, oz - 400, oz + 400, m.snowG, 5);
    for (let k = 0; k < 50; k++) { const x = ox + (r() - 0.5) * 140, z = oz - 12 - r() * 120; if (Math.abs(x - ox) < 6 && z > oz - 30) continue; pine(b, m, x, z, 6 + r() * 6, true); }
    mountain(b, m, ox - 70, oz - 280, 120, 200); mountain(b, m, ox + 90, oz - 320, 130, 230);
  }
  // ---------- room: an interior 12 x 10 m, window on the back wall, door, open to +z ----------
  {
    const [ox, oz] = ORIGIN.room;
    ground(b, ox - 200, ox + 200, oz - 200, oz + 200, m.grass, 4, -0.02);
    ground(b, ox - 6, ox + 6, oz - 6, oz + 6, m.floor, 2, 0.01);
    b.add(boxGeo(V(ox - 6, 0, oz - 6.3), V(ox + 6, 4.2, oz - 6)), m.wallpaper);
    for (const sx of [-1, 1]) b.add(boxGeo(V(ox + sx * 6 - 0.15, 0, oz - 6), V(ox + sx * 6 + 0.15, 4.2, oz + 6)), m.wallpaper);
    b.add(boxGeo(V(ox - 1.6, 1.2, oz - 5.98), V(ox + 1.6, 3.2, oz - 5.94)), m.glass);
    for (const x of [-1.6, 0, 1.6]) b.add(boxGeo(V(ox + x - 0.06, 1.2, oz - 5.93), V(ox + x + 0.06, 3.2, oz - 5.9)), m.woodL);
    b.add(boxGeo(V(ox - 1.6, 2.17, oz - 5.93), V(ox + 1.6, 2.23, oz - 5.9)), m.woodL);
    b.add(boxGeo(V(ox + 5.84, 0, oz - 2), V(ox + 5.88, 2.6, oz - 0.6)), m.wood);
    b.add(boxGeo(V(ox - 6, 4.2, oz - 6.3), V(ox + 6, 4.35, oz + 6)), lam("ceiling", () => ({ color: "#f0e6d0" })));
  }
  // ---------- city: a modern street (runs along z), sidewalks, blocks of buildings ----------
  {
    const [ox, oz] = ORIGIN.city;
    ground(b, ox - 400, ox + 400, oz - 400, oz + 400, m.sidewalk, 4);
    ground(b, ox - 5, ox + 5, oz - 300, oz + 60, m.asphalt, 10, 0.01);
    let z = oz + 40, k = 0;
    while (z > oz - 260) {
      const w = 12 + Math.floor(r() * 3) * 4, h = 12 + Math.floor(r() * 6) * 4;
      building(b, ox - 9 - 7, z - w / 2, 14, w, h, k);
      building(b, ox + 9 + 7, z - w / 2 - 2, 14, w, h + (k % 3) * 4, k + 2);
      z -= w + 1; k++;
    }
  }
  dress(b, m, r);
  b.build(root);
};

// ---------- props (per shot, built on demand and cached by key) ----------
const propCache = new Map<string, THREE.Object3D>();
export const propObject = (p: PropSpec): THREE.Object3D | null => {
  const key = p.kind;
  let o = propCache.get(key);
  if (!o) {
    const b = new Batch(), m = M(), g = new THREE.Group();
    if (p.kind === "stage") {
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
      b.add(boxGeo(V(-0.9, 0.35, -2), V(0.9, 1.0, 2)), lam("carRed", () => ({ color: "#c8323a" })));
      b.add(boxGeo(V(-0.8, 1.0, -1), V(0.8, 1.55, 0.9)), m.glass);
      for (const sx of [-1, 1]) for (const sz of [-1.3, 1.3]) b.add(new THREE.CylinderGeometry(0.36, 0.36, 0.25, 14).rotateZ(Math.PI / 2).translate(sx * 0.9, 0.36, sz), lam("tyre", () => ({ color: "#2a2a30" })));
    } else if (p.kind === "tent") {
      b.add(new THREE.ConeGeometry(2.2, 2.8, 4).rotateY(Math.PI / 4).translate(0, 1.4, 0), lam("tentCloth", () => ({ color: "#d8c8a0" })));
    } else if (p.kind === "rock") {
      b.add(new THREE.DodecahedronGeometry(1).scale(1.2, 0.8, 1).translate(0, 0.5, 0), m.rock);
    } else return null;
    b.build(g);
    o = g; propCache.set(key, o);
  }
  return o;
};
