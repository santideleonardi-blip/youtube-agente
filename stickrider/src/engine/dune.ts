// StickRider 17/12 (mejora diaria) — dunas y arena de verdad (set desert, look real).
// Antes: las dunas eran medias esferas lisas aplastadas ("bollos" con el borde duro contra el piso) y el piso un
// plano de arena clara y pareja. Ahora:
//  - duna con forma de duna (`realDune`): lomo largo y suave del lado del viento, cresta filosa y sinuosa, cara de
//    avalancha empinada (~30°) del otro lado, cuernos que se estiran a favor del viento (como una barjana), y nace
//    del piso sin escalón. Todas miran al mismo viento, así la luz las parte en cara clara y cara en sombra.
//  - arena (`duneSandMat`, también el piso del set y la arena al pie de las pirámides): manchas grandes de color
//    (arena dorada, más clara, más rojiza), ondulitas del viento (ripples) que tuercen la normal y se apagan de lejos
//    (sin titileo) y en las caras empinadas (la avalancha las borra), grano de la foto de arena real.
// Todo es geometría liviana + un shader: no cambia el tiempo por cuadro.
import * as THREE from "three";
import { Batch } from "./build";
import { rng } from "./paint";
import { pbr } from "./real";

const lin = (h: string) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
/** dirección del viento (hacia donde sopla), en el plano xz: las dunas y las ondulitas la siguen */
export const WIND = new THREE.Vector2(0.94, 0.34).normalize();

let sandM: THREE.Material | null = null;
export const duneSandMat = () => {
  if (sandM) return sandM;
  const s = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.96, metalness: 0 });
  s.envMapIntensity = 0.8;
  const tex = pbr("sand").diff;
  s.onBeforeCompile = (sh) => {
    sh.uniforms.uSdT = { value: tex };
    sh.vertexShader = "varying vec3 vSdW; varying vec3 vSdN;\n" + sh.vertexShader.replace("#include <project_vertex>",
      "#include <project_vertex>\n vSdW = (modelMatrix * vec4(transformed, 1.0)).xyz; vSdN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = `uniform sampler2D uSdT; varying vec3 vSdW; varying vec3 vSdN;
      float sdH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float sdN(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(sdH(i), sdH(i + vec2(1.0, 0.0)), u.x), mix(sdH(i + vec2(0.0, 1.0)), sdH(i + vec2(1.0, 1.0)), u.x), u.y); }
      float sdRip;
      ` + sh.fragmentShader.replace(
      "#include <map_fragment>",
      `vec2 q = vSdW.xz;
       vec3 hn = normalize(vSdN);
       float n1 = sdN(q * 0.012) * 0.6 + sdN(q * 0.04 + 7.3) * 0.3 + sdN(q * 0.13 + 3.1) * 0.1;
       float n2 = sdN(q * 0.025 + 19.7) * 0.7 + sdN(q * 0.09 + 5.5) * 0.3;
       vec3 col = mix(${lin("#c99a62")}, ${lin("#dcb27a")}, smoothstep(0.3, 0.65, n1));
       col = mix(col, ${lin("#c08454")}, smoothstep(0.55, 0.8, n2) * 0.55);          // arena más rojiza
       col = mix(col, ${lin("#e8cc9c")}, smoothstep(0.62, 0.85, n1) * 0.5);          // arena suelta más clara
       // grano: la foto de arena a dos escalas, como relieve de luminancia
       float l1 = dot(texture2D(uSdT, q * 0.35).rgb, vec3(0.299, 0.587, 0.114));
       float l2 = dot(texture2D(uSdT, q * 0.07 + 0.31).rgb, vec3(0.299, 0.587, 0.114));
       col *= clamp(1.0 + ((0.5 * l1 + 0.5 * l2) / 0.251 - 1.0) * 0.55, 0.6, 1.4);
       // ondulitas del viento: crestas perpendiculares al viento, onduladas, de ~0,4 m; asimétricas (lomo suave)
       vec2 W = vec2(${WIND.x.toFixed(4)}, ${WIND.y.toFixed(4)});
       vec2 Wp = vec2(-W.y, W.x);
       float ph = dot(q, W) * 15.7 + sdN(q * vec2(0.35)) * 6.0 + sin(dot(q, Wp) * 0.9) * 1.2;
       float ph2 = dot(q, W) * 37.0 + sdN(q * 1.1 + 4.0) * 5.0;
       float fade = 1.0 - smoothstep(0.6, 1.6, fwidth(ph));
       float fade2 = 1.0 - smoothstep(0.6, 1.6, fwidth(ph2));
       float flat_ = smoothstep(0.86, 0.96, hn.y);                       // en la cara de avalancha no hay ondulitas
       float patchy = smoothstep(0.25, 0.6, sdN(q * 0.08 + 11.0));       // zonas con ondulitas marcadas y zonas lisas
       float amp = 0.55 * fade * flat_ * (0.45 + 0.55 * patchy), amp2 = 0.18 * fade2 * flat_;
       float s1 = sin(ph), c1 = cos(ph);
       sdRip = (c1 + 0.35 * sin(2.0 * ph)) * amp + cos(ph2) * amp2;      // pendiente a lo largo del viento
       col *= 1.0 + s1 * 0.06 * fade * flat_ * (0.45 + 0.55 * patchy);   // valles un poco más oscuros
       diffuseColor.rgb = col;`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
       { vec3 gw = vec3(${WIND.x.toFixed(4)}, 0.0, ${WIND.y.toFixed(4)}) * sdRip;
         normal = normalize(normal - (viewMatrix * vec4(gw, 0.0)).xyz); }`);
  };
  s.customProgramCacheKey = () => "dunesand_v1";
  sandM = s;
  return s;
};

