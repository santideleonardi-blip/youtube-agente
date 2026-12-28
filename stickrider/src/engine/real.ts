// StickRider 03/12 — "look real": the WORLD uses real photo-scanned materials (Poly Haven, CC0: public/pbr/) with
// physically based shading and a real sky (HDRI) for light and background; the CHARACTERS stay flat cartoon cards.
// That is the 2D-characters-in-a-3D-world look of the big channels of the niche (Pixar-like scenery, simple people).
// Switched on per video with spec.look = "real" (the toon world stays available with "toon").
import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { staticFile, delayRender, continueRender } from "remotion";

export const REAL = { on: false };

/** painted-material key (build.ts lam keys) -> real material role, texture repeat multiplier, colour tint */
type Role = { r: string; k?: number; tint?: string; rough?: number; tri?: number; c?: number; macro?: boolean; rock?: boolean; snowy?: boolean; desert?: boolean };
const ROLE: [RegExp, Role][] = [
  // 05/12: colinas reales (sets.realHill): pasto a dos escalas + manchas grandes de color (verde oscuro, oliva, seco)
  [/^hillReal$/, { r: "grass", tri: 5, tint: "#5f8a3c", c: 1.3, macro: true }],
  [/^hill$/, { r: "grass", tri: 6, tint: "#5a8c38", c: 1.8 }],
  [/^grassHD$/, { r: "grass", tri: 3, tint: "#5f8a3c", c: 1.4, macro: true }],   // 05/12: mismas manchas que las colinas
  [/^cobbleHD$/, { r: "cobble", k: 2.6 }],
  [/^dirt$/, { r: "dirt", k: 1.2 }],
  [/^planksHD$|^hull$/, { r: "planks", k: 1 }],
  [/^floorPlanks$/, { r: "floor", k: 2.2 }],
  [/^deckPlanks$/, { r: "floor", k: 1, tint: "#a48a6c", c: 1.1 }],   // 14/12: cubierta del barco (ship.ts), tablas grises gastadas
  [/^stoneChapel$/, { r: "castle", k: 1, tint: "#c9b79d", c: 1.0 }],   // 18/12: capilla (chapel.ts): piedra caliza cálida
  // 25/12: sillares del pozo del castillo (well.ts): roca real triplanar, cada bloque con su tono; 3 = corona más clara
  [/^wellStone0$/, { r: "rock", tri: 0.9, tint: "#b9ad9a", c: 0.8 }],
  [/^wellStone1$/, { r: "rock", tri: 0.9, tint: "#a39888", c: 0.8 }],
  [/^wellStone2$/, { r: "rock", tri: 0.9, tint: "#c2b6a0", c: 0.8 }],
  [/^wellStone3$/, { r: "rock", tri: 0.9, tint: "#d3c8b4", c: 0.75 }],
  [/^wellStone4$/, { r: "rock", tri: 0.7, tint: "#7c7366", c: 1.0 }],   // zócalo rústico
  [/^stoneHDw$|^castleStone$|^stone/, { r: "castle", k: 1 }],
  [/^roof/, { r: "roof", k: 1 }],
  [/^sandHD$/, { r: "sand", k: 1.4, tint: "#e6c890", c: 1.5 }],
  [/^sandDune$/, { r: "sand", tri: 4, tint: "#e6c890", c: 1.5 }],
  [/^snowGround$|^snow$/, { r: "snow", k: 1.2 }],
  [/^asphalt$/, { r: "asphalt", k: 1 }],
  [/^rock$/, { r: "rock", tri: 6, tint: "#a89a88", c: 2.2 }],
  [/^mountainReal$/, { r: "rock", tri: 6, tint: "#ffffff", c: 1.6, rock: true }],   // 09/12: montañas de lejos (macroRock)
  [/^mountainSnowReal$/, { r: "rock", tri: 6, tint: "#ffffff", c: 1.6, rock: true, snowy: true }],   // en el set nieve: nevadas
  [/^mesaReal$/, { r: "rock", tri: 5, tint: "#ffffff", c: 1.5, rock: true, desert: true }],   // 10/12: mesetas de arenisca roja (western)
  [/^desertFloor$/, { r: "dirt", tri: 3, tint: "#ffffff", c: 1.3, macro: true, desert: true }],   // 12/12: piso del western
  [/^desertRock$/, { r: "rock", tri: 2.5, tint: "#a87a5c", c: 0.7 }],
  [/^desertRockSand$/, { r: "rock", tri: 2.5, tint: "#cdb48e", c: 0.8 }],                          // 12/12: piedras del set desierto (Egipto)                              // 12/12: piedras sueltas
  [/pyramid|sandstone/i, { r: "castle", tri: 3, tint: "#e8c890" }],
  [/^seaReal$/, { r: "sea" }],   // 15/12: mar abierto (set sea): olas, espuma contra el casco, color profundo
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
export const pbr = (role: string): Maps => {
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
    alphaTest: p.alphaTest, emissive: p.emissive ?? "#000000", emissiveMap: p.emissiveMap ?? null, roughness: 0.88, metalness: 0,
  });
  if (role && role.r === "sea") {
    seaWater(m);
  } else if (role && role.r === "water") {
    // agua: color profundo, brillo del cielo y olitas (mapa de normales)
    const n = load("water_nor.jpg", false); n.repeat.set(6, 6);
    m.map = null; m.color.set("#1f6f96"); m.roughness = 0.12; m.metalness = 0.05;
    m.normalMap = n; m.normalScale.set(0.5, 0.5);
  } else if (role && role.tri) {
    const t = pbr(role.r);
    m.map = null; m.color.set(role.tint ?? "#ffffff");
    if (role.rock) macroRock(m, t.diff, 1 / role.tri, MEAN[role.r] ?? 0.3, role.c ?? 1, !!role.snowy, !!role.desert);
    else if (role.macro) macroGrass(m, t.diff, 1 / role.tri, MEAN[role.r] ?? 0.3, role.c ?? 1, !!role.desert);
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
  } else if (/^goldMetal$/.test(key)) {
    m.roughness = 0.32; m.metalness = 1;            // 13/12: oro del castillo (trono, remates)
  } else if (/^roomFrameGold/.test(key)) {
    m.roughness = 0.45; m.metalness = 0.85;         // 23/12: marco dorado del cuadro del cuarto (room.ts), oro viejo
  } else if (/^roomCeramic/.test(key)) {
    m.roughness = 0.22; m.metalness = 0; m.envMapIntensity = 0.7;   // 28/12: loza esmaltada del florero del cuarto (room.ts)
  } else if (/^bellBronze$/.test(key)) {
    m.roughness = 0.42; m.metalness = 0.9;          // 18/12: campana de la capilla (chapel.ts)
  } else if (/^chrome$/.test(key)) {
    m.roughness = 0.12; m.metalness = 1;
  } else if (/^tyre$|^carGrille$/.test(key)) {
    m.roughness = 0.85;
  } else if (/^rope|^sailCloth$|^roomCloth|^roomOil|^wellShingle|^houseShutter|^houseDoor/.test(key)) {
    m.roughness = 0.95;                             // 14/12: cabos y lona de las velas (ship.ts): mate, con su dibujo
  } else if (/^houseWinGlass/.test(key)) {
    m.roughness = 0.14; m.metalness = 0; m.envMapIntensity = 0.55;   // 26/12: ventanas de las casas (townhouse.ts): se ve el interior y algo de cielo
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

/** 15/12: reloj del agua (segundos del video; world.ts lo pone en cada cuadro) y dónde está el barco del set sea */
export const WATER_T = { value: 0 };
export const SEA_SHIP = { value: new THREE.Vector2(0, 1400) };
/** 15/12: mar de verdad. Antes era la foto de olitas repetida sobre un celeste claro casi espejo: desde la cubierta
 *  se veía una lámina lisa y lavada. Ahora: 6 trenes de olas que se mueven con la velocidad del mar de verdad
 *  (w = raiz(g k)), de 14 m a 1 m, que se apagan de lejos (sin titileo), + la foto de olitas a dos escalas que
 *  corren; color azul profundo con verde-agua en las caras de las olas y en las crestas; espuma blanca en algunas
 *  crestas, y espuma rota contra el casco del barco (ola de proa y estela). Todo en el shader: no cuesta geometría. */
function seaWater(m: THREE.MeshStandardMaterial) {
  const lin = (h: string) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
  const nor = load("water_nor.jpg", false);
  m.map = null; m.color.set("#ffffff"); m.roughness = 0.2; m.metalness = 0; m.envMapIntensity = 0.85;
  const W: [number, number, number][] = [[26, -0.1, 0.03], [14, 0.2, 0.034], [8.5, -0.35, 0.036], [5.2, 0.7, 0.04], [3.1, -0.9, 0.042], [1.8, 0.35, 0.045], [1.05, -0.15, 0.05]];   // largo (m), dirección (rad, 0 = hacia -z), pendiente
  const waves = W.map(([L, a, st], i) => {
    const k = (2 * Math.PI) / L, w = Math.sqrt(9.8 * k), dx = Math.sin(a), dz = -Math.cos(a);
    return `{ vec2 d = vec2(${dx.toFixed(4)}, ${dz.toFixed(4)}); float ph = dot(d, q) * ${k.toFixed(4)} - uWT * ${w.toFixed(4)} + ${(i * 1.7).toFixed(2)};
      float fade = 1.0 - smoothstep(${(L * 0.08).toFixed(3)}, ${(L * 0.3).toFixed(3)}, fw);
      float amp = ${st.toFixed(3)} * fade; hh += amp * sin(ph) / ${k.toFixed(4)}; gr += amp * cos(ph) * d; }`;
  }).join("\n");
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWT = WATER_T; sh.uniforms.uShip = SEA_SHIP; sh.uniforms.uNor = { value: nor };
    sh.vertexShader = "varying vec3 vSeaP;\n" + sh.vertexShader.replace("#include <project_vertex>",
      "#include <project_vertex>\n vSeaP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = `uniform float uWT; uniform vec2 uShip; uniform sampler2D uNor; varying vec3 vSeaP;
      float swH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float swN(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(swH(i), swH(i + vec2(1.0, 0.0)), u.x), mix(swH(i + vec2(0.0, 1.0)), swH(i + vec2(1.0, 1.0)), u.x), u.y); }
      // distancia (m) al casco en la línea de flotación (y = -1.2): popa recta en z = +9, costados a 3,63 m (el casco se
      // angosta hacia abajo), proa en punta hasta z = -14.5
      float swHull(vec2 p) { p.x = abs(p.x);
        if (p.y >= -9.0) { vec2 d = vec2(p.x - 3.63, p.y - 9.0); return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
        float e = length(vec2(p.x / 3.63, (p.y + 9.0) / 5.5)); return (e - 1.0) * mix(3.63, 5.5, clamp((-p.y - 9.0) / 5.5, 0.0, 1.0)); }
      ` + sh.fragmentShader
      .replace("#include <map_fragment>", `
       vec2 q = vSeaP.xz; float fw = length(fwidth(q));
       float hh = 0.0; vec2 gr = vec2(0.0);
       ${waves}
       // olitas finas: la foto de normales a dos escalas, corriendo en direcciones distintas
       vec3 n1 = texture2D(uNor, q / 6.0 + vec2(uWT * 0.021, -uWT * 0.034)).xyz * 2.0 - 1.0;
       vec3 n2 = texture2D(uNor, q / 2.3 + vec2(-uWT * 0.043, -uWT * 0.017)).xyz * 2.0 - 1.0;
       float fine = 1.0 - smoothstep(0.08, 0.6, fw);
       vec2 gfine = (n1.xy * 0.18 + n2.xy * 0.12) * fine;
       vec3 seaN = normalize(vec3(-gr.x - gfine.x, 1.0, -gr.y + gfine.y));
       // color: azul profundo; verde-agua en las caras que suben y en las crestas (la luz atraviesa la ola)
       float crest = smoothstep(0.02, 0.16, hh);
       vec3 col = mix(${lin("#0b2f45")}, ${lin("#12485a")}, smoothstep(-0.1, 0.12, hh));
       col = mix(col, ${lin("#1f6f72")}, crest * 0.55);
       // espuma: algunas crestas rompen (manchas que van y vienen) + espuma contra el casco y estela detrás
       float fn = swN(q * 0.55 + vec2(0.0, uWT * 0.3)) * 0.6 + swN(q * 1.9 - vec2(uWT * 0.2, 0.0)) * 0.4;
       float foam = smoothstep(0.7, 0.8, fn) * smoothstep(0.12, 0.24, hh) * 0.6 * (1.0 - smoothstep(1.0, 3.0, fw));
       vec2 sp = q - uShip; float dh = swHull(sp);
       float lace = swN(q * 2.4 + vec2(uWT * 0.4, uWT * 0.9)) * 0.55 + swN(q * 6.0 - vec2(0.0, uWT * 1.3)) * 0.45;
       float bow = 1.0 + 1.2 * smoothstep(-6.0, -14.0, sp.y);                       // la proa empuja más agua
       float ew = 0.55 * bow, near = 1.0 - clamp(dh / ew, 0.0, 1.0);
       float edge = smoothstep(0.0, 0.12, dh + 0.12) * (smoothstep(0.85, 1.0, near) + smoothstep(0.5, 0.7, lace * 0.8 + near * 0.45) * near);
       float wakeW = 3.6 + max(sp.y - 9.0, 0.0) * 0.32;
       float wake = step(9.0, sp.y) * (1.0 - smoothstep(wakeW * 0.6, wakeW, abs(sp.x))) * (1.0 - smoothstep(12.0, 70.0, sp.y - 9.0)) * smoothstep(0.45, 0.75, lace);
       foam = max(foam, max(edge, wake * 0.85));
       vec3 dark = mix(col, col * 0.85, (1.0 - smoothstep(0.0, 3.0, dh)) * 0.6);   // sombra del casco en el agua
       diffuseColor.rgb = mix(dark, ${lin("#e9eef0")}, clamp(foam, 0.0, 1.0));`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
       roughnessFactor = mix(mix(0.07, 0.22, smoothstep(0.5, 6.0, fw)), 0.85, clamp(foam, 0.0, 1.0));`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
       normal = normalize((viewMatrix * vec4(normalize(mix(seaN, vec3(0.0, 1.0, 0.0), clamp(foam, 0.0, 1.0) * 0.6)), 0.0)).xyz);`)
      .replace("#include <aomap_fragment>", `#include <aomap_fragment>
       // el cielo que refleja el mar sale azulado y más oscuro (el cielo HDRI del horizonte es casi blanco y el mar quedaba gris plata)
       reflectedLight.indirectSpecular *= mix(vec3(0.42, 0.6, 0.78), vec3(1.0), clamp(foam, 0.0, 1.0));`)
      .replace("#include <fog_fragment>", `#ifdef USE_FOG
         gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth) * 0.55);   // el mar no se lava de cerca
       #endif`);
  };
  m.customProgramCacheKey = () => "sea_v4";
}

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
function macroGrass(m: THREE.MeshStandardMaterial, tex: THREE.Texture, scale: number, mean: number, contrast: number, desert = false) {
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
       ${desert ? `// 12/12: piso del desierto (western): ocre con zonas rojizas, arena clara suelta y manchas de ripio oscuro
       vec3 col = mix(${lin("#93704f")}, ${lin("#ad8a64")}, smoothstep(0.3, 0.6, n1));
       col = mix(col, ${lin("#9a6044")}, smoothstep(0.58, 0.78, n2) * 0.5);
       col = mix(col, ${lin("#c9a27a")}, smoothstep(0.66, 0.85, n1) * 0.6);
       col = mix(col, ${lin("#6e5e4c")}, smoothstep(0.7, 0.9, hgN(q * 0.4 + 2.2) * 0.6 + hgN(q * 1.3) * 0.4) * 0.45);` : `vec3 col = mix(${lin("#3b5e29")}, ${lin("#5a843a")}, smoothstep(0.3, 0.52, n1));
       col = mix(col, ${lin("#7c8b44")}, smoothstep(0.52, 0.7, n1) * 0.85);
       col = mix(col, ${lin("#a0965e")}, smoothstep(0.6, 0.78, n2) * 0.6);`}
       col *= mix(0.78, 1.0, smoothstep(0.55, 0.95, hn.y));            // laderas empinadas, más oscuras
       diffuseColor.rgb = col * clamp(1.0 + (tl / ${mean.toFixed(4)} - 1.0) * ${contrast.toFixed(2)}, 0.4, 1.6);`);
  };
  m.customProgramCacheKey = () => `hillgrass_${scale}_${mean}_${contrast}_${desert ? 1 : 0}`;
}

/** 09/12: montaña vista de lejos. Antes era la foto de roca a una sola escala con un tinte marrón: a 300 m la foto
 *  se promediaba y quedaba una pared lisa de un color. Ahora: la roca a dos escalas (6 m y 50 m), tonos de roca que
 *  cambian por zonas (gris, gris cálido, oscuro), estratos, chorreaduras verticales en las paredes empinadas,
 *  canaletas más oscuras y, abajo y donde la ladera es suave, bosque y pasto (manchas de árboles oscuros) que se
 *  van raleando con la altura, como una montaña de verdad. */
/** luz de relleno del cielo sobre las montañas (las caras a contraluz quedaban negras); world.ts la pone por toma */
export const MTN_FILL = { value: 0.25 };
function macroRock(m: THREE.MeshStandardMaterial, tex: THREE.Texture, scale: number, mean: number, contrast: number, snowy = false, desert = false) {
  const lin = (h: string) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTri = { value: tex }; sh.uniforms.uTriS = { value: scale }; sh.uniforms.uFill = MTN_FILL;
    sh.vertexShader = "varying vec3 vTriP; varying vec3 vTriN; varying vec2 vSnow;\n" + sh.vertexShader.replace("#include <project_vertex>",
      "#include <project_vertex>\n vTriP = (modelMatrix * vec4(transformed, 1.0)).xyz; vTriN = normalize(mat3(modelMatrix) * objectNormal); vSnow = uv;");
    sh.fragmentShader = `uniform sampler2D uTri; uniform float uTriS; uniform float uFill; varying vec3 vTriP; varying vec3 vTriN; varying vec2 vSnow;
      float mrH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float mrN(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(mrH(i), mrH(i + vec2(1.0, 0.0)), u.x), mix(mrH(i + vec2(0.0, 1.0)), mrH(i + vec2(1.0, 1.0)), u.x), u.y); }
      vec3 mrTri(vec3 bw, float s) { return texture2D(uTri, vTriP.zy * s).rgb * bw.x + texture2D(uTri, vTriP.xz * s).rgb * bw.y + texture2D(uTri, vTriP.xy * s).rgb * bw.z; }
      float mrF(vec2 p) { return 1.0 - abs(2.0 * (mrN(p) * 0.65 + mrN(p * 2.7 + 9.1) * 0.35) - 1.0); }   // relieve crestado
      ` + sh.fragmentShader.replace(
      "#include <map_fragment>",
      `vec3 hn = normalize(vTriN); vec3 bw = pow(abs(hn), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
       float l1 = dot(mrTri(bw, uTriS), vec3(0.299, 0.587, 0.114)), l2 = dot(mrTri(bw, uTriS * 0.12), vec3(0.299, 0.587, 0.114));
       float tl = 0.45 * l1 + 0.55 * l2;
       vec2 q = vTriP.xz; float y = vTriP.y;
       float n1 = mrN(q * 0.015) * 0.6 + mrN(q * 0.045 + 7.3) * 0.3 + mrN(q * 0.13 + 3.1) * 0.1;
       float n2 = mrN(q * 0.06 + 19.7) * 0.6 + mrN(q * 0.2 + 5.5) * 0.4;
       // roca: tonos por zonas + estratos (bandas por altura, onduladas)
       vec3 rc = mix(${lin("#8c8781")}, ${lin("#c2bcb2")}, smoothstep(0.3, 0.65, n1));
       rc = mix(rc, ${lin("#b09a7e")}, smoothstep(0.55, 0.8, n2) * 0.55);
       float strata = sin(y * 0.55 + n1 * 9.0) * 0.5 + 0.5;
       rc *= mix(0.84, 1.08, smoothstep(0.25, 0.75, strata));
       // chorreaduras verticales en las paredes empinadas y canaletas oscuras
       float steep = 1.0 - smoothstep(0.45, 0.8, hn.y);
       float streak = mrN(vec2((q.x - q.y) * 0.22, y * 0.012)) * 0.65 + mrN(vec2((q.x + q.y) * 0.6, y * 0.03)) * 0.35;
       rc *= mix(1.0, mix(0.6, 1.12, streak), steep);
       float gully = mrF(q * 0.03 + 11.0);
       rc *= mix(1.0, 0.7, smoothstep(0.8, 1.0, gully) * (0.4 + 0.6 * steep));
       // bosque y pasto abajo, donde la ladera no es un paredón; ralea con la altura
       float vegH = 1.0 - smoothstep(25.0, 85.0, y + (n1 - 0.5) * 60.0);
       float veg = smoothstep(0.42, 0.68, hn.y + (n2 - 0.5) * 0.4) * vegH;
       float trees = mrN(q * 0.55) * 0.6 + mrN(q * 1.7 + 2.0) * 0.4;
       vec3 vc = mix(${lin("#2c4022")}, ${lin("#4f6d36")}, smoothstep(0.35, 0.7, trees));
       vc = mix(vc, ${lin("#7f8f48")}, smoothstep(0.62, 0.85, n1) * 0.5);    // claros de pasto
       vec3 col = mix(rc * clamp(1.0 + (tl / ${mean.toFixed(4)} - 1.0) * ${contrast.toFixed(2)}, 0.45, 1.6), vc * mix(0.8, 1.15, l2 / ${mean.toFixed(4)} * 0.5), smoothstep(0.35, 0.75, veg));
       // nieve de la cima: arriba de la línea de nieve de la montaña (vSnow.x, con ruido), más abajo donde la ladera
       // es suave; en los paredones y las canaletas asoma la roca
       float cap = smoothstep(-6.0, 6.0, y - vSnow.x + (hn.y - 0.5) * vSnow.y * 0.25 + (n2 - 0.5) * vSnow.y * 0.12);
       cap *= smoothstep(0.08, 0.3, hn.y + (mrN(q * 0.25) - 0.5) * 0.25 - smoothstep(0.75, 1.0, gully) * 0.2);
       col = mix(col, ${lin("#d6dce6")} * mix(0.92, 1.03, l1 / ${mean.toFixed(4)} * 0.5), cap);
       ${snowy ? `// montaña nevada: nieve en todo lo que no es paredón, con roca asomando en las aristas
       float sn = smoothstep(0.12, 0.4, hn.y + (n2 - 0.5) * 0.45 + (mrN(q * 0.25) - 0.5) * 0.2 - smoothstep(0.75, 1.0, gully) * 0.25);
       col = mix(rc * clamp(1.0 + (tl / ${mean.toFixed(4)} - 1.0) * ${contrast.toFixed(2)}, 0.45, 1.6) * 0.85, ${lin("#d6dce6")} * mix(0.92, 1.03, l1 / ${mean.toFixed(4)} * 0.5), sn);` : ""}
       ${desert ? `// 10/12: meseta del desierto (western): arenisca roja en capas horizontales bien marcadas (vetas crema y
       // franjas oscuras), barniz oscuro que chorrea por los paredones, talud de escombros más claro abajo y matas secas
       float dy = y + (n1 - 0.5) * 3.0;
       vec3 ds = mix(${lin("#9a4526")}, ${lin("#c06a3c")}, smoothstep(0.3, 0.7, n1));
       ds = mix(ds, ${lin("#7e3a22")}, smoothstep(0.6, 0.85, n2) * 0.5);
       float band = sin(dy * 0.9) * 0.5 + 0.5, band2 = sin(dy * 0.23 + 1.7) * 0.5 + 0.5;
       ds = mix(ds, ${lin("#d9a77a")}, smoothstep(0.82, 0.97, band2) * 0.7);          // vetas crema
       ds *= mix(0.82, 1.08, smoothstep(0.2, 0.8, band)) * mix(0.9, 1.05, band2);
       float varnish = smoothstep(0.45, 0.8, streak) * steep;
       ds = mix(ds, ds * vec3(0.45, 0.4, 0.42), varnish * 0.55);                         // barniz del desierto
       ds *= mix(1.0, 0.72, smoothstep(0.8, 1.0, gully) * (0.4 + 0.6 * steep));
       float talus = (1.0 - steep) * (1.0 - smoothstep(vSnow.y * 0.45, vSnow.y * 0.6, y));
       ds = mix(ds, mix(${lin("#c4825a")}, ${lin("#d9a272")}, n2), talus * 0.75);          // escombros y arena al pie
       float scrub = smoothstep(0.62, 0.75, mrN(q * 0.9) * 0.6 + mrN(q * 3.1 + 4.0) * 0.4) * (1.0 - steep);
       ds = mix(ds, ${lin("#6b6a3e")}, scrub * 0.55);                                    // matas secas
       col = ds * clamp(1.0 + (tl / ${mean.toFixed(4)} - 1.0) * ${contrast.toFixed(2)}, 0.5, 1.5);` : ""}
       diffuseColor.rgb = col;`).replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
       { // relieve fino de la montaña: la normal se inclina con un ruido crestado (luz y sombra en aristas y canaletas)
         vec2 q = vTriP.xz; float e = 1.5;
         float hA = mrF(q * 0.045) * 9.0 + mrF(q * 0.13 + 4.0) * 3.0, hB = mrF((q + vec2(e, 0.0)) * 0.045) * 9.0 + mrF((q + vec2(e, 0.0)) * 0.13 + 4.0) * 3.0;
         float hC = mrF((q + vec2(0.0, e)) * 0.045) * 9.0 + mrF((q + vec2(0.0, e)) * 0.13 + 4.0) * 3.0;
         vec3 gw = vec3(-(hB - hA) / e, 0.0, -(hC - hA) / e) * 0.55;
         float hv = mrN(vec2((q.x - q.y) * 0.22, vTriP.y * 0.012));   // paredes: chorreaduras como surcos
         gw += vec3(cos(hv * 6.283), 0.0, sin(hv * 6.283)) * 0.18 * (1.0 - smoothstep(0.45, 0.8, normalize(vTriN).y));
         normal = normalize(normal + (viewMatrix * vec4(gw, 0.0)).xyz);
       }`).replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
       totalEmissiveRadiance += diffuseColor.rgb * uFill * (0.75 + 0.25 * normalize(vTriN).y);   // relleno del cielo`).replace(
      "#include <fog_fragment>",
      `#ifdef USE_FOG
         // menos niebla que el resto: las montañas están más cerca de lo que parecen y si no quedaban como una pared gris
         gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth) * 0.6);
       #endif`);
  };
  m.customProgramCacheKey = () => `mtnrock_${scale}_${mean}_${contrast}_${snowy ? 1 : 0}_${desert ? 1 : 0}`;
}

