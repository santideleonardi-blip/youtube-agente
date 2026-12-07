// StickRider 03/12 — "look real": the WORLD uses real photo-scanned materials (Poly Haven, CC0: public/pbr/) with
// physically based shading and a real sky (HDRI) for light and background; the CHARACTERS stay flat cartoon cards.
// That is the 2D-characters-in-a-3D-world look of the big channels of the niche (Pixar-like scenery, simple people).
// Switched on per video with spec.look = "real" (the toon world stays available with "toon").
import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { staticFile, delayRender, continueRender } from "remotion";

export const REAL = { on: false };

/** painted-material key (build.ts lam keys) -> real material role, texture repeat multiplier, colour tint */
type Role = { r: string; k?: number; tint?: string; rough?: number; tri?: number; c?: number; macro?: boolean };
const ROLE: [RegExp, Role][] = [
  // 05/12: colinas reales (sets.realHill): pasto a dos escalas + manchas grandes de color (verde oscuro, oliva, seco)
  [/^hillReal$/, { r: "grass", tri: 5, tint: "#5f8a3c", c: 1.3, macro: true }],
  [/^hill$/, { r: "grass", tri: 6, tint: "#5a8c38", c: 1.8 }],
  [/^grassHD$/, { r: "grass", tri: 3, tint: "#5f8a3c", c: 1.4, macro: true }],   // 05/12: mismas manchas que las colinas
  [/^cobbleHD$/, { r: "cobble", k: 2.6 }],
  [/^dirt$/, { r: "dirt", k: 1.2 }],
  [/^planksHD$|^hull$/, { r: "planks", k: 1 }],
  [/^floorPlanks$/, { r: "floor", k: 2.2 }],
  [/^stoneHDw$|^castleStone$|^stone/, { r: "castle", k: 1 }],
  [/^roof/, { r: "roof", k: 1 }],
  [/^sandHD$/, { r: "sand", k: 1.4, tint: "#e6c890", c: 1.5 }],
  [/^sandDune$/, { r: "sand", tri: 4, tint: "#e6c890", c: 1.5 }],
  [/^snowGround$|^snow$/, { r: "snow", k: 1.2 }],
  [/^asphalt$/, { r: "asphalt", k: 1 }],
  [/^rock$/, { r: "rock", tri: 6, tint: "#a89a88", c: 2.2 }],
  [/pyramid|sandstone/i, { r: "castle", tri: 3, tint: "#e8c890" }],
  [/^waterFlat$|^water/, { r: "water", k: 1 }],
  [/^woodDark$/, { r: "wood", k: 1, tint: "#a07050" }],
  [/^woodLight$/, { r: "wood", k: 1, tint: "#e0b890" }],
  [/^cityBrick$/, { r: "brick", tri: 1.6 }],   // 06/12: ciudad realista (city.ts)
  [/^sidewalk$/, { r: "plaster", k: 1, tint: "#d9d4cc" }],
  [/^wallpaper$/, { r: "plaster", k: 1, tint: "#e6d6b8", c: 0.7 }],   // 07/12: pared cálida (antes gris cemento)
];

