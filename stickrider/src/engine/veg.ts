// StickRider 03/12 (mejora diaria) — árboles y arbustos REALES para el look "real".
// En vez de las esferas dibujadas ("chupetines"): tronco con corteza escaneada (Poly Haven, CC0) + ramas + una copa
// hecha de racimos de hojas recortadas (public/pbr/veg/leafcluster_*.png, armados con hojas reales escaneadas por
// tools/make_leaves.py). Cada racimo es un cuadrado con transparencia; sus normales apuntan hacia afuera de la copa,
// así la luz del sol y del cielo la modela como un volumen (arriba clara, abajo y adentro en sombra).
// Liviano a propósito (el render es por software): ~60-110 cuadrados por árbol.
import * as THREE from "three";
import { staticFile, delayRender, continueRender } from "remotion";
import { Batch, V } from "./build";
import { rng } from "./paint";

const loader = new THREE.TextureLoader();
const texs = new Map<string, THREE.Texture>();
const tex = (file: string, srgb: boolean) => {
  let t = texs.get(file);
  if (!t) {
    const h = delayRender("veg " + file, { timeoutInMilliseconds: 170000 });
    t = loader.load(staticFile("pbr/veg/" + file), () => continueRender(h), undefined, () => continueRender(h));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    texs.set(file, t);
  }
  return t;
};

const mats = new Map<string, THREE.Material>();
/** hojas: recorte por alfa, las dos caras, y una sombra que respeta el recorte (no cuadrados en el piso) */
const leafMat = (v: "a" | "b" | "bush", tint: string) => {
  const key = v + tint;
  let m = mats.get(key);
  if (!m) {
    const map = tex(`leafcluster_${v}.png`, true);
    const s = new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1, metalness: 0 });
    const tc = new THREE.Color(tint); s.color.setRGB(tc.r, tc.g, tc.b, THREE.SRGBColorSpace);
    s.color.multiply(new THREE.Color().setRGB(1.05, 1.3, 0.8));   // hojas escaneadas algo oliva -> verde fresco
    s.envMapIntensity = 1.15;
    // las dos caras con la MISMA normal (la de la copa): si no, la cara de atrás de la mitad de los racimos queda negra
    s.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\n normal *= faceDirection;\n#endif");
    };
    s.customProgramCacheKey = () => "leafcard";
    s.userData.depth = new THREE.MeshDepthMaterial({ map, alphaTest: 0.45, depthPacking: THREE.RGBADepthPacking });
    m = s; mats.set(key, m);
  }
  return m;
};
const barkMat = () => {
  let m = mats.get("bark");
  if (!m) {
    const d = tex("tree__island_tree_01_branches_diff_1k.jpg", true).clone(), n = tex("tree__island_tree_01_branches_nor_gl_1k.jpg", false).clone();
    d.repeat.set(2, 3); n.repeat.set(2, 3); d.needsUpdate = n.needsUpdate = true;
    m = new THREE.MeshStandardMaterial({ map: d, normalMap: n, color: "#b8a898", roughness: 0.95, metalness: 0 });
    mats.set("bark", m);
  }
  return m;
};

const TINTS = ["#ffffff", "#f0f6e8", "#fff8e8", "#e8f2e0"];  // las hojas escaneadas son algo oliva: un poco más frescas

/** un racimo: cuadrado centrado en p, orientado al azar pero mirando hacia afuera; normales = dirección desde el
 *  centro de la copa (luz de volumen) */
