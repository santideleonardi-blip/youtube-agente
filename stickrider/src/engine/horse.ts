// StickRider 11/12 (mejora diaria) — caballo de verdad para el look "real" (pueblo del Oeste).
// Antes: cápsulas y cilindros marrones (parecía un caballito de juguete). Ahora el cuerpo es UNA superficie
// orgánica: se describe con formas suaves (elipsoides y conos redondeados para pecho, panza, anca, cuello, cabeza
// y patas con rodilla, corvejón y menudillo) fundidas entre sí ("smooth union"), y se convierte en malla con
// marching cubes (three/examples MarchingCubes) UNA sola vez por render. Crin y cola van aparte, en pelo oscuro;
// cascos, ojos, orejas, manta y montura. Patas oscuras abajo (caballo "bayo") por posición, en el shader.
// Mismo marco local que el caballo viejo: cabeza hacia +x, piso en y = 0, ~1,55 m a la cruz.
import * as THREE from "three";
import { MarchingCubes } from "three/examples/jsm/objects/MarchingCubes.js";
import { Batch } from "./build";

type P3 = [number, number, number];
type Sdf = (x: number, y: number, z: number) => number;

const ell = (c: P3, r: P3): Sdf => (x, y, z) => {
  const ax = (x - c[0]) / r[0], ay = (y - c[1]) / r[1], az = (z - c[2]) / r[2];
  return (Math.sqrt(ax * ax + ay * ay + az * az) - 1) * Math.min(r[0], r[1], r[2]);
};
/** cono redondeado de a (radio ra) a b (radio rb); zs < 1 lo aplasta de costado (cuello, crin) */
const cone = (a: P3, ra: number, b: P3, rb: number, zs = 1): Sdf => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], bb = bx * bx + by * by + bz * bz;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = (z - a[2]) / zs;
    const h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / bb));
    const dx = px - bx * h, dy = py - by * h, dz = pz - bz * h;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * h);
  };
};
const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const union = (parts: [Sdf, number][]): Sdf => (x, y, z) => {
  let d = 1e9;
  for (const [f, k] of parts) d = k > 0 ? smin(d, f(x, y, z), k) : Math.min(d, f(x, y, z));
  return d;
};

// ---- el caballo ----
const leg = (front: boolean, s: number): [Sdf, number][] => {
  const z = 0.15 * s;
  if (front) return [
    [cone([0.53, 1.12, z], 0.13, [0.56, 0.6, z], 0.062), 0.12],          // antebrazo
    [ell([0.565, 0.56, z], [0.062, 0.07, 0.058]), 0.05],                 // rodilla
    [cone([0.565, 0.55, z], 0.048, [0.57, 0.19, z], 0.043), 0.04],       // caña
    [ell([0.58, 0.16, z], [0.058, 0.058, 0.052]), 0.04],                 // menudillo
    [cone([0.58, 0.16, z], 0.044, [0.62, 0.07, z], 0.05), 0.03],         // cuartilla
  ];
  return [
    [cone([-0.5, 1.12, z], 0.19, [-0.68, 0.64, z], 0.075), 0.14],         // muslo / pierna
    [ell([-0.695, 0.58, z], [0.075, 0.075, 0.058]), 0.05],               // corvejón
    [cone([-0.685, 0.56, z], 0.05, [-0.655, 0.2, z], 0.044), 0.04],      // caña
    [ell([-0.645, 0.16, z], [0.058, 0.058, 0.052]), 0.04],
    [cone([-0.645, 0.16, z], 0.044, [-0.61, 0.07, z], 0.05), 0.03],
  ];
};
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
const BODY = union([
  [ell([0, 1.2, 0], [0.64, 0.34, 0.31]), 0],                   // panza / tronco
  [ell([0.5, 1.2, 0], [0.3, 0.36, 0.27]), 0.26],               // pecho
  [ell([0.42, 1.34, 0], [0.24, 0.28, 0.27]), 0.16],            // paleta
  [ell([-0.52, 1.27, 0], [0.38, 0.35, 0.3]), 0.4],             // anca
  [ell([-0.5, 1.44, 0], [0.34, 0.15, 0.23]), 0.24],            // grupa
  [ell([0.36, 1.48, 0], [0.24, 0.13, 0.13]), 0.14],            // cruz
  [cone([0.52, 1.38, 0], 0.25, [0.92, 1.9, 0], 0.13, 0.72), 0.16],   // cuello (aplastado de costado)
  [cone([0.96, 1.96, 0], 0.135, [1.3, 1.52, 0], 0.085, 0.85), 0.08], // cabeza
  [ell([0.99, 1.86, 0], [0.13, 0.14, 0.105]), 0.08],                 // quijada
  [ell([1.29, 1.5, 0], [0.095, 0.095, 0.085]), 0.06],                // hocico
  [ell([0.97, 1.955, 0.1], [0.05, 0.022, 0.03]), 0.03],              // arcos de los ojos
  [ell([0.97, 1.955, -0.1], [0.05, 0.022, 0.03]), 0.03],
  ...leg(true, 1), ...leg(true, -1),
  ...leg(false, 1).map(([f, k], i) => [f, i === 0 ? 0.22 : k] as [Sdf, number]),
  ...leg(false, -1).map(([f, k], i) => [f, i === 0 ? 0.22 : k] as [Sdf, number]),
]);
// crin: una cresta que sigue el borde de arriba del cuello (cuerpo engordado 5 cm, cortado a una lámina fina)
const NA: P3 = [0.52, 1.38, 0], ND = [0.4, 0.52], NL = Math.hypot(ND[0], ND[1]);
const mane: Sdf = (x, y, z) => {
  const t = ((x - NA[0]) * ND[0] + (y - NA[1]) * ND[1]) / (NL * NL);        // 0 base del cuello .. 1 nuca
  const h = (-(x - NA[0]) * ND[1] + (y - NA[1]) * ND[0]) / NL;              // altura sobre el eje del cuello
  const lim = Math.max(-0.25 - t, t - 1.08, 0.09 - h + 0.06 * t, Math.abs(z - 0.02) - 0.032);
  if (lim > 0.06) return lim;
  return smax(BODY(x, y, z) - 0.045, lim, 0.02);
};
const HAIR = union([
  [mane, 0],
  [ell([1.0, 2.05, 0.0], [0.06, 0.05, 0.03]), 0.03],                       // copete
  [cone([-0.88, 1.44, 0], 0.04, [-0.98, 1.2, 0], 0.06, 0.8), 0],            // cola: nace en el anca
  [cone([-0.98, 1.2, 0], 0.06, [-1.02, 0.62, 0.0], 0.07, 0.5), 0.05],       // y cae abierta en 3 mechones
  [cone([-0.97, 1.15, 0.01], 0.05, [-0.96, 0.66, 0.05], 0.035, 0.6), 0.04],
  [cone([-0.97, 1.15, -0.01], 0.05, [-1.06, 0.7, -0.04], 0.035, 0.6), 0.04],
]);
// manta y montura: el MISMO cuerpo engordado unos cm y recortado a su zona -> quedan pegadas al lomo
const zone = (x0: number, x1: number, y0: number, x: number, y: number) => Math.max(x0 - x, x - x1, y0 - y);
const BLANKET: Sdf = (x, y, z) => {
  const r = zone(-0.3, 0.32, 1.13, x, y);
  return r > 0.05 ? r : smax(BODY(x, y, z) - 0.018, r, 0.02);
};
const SADDLE: Sdf = (x, y, z) => {
  const r = zone(-0.2, 0.24, 1.3 + 0.08 * Math.abs(x - 0.02), x, y);
  const seat = r > 0.08 ? r : smax(BODY(x, y, z) - 0.05, r, 0.03);
  return smin(smin(seat, ell([0.22, 1.66, 0], [0.06, 0.07, 0.1])(x, y, z), 0.05), ell([-0.18, 1.66, 0], [0.05, 0.06, 0.15])(x, y, z), 0.06);
};