type Maps = { diff: THREE.Texture; nor: THREE.Texture; rough: THREE.Texture };
const maps = new Map<string, Maps>();
const loader = new THREE.TextureLoader();
const load = (file: string, srgb: boolean) => {
  const h = delayRender("pbr " + file, { timeoutInMilliseconds: 170000 });
  const t = loader.load(staticFile("pbr/" + file), () => continueRender(h), undefined, () => continueRender(h));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const pbr = (role: string): Maps => {
  let m = maps.get(role);
  if (!m) {
    m = { diff: load(`${role}_diff.jpg`, true), nor: load(`${role}_nor.jpg`, false), rough: load(`${role}_rough.jpg`, false) };
    maps.set(role, m);
  }
  return m;
};
const withRepeat = (t: THREE.Texture, src: THREE.Texture | null | undefined, k: number) => {
  const c = t.clone();
  const rx = src ? src.repeat.x : 1, ry = src ? src.repeat.y : 1;
  c.repeat.set(rx * k, ry * k);
  c.needsUpdate = true;
  return c;
};

/** the real (PBR) version of a painted material */
export const realMaterial = (key: string, p: THREE.MeshLambertMaterialParameters): THREE.Material => {
  const role = ROLE.find(([rx]) => rx.test(key))?.[1];
  const m = new THREE.MeshStandardMaterial({
    color: p.color ?? "#ffffff", map: p.map ?? null, side: p.side, transparent: p.transparent, opacity: p.opacity,
    alphaTest: p.alphaTest, emissive: p.emissive ?? "#000000", roughness: 0.88, metalness: 0,
  });
  if (role && role.r === "water") {
    // agua: color profundo, brillo del cielo y olitas (mapa de normales)
    const n = load("water_nor.jpg", false); n.repeat.set(6, 6);
    m.map = null; m.color.set("#1f6f96"); m.roughness = 0.12; m.metalness = 0.05;
    m.normalMap = n; m.normalScale.set(0.5, 0.5);
  } else if (role && role.tri) {
    const t = pbr(role.r);
    m.map = null; m.color.set(role.tint ?? "#ffffff");
    if (role.macro) macroGrass(m, t.diff, 1 / role.tri, MEAN[role.r] ?? 0.3, role.c ?? 1);
    else triplanar(m, t.diff, 1 / role.tri, role.tint ? MEAN[role.r] ?? 0.3 : 0, role.c ?? 1);
    m.roughness = 0.95;
  } else if (role) {
    const t = pbr(role.r), src = (p.map as THREE.Texture | undefined) ?? null;
    m.map = withRepeat(t.diff, src, role.k ?? 1);
    m.normalMap = withRepeat(t.nor, src, role.k ?? 1);
    m.roughnessMap = withRepeat(t.rough, src, role.k ?? 1);
    m.roughness = role.rough ?? 1;
    m.normalScale.set(1.2, 1.2);
    m.color.set(role.tint ?? "#ffffff");
    if (role.tint) { m.color.set(role.tint); lumDetail(m, null, MEAN[role.r] ?? 0.3, role.c ?? 0.9); }
  } else if (/^carPaint/.test(key)) {
    m.roughness = 0.22; m.metalness = 0.35;         // 06/12: pintura de auto brillante (refleja el cielo)
  } else if (/^chrome$/.test(key)) {
    m.roughness = 0.12; m.metalness = 1;
  } else if (/^tyre$|^carGrille$/.test(key)) {
    m.roughness = 0.85;
  } else if (/glass/i.test(key)) {
    m.roughness = 0.08; m.metalness = 0.4;          // vidrio: refleja el cielo
  } else if (/lamp|emiss|fire|candle/i.test(key)) {
    // luces: quedan como están
  } else if (p.map) {
    // fachadas / carteles pintados: conservan el dibujo (ventanas, puertas) + textura real de revoque encima
    const t = pbr(/brick/i.test(key) ? "brick" : "plaster"), src = p.map as THREE.Texture;
    m.normalMap = withRepeat(t.nor, src, 3);
    m.normalScale.set(0.9, 0.9);
    m.roughnessMap = withRepeat(t.rough, src, 3);
    const r2 = /brick/i.test(key) ? "brick" : "plaster";
    lumDetail(m, withRepeat(t.diff, null, 1), MEAN[r2], r2 === "plaster" ? 3 : 0.8, 3);
  } else {
    // superficies de un solo color (paredes, columnas, muebles): ese color con textura real (proyectada en el
    // espacio del mundo, así no se estira en las piezas grandes)
    const role2 = /wood|bark|plank|beam|table|chair|shelf|door|crate|barrel|trunk|saddle|west/i.test(key) ? "wood" : "plaster";
    triplanar(m, pbr(role2).diff, role2 === "wood" ? 1.2 : 0.8, MEAN[role2], role2 === "plaster" ? 3 : 0.9);
    m.roughness = role2 === "wood" ? 0.8 : 0.92;
  }
  return m;
};

/** luminancia media (lineal) de cada foto: para usarla como "relieve de color" centrado en 1 sobre otro color */
const MEAN: Record<string, number> = { plaster: 0.384, brick: 0.11, wood: 0.017, castle: 0.235, cobble: 0.241, sand: 0.251, grass: 0.05, snow: 0.387, dirt: 0.092, rock: 0.2 };
/** el color del material (o el dibujo) por la luminancia de la foto normalizada: manchas, vetas y poros reales
 *  sin cambiar el color elegido. own = usa el propio map (superficies de un color), si no una textura aparte. */
function lumDetail(m: THREE.MeshStandardMaterial, tex: THREE.Texture | null, mean: number, contrast: number, rep = 1) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDetail = { value: tex }; sh.uniforms.uDetRep = { value: rep };
    sh.fragmentShader = "uniform sampler2D uDetail; uniform float uDetRep;\n" + sh.fragmentShader.replace(
      "#include <map_fragment>",
      `${tex ? "#include <map_fragment>" : ""}
       #ifdef USE_MAP
         vec3 dt = ${tex ? "texture2D(uDetail, vMapUv * uDetRep).rgb" : "texture2D(map, vMapUv).rgb"};
         float lum = dot(dt, vec3(0.299, 0.587, 0.114));
         diffuseColor.rgb *= clamp(1.0 + (lum / ${mean.toFixed(4)} - 1.0) * ${contrast.toFixed(2)}, 0.35, 1.7);
       #endif`);
  };
  m.customProgramCacheKey = () => `lum${tex ? 1 : 0}_${mean}_${contrast}`;
}

