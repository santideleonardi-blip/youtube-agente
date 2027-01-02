// StickRider 02/01/2027 (mejora diaria) — nieve de verdad (set snow, look real).
// Antes: el piso del set nieve era la foto "snow_02" repetida cada ~4 m sobre un plano chato; la foto trae unas
// grietas negras finas que, repetidas, parecían garabatos de lápiz por todo el piso (y al atardecer, un piso
// violeta liso rayado). Ahora:
//  - terreno (`snowTerrain`): el piso es una malla con lomadas suaves de nieve acumulada (ventisqueros alargados a
//    favor del viento, de 0,5 a 4 m), plano donde actúan los personajes, la cabaña y el cerco; los abetos se apoyan
//    en las lomadas (`snowY`, lo usa `hillY`).
//  - material (`snowMat`): blanco con manchas muy suaves (nieve vieja apenas gris-azulada, nieve nueva más blanca),
//    "sastrugi" (surcos del viento de ~1,5 m y ondulitas finas) que tuercen la normal y se apagan de lejos, grano
//    de la foto real sin sus grietas negras, y destellos: cristales de hielo sueltos con la normal al azar y brillo
//    especular fino, que chispean con el sol (y con la luna) cuando la cámara se mueve.
import * as THREE from "three";
import { Batch } from "./build";
import { pbr } from "./real";

const lin = (h: string) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
const SW = new THREE.Vector2(0.82, -0.57).normalize();   // viento (hacia donde sopla) en el plano xz

// ---------- ruido ----------
const h2 = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x: number, y: number) => {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
};
const fbm = (x: number, y: number, o = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vn(x * f, y * f); a *= 0.5; f *= 2.03; } return s; };

/** zona plana (local al set): donde actúan los personajes, la multitud, la cabaña (-14, -18) y el cerco (x = 7) */
const FLAT = { x0: -26, x1: 16, z0: -42, z1: 18 };
const SET = { ox: 0, oz: 0, on: false };
/** alto de la nieve acumulada en (x, z) del mundo; 0 fuera del set nieve */
export const snowY = (x: number, z: number) => {
  if (!SET.on) return 0;
  const lx = x - SET.ox, lz = z - SET.oz;
  if (Math.abs(lx) > 420 || Math.abs(lz) > 420) return 0;
  const dx = Math.max(FLAT.x0 - lx, 0, lx - FLAT.x1), dz = Math.max(FLAT.z0 - lz, 0, lz - FLAT.z1);
  const d = Math.hypot(dx, dz);
  if (d <= 0) return 0;
  const ramp = Math.min(1, d / 30), k = ramp * ramp * (3 - 2 * ramp);
  // coordenadas a favor / a través del viento: ventisqueros alargados
  const u = lx * SW.x + lz * SW.y, v = -lx * SW.y + lz * SW.x;
  const drift = fbm(u / 38 + 3.1, v / 14 + 7.7, 4);               // lomadas alargadas
  const swell = fbm(lx / 90 + 11.0, lz / 90 - 4.0, 3);            // ondulación grande
  const amp = Math.min(1, 0.35 + d / 120);                        // más altas de lejos
  return k * amp * (Math.max(0, drift - 0.3) * 5.5 + swell * 2.2) + k * 0.05;
};

