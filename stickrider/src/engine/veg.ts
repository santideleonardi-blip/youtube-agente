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

// ---------------- pinos / abetos (StickRider 04/12, mejora diaria) ----------------
// Antes: tres conos verdes lisos. Ahora: tronco con corteza de abeto escaneada + pisos de ramas; cada rama es un
// cuadrado con la textura de una rama de abeto (public/pbr/veg/pinespray_*.png, tools/make_pine.py) que sale del
// tronco y cae un poco, más un segundo cuadrado cruzado para que tenga volumen. Con nieve: la cara de arriba de las
// ramas lleva nieve acumulada.
const pineMat = (v: "a" | "b" | "snow", tint: string) => {
  const key = "pine" + v + tint;
  let m = mats.get(key);
  if (!m) {
    const map = tex(`pinespray_${v}.png`, true);
    const s = new THREE.MeshStandardMaterial({ map, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 1, metalness: 0 });
    const tc = new THREE.Color(tint); s.color.setRGB(tc.r, tc.g, tc.b, THREE.SRGBColorSpace);
    s.envMapIntensity = 1.1;
    s.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\n normal *= faceDirection;\n#endif");
    };
    s.customProgramCacheKey = () => "leafcard";
    s.userData.depth = new THREE.MeshDepthMaterial({ map, alphaTest: 0.3, depthPacking: THREE.RGBADepthPacking });
    m = s; mats.set(key, m);
  }
  return m;
};
const firBarkMat = () => {
  let m = mats.get("firbark");
  if (!m) {
    const d = tex("pine__fir_tree_01_bark_diff_1k.jpg", true).clone(), n = tex("pine__fir_tree_01_bark_nor_gl_1k.jpg", false).clone();
    d.repeat.set(1, 4); n.repeat.set(1, 4); d.needsUpdate = n.needsUpdate = true;
    m = new THREE.MeshStandardMaterial({ map: d, normalMap: n, color: "#a89888", roughness: 0.95, metalness: 0 });
    mats.set("firbark", m);
  }
  return m;
};

/** una rama: cuadrado que arranca en el tronco (a) y va en la dirección u (largo L); w = eje del ancho.
 *  La textura tiene el tallo en v = 0.5 y la base en u = 0. Normales: hacia afuera del árbol y arriba. */
