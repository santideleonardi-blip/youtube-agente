// StickRider 17/12 (mejora diaria) — palmeras datileras de verdad (set desert, look real).
// Antes: un cilindro marrón liso con 6 conos verdes de 4 caras ("tiras de papel" verdes).
// Ahora (`realPalm`):
//  - tronco algo inclinado y curvo, más ancho en la base, con la corteza de bases de hojas viejas en rombo
//    (public/pbr/veg/palmbark.jpg + normales, tools/make_palm.py) y un "cuello" de bases secas bajo la copa.
//  - copa de ~26 hojas largas (4-5 m) que se arquean por su peso: las de arriba suben, las del medio se abren y las
//    de abajo caen. Cada hoja es una cinta curva plegada en V (los foliolos suben a los dos lados del raquis) con
//    la textura de foliolos recortada (palmfrond.png), gris-verdosa como la datilera; las sombras respetan el recorte.
//  - 3-5 hojas secas colgando bajo la copa (palmfrond_dry.png) y 2-3 racimos de dátiles naranjas.
// Liviano: ~1.500 triángulos por palmera.
import * as THREE from "three";
import { staticFile, delayRender, continueRender } from "remotion";
import { Batch, V } from "./build";
import { rng } from "./paint";

const loader = new THREE.TextureLoader();
const texs = new Map<string, THREE.Texture>();
const tex = (file: string, srgb: boolean) => {
  let t = texs.get(file);
  if (!t) {
    const h = delayRender("palm " + file, { timeoutInMilliseconds: 170000 });
    t = loader.load(staticFile("pbr/veg/" + file), () => continueRender(h), undefined, () => continueRender(h));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    texs.set(file, t);
  }
  return t;
};
const mats = new Map<string, THREE.Material>();
const frondMat = (dry: boolean, tint: string) => {
  const key = (dry ? "dry" : "green") + tint;
  let m = mats.get(key);
  if (!m) {
    const map = tex(dry ? "palmfrond_dry.png" : "palmfrond.png", true);
    const s = new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, metalness: 0 });
    const tc = new THREE.Color(tint); s.color.setRGB(tc.r, tc.g, tc.b, THREE.SRGBColorSpace);
    s.envMapIntensity = 0.7;   // con 1,1 el cielo las lavaba a gris claro
    // las dos caras con la misma normal (si no, la cara de abajo de la mitad de las hojas queda negra)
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
    m = new THREE.MeshStandardMaterial({ map: tex("palmbark.jpg", true), normalMap: tex("palmbark_nor.jpg", false), color: "#f2e4cc", roughness: 0.95, metalness: 0 });
    (m as THREE.MeshStandardMaterial).normalScale.set(1.3, 1.3);
    mats.set("bark", m);
  }
  return m;
};
const plainMat = (key: string, color: string, rough = 0.9) => {
  let m = mats.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }); mats.set(key, m); }
  return m;
};