let snowM: THREE.Material | null = null;
export const snowMat = () => {
  if (snowM) return snowM;
  const s = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.97, metalness: 0 });
  s.envMapIntensity = 0.55;
  const tex = pbr("snow").diff;
  s.onBeforeCompile = (sh) => {
    sh.uniforms.uSnT = { value: tex };
    sh.vertexShader = "varying vec3 vSnW; varying vec3 vSnN;\n" + sh.vertexShader.replace("#include <project_vertex>",
      "#include <project_vertex>\n vSnW = (modelMatrix * vec4(transformed, 1.0)).xyz; vSnN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = `uniform sampler2D uSnT; varying vec3 vSnW; varying vec3 vSnN;
      float snH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float snN(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(snH(i), snH(i + vec2(1.0, 0.0)), u.x), mix(snH(i + vec2(0.0, 1.0)), snH(i + vec2(1.0, 1.0)), u.x), u.y); }
      vec2 snG; float snGlint;
      ` + sh.fragmentShader.replace(
      "#include <map_fragment>",
      `vec2 q = vSnW.xz;
       // manchas muy suaves: nieve vieja/compacta apenas gris-azulada, nieve nueva más blanca y algo cálida
       float n1 = snN(q * 0.02) * 0.6 + snN(q * 0.07 + 7.3) * 0.3 + snN(q * 0.21 + 3.1) * 0.1;
       float n2 = snN(q * 0.045 + 19.7) * 0.7 + snN(q * 0.15 + 5.5) * 0.3;
       vec3 col = mix(${lin("#aab2be")}, ${lin("#c0c4ca")}, smoothstep(0.3, 0.62, n1));
       col = mix(col, ${lin("#c8c5be")}, smoothstep(0.58, 0.8, n2) * 0.6);
       // grano de la foto real, sin sus grietas negras (se recorta todo lo oscuro)
       float l1 = dot(texture2D(uSnT, q * 0.31).rgb, vec3(0.299, 0.587, 0.114));
       float l2 = dot(texture2D(uSnT, q * 0.067 + 0.41).rgb, vec3(0.299, 0.587, 0.114));
       col *= clamp(1.0 + ((0.5 * l1 + 0.5 * l2) / 0.387 - 1.0) * 0.5, 0.965, 1.05);
       // sastrugi: surcos del viento (~1,6 m), cortados y ondulados, y ondulitas finas (~0,35 m); se apagan de lejos
       vec2 W = vec2(${SW.x.toFixed(4)}, ${SW.y.toFixed(4)}), Wp = vec2(-W.y, W.x);
       float ph = dot(q, W) * 3.9 + snN(q * 0.13) * 11.0 + snN(q * 0.5 + 2.0) * 3.0 + sin(dot(q, Wp) * 0.35) * 1.5;
       float ph2 = dot(q, W) * 18.0 + snN(q * 0.6 + 4.0) * 9.0;
       float fade = 1.0 - smoothstep(0.5, 1.4, fwidth(ph)), fade2 = 1.0 - smoothstep(0.5, 1.4, fwidth(ph2));
       float patchy = smoothstep(0.45, 0.75, snN(q * 0.06 + 11.0)) * smoothstep(0.2, 0.6, snN(q * 0.31 + 5.0));    // zonas barridas por el viento y zonas lisas
       float a1 = 0.13 * fade * patchy, a2 = 0.035 * fade2 * (0.2 + 0.8 * patchy);
       float ridge = sin(ph);
       snG = W * ((cos(ph) + 0.45 * sin(2.0 * ph)) * a1 + cos(ph2) * a2);
       col *= 1.0 - 0.025 * (1.0 - ridge) * fade * patchy;
       // pisadas del viento: bultitos blandos de ~1-2 m (relieve suave, sin rayas)
       { float e = 0.35, b0 = snN(q * 0.55 + 1.3) + 0.5 * snN(q * 1.4 + 9.1);
         float bx = snN((q + vec2(e, 0.0)) * 0.55 + 1.3) + 0.5 * snN((q + vec2(e, 0.0)) * 1.4 + 9.1);
         float bz = snN((q + vec2(0.0, e)) * 0.55 + 1.3) + 0.5 * snN((q + vec2(0.0, e)) * 1.4 + 9.1);
         float bf = 1.0 - smoothstep(0.4, 1.2, fwidth(q.x * 1.4));
         snG += vec2(bx - b0, bz - b0) / e * 0.11 * bf; }             // valle del surco, apenas más gris
       // destellos: cristales sueltos (celdas de ~3 cm) con la normal al azar; se apagan de lejos
       vec2 cc = floor(q * 33.0);
       float hz = snH(cc + 0.37), gfade = 1.0 - smoothstep(0.35, 0.9, fwidth(q.x * 33.0));
       // titila según desde dónde mira la cámara (cada cristal brilla solo en algunos ángulos)
       vec3 vd = normalize(cameraPosition - vSnW);
       float tw = snH(cc + floor(vd.xz * 9.0) * 3.3);
       snGlint = step(0.981, hz) * step(0.55, tw) * gfade;
       diffuseColor.rgb = col;`)
      .replace("#include <opaque_fragment>", `outgoingLight *= 1.0 + snGlint * 1.6;
       #include <opaque_fragment>`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
       { vec3 gw = vec3(snG.x, 0.0, snG.y);
         normal = normalize(normal - (viewMatrix * vec4(gw, 0.0)).xyz); }`);
  };
  s.customProgramCacheKey = () => "snowfield_v6";
  snowM = s;
  return s;
};

/** el piso del set nieve: malla de ±400 m, con celdas chicas cerca de la acción y grandes de lejos */
export const snowTerrain = (b: Batch, ox: number, oz: number) => {
  SET.ox = ox; SET.oz = oz; SET.on = true;
  const N = 150, R = 400;
  // coordenada de la grilla -> metros: celdas de ~0,9 m en el centro, ~12 m en el borde
  const axis = (i: number) => { const t = (i / N) * 2 - 1; return Math.sign(t) * R * Math.pow(Math.abs(t), 1.7); };
  const xs: number[] = [], zs: number[] = [];
  for (let i = 0; i <= N; i++) { xs.push(axis(i)); zs.push(axis(i) - 30); }   // corrida hacia el fondo (se ve más lejos)
  const pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = ox + xs[i], z = oz + zs[j];
    pos.push(x, snowY(x, z) - 0.004, z);
  }
  const id = (i: number, j: number) => j * (N + 1) + i;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) idx.push(id(i, j), id(i, j + 1), id(i + 1, j), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  let up = 0; const n = g.attributes.normal; for (let k = 0; k < n.count; k += 97) up += n.getY(k);
  if (up < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  b.add(g, snowMat());
};