/** 09/12: color del horizonte de cada cielo HDRI (promedio de 1° a 7° sobre el horizonte, lineal). La niebla de
 *  distancia usa este color, así lo lejano se funde con el cielo que se ve detrás (antes, al atardecer, la niebla
 *  era naranja y el cielo blanco: las montañas quedaban marrones y planas). */
export const SKY_HORIZON: Record<string, THREE.Color> = {};
const horizonOf = (t: THREE.DataTexture) => {
  const img = t.image as { data: ArrayLike<number>; width: number; height: number };
  const { width: W, height: H, data } = img;
  if (!data || !W || !H) return null;
  const half = data instanceof Uint16Array, ch = Math.round(data.length / (W * H));
  const val = (k: number) => (half ? THREE.DataUtils.fromHalfFloat(data[k]) : data[k]);
  let r = 0, g = 0, b = 0, n = 0;
  // fila 0 = arriba (cenit) en los HDR equirectangulares
  for (let row = Math.floor(H * (0.5 - 7 / 180)); row <= Math.floor(H * (0.5 - 1 / 180)); row++)
    for (let x = 0; x < W; x += 4) { const k = (row * W + x) * ch; r += val(k); g += val(k + 1); b += val(k + 2); n++; }
  return n ? new THREE.Color().setRGB(r / n, g / n, b / n, THREE.LinearSRGBColorSpace) : null;
};
/** 20/12: color del horizonte según el ángulo con el sol (0°, 10°, … 180°). En un cielo de atardecer el horizonte
 *  del lado del sol brilla 10 veces más que el del lado opuesto: el promedio de toda la vuelta daba una niebla
 *  naranja-beige muy clara que lavaba las montañas. La niebla usa el horizonte que la cámara tiene adelante. */
