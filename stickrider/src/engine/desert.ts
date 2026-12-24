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
import { pbr } from "./real";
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

/** 24/12 (mejora diaria): roca de verdad. Antes era la foto de roca a 2,5 m sobre un icosaedro liso y aplastado:
 *  "bollos" con dibujo de empedrado. Ahora el color lo pinta el shader: arenisca/caliza con estratos horizontales
 *  ondulados (vetas claras y oscuras), tonos que cambian por zonas, polvo de arena en las caras que miran arriba,
 *  base y grietas más oscuras, barniz del desierto que chorrea por los costados; la foto de roca solo da el grano
 *  (a dos escalas, poco contraste). La normal se inclina con los estratos (surcos) y un ruido crestado (fisuras). */
const boulderMat = (sand: boolean) => {
  const key = sand ? "boulderSand" : "boulderRed";
  let m = mats.get(key);
  if (!m) {
    const s = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.93, metalness: 0 });
    s.envMapIntensity = 0.7;
    const tex = pbr("rock").diff;
    s.onBeforeCompile = (sh) => {
      sh.uniforms.uBdT = { value: tex };
      sh.vertexShader = "varying vec3 vBdW; varying vec3 vBdN; varying vec3 vBdO;\n" + sh.vertexShader.replace("#include <project_vertex>",
        "#include <project_vertex>\n vBdW = (modelMatrix * vec4(transformed, 1.0)).xyz; vBdN = normalize(mat3(modelMatrix) * objectNormal); vBdO = vec3(uv, 0.0);");
      sh.fragmentShader = `uniform sampler2D uBdT; varying vec3 vBdW; varying vec3 vBdN; varying vec3 vBdO;
        float bdH(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float bdN(vec3 p) { vec3 i = floor(p), f = fract(p); vec3 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(bdH(i), bdH(i + vec3(1,0,0)), u.x), mix(bdH(i + vec3(0,1,0)), bdH(i + vec3(1,1,0)), u.x), u.y),
                     mix(mix(bdH(i + vec3(0,0,1)), bdH(i + vec3(1,0,1)), u.x), mix(bdH(i + vec3(0,1,1)), bdH(i + vec3(1,1,1)), u.x), u.y), u.z); }
        float bdF(vec3 p) { return 1.0 - abs(2.0 * bdN(p) - 1.0); }
        vec3 bdTri(vec3 bw, float s) { return texture2D(uBdT, vBdW.zy * s).rgb * bw.x + texture2D(uBdT, vBdW.xz * s).rgb * bw.y + texture2D(uBdT, vBdW.xy * s).rgb * bw.z; }
        float bdY() { return vBdW.y - vBdO.y; }   // altura sobre el piso (uv.y = y del piso)
        ` + sh.fragmentShader.replace(
        "#include <map_fragment>",
        `vec3 hn = normalize(vBdN); vec3 bw = pow(abs(hn), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
         vec3 P = vBdW; float h = bdY(), sz = max(vBdO.x, 0.15);
         float l1 = dot(bdTri(bw, 1.0 / 0.9), vec3(0.299, 0.587, 0.114)), l2 = dot(bdTri(bw, 1.0 / 3.1), vec3(0.299, 0.587, 0.114));
         float grain = clamp(1.0 + ((0.55 * l1 + 0.45 * l2) / 0.2 - 1.0) * 0.5, 0.65, 1.35);
         float n1 = bdN(P * 0.6 / sz + 3.1) * 0.6 + bdN(P * 1.9 / sz + 8.7) * 0.4;
         float n2 = bdN(P * 4.0 / sz + 1.7) * 0.6 + bdN(P * 11.0 / sz + 4.2) * 0.4;
         // estratos: bandas horizontales que se cortan y ondulan, de grosor distinto
         float sy = h / sz * 7.0 + (n1 - 0.5) * 2.2 + bdN(P * vec3(0.8, 0.0, 0.8) / sz) * 1.5;
         float layer = bdH(vec3(floor(sy), 3.7, 1.1));
         float edge = smoothstep(0.0, 0.08, fract(sy)) * smoothstep(1.0, 0.9, fract(sy));
         ${sand
           ? `vec3 col = mix(${lin("#c4955f")}, ${lin("#d9b07c")}, layer);          // caliza / arenisca clara (Egipto)
         col = mix(col, ${lin("#a97a50")}, smoothstep(0.5, 0.8, n1) * 0.45);`
           : `vec3 col = mix(${lin("#97593c")}, ${lin("#b87a52")}, layer);          // arenisca roja (Oeste)
         col = mix(col, ${lin("#7a432d")}, smoothstep(0.5, 0.8, n1) * 0.45);`}
         col *= mix(0.86, 1.0, edge) * mix(0.9, 1.08, n2);
         float side = 1.0 - smoothstep(0.35, 0.8, hn.y);
         // barniz del desierto: manchas oscuras que chorrean por los costados
         float drip = bdN(vec3(P.x * 2.5 / sz, h * 0.4 / sz, P.z * 2.5 / sz) + 5.0) * 0.7 + n2 * 0.3;
         col = mix(col, col * vec3(0.55, 0.5, 0.48), smoothstep(0.55, 0.85, drip) * side * 0.45);
         // líquenes / manchas claras de sal
         col = mix(col, ${sand ? lin("#e2d4b8") : lin("#d0a88a")}, smoothstep(0.72, 0.9, bdN(P * 6.0 / sz + 9.0)) * 0.35);
         // base y caras que miran abajo, más oscuras (sombra de contacto)
         col *= mix(0.6, 1.0, smoothstep(-0.6, 0.3, hn.y)) * mix(0.62, 1.0, smoothstep(0.0, 0.15 * sz, h));
         // polvo de arena en lo que mira arriba y arena pegada al pie
         float dust = smoothstep(0.6, 0.95, hn.y + (n2 - 0.5) * 0.6) * 0.55 + (1.0 - smoothstep(0.0, 0.1 * sz, h + (n2 - 0.5) * 0.06 * sz)) * 0.75;
         col = mix(col, ${sand ? lin("#d8b47e") : lin("#b88c62")}, clamp(dust, 0.0, 0.85));
         diffuseColor.rgb = col * grain * 1.12;`).replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
         { // superficie áspera: la normal se inclina con un ruido de 3 escalas (picado, grietas) y los escalones de los estratos
           vec3 P = vBdW; float sz = max(vBdO.x, 0.15);
           vec3 g = vec3(0.0); float e = 0.01 * sz;
           for (int o = 0; o < 3; o++) {
             float fq = (4.0 * pow(2.7, float(o))) / sz, am = 0.32 / pow(1.6, float(o));
             float hA = bdF(P * fq), hX = bdF((P + vec3(e, 0, 0)) * fq), hY = bdF((P + vec3(0, e, 0)) * fq), hZ = bdF((P + vec3(0, 0, e)) * fq);
             g += vec3(hX - hA, hY - hA, hZ - hA) / e / fq * am;
           }
           float sy = bdY() / sz * 7.0 + (bdN(P * 0.6 / sz + 3.1) * 0.6 + bdN(P * 1.9 / sz + 8.7) * 0.4 - 0.5) * 2.2 + bdN(P * vec3(0.8, 0.0, 0.8) / sz) * 1.5;
           g.y -= (1.0 - smoothstep(0.0, 0.12, fract(sy))) * 0.45 * smoothstep(0.35, 0.65, bdN(P * 1.3 / sz + 6.0));   // escalón de algunos estratos
           vec3 nw = normalize(vBdN);
           g -= nw * dot(g, nw);
           normal = normalize(normal + (viewMatrix * vec4(g * 0.9, 0.0)).xyz);
         }`);
    };
    s.customProgramCacheKey = () => "boulder_" + key;
    m = s; mats.set(key, m);
  }
  return m;
};

/** forma de roca: icosaedro recortado por 5-8 planos al azar (caras planas y aristas, como una piedra partida), con
 *  la cara de arriba casi plana (estrato), ondulaciones suaves y un poco de ruido fino; aplastada y medio enterrada.
 *  uv = (tamaño, y de la base) para el shader. */
const boulderGeo = (r: () => number, s: number, flat: number) => {
  const det = s > 1.2 ? 5 : s > 0.5 ? 4 : s > 0.2 ? 3 : 2;
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, det).deleteAttribute("normal").deleteAttribute("uv"));
  const p = g.attributes.position as THREE.BufferAttribute;
  const planes: [THREE.Vector3, number][] = [];
  const nP = 7 + Math.floor(r() * 5);
  for (let k = 0; k < nP; k++) {
    const a = r() * Math.PI * 2, el = (r() - 0.25) * 1.3;
    planes.push([new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), 0.5 + r() * 0.32]);
  }
  planes.push([new THREE.Vector3((r() - 0.5) * 0.35, 1, (r() - 0.5) * 0.35).normalize(), 0.42 + r() * 0.3]);   // arriba casi plano
  // ondulaciones: 7 ondas en direcciones al azar, de grandes a chicas (la piedra no queda redonda ni pareja)
  const waves: [THREE.Vector3, number, number, number][] = [];
  for (let k = 0; k < 7; k++) {
    const d = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), fr = 1.6 * Math.pow(1.75, k) * (0.8 + r() * 0.4);
    waves.push([d, fr, r() * 6.28, 0.16 / Math.pow(1.8, k)]);
  }
  const sx = 0.85 + r() * 0.4, sz2 = 0.7 + r() * 0.35;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), p.getY(i), p.getZ(i));
    let k = 1;
    for (const [d, fr, ph, am] of waves) k += am * Math.sin(v.dot(d) * fr + ph);
    v.multiplyScalar(k);
    for (const [n, d] of planes) { const t = v.dot(n); if (t > d) v.addScaledVector(n, -(t - d) * 0.9); }
    p.setXYZ(i, v.x * sx, v.y * flat, v.z * sz2);
  }
  g.computeVertexNormals();
  return g;
};

/** piedra del desierto: roca grande partida (boulderGeo + boulderMat), medio enterrada, con 2-5 lajas y piedritas
 *  sueltas alrededor. sand = caliza clara de Egipto; si no, arenisca roja del Oeste. Usa su propio azar (seed). */
export const desertRock = (b: Batch, x: number, z: number, s: number, seed: number, sand = false) => {
  const r = rng(Math.abs(Math.floor(seed * 4271)) % 200000 + 3);
  const mat = boulderMat(sand);
  const one = (cx: number, cz: number, cs: number, flat: number) => {
    const g = boulderGeo(r, cs, flat);
    const y0 = cs * flat * (0.4 + r() * 0.15);   // la mitad de abajo queda enterrada
    g.rotateY(r() * 6.28).rotateZ((r() - 0.5) * 0.2).scale(cs, cs, cs).translate(cx, y0, cz);
    const n = g.attributes.position.count, uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { uv[i * 2] = cs; uv[i * 2 + 1] = 0; }   // y del piso
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    b.add(g, mat);
  };
  one(x, z, s, sand ? 0.72 : 0.6);
  const nb = 2 + Math.floor(r() * 4);
  for (let k = 0; k < nb; k++) {   // lajas y piedritas que se desprendieron
    const a = r() * Math.PI * 2, d = s * (0.95 + r() * 0.9), cs = s * (0.12 + r() * 0.22);
    one(x + Math.cos(a) * d, z + Math.sin(a) * d, cs, 0.45 + r() * 0.3);
  }
};

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