// grilla no cúbica: más fina de costado (el caballo es angosto) -> 2-3 veces más detalle con las mismas celdas
const LO: P3 = [-1.18, -0.04, -0.42], EXT: P3 = [2.64, 2.3, 0.84];
const mesh = (f: Sdf, res: number) => {
  const mc = new MarchingCubes(res, new THREE.MeshBasicMaterial(), false, false, 400000);
  const s = mc.size, st = EXT.map((e) => e / s) as P3;   // índice i -> coordenada LO + i * st
  for (let zi = 0; zi < s; zi++) {
    const z = LO[2] + zi * st[2];
    for (let yi = 0; yi < s; yi++) {
      const y = LO[1] + yi * st[1];
      for (let xi = 0; xi < s; xi++) {
        const x = LO[0] + xi * st[0];
        mc.field[xi + yi * s + zi * s * s] = mc.isolation - f(x, y, z) * 1400;
      }
    }
  }
  mc.update();
  // MarchingCubes deja las coordenadas en [-1, 1]: fx = (i - s/2) / (s/2)  ->  mundo = LO + (fx + 1) * s/2 * st
  const n = mc.count, p = new Float32Array(n * 3), nn = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) p[i * 3 + c] = LO[c] + (mc.positionArray[i * 3 + c] + 1) * (s / 2) * st[c];
    // la normal sale en unidades de índice: pasarla a metros (dividir por el paso de cada eje)
    const nx = mc.normalArray[i * 3] / st[0], ny = mc.normalArray[i * 3 + 1] / st[1], nz = mc.normalArray[i * 3 + 2] / st[2], l = Math.hypot(nx, ny, nz) || 1;
    nn[i * 3] = nx / l; nn[i * 3 + 1] = ny / l; nn[i * 3 + 2] = nz / l;
  }
  mc.geometry.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nn, 3));
  return g;
};
// orienta cada triángulo según la normal del campo (apunta afuera): MarchingCubes no garantiza el sentido de giro
const flip = (g: THREE.BufferGeometry) => {
  const p = g.getAttribute("position") as THREE.BufferAttribute, n = g.getAttribute("normal") as THREE.BufferAttribute;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A);
    N.crossVectors(B, C);
    const avg = n.getX(i) + n.getX(i + 1) + n.getX(i + 2), avy = n.getY(i) + n.getY(i + 1) + n.getY(i + 2), avz = n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2);
    if (N.x * avg + N.y * avy + N.z * avz >= 0) continue;
    for (const a of [p, n]) {
      const x = a.getX(i + 1), y = a.getY(i + 1), z = a.getZ(i + 1);
      a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2)); a.setXYZ(i + 2, x, y, z);
    }
  }
  return g;
};
type Geos = { body: THREE.BufferGeometry; hair: THREE.BufferGeometry; blanket: THREE.BufferGeometry; saddle: THREE.BufferGeometry };
let GEO: Geos | null = null;
const geos = () => GEO ?? (GEO = { body: flip(mesh(BODY, 120)), hair: flip(mesh(HAIR, 96)), blanket: flip(mesh(BLANKET, 80)), saddle: flip(mesh(SADDLE, 80)) });