const branchCard = (b: Batch, mat: THREE.Material, a: THREE.Vector3, u: THREE.Vector3, w: THREE.Vector3, L: number, axis: THREE.Vector3) => {
  const half = w.clone().multiplyScalar(L / 2), tip = a.clone().addScaledVector(u, L);
  const P = [a.clone().sub(half), tip.clone().sub(half), tip.clone().add(half), a.clone().add(half)];
  const UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  for (const i of [0, 1, 2, 0, 2, 3]) {
    const p = P[i]; pos.push(p.x, p.y, p.z);
    const out = V(p.x - axis.x, 0, p.z - axis.z).normalize().multiplyScalar(0.8).add(V(0, 0.6, 0)).normalize();
    nor.push(out.x, out.y, out.z); uv.push(UV[i][0], UV[i][1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  b.add(g, mat);
};

/** abeto: base en (x, y, z), alto h. snow = ramas con nieve arriba. far = más liviano (lejos de cámara) */
export const realPine = (b: Batch, x: number, y: number, z: number, h: number, seed: number, snow = false, far = false) => {
  const r = rng(Math.abs(Math.floor(seed * 6151)) % 200000 + 7);
  const axis = V(x, y, z);
  const tint = ["#ffffff", "#eef4ea", "#f4f0e2"][Math.floor(r() * 3)];
  const mA = pineMat("a", tint), mB = pineMat("b", tint), mS = snow ? pineMat("snow", tint) : null;
  // tronco: se ve abajo, entre las ramas bajas
  const tr = 0.035 * h;
  const g = new THREE.CylinderGeometry(tr * 0.25, tr, h * 0.95, 8, 1, true).translate(x, y + h * 0.475 - 0.1, z);
  b.add(g, firBarkMat());
  const R0 = h * 0.34, tiers = far ? 10 : 13, y0 = h * 0.16;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), yy = y + y0 + (h * 0.97 - y0) * t;
    const L = R0 * Math.pow(1 - t * 0.92, 1.05) * (0.9 + r() * 0.2) + h * 0.03;
    const n = Math.max(5, Math.round((far ? 8 : 10) - t * 4)), off = r() * 6.28;
    for (let k = 0; k < n; k++) {
      const ang = off + (k / n) * 6.28 + (r() - 0.5) * 0.4;
      const droop = 0.18 + 0.35 * (1 - t) + (r() - 0.5) * 0.12;          // las de abajo caen más
      const dir = V(Math.cos(ang) * Math.cos(droop), -Math.sin(droop), Math.sin(ang) * Math.cos(droop));
      const side = V(-Math.sin(ang), 0, Math.cos(ang));                     // ancho de la rama, horizontal
      const a = V(x, yy, z).addScaledVector(dir, tr * 0.5);
      const top = mS && r() < 0.85 ? mS : r() < 0.5 ? mA : mB;
      branchCard(b, top, a, dir, side, L, axis);
      {   // segundo cuadrado, inclinado: volumen (la rama no es una hoja de papel)
        const tilt = side.clone().applyAxisAngle(dir, 1.0 * (r() < 0.5 ? 1 : -1));
        branchCard(b, r() < 0.5 ? mA : mB, a.clone().add(V(0, -L * 0.04, 0)), dir, tilt, L * 0.85, axis);
      }
    }
  }
  // punta: dos ramitas cruzadas hacia arriba
  for (const s of [0, Math.PI / 2]) {
    const up = V(0, 1, 0), wv = V(Math.cos(s), 0, Math.sin(s));
    branchCard(b, mS ?? mA, V(x, y + h * 0.9, z), up, wv, h * 0.14, axis);
  }
};

// ---------------- pasto 3D en primer plano (StickRider 04/12, mejora diaria) ----------------
// Antes el piso de pasto era una alfombra plana (textura sobre un plano): de cerca se veía como un césped pintado.
// Ahora, cerca de donde actúan los personajes, salen matas de pasto de verdad: cada mata son 2 cuadrados cruzados con
// hojas dibujadas una por una (public/pbr/veg/grasstuft_a/b/c.png, tools/make_grass.py, colores de las matas
// escaneadas de Poly Haven). Normales hacia arriba: se iluminan igual que el piso y no "brillan" de costado.
// No tiran sombra (más barato y sin manchas) y van en su propio Batch (sets.ts).
const grassMat = (v: "a" | "b" | "c") => {
  const key = "grass" + v;
  let m = mats.get(key);
  if (!m) {
    // sin mipmaps: al achicarse, el promedio de las hojas finitas daba un "manchón" sólido color pasto alrededor
    // de cada mata (la parte densa de abajo pasaba el alphaTest como un bloque)
    const map = tex(`grasstuft_${v}.png`, true);
    map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
    const s = new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1, metalness: 0 });
    s.color.setRGB(1.45, 1.8, 0.95);        // matas escaneadas algo oliva -> el verde del piso (grassHD real)
    s.envMapIntensity = 1.0;
    s.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\n normal *= faceDirection;\n#endif");
    };
    s.customProgramCacheKey = () => "leafcard";
    s.userData.depth = new THREE.MeshDepthMaterial({ map, alphaTest: 0.4, depthPacking: THREE.RGBADepthPacking });
    m = s; mats.set(key, m);
  }
  return m;
};

/** una mata: base en (x, z), ancho w (alto = w * 0.625, la proporción de la textura), tres cuadrados a 60° (con dos
 *  se veían "V" repetidas en el piso) */