/** una hoja: nace en `a`, sale con dirección horizontal `hd` y elevación `el` (rad), largo L, cae `droop` */
const frond = (b: Batch, mat: THREE.Material, a: THREE.Vector3, hd: THREE.Vector3, el: number, L: number, droop: number, fold: number, twist: number) => {
  const N = 10, W = L * 0.25;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    pts.push(a.clone().addScaledVector(hd, L * t * Math.cos(el)).add(V(0, L * (t * Math.sin(el) - droop * t * t), 0)));
  }
  const pos: number[] = [], uv: number[] = [], nor: number[] = [];
  const rows: THREE.Vector3[][] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const tg = pts[Math.min(N, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
    let side = new THREE.Vector3().crossVectors(tg, V(0, 1, 0));
    if (side.lengthSq() < 1e-4) side = new THREE.Vector3().crossVectors(tg, V(1, 0, 0));
    side.normalize().applyAxisAngle(tg, twist * t);
    const up = new THREE.Vector3().crossVectors(side, tg).normalize();
    const w = W * 0.5 * (t < 0.12 ? 0.25 + t * 4 : 1) * (1 - 0.25 * t);
    const f = fold * (1 - 0.4 * t);
    const c = pts[i];
    const l = c.clone().addScaledVector(side, -w * Math.cos(f)).addScaledVector(up, w * Math.sin(f));
    const r = c.clone().addScaledVector(side, w * Math.cos(f)).addScaledVector(up, w * Math.sin(f));
    rows.push([l, c, r, up]);
  }
  const push = (p: THREE.Vector3, n: THREE.Vector3, u: number, v: number) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(u, v); };
  for (let i = 0; i < N; i++) {
    const A = rows[i], B = rows[i + 1], u0 = i / N, u1 = (i + 1) / N;
    // mitad izquierda y derecha (cada una con la normal de su lado del pliegue)
    for (const [k0, k1, v0, v1] of [[0, 1, 0, 0.5], [1, 2, 0.5, 1]] as [number, number, number, number][]) {
      const n = new THREE.Vector3().crossVectors(B[k0].clone().sub(A[k0]), A[k1].clone().sub(A[k0])).normalize();
      if (n.dot(A[3]) < 0) n.negate();
      n.lerp(A[3], 0.5).normalize();   // un poco hacia el "arriba" de la hoja: luz más pareja
      push(A[k0], n, u0, v0); push(B[k0], n, u1, v0); push(B[k1], n, u1, v1);
      push(A[k0], n, u0, v0); push(B[k1], n, u1, v1); push(A[k1], n, u0, v1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  b.add(g, mat);
};

/** palmera datilera: base en (x, z), alto del tronco h */
export const realPalm = (b: Batch, x: number, z: number, h: number, seed: number) => {
  const r = rng(Math.abs(Math.floor(seed * 4513)) % 200000 + 11);
  const tint = ["#d6e2c4", "#cfdcc0", "#dcdcc2"][Math.floor(r() * 3)];
  const green = frondMat(false, tint), dry = frondMat(true, "#ffffff");
  // tronco: algo inclinado y curvo, más ancho abajo
  const lean = 0.05 + r() * 0.1, la = r() * 6.28, bend = (r() - 0.5) * 0.08;
  const axis = (t: number) => V(x + Math.cos(la) * h * (lean * t + bend * t * t), h * t, z + Math.sin(la) * h * (lean * t + bend * t * t));
  const rad = (t: number) => 0.19 + 0.13 * Math.pow(1 - Math.min(1, t * 6), 2) - 0.03 * t;
  const NS = 12, NR = 14;
  {
    const pos: number[] = [], nor: number[] = [], uv: number[] = [];
    const ring = (i: number) => {
      const t = i / NR, c = axis(t), R = rad(t);
      return Array.from({ length: NS + 1 }, (_, k) => {
        const a = (k / NS) * Math.PI * 2;
        const n = V(Math.cos(a), 0, Math.sin(a));
        return { p: c.clone().addScaledVector(n, R), n, u: (k / NS) * 2, v: (h * t) / 1.1 };
      });
    };
    const rings = Array.from({ length: NR + 1 }, (_, i) => ring(i));
    for (let i = 0; i < NR; i++) for (let k = 0; k < NS; k++) {
      const q = [rings[i][k], rings[i][k + 1], rings[i + 1][k + 1], rings[i + 1][k]];
      for (const j of [0, 2, 1, 0, 3, 2]) { pos.push(q[j].p.x, q[j].p.y, q[j].p.z); nor.push(q[j].n.x, q[j].n.y, q[j].n.z); uv.push(q[j].u, q[j].v); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    b.add(g, barkMat());
  }
  const top = axis(1);
  // cuello: bases de hojas viejas que asoman bajo la copa
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * 6.28 + r() * 0.3, y = -0.3 - r() * 0.5;
    const hd = V(Math.cos(a), 0, Math.sin(a));
    const g = new THREE.ConeGeometry(0.09, 0.34, 5).translate(0, 0.17, 0)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), hd.clone().multiplyScalar(1.0).add(V(0, 0.55, 0)).normalize()))
      .translate(top.x + hd.x * 0.16, top.y + y, top.z + hd.z * 0.16);
    b.add(g, plainMat("palmBoot", "#8a7254"));
  }
  // hojas secas colgando
  const nd = 3 + Math.floor(r() * 3);
  for (let k = 0; k < nd; k++) {
    const a = r() * 6.28, hd = V(Math.cos(a), 0, Math.sin(a));
    frond(b, dry, top.clone().add(V(hd.x * 0.15, -0.35, hd.z * 0.15)), hd, -1.05 - r() * 0.3, 3.2 + r() * 0.8, 0.15, 0.25, (r() - 0.5) * 1.2);
  }
  // copa: 3 pisos de hojas verdes
  const tiers: [number, number, number, number][] = [   // [cuántas, elevación, caída, largo]
    [9, -0.05, 0.62, 4.6], [10, 0.45, 0.62, 4.8], [7, 1.0, 0.5, 4.0],
  ];
  let off = r() * 6.28;
  for (const [n, el, dr, L] of tiers) {
    off += 0.35;
    for (let k = 0; k < n; k++) {
      const a = off + (k / n) * 6.28 + (r() - 0.5) * 0.35, hd = V(Math.cos(a), 0, Math.sin(a));
      const e = el + (r() - 0.5) * 0.25, LL = L * (0.85 + r() * 0.25) * (h / 7.5 * 0.35 + 0.65);
      frond(b, green, top.clone().add(V(hd.x * 0.12, 0.05 + r() * 0.15, hd.z * 0.12)), hd, e, LL, dr * (0.85 + r() * 0.3), 0.55 + r() * 0.2, (r() - 0.5) * 0.9);
    }
  }
  // brote central: 2-3 hojas nuevas casi verticales
  for (let k = 0; k < 3; k++) {
    const a = r() * 6.28, hd = V(Math.cos(a), 0, Math.sin(a));
    frond(b, green, top.clone().add(V(0, 0.2, 0)), hd, 1.35, 2.2 + r() * 0.6, 0.12, 0.7, 0);
  }
  // racimos de dátiles
  const nc = 2;
  for (let k = 0; k < nc; k++) {
    const a = r() * 6.28, hd = V(Math.cos(a), 0, Math.sin(a));
    const c = top.clone().add(V(hd.x * 0.32, -0.45 - r() * 0.15, hd.z * 0.32));
    b.add(new THREE.CylinderGeometry(0.012, 0.016, 0.35, 4).translate(0, 0.17, 0)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(-hd.x, 1.2, -hd.z).normalize())).translate(c.x, c.y, c.z), plainMat("palmStalk", "#b08a40"));
    const cl = new THREE.IcosahedronGeometry(0.11, 1).scale(1, 1.7, 1);
    const p = cl.attributes.position;
    for (let i = 0; i < p.count; i++) { const s = 0.85 + Math.sin(p.getX(i) * 40 + p.getY(i) * 31 + k) * 0.2; p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); }
    cl.computeVertexNormals();
    b.add(cl.translate(c.x, c.y - 0.12, c.z), plainMat(k % 2 ? "palmDates" : "palmDates2", k % 2 ? "#b8823a" : "#9a5a2a", 0.7));
  }
};