// ---- materiales ----
const COATS: [string, string, number][] = [   // pelaje, patas (abajo), alto de las "medias"
  ["#5c2e16", "#1e1612", 0.5],   // bayo: patas negras
  ["#3e2618", "#1a120e", 0.34],  // zaino oscuro
  ["#8e4f24", "#efe6da", 0.24],  // alazán con medias blancas
];
const mats = new Map<string, THREE.Material>();
const coatMat = (k: number) => {
  const key = "coat" + k;
  let m = mats.get(key);
  if (!m) {
    const [coat, leg, h] = COATS[k];
    const s = new THREE.MeshStandardMaterial({ color: coat, roughness: 0.9, metalness: 0 });
    s.envMapIntensity = 0.4;
    const lc = new THREE.Color(leg);
    s.onBeforeCompile = (sh) => {
      sh.uniforms.uLeg = { value: lc }; sh.uniforms.uLegH = { value: h };
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vHorseW;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvHorseW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vHorseW;\nuniform vec3 uLeg;\nuniform float uLegH;")
        .replace("#include <color_fragment>", `#include <color_fragment>
        // patas: color de abajo con borde suave; pelo con un leve veteado
        float lg = 1.0 - smoothstep(uLegH - 0.06, uLegH + 0.04, vHorseW.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, uLeg, lg * step(0.01, uLegH));
        diffuseColor.rgb *= 0.96 + 0.04 * sin(vHorseW.y * 37.0 + sin(vHorseW.x * 11.0) * 2.0);`);
    };
    s.customProgramCacheKey = () => "horsecoat";
    m = s; mats.set(key, m);
  }
  return m;
};
const std = (key: string, color: string, rough: number, side: THREE.Side = THREE.FrontSide) => {
  let m = mats.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, side }); mats.set(key, m); }
  return m;
};

const BLANKETS = ["#8a2a22", "#2a4a7a", "#5a6a3a"];
/** caballo realista en el marco local de g (cabeza a +x) */
export const realHorse = (g: Batch, k: number) => {
  const { body, hair, blanket, saddle } = geos();
  g.add(body, coatMat(k % 3));
  g.add(hair, std("horseHairR", k % 3 === 2 ? "#5a3418" : "#16100c", 0.75));
  const hoof = std("hoofR", "#2a2420", 0.6), dark = std("horseEyeR", "#0a0806", 0.35), nose = std("horseNoseR", "#140d0a", 0.8);
  for (const [x, z] of [[0.625, 0.15], [0.625, -0.15], [-0.605, 0.15], [-0.605, -0.15]])
    g.add(new THREE.CylinderGeometry(0.052, 0.068, 0.085, 12).translate(x, 0.0425, z), hoof);
  for (const s of [1, -1]) {
    g.add(new THREE.SphereGeometry(0.024, 10, 8).scale(1.3, 0.85, 0.6).translate(0.97, 1.91, s * 0.121), dark);                         // ojo
    g.add(new THREE.ConeGeometry(0.048, 0.14, 12).scale(0.55, 1, 1).rotateZ(-0.15).rotateX(-s * 0.3).translate(0.93, 2.12, s * 0.065), coatMat(k % 3));  // oreja
    g.add(new THREE.SphereGeometry(0.02, 10, 8).scale(0.5, 1.3, 0.8).rotateZ(0.5).translate(1.372, 1.51, s * 0.045), nose);                             // ollar
  }
  // manta, montura y estribos
  const leather = std("saddleR", "#4a2616", 0.5);
  g.add(blanket, std("blanketR" + (k % 3), BLANKETS[k % 3], 0.95));
  g.add(saddle, leather);
  g.add(new THREE.CylinderGeometry(0.02, 0.026, 0.08, 10).translate(0.24, 1.75, 0), leather);   // cuerno
  g.add(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 12).translate(0.24, 1.795, 0), leather);
  for (const s of [1, -1]) {
    g.add(new THREE.BoxGeometry(0.07, 0.34, 0.01).translate(0.02, 1.13, s * 0.338), leather);      // ación
    g.add(new THREE.TorusGeometry(0.055, 0.012, 6, 14).translate(0.02, 0.92, s * 0.34), std("ironR", "#3a3634", 0.5));
  }
};