/** textura proyectada desde los 3 ejes del mundo (sin UV, sin estirarse). mean = 0: la foto con su color;
 *  mean > 0: el color del material por la luminancia de la foto (centrada en 1) */
function triplanar(m: THREE.MeshStandardMaterial, tex: THREE.Texture, scale: number, mean: number, contrast = 1) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTri = { value: tex }; sh.uniforms.uTriS = { value: scale };
    sh.vertexShader = "varying vec3 vTriP; varying vec3 vTriN;\n" + sh.vertexShader.replace("#include <project_vertex>",
      "#include <project_vertex>\n vTriP = (modelMatrix * vec4(transformed, 1.0)).xyz; vTriN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = "uniform sampler2D uTri; uniform float uTriS; varying vec3 vTriP; varying vec3 vTriN;\n" + sh.fragmentShader.replace(
      "#include <map_fragment>",
      `vec3 bw = pow(abs(normalize(vTriN)), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
       vec3 tp = texture2D(uTri, vTriP.zy * uTriS).rgb * bw.x + texture2D(uTri, vTriP.xz * uTriS).rgb * bw.y + texture2D(uTri, vTriP.xy * uTriS).rgb * bw.z;
       ${mean > 0
          ? `float tl = dot(tp, vec3(0.299, 0.587, 0.114)); diffuseColor.rgb *= clamp(1.0 + (tl / ${mean.toFixed(4)} - 1.0) * ${contrast.toFixed(2)}, 0.35, 1.7);`
          : "diffuseColor.rgb *= tp;"}`);
  };
  m.customProgramCacheKey = () => `tri_${scale}_${mean}_${contrast}`;
}

/** 05/12: pasto de colina visto de lejos. La foto proyectada a dos escalas (así no se ve la grilla repetida que
 *  parecía "surcos") y manchas grandes de color sacadas de ruido del mundo: verde oscuro, verde, oliva y pasto
 *  seco, como un campo de verdad. Las laderas empinadas van un poco más oscuras. */
