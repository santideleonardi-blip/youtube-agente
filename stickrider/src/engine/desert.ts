// StickRider 12/12 (mejora diaria) — desierto de verdad en el pueblo del Oeste (look real).
// Antes: los cactus eran cápsulas verdes lisas (y quedaban escondidos detrás de las casas) y al final de la calle se
// veía una franja de arena clara, plana y vacía. Ahora:
//  - saguaros de verdad: tronco y brazos con costillas (12-16 canaletas en V), punta redondeada, brazos que salen
//    del tronco, doblan y suben; espinas claras en el filo de cada costilla y la base vieja más gris-marrón (shader).
//  - cactus barril chicos.
//  - piedras de arenisca sueltas.
//  - el piso del desierto con manchas de color (ocre, rojizo, ripio) a dos escalas (real.ts, clave desertFloor).
// Todo es geometría sola (sin texturas nuevas) y liviana: un saguaro son ~3-6 mil triángulos.
import * as THREE from "three";
import { Batch, lam } from "./build";
import { rng } from "./paint";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const mats = new Map<string, THREE.Material>();
const lin = (h: string) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };

/** piel del cactus: verde polvoriento que cambia un poco de planta a planta, base vieja más gris/marrón, filo de las
 *  costillas más claro con las aréolas (puntitos de espinas) cada ~4 cm. uv.x = vueltas de costilla (entero = filo),
 *  uv.y = metros a lo largo del tallo. */
