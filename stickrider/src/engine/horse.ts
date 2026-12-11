// StickRider 11/12 (mejora diaria) — caballo de verdad para el look "real" (pueblo del Oeste).
// Antes: cápsulas y cilindros marrones (parecía un caballito de juguete). Ahora el cuerpo es UNA superficie
// orgánica: se describe con formas suaves (elipsoides y conos redondeados para pecho, panza, anca, cuello, cabeza
// y patas con rodilla, corvejón y menudillo) fundidas entre sí ("smooth union"), y se convierte en malla con
// marching cubes (three/examples MarchingCubes) UNA sola vez por render. Crin y cola van aparte, en pelo oscuro;
// cascos, ojos, orejas, manta y montura. Patas oscuras abajo (caballo "bayo") por posición, en el shader.
// Mismo marco local que el caballo viejo: cabeza hacia +x, piso en y = 0, ~1,55 m a la cruz.
import * as THREE from "three";
import { MarchingCubes } from "three/examples/jsm/objects/MarchingCubes.js";
import { Batch, V } from "./build";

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
const BODY = union([
  [ell([0, 1.2, 0], [0.64, 0.34, 0.3]), 0],                    // panza / tronco
  [ell([0.5, 1.2, 0], [0.3, 0.36, 0.26]), 0.26],               // pecho
  [ell([0.42, 1.34, 0], [0.24, 0.28, 0.27]), 0.12],            // paleta
  [ell([-0.55, 1.27, 0], [0.37, 0.36, 0.3]), 0.34],            // anca
  [ell([-0.52, 1.44, 0], [0.32, 0.15, 0.22]), 0.2],           // grupa
  [ell([0.36, 1.48, 0], [0.24, 0.13, 0.13]), 0.12],            // cruz
  [cone([0.52, 1.38, 0], 0.25, [0.92, 1.9, 0], 0.13, 0.72), 0.14],   // cuello (aplastado de costado)
  [cone([0.96, 1.96, 0], 0.135, [1.3, 1.52, 0], 0.085), 0.08],       // cabeza
  [ell([0.99, 1.86, 0], [0.13, 0.14, 0.105]), 0.07],                 // quijada
  [ell([1.29, 1.5, 0], [0.095, 0.095, 0.088]), 0.05],                // hocico
  ...leg(true, 1), ...leg(true, -1), ...leg(false, 1), ...leg(false, -1),
]);
const HAIR = union([
  [cone([0.42, 1.58, 0.02], 0.07, [0.86, 2.04, 0.02], 0.055, 0.5), 0],   // crin
  [ell([1.0, 2.06, 0.0], [0.06, 0.05, 0.035]), 0.03],               // copete
  [cone([-0.9, 1.42, 0], 0.045, [-1.0, 1.14, 0], 0.07, 0.85), 0],  // cola: fina arriba, abierta abajo
  [cone([-0.99, 1.15, 0], 0.075, [-1.0, 0.6, 0.02], 0.06, 0.55), 0.06],
  [cone([-0.99, 1.0, 0], 0.06, [-0.95, 0.66, 0.06], 0.035, 0.6), 0.04],
]);

const LO: P3 = [-1.18, -0.06, -1.32], SIZE = 2.64;   // cubo del marching cubes (x, y, z mínimos; lado)
const mesh = (f: Sdf, res: number, zMax: number) => {
  const mc = new MarchingCubes(res, new THREE.MeshBasicMaterial(), false, false, 120000);
  const s = mc.size, st = SIZE / s;   // índice i -> coordenada LO + i * st
  for (let zi = 0; zi < s; zi++) {
    const z = LO[2] + zi * st;
    for (let yi = 0; yi < s; yi++) {
      const y = LO[1] + yi * st;
      for (let xi = 0; xi < s; xi++) {
        const x = LO[0] + xi * st;
        const d = Math.abs(z) > zMax ? 1 : f(x, y, z);
        mc.field[xi + yi * s + zi * s * s] = mc.isolation - d * 1400;
      }
    }
  }
  mc.update();
  // MarchingCubes deja las coordenadas en [-1, 1]: fx = (i - s/2) / (s/2)  ->  mundo = LO + (fx + 1) * s/2 * st
  const n = mc.count, p = new Float32Array(n * 3), nn = new Float32Array(n * 3), half = (s / 2) * st;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) p[i * 3 + c] = LO[c] + (mc.positionArray[i * 3 + c] + 1) * half;
    const nx = mc.normalArray[i * 3], ny = mc.normalArray[i * 3 + 1], nz = mc.normalArray[i * 3 + 2], l = Math.hypot(nx, ny, nz) || 1;
    nn[i * 3] = nx / l; nn[i * 3 + 1] = ny / l; nn[i * 3 + 2] = nz / l;
  }
  mc.geometry.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nn, 3));
  return g;
};
// Marching cubes pone el lado de afuera al revés respecto de three: lo damos vuelta
const flip = (g: THREE.BufferGeometry) => {
  const p = g.getAttribute("position") as THREE.BufferAttribute, n = g.getAttribute("normal") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i += 3) for (const a of [p, n]) {
    const x = a.getX(i + 1), y = a.getY(i + 1), z = a.getZ(i + 1);
    a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2)); a.setXYZ(i + 2, x, y, z);
  }
  return g;
};
let GEO: { body: THREE.BufferGeometry; hair: THREE.BufferGeometry } | null = null;
const geos = () => GEO ?? (GEO = { body: flip(mesh(BODY, 104, 0.36)), hair: flip(mesh(HAIR, 104, 0.2)) });

