// StickRider 16/12 (mejora diaria) — pirámides de verdad (set desert, look real).
// Antes: cada pirámide era un cono de 4 caras liso con la textura de arena repetida (se veía el "empapelado" de la
// textura y ninguna piedra). Ahora:
//  - escalones de verdad: hiladas de bloques de ~1,2 m (alto distinto en cada hilada), cada una con su contrahuella
//    vertical y su pisada horizontal, como las pirámides de Giza hoy (sin el revestimiento).
//  - desgaste: el borde de cada hilada se mete un poco bloque a bloque, hay "mordidas" grandes donde se cayeron
//    muchos bloques y las aristas están comidas.
//  - shader: bloques de caliza de tonos distintos (beige, ocre, gris), juntas oscuras entre bloques y hiladas,
//    arena acumulada en las pisadas, base más polvorienta, grano de piedra real (textura Poly Haven).
//  - la pirámide "de Kefrén" conserva arriba el revestimiento liso y más claro, con borde roto.
//  - arena amontonada contra la base y bloques caídos alrededor.
// Todo es geometría (pocos miles de caras por pirámide) + un shader: no cambia el tiempo por cuadro.
import * as THREE from "three";
import { Batch } from "./build";
import { rng } from "./paint";
import { pbr } from "./real";
import { duneSandMat } from "./dune";

const lin = (h: string) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
let stoneM: THREE.Material | null = null;

/** caliza de las pirámides. uv.x = metros a lo largo del perímetro de la hilada, uv.y = número de hilada + fracción
 *  de alto dentro de la contrahuella (pisadas: entero exacto); uv.y < -0.5 = revestimiento liso; < -5 bloque suelto. */