const skinMat = () => {
  let m = mats.get("cactusSkin");
  if (!m) {
    const s = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.72, metalness: 0 });
    s.envMapIntensity = 0.75;
    s.onBeforeCompile = (sh) => {
      sh.vertexShader = "varying vec3 vCacW; varying vec2 vCacUv;\n" + sh.vertexShader.replace("#include <project_vertex>",
        "#include <project_vertex>\n vCacW = (modelMatrix * vec4(transformed, 1.0)).xyz; vCacUv = uv;");
      sh.fragmentShader = `varying vec3 vCacW; varying vec2 vCacUv;
        float caH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float caN(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(caH(i), caH(i + vec2(1.0, 0.0)), u.x), mix(caH(i + vec2(0.0, 1.0)), caH(i + vec2(1.0, 1.0)), u.x), u.y); }
        ` + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        {
          float plant = caH(floor(vCacW.xz * 0.25));                         // cada planta, su tono
          vec3 g = mix(${lin("#69745a")}, ${lin("#838d6c")}, plant);
          g = mix(g, ${lin("#949a78")}, caN(vCacW.xz * 0.7 + vCacW.y * 0.9) * 0.35);
          float age = 1.0 - smoothstep(0.15, 0.9 + plant * 0.5, vCacW.y);    // base vieja, leñosa y polvorienta
          g = mix(g, ${lin("#8c7d60")}, age * 0.75);
          float ridge = 1.0 - smoothstep(0.0, 0.16, abs(fract(vCacUv.x + 0.5) - 0.5));
          float groove = smoothstep(0.32, 0.5, abs(fract(vCacUv.x + 0.5) - 0.5));
          g *= mix(1.0, 0.78, groove);                                        // canaleta en sombra
          float ar = 1.0 - smoothstep(0.25, 0.45, abs(fract(vCacUv.y / 0.042) - 0.5) * 2.0);
          float spines = ridge * mix(0.35, 1.0, ar);
          g = mix(g, ${lin("#d8ccac")}, spines * 0.6);                       // espinas claras en el filo
          g *= 0.92 + 0.08 * caN(vec2(vCacUv.x * 3.0, vCacUv.y * 6.0));
          diffuseColor.rgb = g * 1.12;
        }`);
    };
    s.customProgramCacheKey = () => "cactusskin";
    m = s; mats.set("cactusSkin", m);
  }
  return m;
};

/** tallo con costillas a lo largo de un camino (puntos), en el plano que contiene `side` como eje lateral fijo
 *  (sin torsión). radius(t) en metros; la punta se redondea en la última "rad" del largo. El comienzo queda abierto
 *  (va enterrado o metido dentro del tronco). */
const ribbedStem = (pts: THREE.Vector3[], R: number, ribs: number, side: THREE.Vector3, detail: number, taper = 0.08) => {
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const len = curve.getLength();
  const NA = ribs * detail, NL = Math.max(6, Math.ceil(len / 0.09)), NT = 7;   // NT: anillos de la punta
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const ring = (c: THREE.Vector3, T: THREE.Vector3, r: number, v: number) => {
    const N = new THREE.Vector3().crossVectors(side, T).normalize(), B = new THREE.Vector3().crossVectors(T, N).normalize();
    for (let a = 0; a <= NA; a++) {
      const th = (a / NA) * Math.PI * 2, f = Math.abs(Math.cos((ribs * th) / 2));
      const rr = r * (0.86 + 0.14 * Math.pow(f, 0.55));
      const d = N.clone().multiplyScalar(Math.cos(th) * rr).addScaledVector(B, Math.sin(th) * rr);
      pos.push(c.x + d.x, c.y + d.y, c.z + d.z); uv.push((a / NA) * ribs, v);
    }
  };
  const tipStart = Math.max(0, 1 - (R * 0.9) / len);
  let rows = 0;
  for (let i = 0; i <= NL; i++) {
    const t = (i / NL) * tipStart, c = curve.getPointAt(t), T = curve.getTangentAt(t);
    ring(c, T, R * (1 - taper * t), t * len); rows++;
  }
  const cEnd = curve.getPointAt(tipStart), TEnd = curve.getTangentAt(tipStart), Rt = R * (1 - taper * tipStart), cap = len * (1 - tipStart);
  for (let k = 1; k <= NT; k++) {   // punta: cuarto de elipse
    const a = (k / NT) * (Math.PI / 2), rr = Rt * Math.max(0.02, Math.cos(a));
    ring(cEnd.clone().addScaledVector(TEnd, Math.sin(a) * cap), TEnd, rr, tipStart * len + Math.sin(a) * cap); rows++;
  }
  for (let i = 0; i < rows - 1; i++) for (let a = 0; a < NA; a++) {
    const p = i * (NA + 1) + a, q = p + NA + 1;
    idx.push(p, q, p + 1, p + 1, q, q + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // la costura (a = 0 y a = NA) comparte lugar: promediar normales para que no se vea una raya
  const n = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < rows; i++) {
    const p = i * (NA + 1), q = p + NA;
    const x = n.getX(p) + n.getX(q), y = n.getY(p) + n.getY(q), z = n.getZ(p) + n.getZ(q), l = Math.hypot(x, y, z) || 1;
    n.setXYZ(p, x / l, y / l, z / l); n.setXYZ(q, x / l, y / l, z / l);
  }
  // que las normales apunten hacia afuera del eje (el sentido del giro depende del camino)
  const P0 = new THREE.Vector3(pos[0], pos[1], pos[2]), c0 = curve.getPointAt(0), N0 = new THREE.Vector3(n.getX(0), n.getY(0), n.getZ(0));
  if (N0.dot(P0.sub(c0)) < 0) {
    for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    g.setIndex(idx);
  }
  return g;
};

/** saguaro de alto h con base en (x, 0, z). far = menos detalle (lejos). */
export const realSaguaro = (b: Batch, x: number, z: number, h: number, seed: number, far = false) => {
  const r = rng(Math.abs(Math.floor(seed * 7919)) % 200000 + 11);
  const skin = skinMat(), det = far ? 2 : 4, ribs = 12 + Math.floor(r() * 5);
  const R = 0.2 + h * 0.035 + r() * 0.05, yaw = r() * Math.PI * 2;
  const lean = V3(Math.cos(yaw + 1.3), 0, Math.sin(yaw + 1.3)).multiplyScalar((r() - 0.5) * 0.25);
  const trunk = [V3(x, -0.3, z), V3(x, h * 0.35, z).addScaledVector(lean, 0.3), V3(x, h * 0.7, z).addScaledVector(lean, 0.75), V3(x, h, z).addScaledVector(lean, 1)];
  b.add(ribbedStem(trunk, R, ribs, V3(Math.cos(yaw), 0, Math.sin(yaw)), det, 0.06), skin);
  const nArms = h < 3.2 ? Math.floor(r() * 2) : 1 + Math.floor(r() * 3.2);
  for (let k = 0; k < nArms; k++) {
    const a = yaw + k * (Math.PI * 2 / Math.max(2, nArms)) + (r() - 0.5) * 0.9, dir = V3(Math.cos(a), 0, Math.sin(a));
    const y0 = h * (0.38 + r() * 0.25), out = 0.45 + r() * 0.35, up = h * (0.18 + r() * 0.22), ra = R * (0.62 + r() * 0.12);
    const base = V3(x, y0, z).addScaledVector(lean, y0 / h);
    const arm = [base, base.clone().addScaledVector(dir, out * 0.65).add(V3(0, 0.05, 0)), base.clone().addScaledVector(dir, out).add(V3(0, out * 0.55, 0)),
      base.clone().addScaledVector(dir, out * 1.05).add(V3(0, out * 0.55 + up * 0.6, 0)), base.clone().addScaledVector(dir, out * 1.0).add(V3(0, out * 0.55 + up, 0))];
    b.add(ribbedStem(arm, ra, ribs - 2, V3(-dir.z, 0, dir.x), det, 0.04), skin);
  }
};

/** cactus barril: bajo y gordo, muchas costillas */
export const realBarrel = (b: Batch, x: number, z: number, h: number, seed: number) => {
  const r = rng(Math.abs(Math.floor(seed * 3571)) % 200000 + 7);
  const R = h * (0.42 + r() * 0.1);
  b.add(ribbedStem([V3(x, -0.15, z), V3(x, h * 0.45, z), V3(x, h, z)], R, 18 + Math.floor(r() * 6), V3(1, 0, 0), 3, -0.1), skinMat());
};

/** piedra de arenisca: icosaedro deformado y aplastado, medio enterrado */
export const desertRock = (b: Batch, x: number, z: number, s: number, seed: number, sand = false) => {
  const r = rng(Math.abs(Math.floor(seed * 4271)) % 200000 + 3);
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 3).deleteAttribute("normal").deleteAttribute("uv"));   // normales suaves
  const p = g.attributes.position as THREE.BufferAttribute, f1 = r() * 10, f2 = r() * 10;
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
    const k = 1 + 0.18 * Math.sin(vx * 2.7 + f1) * Math.cos(vz * 2.3 + f2) + 0.08 * Math.sin(vy * 5.1 + f2) - (vy > 0.55 ? (vy - 0.55) * 0.6 : 0);
    p.setXYZ(i, vx * k * (1.1 + r() * 0.04), vy * k * (sand ? 0.85 : 0.62), vz * k);
  }
  g.computeVertexNormals();
  g.rotateY(r() * 6.28).scale(s, s, s).translate(x, s * 0.12, z);
  b.add(g, sand ? lam("desertRockSand", () => ({ color: "#cdb48e" })) : lam("desertRock", () => ({ color: "#b07a58" })));
};

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