// ---- materiales ----
const COATS: [string, string, number][] = [   // pelaje, patas (abajo), alto de las "medias"
  ["#6e3c1e", "#1e1612", 0.5],   // bayo: patas negras
  ["#3e2618", "#1a120e", 0.34],  // zaino oscuro
  ["#a0612f", "#efe6da", 0.24],  // alazán con medias blancas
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

/** manta / montura: cáscara sobre el lomo (corte elíptico), de x0 a x1, ángulo ±a desde arriba */
const shell = (x0: number, x1: number, cy: number, ry: number, rz: number, a: number) => {
  const NX = 6, NA = 14, p: number[] = [], idx: number[] = [];
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NA; j++) {
    const x = x0 + (x1 - x0) * i / NX, t = -a + 2 * a * j / NA;
    p.push(x, cy + ry * Math.cos(t), rz * Math.sin(t));
  }
  for (let i = 0; i < NX; i++) for (let j = 0; j < NA; j++) {
    const q = i * (NA + 1) + j;
    idx.push(q, q + 1, q + NA + 1, q + 1, q + NA + 2, q + NA + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
};

const BLANKETS = ["#8a2a22", "#2a4a7a", "#5a6a3a"];
/** caballo realista en el marco local de g (cabeza a +x) */
export const realHorse = (g: Batch, k: number) => {
  const { body, hair } = geos();
  g.add(body, coatMat(k % 3));
  g.add(hair, std("horseHairR", k % 3 === 2 ? "#5a3418" : "#16100c", 0.75));
  const hoof = std("hoofR", "#2a2420", 0.6), dark = std("horseEyeR", "#0a0806", 0.15);
  for (const [x, z] of [[0.625, 0.15], [0.625, -0.15], [-0.605, 0.15], [-0.605, -0.15]])
    g.add(new THREE.CylinderGeometry(0.052, 0.068, 0.085, 12).translate(x, 0.0425, z), hoof);
  for (const s of [1, -1]) {
    g.add(new THREE.SphereGeometry(0.024, 10, 8).scale(1.3, 0.85, 0.5).translate(0.97, 1.9, s * 0.122), dark);                         // ojo
    g.add(new THREE.ConeGeometry(0.045, 0.16, 8).rotateZ(0.25).rotateX(-s * 0.25).translate(0.9, 2.13, s * 0.06), coatMat(k % 3));  // oreja
    g.add(new THREE.SphereGeometry(0.018, 8, 6).translate(1.37, 1.5, s * 0.05), dark);                             // ollar
  }
  // manta y montura
  g.add(shell(-0.32, 0.34, 1.2, 0.365, 0.325, 1.25), std("blanketR" + (k % 3), BLANKETS[k % 3], 0.95, THREE.DoubleSide));
  g.add(shell(-0.22, 0.26, 1.21, 0.39, 0.34, 0.95), std("saddleR", "#4a2616", 0.45, THREE.DoubleSide));
  const leather = std("saddleR", "#4a2616", 0.45, THREE.DoubleSide);
  g.add(new THREE.SphereGeometry(0.07, 12, 8).scale(0.9, 0.9, 1.5).translate(0.24, 1.6, 0), leather);  // fuste
  g.add(new THREE.CylinderGeometry(0.022, 0.028, 0.1, 8).translate(0.26, 1.68, 0), leather);             // cuerno
  g.add(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 10).translate(0.26, 1.735, 0), leather);
  g.add(new THREE.SphereGeometry(0.08, 12, 8).scale(0.5, 0.9, 1.9).translate(-0.2, 1.6, 0), leather);  // borrén
  for (const s of [1, -1]) {   // estribos
    g.add(new THREE.BoxGeometry(0.03, 0.42, 0.012).translate(0.02, 1.22, s * 0.36), leather);
    g.add(new THREE.TorusGeometry(0.06, 0.012, 6, 12).translate(0.02, 0.98, s * 0.37), std("ironR", "#3a3634", 0.5));
  }
  // cabezada (bozal alrededor del hocico, carrillera y frontalera) y riendas hasta el cuerno de la montura
  const dir = V(0.34, -0.44, 0).normalize(), ring = (c: THREE.Vector3, r: number) =>
    g.add(new THREE.TorusGeometry(r, 0.011, 6, 20), leather, new THREE.Matrix4().compose(c, new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir), V(1, 1.15, 1)));
  ring(V(1.21, 1.6, 0), 0.108);
  const rein = (a: THREE.Vector3, b: THREE.Vector3) => {
    const d = b.clone().sub(a), L = d.length();
    g.add(new THREE.CylinderGeometry(0.008, 0.008, L, 5).translate(0, L / 2, 0), leather,
      new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)));
  };
  for (const s of [1, -1]) { rein(V(1.2, 1.56, s * 0.1), V(0.8, 1.5, s * 0.19)); rein(V(0.8, 1.5, s * 0.19), V(0.27, 1.68, s * 0.02)); }
};