/** una duna: centro (x, z), largo L (a favor del viento), ancho Wd (de cuerno a cuerno), alto h */
export const realDune = (b: Batch, x: number, z: number, L: number, Wd: number, h: number, seed: number) => {
  const r = rng(Math.abs(Math.floor(seed * 7919)) % 200000 + 3);
  const NU = 72, NV = 44;
  const lw = L * 0.62, ls = h / Math.tan((31 * Math.PI) / 180);    // lomo del lado del viento / cara de avalancha
  const horn = L * (0.28 + r() * 0.12), wig = [r() * 6.28, r() * 6.28], wa = 0.06 + r() * 0.05;
  const u0 = -lw - 2, u1 = ls + horn + 4;
  const v0 = -Wd / 2, v1 = Wd / 2;
  const hgt = (u: number, v: number) => {
    const s = v / (Wd / 2);                                       // -1..1 de cuerno a cuerno
    const crestH = h * Math.pow(Math.max(0, 1 - s * s), 0.9);
    const cu = horn * s * s + Math.sin(s * 3.1 + wig[0]) * L * wa + Math.sin(s * 7.3 + wig[1]) * L * wa * 0.3;   // cresta curva y sinuosa
    const d = u - cu;
    let y: number;
    if (d <= 0) { const t = Math.min(1, -d / lw); y = crestH * (1 - t * t * (3 - 2 * t)) * (1 - 0.12 * t); }   // lomo suave
    else y = Math.max(0, crestH - d * Math.tan((31 * Math.PI) / 180) * (0.4 + 0.6 * Math.min(1, crestH / h + 0.2)));
    y += Math.sin(u * 0.21 + v * 0.13 + wig[0]) * 0.15 * (crestH / h);
    // borde: que nazca del piso sin escalón
    const eu = Math.min(1, (u - u0) / 3, (u1 - u) / 3), ev = Math.min(1, (v - v0) / 3, (v1 - v) / 3);
    return y * Math.max(0, Math.min(eu, ev)) - 0.06;
  };
  const pos: number[] = [];
  const P = (i: number, j: number) => {
    const u = u0 + ((u1 - u0) * i) / NU, v = v0 + ((v1 - v0) * j) / NV;
    // u a favor del viento (WIND), v perpendicular
    const wx = x + u * WIND.x - v * WIND.y, wz = z + u * WIND.y + v * WIND.x;
    return [wx, hgt(u, v), wz];
  };
  const grid: number[][][] = [];
  for (let i = 0; i <= NU; i++) { const row: number[][] = []; for (let j = 0; j <= NV; j++) row.push(P(i, j)); grid.push(row); }
  const idx: number[] = [];
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) pos.push(...grid[i][j]);
  const id = (i: number, j: number) => i * (NV + 1) + j;
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    // orden para que la cara mire hacia arriba (u a favor del viento, v a la izquierda del viento)
    idx.push(id(i, j), id(i, j + 1), id(i + 1, j), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // si quedó al revés (normales hacia abajo), dar vuelta
  const n = g.attributes.normal;
  let up = 0; for (let k = 0; k < n.count; k++) up += n.getY(k);
  if (up < 0) {
    for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
    g.setIndex(idx); g.computeVertexNormals();
  }
  b.add(g, duneSandMat());
};