const tuftAt = (b: Batch, mat: THREE.Material, x: number, y: number, z: number, w: number, yaw: number) => {
  const h = w * 0.625;
  for (const a of [yaw, yaw + Math.PI / 3, yaw + (2 * Math.PI) / 3]) {
    const dx = Math.cos(a) * w / 2, dz = Math.sin(a) * w / 2;
    const P = [V(x - dx, y - 0.05, z - dz), V(x + dx, y - 0.05, z + dz), V(x + dx, y + h, z + dz), V(x - dx, y + h, z - dz)];
    const UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const pos: number[] = [], nor: number[] = [], uv: number[] = [];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(P[i].x, P[i].y, P[i].z); nor.push(0, 1, 0); uv.push(UV[i][0], UV[i][1]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    b.add(g, mat);
  }
};

/** pasto alrededor de (cx, cz): denso hasta r0, ralea hasta r1 (afuera queda el piso plano, que de lejos ya se ve
 *  bien). skip(x, z) = true donde no va pasto (caminos, edificios). */
export const realGrass = (b: Batch, cx: number, cz: number, r0: number, r1: number, seed: number, skip: (x: number, z: number) => boolean = () => false) => {
  const r = rng(seed);
  const mA = grassMat("a"), mB = grassMat("b"), mC = grassMat("c");
  const step = 0.4;
  for (let x = cx - r1; x < cx + r1; x += step) for (let z = cz - r1; z < cz + r1; z += step) {
    const px = x + (r() - 0.5) * step * 1.2, pz = z + (r() - 0.5) * step * 1.2;
    const d = Math.hypot(px - cx, pz - cz);
    const keep = d < r0 ? 1 : d < r1 ? 1 * (1 - (d - r0) / (r1 - r0)) : 0;
    const roll = r(), w = 0.28 + r() * 0.36, yaw = r() * 3.14, pick = r();
    if (roll > keep || skip(px, pz)) continue;
    tuftAt(b, pick < 0.55 ? mA : pick < 0.88 ? mB : mC, px, 0, pz, w * (d > r0 ? 1.25 : 1), yaw);
  }
};

// ---------------- matas secas del desierto (StickRider 12/12, mejora diaria) ----------------
// Las mismas matas dibujadas hoja por hoja del pasto 3D, teñidas de paja seca (b) y de verde-gris tipo jarilla (a).
const scrubMat = (v: "a" | "b") => {
  const key = "scrub" + v;
  let m = mats.get(key);
  if (!m) {
    const map = tex(`grasstuft_${v}.png`, true);
    map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
    const s = new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1, metalness: 0 });
    s.envMapIntensity = 1.0;
    // la foto es verde: se pasa a gris (luminancia) y se tiñe de paja (b) o de verde-gris apagado (a)
    const tint = v === "b" ? "vec3(0.9, 0.66, 0.38) * 1.9" : "vec3(0.5, 0.52, 0.36) * 1.8";
    s.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
        diffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))) * ${tint};`).replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\n normal *= faceDirection;\n#endif");
    };
    s.customProgramCacheKey = () => "scrub" + v;
    m = s; mats.set(key, m);
  }
  return m;
};
/** n matas secas sueltas en la zona [x0,x1]×[z0,z1]; skip(x, z) = true donde no van */
export const realScrub = (b: Batch, x0: number, x1: number, z0: number, z1: number, n: number, seed: number, skip: (x: number, z: number) => boolean = () => false) => {
  const r = rng(seed), mA = scrubMat("a"), mB = scrubMat("b");
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0), w = 0.35 + r() * 0.6, yaw = r() * 3.14, pick = r();
    if (skip(x, z)) continue;
    const m = pick < 0.6 ? mB : mA;
    tuftAt(b, m, x, 0, z, w, yaw);
    if (r() < 0.5) tuftAt(b, m, x + (r() - 0.5) * w * 0.6, 0, z + (r() - 0.5) * w * 0.6, w * 0.75, yaw + 1);   // mata más tupida
  }
};
