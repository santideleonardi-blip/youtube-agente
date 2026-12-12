// StickRider 12/12 (sesión con Santi) — fardos de pasto de verdad para el look "real" (sets road y field).
// Antes: medias esferas amarillas lisas (parecían de plástico). Ahora: fardos redondos acostados (1,5 m de diámetro,
// 1,2 m de ancho) con bordes redondeados y la panza un poco abultada; en las caras se ve el espiral del pasto
// enrollado, en el costado las fibras de paja, y el color va de paja clara a gris-marrón viejo (shader, sin texturas).
import * as THREE from "three";
import { Batch } from "./build";
import { rng } from "./paint";

let mat: THREE.Material | null = null;
const lin = (h: string) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
/** uv: costado -> (ángulo 0..1, ancho 0..1); caras -> (radio 0..1, ángulo 0..1) + 10 en v */
const baleMat = () => {
  if (mat) return mat;
  const s = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.95, metalness: 0 });
  s.envMapIntensity = 0.8;
  s.onBeforeCompile = (sh) => {
    sh.vertexShader = "varying vec2 vBaUv; varying vec3 vBaW;\n" + sh.vertexShader.replace("#include <project_vertex>",
      "#include <project_vertex>\n vBaUv = uv; vBaW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = `varying vec2 vBaUv; varying vec3 vBaW;
      float baH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float baN(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(baH(i), baH(i + vec2(1.0, 0.0)), u.x), mix(baH(i + vec2(0.0, 1.0)), baH(i + vec2(1.0, 1.0)), u.x), u.y); }
      ` + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      {
        float bale = baH(floor(vBaW.xz * 0.5));
        vec3 straw = mix(${lin("#b89650")}, ${lin("#d2b46e")}, bale);
        float f;
        if (vBaUv.y > 5.0) {                     // cara: espiral del enrollado, desprolija
          float rr = vBaUv.x, th = vBaUv.y - 10.0;
          vec2 pc = vec2(cos(th * 6.2832), sin(th * 6.2832)) * rr;   // punto en la cara (sin costura)
          float wob = baN(pc * 9.0) * 0.9 + baN(pc * 31.0) * 0.35;
          float sp = fract(rr * 13.0 + th + wob);
          f = smoothstep(0.0, 0.3, sp) * (1.0 - smoothstep(0.7, 1.0, sp));
          float fib = baN(pc * 140.0 + vec2(rr * 40.0)) * 0.6 + baN(pc * 420.0) * 0.4;
          f = mix(f, fib, 0.55);
          straw *= mix(0.68, 1.12, f) * mix(0.85, 1.1, baN(pc * 4.0));
          straw = mix(straw, ${lin("#7a6a48")}, smoothstep(0.85, 1.0, rr) * 0.25);
        } else {                                  // costado: fibras de paja en el sentido del enrollado
          f = baN(vec2(vBaUv.x * 420.0, vBaUv.y * 9.0)) * 0.6 + baN(vec2(vBaUv.x * 1300.0, vBaUv.y * 30.0)) * 0.4;
          straw *= mix(0.7, 1.08, f);
          float top = smoothstep(-0.2, 0.8, normalize(vNormal).y);
        }
        // envejecido: arriba gris por la lluvia, abajo más oscuro/húmedo
        straw = mix(straw, ${lin("#8f8466")}, baN(vBaW.xz * 1.3 + vBaW.y) * 0.35);
        straw *= mix(0.7, 1.0, smoothstep(0.0, 0.45, vBaW.y));
        diffuseColor.rgb = straw;
      }`);
  };
  s.customProgramCacheKey = () => "hayBale";
  mat = s;
  return s;
};

/** fardo redondo acostado en (x, z), eje del rollo con giro yaw */
export const realBale = (b: Batch, x: number, z: number, yaw: number, seed: number) => {
  const r = rng(Math.abs(Math.floor(seed * 6151)) % 200000 + 9);
  const R = 0.72 + r() * 0.06, W = 1.2, e = 0.12, NA = 40, NW = 10, NE = 5, NR = 12;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  // perfil del costado (en el eje del rollo, de -W/2 a W/2) con bordes redondeados
  const prof: [number, number][] = [];   // [x, radio]
  for (let k = 0; k <= NE; k++) { const a = (k / NE) * Math.PI / 2; prof.push([-W / 2 + e * (1 - Math.cos(a)), R - e + e * Math.sin(a)]); }
  for (let k = 1; k < NW; k++) { const t = k / NW; prof.push([-W / 2 + e + (W - 2 * e) * t, R + 0.03 * Math.sin(t * Math.PI)]); }
  for (let k = 0; k <= NE; k++) { const a = (k / NE) * Math.PI / 2; prof.push([W / 2 - e + e * Math.sin(a), R - e + e * Math.cos(a)]); }
  const P = prof.length;
  for (let i = 0; i < P; i++) for (let a = 0; a <= NA; a++) {
    const th = (a / NA) * Math.PI * 2, rr = prof[i][1] * (1 + 0.015 * Math.sin(th * 7 + seed));
    pos.push(prof[i][0], Math.cos(th) * rr, Math.sin(th) * rr); uv.push(a / NA, (prof[i][0] + W / 2) / W);
  }
  for (let i = 0; i < P - 1; i++) for (let a = 0; a < NA; a++) { const p = i * (NA + 1) + a, q = p + NA + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
  // caras (discos levemente abombados hacia afuera)
  for (const s of [-1, 1]) {
    const base = pos.length / 3, xs = s * (W / 2);
    for (let k = 0; k <= NR; k++) for (let a = 0; a <= NA; a++) {
      const t = k / NR, rr = (R - e) * t, th = (a / NA) * Math.PI * 2;
      const rw = rr * (1 + 0.015 * Math.sin(th * 7 + seed)); pos.push(xs + s * 0.025 * (1 - t * t), Math.cos(th) * rw, Math.sin(th) * rw); uv.push(t, 10 + a / NA);
    }
    for (let k = 0; k < NR; k++) for (let a = 0; a < NA; a++) {
      const p = base + k * (NA + 1) + a, q = p + NA + 1;
      if (s > 0) idx.push(p, q, p + 1, p + 1, q, q + 1); else idx.push(p, p + 1, q, p + 1, q + 1, q);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  g.rotateY(yaw); g.translate(x, R - 0.04, z);
  b.add(g, baleMat());
};