const stoneMat = () => {
  if (stoneM) return stoneM;
  const s = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.95, metalness: 0 });
  s.envMapIntensity = 0.7;
  const tex = pbr("rock").diff;
  s.onBeforeCompile = (sh) => {
    sh.uniforms.uPyT = { value: tex };
    sh.vertexShader = "varying vec3 vPyW; varying vec3 vPyN; varying vec2 vPyUv;\n" + sh.vertexShader.replace("#include <project_vertex>",
      "#include <project_vertex>\n vPyW = (modelMatrix * vec4(transformed, 1.0)).xyz; vPyN = normalize(mat3(modelMatrix) * objectNormal); vPyUv = uv;");
    sh.fragmentShader = `uniform sampler2D uPyT; varying vec3 vPyW; varying vec3 vPyN; varying vec2 vPyUv;
      float pyH(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }   // sin sin(): más barato
      float pyN(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(pyH(i), pyH(i + vec2(1.0, 0.0)), u.x), mix(pyH(i + vec2(0.0, 1.0)), pyH(i + vec2(1.0, 1.0)), u.x), u.y); }
      ` + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      {
        vec3 n = normalize(vPyN); vec3 bw = pow(abs(n), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
        float s1 = 0.55, s2 = 0.09;
        float t1 = dot(texture2D(uPyT, vPyW.zy * s1).rgb * bw.x + texture2D(uPyT, vPyW.xz * s1).rgb * bw.y + texture2D(uPyT, vPyW.xy * s1).rgb * bw.z, vec3(0.333));
        float t2 = dot(texture2D(uPyT, (abs(n.x) > abs(n.z) ? vPyW.zy : vPyW.xy) * s2).rgb, vec3(0.333));   // escala grande: una sola muestra
        float grain = clamp(1.0 + ((t1 * 0.6 + t2 * 0.4) / 0.2 - 1.0) * 0.35, 0.7, 1.3);
        float big = pyN(vPyW.xz * 0.02 + vPyW.y * 0.015) * 0.6 + pyN(vPyW.xz * 0.07 + 3.3) * 0.4;
        vec3 col;
        if (vPyUv.y < -5.0) {                         // bloque caído suelto
          col = mix(${lin("#b39570")}, ${lin("#cfb58a")}, pyH(floor(vPyW.xz * 0.5)));
        } else if (vPyUv.y < -0.5) {                  // revestimiento liso (Kefrén): más claro, manchado
          col = mix(${lin("#e6d6b6")}, ${lin("#d2bd98")}, big);
          col *= 0.93 + 0.07 * pyN(vPyW.xz * 0.4 + vPyW.y * 0.3);
          float streak = pyN(vec2((vPyW.x + vPyW.z) * 0.35, vPyW.y * 0.03));
          col *= mix(1.0, 0.86, smoothstep(0.55, 0.9, streak));
        } else {
          float course = floor(vPyUv.y + 0.0005), fy = vPyUv.y - course;
          float off = pyH(vec2(course, 7.0)) * 3.0, bl = 1.3 + pyH(vec2(course, 3.0)) * 0.9;
          float bx = (vPyUv.x + off) / bl, bid = floor(bx), fx = fract(bx);
          float h = pyH(vec2(bid, course));
          col = mix(${lin("#d9bf93")}, ${lin("#cbab7c")}, smoothstep(0.2, 0.8, h));
          col = mix(col, ${lin("#e2cda5")}, step(0.85, h) * 0.5);                 // algunos bloques más claros
          col = mix(col, ${lin("#b8ab95")}, step(0.94, pyH(vec2(bid + 5.1, course))) * 0.45);   // y algunos grises
          col = mix(col, col * vec3(1.04, 0.97, 0.88), big * 0.6);
          float tread = smoothstep(0.55, 0.85, n.y);
          // juntas: verticales entre bloques (en la contrahuella) y horizontales arriba/abajo de la hilada
          float wJ = fwidth(bx) * 1.2 + 0.015, wH = fwidth(vPyUv.y) * 1.2 + 0.025;
          float jv = 1.0 - smoothstep(0.0, wJ, min(fx, 1.0 - fx));
          float jh = 1.0 - smoothstep(0.0, wH, min(fy, 1.0 - fy));
          float fade = 1.0 - smoothstep(0.15, 0.45, fwidth(bx));                   // de lejos las juntas se apagan
          col *= 1.0 - max(jv * (1.0 - tread) * 0.5, jh * (1.0 - tread)) * 0.3 * fade;
          // bloque gastado: más oscuro en el borde de abajo, más claro arriba (sol y viento)
          col *= mix(0.86, 1.03, fy) * (1.0 - tread) + tread;
          // arena acumulada en las pisadas y en las hiladas de abajo
          float sandy = tread * (0.55 + 0.45 * pyN(vPyW.xz * 0.3));
          sandy = max(sandy, (1.0 - smoothstep(1.0, 9.0, vPyW.y + pyN(vPyW.xz * 0.15) * 4.0)) * 0.7);
          col = mix(col, ${lin("#dcc49a")}, sandy * 0.75);
          // chorreaduras oscuras de la lluvia de siglos
          float streak = pyN(vec2(vPyUv.x * 0.25, vPyW.y * 0.025)) * 0.7 + pyN(vec2(vPyUv.x * 0.9, vPyW.y * 0.06)) * 0.3;
          col *= mix(1.0, 0.84, smoothstep(0.6, 0.9, streak) * (1.0 - tread));
        }
        diffuseColor.rgb = col * grain;
      }`);
  };
  s.customProgramCacheKey = () => "pyramidstone";
  stoneM = s;
  return s;
};

type P = { pos: number[]; uv: number[] };
const quad = (g: P, a: number[], b: number[], c: number[], d: number[], ua: number[], ub: number[], uc: number[], ud: number[]) => {
  // a-b abajo, d-c arriba (en sentido antihorario visto desde afuera)
  g.pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  g.uv.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud);
};
const geoOf = (g: P) => {
  const x = new THREE.BufferGeometry();
  x.setAttribute("position", new THREE.Float32BufferAttribute(g.pos, 3));
  x.setAttribute("uv", new THREE.Float32BufferAttribute(g.uv, 2));
  x.computeVertexNormals();
  return x;
};

/** pirámide de base 2*half y alto H con centro en (cx, cz), apoyada en y = y0.
 *  cased = conserva el revestimiento liso arriba (desde casedFrom × H). */
export const realPyramid = (b: Batch, cx: number, cz: number, half: number, H: number, seed: number, cased = false, y0 = -0.5) => {
  const r = rng(Math.abs(Math.floor(seed * 6113)) % 200000 + 17);
  const n1 = r() * 100, n2 = r() * 100;
  const hash = (a: number, c: number) => { const v = Math.sin(a * 127.1 + c * 311.7 + n1) * 43758.5453; return v - Math.floor(v); };
  const vnoise = (x: number, y: number) => {   // ruido suave 2D
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy), bb = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
    return (a * (1 - ux) + bb * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy;
  };
  // hiladas: alto distinto cada una (más altas abajo), normalizado a H
  const hs: number[] = [];
  let sum = 0;
  const nc = Math.round(H / 1.15);
  for (let i = 0; i < nc; i++) { const h = (0.75 + r() * 0.5) * (1.25 - 0.45 * (i / nc)); hs.push(h); sum += h; }
  const ys = [0];
  for (let i = 0; i < nc; i++) ys.push(ys[i] + (hs[i] / sum) * H);
  const caseY = cased ? H * 0.72 : Infinity;
  const SEG = Math.max(10, Math.round(half / 2.2));   // segmentos por lado
  const step = half / nc;                              // lo que se mete cada hilada
  const top = cased ? nc : nc - 1;                     // sin punta (falta la piramidión): plataforma arriba
  // desgaste de la hilada i en la posición u (0..4 alrededor): mordidas grandes suaves + bloque a bloque + aristas
  const erode = (i: number, u: number) => {
    const per = u * SEG;                               // en segmentos
    const scar = Math.max(0, vnoise(per * 0.12, i * 0.09) - 0.45) * 1.8;   // mordidas grandes (0..1)
    const blk = hash(Math.floor(per), i) * 0.25;
    const fu = u - Math.floor(u), corner = Math.min(fu, 1 - fu) * SEG;     // segmentos hasta la arista
    const edge = Math.max(0, 1 - corner / 3.5) * (0.35 + 0.5 * vnoise(i * 0.4, Math.floor(u) + 3));
    return Math.min(1.8, scar * 1.4 + blk + edge * 1.5) * step;
  };
  // anillo de la hilada i: lista de puntos [x, z, metros a lo largo]
  let lastW: number[] = [];   // ancho de cada punto del anillo anterior: el de arriba nunca sobresale
  const ring = (i: number, w: number, keep = true) => {
    const pts: [number, number, number][] = [], ws: number[] = [];
    let along = 0, px = 0, pz = 0;
    for (let s = 0; s < 4; s++) for (let k = 0; k <= SEG; k++) {
      if (s > 0 && k === 0) continue;
      const u = s + k / SEG, e = erode(i, u % 4);
      let ww = Math.max(0.3, w - e);
      if (lastW.length) ww = Math.min(ww, lastW[ws.length] - 0.12);
      ws.push(ww);
      const t = -1 + (2 * k) / SEG;
      // lado s: 0 = +z (frente), 1 = +x, 2 = -z, 3 = -x (antihorario visto desde arriba)
      const lx = s === 0 ? t * ww : s === 1 ? ww : s === 2 ? -t * ww : -ww;
      const lz = s === 0 ? ww : s === 1 ? -t * ww : s === 2 ? -ww : t * ww;
      const x = cx + lx, z = cz + lz;
      if (pts.length) along += Math.hypot(x - px, z - pz);
      pts.push([x, z, along]); px = x; pz = z;
    }
    if (keep) lastW = ws;
    return pts;
  };
  const g: P = { pos: [], uv: [] };
  let prev: [number, number, number][] | null = null;
  for (let i = 0; i <= top && ys[i] < caseY; i++) {
    const w = half * (1 - ys[i] / H), ya = y0 + ys[i], yb = y0 + ys[i + 1];
    const cur = ring(i, w);
    // pisada de la hilada anterior: del borde de abajo (prev, a altura ya) hacia adentro (cur)
    if (prev) for (let k = 0; k < cur.length - 1; k++) {
      const a = prev[k], bq = prev[k + 1], c = cur[k + 1], d = cur[k];
      quad(g, [a[0], ya, a[1]], [bq[0], ya, bq[1]], [c[0], ya, c[1]], [d[0], ya, d[1]], [a[2], i], [bq[2], i], [c[2], i], [d[2], i]);
    }
    if (i === top) break;
    // contrahuella
    for (let k = 0; k < cur.length - 1; k++) {
      const a = cur[k], bq = cur[k + 1];
      quad(g, [a[0], ya, a[1]], [bq[0], ya, bq[1]], [bq[0], yb, bq[1]], [a[0], yb, a[1]], [a[2], i], [bq[2], i], [bq[2], i + 0.999], [a[2], i + 0.999]);
    }
    prev = cur;
  }
  if (!cased && prev) {   // plataforma de arriba (sin la punta)
    const yt = y0 + ys[top];
    const c = [cx, yt + 0.4, cz];
    for (let k = 0; k < prev.length - 1; k++) {
      const a = prev[k], bq = prev[k + 1];
      g.pos.push(a[0], yt, a[1], bq[0], yt, bq[1], ...c);
      g.uv.push(a[2], top, bq[2], top, a[2], top);
    }
  }
  if (cased && prev) {
    // revestimiento liso: de la última hilada (borde roto, a distinta altura en cada segmento) hasta la punta
    const iTop = ys.findIndex((y) => y >= caseY);
    const yc = y0 + ys[iTop], wTop = half * (1 - ys[iTop] / H);
    const apex = [cx, y0 + H, cz];
    // el borde de abajo del revestimiento: sobre la pisada, metido un poco, con dientes de 0-2 hiladas
    const base = ring(iTop, wTop, false).map(([x, z, al], k) => {
      const drop = Math.floor(hash(k * 0.37, 91) * 2.6) * (ys[iTop] - ys[iTop - 1]);
      const yy = yc + drop, f = 1 - (yy - y0) / H;
      const dx = x - cx, dz = z - cz, ww = Math.max(Math.abs(dx), Math.abs(dz)) || 1;
      const s = (half * f) / ww;
      return [cx + dx * s, yy, cz + dz * s, al] as number[];   // justo sobre el plano de cada cara
    });
    for (let k = 0; k < base.length - 1; k++) {
      const a = base[k], bq = base[k + 1];
      g.pos.push(a[0], a[1], a[2], bq[0], bq[1], bq[2], ...apex);
      g.uv.push(a[3], -1, bq[3], -1, (a[3] + bq[3]) / 2, -1);
      // el escalón que queda entre la pisada y el diente del revestimiento
      if (a[1] > yc + 0.01 || bq[1] > yc + 0.01) {
        quad(g, [a[0], yc, a[2]], [bq[0], yc, bq[2]], [bq[0], bq[1], bq[2]], [a[0], a[1], a[2]], [a[3], -1], [bq[3], -1], [bq[3], -1], [a[3], -1]);
      }
    }
    // pisada entre la última hilada y el revestimiento
    const cur = ring(iTop, wTop);
    for (let k = 0; k < cur.length - 1; k++) {
      const a = prev[k], bq = prev[k + 1], c = cur[k + 1], d = cur[k];
      quad(g, [a[0], yc, a[1]], [bq[0], yc, bq[1]], [c[0], yc, c[1]], [d[0], yc, d[1]], [a[2], iTop], [bq[2], iTop], [c[2], iTop], [d[2], iTop]);
    }
  }
  // las contrahuellas son verticales: con el sol de costado/atrás quedaban grises y oscuras. Se les inclina la normal
  // hacia la de la cara de la pirámide (la luz "promedio" de la ladera), como se ve de lejos una ladera escalonada.
  const geo = geoOf(g), nn = geo.attributes.normal as THREE.BufferAttribute;
  const sl = Math.hypot(H, half), so = H / sl, su = half / sl;
  for (let q = 0; q < nn.count; q++) {
    const nx = nn.getX(q), ny = nn.getY(q), nz = nn.getZ(q);
    if (Math.abs(ny) > 0.2) continue;
    const hx = nx, hz = nz, hl = Math.hypot(hx, hz) || 1;
    const tx = (hx / hl) * so, ty = su, tz = (hz / hl) * so;
    const mx = nx * 0.4 + tx * 0.6, my = ny * 0.4 + ty * 0.6, mz = nz * 0.4 + tz * 0.6, ml = Math.hypot(mx, my, mz);
    nn.setXYZ(q, mx / ml, my / ml, mz / ml);
  }
  b.add(geo, stoneMat());

  // arena amontonada contra la base: anillo que sube desde el piso hasta ~2-4 m sobre la pirámide
  const sand: P = { pos: [], uv: [] };
  const NS = 4 * SEG * 2;
  const pt = (u: number, out: number, hgt: number): number[] => {
    const s = Math.floor(u) % 4, t = -1 + 2 * (u - Math.floor(u)), w = half + out;
    const lx = s === 0 ? t * w : s === 1 ? w : s === 2 ? -t * w : -w;
    const lz = s === 0 ? w : s === 1 ? -t * w : s === 2 ? -w : t * w;
    return [cx + lx, y0 + hgt, cz + lz];
  };
  for (let k = 0; k < NS; k++) {
    const u0 = (k / NS) * 4, u1 = ((k + 1) / NS) * 4;
    const hA = 1.2 + vnoise(u0 * 3, 5) * 3.2, hB = 1.2 + vnoise(u1 * 3, 5) * 3.2;
    const oA = 6 + vnoise(u0 * 4, 9) * 10, oB = 6 + vnoise(u1 * 4, 9) * 10;
    const inA = -(hA / H) * half - 0.6, inB = -(hB / H) * half - 0.6;   // se mete en la pirámide a la altura del montón
    const rows: [number, number][] = [[inA, hA], [inA * 0.3 + oA * 0.05, hA * 0.9], [oA * 0.35, hA * 0.45], [oA, -0.15]];
    const rowsB: [number, number][] = [[inB, hB], [inB * 0.3 + oB * 0.05, hB * 0.9], [oB * 0.35, hB * 0.45], [oB, -0.15]];
    for (let j = 0; j < rows.length - 1; j++) {
      const a = pt(u0, rows[j + 1][0], rows[j + 1][1]), bq = pt(u1, rowsB[j + 1][0], rowsB[j + 1][1]);
      const c = pt(u1, rowsB[j][0], rowsB[j][1]), d = pt(u0, rows[j][0], rows[j][1]);
      quad(sand, a, bq, c, d, [0, 0], [1, 0], [1, 1], [0, 1]);
    }
  }
  b.add(geoOf(sand), duneSandMat());   // 17/12: la misma arena que el piso y las dunas (dune.ts)

  // bloques caídos alrededor de la base
  const rub: P = { pos: [], uv: [] };
  const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const bp = box.attributes.position as THREE.BufferAttribute;
  const nRub = Math.round(half * 0.5);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), T = new THREE.Vector3();
  for (let k = 0; k < nRub; k++) {
    const u = r() * 4, out = 2 + r() * 14, sz = 0.6 + r() * 1.1;
    const p = pt(u, out, 0);
    E.set((r() - 0.5) * 0.5, r() * Math.PI, (r() - 0.5) * 0.5); Q.setFromEuler(E);
    S.set(sz * (1 + r() * 0.6), sz * (0.6 + r() * 0.3), sz); T.set(p[0], y0 + sz * 0.15 + 0.3, p[2]);
    M.compose(T, Q, S);
    const v = new THREE.Vector3();
    for (let q = 0; q < bp.count; q++) {
      v.fromBufferAttribute(bp, q).applyMatrix4(M);
      rub.pos.push(v.x, v.y, v.z); rub.uv.push(0, -9);
    }
  }
  b.add(geoOf(rub), stoneMat());
};