function macroGrass(m: THREE.MeshStandardMaterial, tex: THREE.Texture, scale: number, mean: number, contrast: number) {
  const lin = (h: string) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTri = { value: tex }; sh.uniforms.uTriS = { value: scale };
    sh.vertexShader = "varying vec3 vTriP; varying vec3 vTriN;\n" + sh.vertexShader.replace("#include <project_vertex>",
      "#include <project_vertex>\n vTriP = (modelMatrix * vec4(transformed, 1.0)).xyz; vTriN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = `uniform sampler2D uTri; uniform float uTriS; varying vec3 vTriP; varying vec3 vTriN;
      float hgH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float hgN(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hgH(i), hgH(i + vec2(1.0, 0.0)), u.x), mix(hgH(i + vec2(0.0, 1.0)), hgH(i + vec2(1.0, 1.0)), u.x), u.y); }
      vec3 hgTri(vec3 bw, float s) { return texture2D(uTri, vTriP.zy * s).rgb * bw.x + texture2D(uTri, vTriP.xz * s).rgb * bw.y + texture2D(uTri, vTriP.xy * s).rgb * bw.z; }
      ` + sh.fragmentShader.replace(
      "#include <map_fragment>",
      `vec3 hn = normalize(vTriN); vec3 bw = pow(abs(hn), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
       float l1 = dot(hgTri(bw, uTriS), vec3(0.299, 0.587, 0.114)), l2 = dot(hgTri(bw, uTriS * 0.21), vec3(0.299, 0.587, 0.114));
       float tl = 0.55 * l1 + 0.45 * l2;
       vec2 q = vTriP.xz;
       float n1 = hgN(q * 0.018) * 0.6 + hgN(q * 0.05 + 7.3) * 0.3 + hgN(q * 0.16 + 3.1) * 0.1;
       float n2 = hgN(q * 0.03 + 19.7) * 0.7 + hgN(q * 0.11 + 5.5) * 0.3;
       vec3 col = mix(${lin("#3b5e29")}, ${lin("#5a843a")}, smoothstep(0.3, 0.52, n1));
       col = mix(col, ${lin("#7c8b44")}, smoothstep(0.52, 0.7, n1) * 0.85);
       col = mix(col, ${lin("#a0965e")}, smoothstep(0.6, 0.78, n2) * 0.6);
       col *= mix(0.78, 1.0, smoothstep(0.55, 0.95, hn.y));            // laderas empinadas, más oscuras
       diffuseColor.rgb = col * clamp(1.0 + (tl / ${mean.toFixed(4)} - 1.0) * ${contrast.toFixed(2)}, 0.4, 1.6);`);
  };
  m.customProgramCacheKey = () => `hillgrass_${scale}_${mean}_${contrast}`;
}

// ---- real sky (HDRI): light + reflections + background ----
let skies: Record<string, THREE.Texture> | null = null;
export const realSkies = () => {
  if (skies) return skies;
  const hl = new HDRLoader();
  const one = (name: string) => {
    const h = delayRender("sky " + name, { timeoutInMilliseconds: 170000 });
    const t = hl.load(staticFile(`pbr/sky_${name}.hdr`), () => continueRender(h), undefined, () => continueRender(h));
    t.mapping = THREE.EquirectangularReflectionMapping;
    return t;
  };
  skies = { day: one("day"), golden: one("golden"), night: one("night"), interior: one("interior") };
  return skies;
};

/** per light: background/env intensity and how much the sun + hemisphere still add on top of the sky light */
export const REAL_LIGHT: Record<string, { env: number; bg: number; sun: number; hemi: number; exposure: number }> = {
  day: { env: 0.9, bg: 1.0, sun: 2.4, hemi: 0.25, exposure: 1.0 },
  golden: { env: 0.8, bg: 0.95, sun: 2.0, hemi: 0.2, exposure: 1.0 },
  night: { env: 1.6, bg: 1.4, sun: 0.35, hemi: 0.35, exposure: 1.0 },
};