const card = (b: Batch, mat: THREE.Material, p: THREE.Vector3, c: THREE.Vector3, s: number, r: () => number) => {
  const out = p.clone().sub(c).normalize();
  const up = Math.abs(out.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
  // eje del cuadrado: mezcla de "mirar hacia afuera" y una orientación al azar (si no, se ven todos de frente)
  const n = out.clone().multiplyScalar(0.6).add(V(r() - 0.5, r() - 0.5, r() - 0.5)).normalize();
  const t = new THREE.Vector3().crossVectors(up, n).normalize();
  const bt = new THREE.Vector3().crossVectors(n, t).normalize();
  const rot = r() * 6.28, ca = Math.cos(rot), sa = Math.sin(rot);
  const ax = t.clone().multiplyScalar(ca).addScaledVector(bt, sa).multiplyScalar(s / 2);
  const ay = bt.clone().multiplyScalar(ca).addScaledVector(t, -sa).multiplyScalar(s / 2);
  const P = [p.clone().sub(ax).sub(ay), p.clone().add(ax).sub(ay), p.clone().add(ax).add(ay), p.clone().sub(ax).add(ay)];
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  const UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const i of [0, 1, 2, 0, 2, 3]) {
    pos.push(P[i].x, P[i].y, P[i].z);
    const nn = P[i].clone().sub(c).normalize().lerp(V(0, 1, 0), 0.25).normalize();
    nor.push(nn.x, nn.y, nn.z);
    uv.push(UV[i][0], UV[i][1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  b.add(g, mat);
};

/** punto al azar dentro de un elipsoide (más denso hacia la superficie: la copa es una cáscara con hojas) */
const inBlob = (c: THREE.Vector3, rx: number, ry: number, rz: number, r: () => number) => {
  for (;;) {
    const x = r() * 2 - 1, y = r() * 2 - 1, z = r() * 2 - 1, d = x * x + y * y + z * z;
    if (d < 1 && d > 0.25) return V(c.x + x * rx, c.y + y * ry, c.z + z * rz);
  }
};

const limb = (b: Batch, a: THREE.Vector3, e: THREE.Vector3, r0: number, r1: number) => {
  const d = e.clone().sub(a), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, 7, 1, true).translate(0, L / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize());
  b.add(g, barkMat(), new THREE.Matrix4().compose(a, q, V(1, 1, 1)));
};

/** árbol de hoja ancha: base en (x, y, z), alto h. kind: round (copa redonda), tall (álamo), fat (ancho y bajo) */
export const realTree = (b: Batch, x: number, y: number, z: number, h: number, seed: number, kind: "round" | "tall" | "fat" = "round", far = false) => {
  const r = rng(Math.abs(Math.floor(seed * 7919)) % 200000 + 3);
  const base = V(x, y, z);
  const tall = kind === "tall", fat = kind === "fat";
  const crownY = h * (tall ? 0.58 : fat ? 0.6 : 0.64), rx = h * (tall ? 0.2 : fat ? 0.42 : 0.33), ry = h * (tall ? 0.38 : fat ? 0.3 : 0.32);
  const c = V(x + (r() - 0.5) * 0.1 * h, y + crownY, z + (r() - 0.5) * 0.1 * h);
  const tr = 0.045 * h;
  // tronco (un poco torcido) y ramas principales hacia la copa
  const mid = V(x + (r() - 0.5) * 0.06 * h, y + crownY * 0.55, z + (r() - 0.5) * 0.06 * h);
  limb(b, base.clone().setY(y - 0.2), mid, tr * 1.25, tr * 0.9);
  limb(b, mid, c.clone().setY(c.y - ry * 0.2), tr * 0.9, tr * 0.5);
  const nb = far ? 2 : 5;
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * 6.28 + r(), e = V(c.x + Math.cos(a) * rx * 0.7, c.y + (r() - 0.2) * ry * 0.6, c.z + Math.sin(a) * rx * 0.7);
    limb(b, mid.clone().lerp(c, 0.3 + r() * 0.3), e, tr * 0.5, tr * 0.15);
  }
  // copa: unos lóbulos (racimos grandes) para que el contorno no sea una esfera perfecta
  const lobes = [c, ...Array.from({ length: tall ? 3 : 4 }, () => inBlob(c, rx * 0.55, ry * 0.5, rx * 0.55, r))];
  const n = far ? 40 : tall ? 80 : 110, tint = TINTS[Math.floor(r() * TINTS.length)];
  const mA = leafMat("a", tint), mB = leafMat("b", tint);
  for (let i = 0; i < n; i++) {
    const L = lobes[i % lobes.length], k = L === c ? 1 : 0.62;
    const p = inBlob(L, rx * k, ry * k, rx * k, r);
    card(b, r() < 0.5 ? mA : mB, p, c, h * (tall ? 0.22 : 0.27) * (0.8 + r() * 0.45) * (far ? 1.5 : 1), r);
  }
};

/** arbusto: una mata baja y densa de hojas */
export const realBush = (b: Batch, x: number, y: number, z: number, h: number, seed: number) => {
  const r = rng(Math.abs(Math.floor(seed * 4513)) % 200000 + 5);
  const c = V(x, y + h * 0.45, z), rx = h * 0.75, ry = h * 0.5;
  const m = leafMat("bush", TINTS[Math.floor(r() * TINTS.length)]);
  for (let i = 0; i < 30; i++) {
    const p = inBlob(c, rx, ry, rx, r);
    if (p.y < y + 0.1) p.y = y + 0.1 + r() * 0.2;
    card(b, m, p, c, h * 0.75 * (0.8 + r() * 0.4), r);
  }
};