export const SKY_HORIZON_AZ: Record<string, THREE.Color[]> = {};
const horizonByAz = (t: THREE.DataTexture) => {
  const img = t.image as { data: ArrayLike<number>; width: number; height: number };
  const { width: W, height: H, data } = img;
  if (!data || !W || !H) return null;
  const half = data instanceof Uint16Array, ch = Math.round(data.length / (W * H));
  const val = (k: number) => (half ? THREE.DataUtils.fromHalfFloat(data[k]) : data[k]);
  const cols: number[][] = [];
  for (let x = 0; x < W; x += 2) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let row = Math.floor(H * (0.5 - 7 / 180)); row <= Math.floor(H * (0.5 - 1 / 180)); row += 2) { const k = (row * W + x) * ch; r += val(k); g += val(k + 1); b += val(k + 2); n++; }
    cols.push([r / n, g / n, b / n]);
  }
  const N = cols.length, lum = cols.map((c) => c[0] + c[1] + c[2]);
  let best = 0, bi = 0;   // columna del sol: la más brillante (suavizada ±10°)
  for (let i = 0; i < N; i++) { let a = 0; for (let j = -14; j <= 14; j++) a += lum[(i + j + N) % N]; if (a > best) { best = a; bi = i; } }
  const out: THREE.Color[] = [];
  for (let deg = 0; deg <= 180; deg += 10) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < N; i++) {
      const d = (Math.abs(((i - bi + N * 1.5) % N) - N / 2) / N) * 360;
      if (Math.abs(d - deg) <= 25) { r += cols[i][0]; g += cols[i][1]; b += cols[i][2]; n++; }
    }
    out.push(new THREE.Color().setRGB(r / n, g / n, b / n, THREE.LinearSRGBColorSpace));
  }
  return out;
};

// ---- real sky (HDRI): light + reflections + background ----
let skies: Record<string, THREE.Texture> | null = null;
export const realSkies = () => {
  if (skies) return skies;
  const hl = new HDRLoader();
  const one = (name: string) => {
    const h = delayRender("sky " + name, { timeoutInMilliseconds: 170000 });
    const t = hl.load(staticFile(`pbr/sky_${name}.hdr`), (tx) => {
      try { const c = horizonOf(tx as THREE.DataTexture); if (c) SKY_HORIZON[name] = c; const az = horizonByAz(tx as THREE.DataTexture); if (az) SKY_HORIZON_AZ[name] = az; } catch { /* sin color: queda la niebla de siempre */ }
      continueRender(h);
    }, undefined, () => continueRender(h));
    t.mapping = THREE.EquirectangularReflectionMapping;
    return t;
  };
  skies = { day: one("day"), golden: one("golden"), night: one("night"), interior: one("interior") };
  return skies;
};

/** per light: background/env intensity and how much the sun + hemisphere still add on top of the sky light */
export const REAL_LIGHT: Record<string, { env: number; bg: number; sun: number; hemi: number; exposure: number }> = {
  day: { env: 0.72, bg: 1.0, sun: 3.3, hemi: 0.18, exposure: 1.0 },
  golden: { env: 0.7, bg: 0.95, sun: 3.0, hemi: 0.2, exposure: 1.0 },   // 20/12: cielo de atardecer de verdad (belfast_sunset); sol un poco más fuerte y cálido
  night: { env: 1.6, bg: 1.4, sun: 0.35, hemi: 0.35, exposure: 1.0 },
};
