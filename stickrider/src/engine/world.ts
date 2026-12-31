// StickRider generic world: sky, sun, every set (sets.ts), props and the cast, posed per frame from the spec.
// Lighting, cards, ink and lens are the look engine of the MIT "claude-animated-shorts" (Mr omi), reused as is.
import * as THREE from "three";
import { REAL, REAL_LIGHT, realSkies, SKY_HORIZON, SKY_HORIZON_AZ, MTN_FILL, WATER_T } from "./real";
import { Pen, bodyFront, bodySide, carryFront, CarryStyle, soldier, KID, SKINS, fxNote, fxDrum, fxContact, fxBurst, fxStars, fxPuff, fxSplash, fxPuddle, fxExclaim, fxQuestion, fxSweat, fxAnger, Outfit, FrontOpts, SideOpts, Expr, INK, Hold } from "./toon";
import { LIGHTS, LOOK } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";
import { NOINK } from "./ink";
import { cloudHD, ctex } from "./paint";
import { buildSets, ORIGIN, propObject, ROOM_LIGHTS, LAMPS } from "./sets";
import { NIGHT_GLOW } from "./city";
import { Spec, ShotSpec, ActorSpec, Look, Act, Carried, camAt, V3 } from "./spec";
import { drawAnimal, isAnimal, ANIMAL_SIZE, AnimalOpts, AnimalMode } from "./animals";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 60) => Math.round(v * n) / n;

// ---------------- canvas pool (one canvas per distinct drawing) ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
class Pool {
  private live = new Map<string, Entry>(); private free: Entry[] = []; private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) { const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw }; this.reqs.push(r); return r; }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g)); e.tex.needsUpdate = true; this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
// StickRider 02/12: los animales se dibujan en un lienzo más ancho (1400 x 1000 unidades, mismo suelo)
const WIDE = (() => { const g = new THREE.PlaneGeometry(1400 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
// 28/12: lienzo grande (1400 x 1300 unidades, mismo suelo): personajes muy gordos y uno cargando a otro
const BIG = (() => { const g = new THREE.PlaneGeometry(1400 * SU, 1300 * SU); g.translate(0, (1275 - 650) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(BODY, this.mat); this.mesh.customDepthMaterial = this.dmat;
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.receiveShadow = true; this.mesh.visible = false; this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null; isBlob = false;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat); this.mesh.visible = false; this.mesh.layers.set(NOINK); parent.add(this.mesh);
  }
  bind() {
    const t = this.r?.tex; if (!t) return;
    if (this.isBlob) {
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    } else { this.mat.map = t; this.mesh.material = this.mat; this.mesh.renderOrder = 0; }
  }
}

// ---------------- the cast ----------------
const COATS = ["#3f6fb5", "#8c3b4a", "#5d7a3a", "#b5653f", "#2f5f6a", "#7b5ac9", "#c28a2c", "#4a5a8c"];
const DRESSES = ["#d9a441", "#c25a7a", "#5a8fc2", "#6aa05a", "#e07a4a"];
const HAIRS = ["#5a3b2a", "#2a201a", "#8a5a2c", "#b08040", "#3a2a24"];
/** 07/12: colores con nombre que puede elegir el guionista para el vestuario de cada personaje */
export const COSTUME_COLORS: Record<string, string> = {
  red: "#c8323a", blue: "#2f5fa5", green: "#3f7a3a", yellow: "#e8b830", purple: "#6a3a9a", brown: "#7a5232",
  black: "#26242c", white: "#ecebe6", gray: "#7a7f88", orange: "#e0782c", pink: "#d86a9a", navy: "#24305a", gold: "#d9a92c", teal: "#2a7a7a",
};
export const outfitOf = (look: Look, v = 0, shoes?: string, costume?: { color?: string; accessory?: string }): Outfit => {
  const o = baseOutfit(look, v, shoes), c = COSTUME_COLORS[costume?.color ?? ""], acc = costume?.accessory ?? "";
  if (c) {   // el color principal va a la prenda que más se ve
    if (o.dress && !["queen", "nurse"].includes(look)) o.dress = c;
    else if (o.cape) o.cape = c;
    else if (!["scientist", "doctor", "chef", "priest", "monk"].includes(look)) o.jacket = c;
    else if (o.hat === "cap" || o.hat === "hood" || o.hat === "beret") o.cap = c;
  }
  if (acc === "glasses") o.glasses = true;
  else if (acc === "beard") { o.beard = o.hair && o.hat === "hair" ? o.hair : HAIRS[(v + 1) % 5]; o.moustache = o.beard; }
  else if (acc === "moustache") o.moustache = HAIRS[v % 5];
  else if (acc === "eyepatch") o.eyepatch = true;
  else if (acc === "cape") o.cape = o.cape ?? "#8a2a3a";
  else if (acc === "tie") o.tie = o.tie ?? "#c8323a";
  else if (acc === "apron") o.apron = "#f2efe6";
  else if (acc === "hat" && (o.hat === "hair" || !o.hat)) { o.hat = Number(v) % 2 ? "bowler" : "tophat"; o.cap = "#2e2a36"; }
  return o;
};
const baseOutfit = (look: Look, v = 0, shoes?: string): Outfit => {
  const skin = SKINS[v % 4];
  let o: Outfit;
  switch (look) {
    case "townswoman": o = { jacket: COATS[(v + 3) % 8], pants: "#3b3f52", boots: "#4a3426", skin, hat: v % 3 === 0 ? "bonnet" : "hair", hair: HAIRS[v % 5], dress: DRESSES[v % 5] }; break;
    case "noble": o = { jacket: ["#5b2c6f", "#2c3e6f", "#6f2c2c"][v % 3], pants: "#2a2a35", boots: INK, skin, hat: "tophat", sash: "#e8c45a", buttons: "#e8c45a", moustache: v % 2 ? "#4a3020" : undefined, build: "stout" }; break;
    case "musician": o = { jacket: ["#d0453a", "#2f8a6a", "#e0a030"][v % 3], pants: "#3b3f52", boots: "#4a3426", skin, hat: "cap", cap: ["#2f5fa5", "#c8323a", "#5a3b8a"][v % 3] }; break;
    case "priest": o = { jacket: "#2b2b3a", pants: "#2b2b3a", boots: INK, skin, hat: "hair", hair: "#9a9aa0", dress: "#2b2b3a", collar: true }; break;
    case "soldier": o = soldier(v); break;
    case "kid": o = { ...KID, jacket: COATS[v % 8], skin }; break;
    case "king": o = { jacket: "#8a2a3a", pants: "#2a2a35", boots: INK, skin, hat: "crown", sash: "#f2c23a", buttons: "#f2c23a", moustache: v % 2 ? undefined : "#6a4a2a", build: "stout",
      cape: "#b8202e", beard: v % 3 === 2 ? "#6a4a2a" : undefined }; break;
    case "queen": o = { jacket: "#5a2a7a", pants: "#2a2a35", boots: INK, skin, hat: "crown", dress: "#7a3a9a", cape: "#3a2a6a" }; break;
    case "worker": o = { jacket: ["#3f6fb5", "#b5653f", "#5d7a3a"][v % 3], pants: "#3b3f52", boots: "#4a3426", skin, hat: v % 2 ? "helmet" : "cap", cap: v % 2 ? "#e8b830" : "#5a4a3a", moustache: v % 3 === 1 ? "#4a3426" : undefined }; break;
    case "suit": o = { jacket: ["#2c3448", "#3a3a3a", "#4a3a2c"][v % 3], pants: "#22252e", boots: INK, skin, hat: "hair", hair: HAIRS[v % 5], buttons: "#d9dde0", moustache: v % 4 === 2 ? "#3a2a24" : undefined,
      tie: ["#c8323a", "#2f5fa5", "#7a2a5a", "#3f7a3a"][v % 4], glasses: v % 5 === 3 }; break;
    case "woman": o = { jacket: COATS[(v + 5) % 8], pants: "#3b3f52", boots: "#4a3426", skin, hat: "hair", hair: HAIRS[(v + 2) % 5], dress: DRESSES[(v + 1) % 5] }; break;
    case "scientist": case "doctor": o = { jacket: "#f2f2f2", pants: "#3b3f52", boots: INK, skin, hat: "hair", hair: v % 2 ? "#9a9aa0" : HAIRS[v % 5], buttons: "#b0b4bc", moustache: v % 3 === 0 ? "#6a6a6a" : undefined,
      glasses: look === "scientist" ? v % 3 !== 1 : v % 3 === 2, tie: look === "doctor" ? "#2f5fa5" : undefined }; break;
    case "sailor": o = { jacket: "#2a4a8a", pants: "#f2f2f2", boots: INK, skin, hat: "cap", cap: "#f2f2f2", belt: "#f2f2f2", beard: v % 4 === 3 ? "#7a7a80" : undefined }; break;
    case "pilot": o = { jacket: "#7a5a3a", pants: "#4a4a3a", boots: INK, skin, hat: "helmet", cap: "#5a4030" }; break;
    case "farmer": o = { jacket: ["#c28a2c", "#6a8a3a", "#8a5a3a"][v % 3], pants: "#3a4a6a", boots: "#4a3426", skin, hat: "cap", cap: "#b08040", moustache: v % 2 ? "#5a3b2a" : undefined }; break;
    case "cowboy": o = { jacket: ["#c8503a", "#3f6fb5", "#d9c49a", "#5d7a3a", "#8c3b4a"][v % 5], pants: ["#3a4a6a", "#6a5a44"][v % 2], boots: "#5a3b22", skin,
      hat: "cowboy", cap: ["#a8743a", "#6a4a2c", "#d4b07a", "#3a2a22"][v % 4], vest: v % 3 === 2 ? undefined : ["#6a4a2c", "#2e2a26", "#8a6a3a"][v % 3],
      bandana: v % 2 ? "#c8323a" : "#3a6ab0", moustache: v % 3 === 1 ? HAIRS[v % 5] : undefined }; break;
    case "sheriff": o = { jacket: ["#e8dcc0", "#a8c0d8", "#d9c49a"][v % 3], pants: "#3a3a44", boots: "#3a2a1c", skin, hat: "cowboy", cap: ["#2e2a26", "#6a4a2c"][v % 2],
      vest: "#2e2a26", badge: true, moustache: v % 2 ? undefined : "#4a3020", build: v % 3 === 1 ? "stout" : undefined }; break;
    // ---- 07/12: vestuario nuevo ----
    case "knight": o = { jacket: "#8a929c", pants: "#5a6068", boots: "#3a3e44", skin, hat: "knight", plume: ["#c8323a", "#2f5fa5", "#e8b830"][v % 3], armor: true,
      cape: ["#8a2a3a", "#24305a", "#3f6a3a"][v % 3], moustache: v % 3 === 1 ? "#4a3020" : undefined }; break;
    case "judge": o = { jacket: "#1e1c24", pants: "#1e1c24", boots: INK, skin, hat: "wig", hair: "#f2efe6", dress: "#1e1c24", collar: true, glasses: v % 2 === 1, build: "stout" }; break;
    case "pirate": o = { jacket: ["#8a2a3a", "#24305a", "#2e2a26"][v % 3], pants: "#3a3430", boots: "#2a201a", skin, hat: "tricorn", stripes: v % 2 ? undefined : "#f2efe6",
      belt: "#5a3b22", eyepatch: v % 3 === 0, beard: v % 3 === 1 ? "#2a201a" : undefined, moustache: v % 3 === 1 ? "#2a201a" : undefined, sword: true }; break;
    case "explorer": o = { jacket: "#b8a070", pants: "#7a6a4a", boots: "#4a3426", skin, hat: "pith", cap: "#e2d3a8", belt: "#5a3b22", moustache: v % 2 ? undefined : HAIRS[v % 5] }; break;
    case "monk": o = { jacket: ["#7a5636", "#4a4a52", "#9a8a68"][v % 3], pants: "#4a3a28", boots: "#4a3426", skin, hat: "hood", cap: ["#5a3e24", "#34343a", "#7a6a4a"][v % 3],
      dress: ["#7a5636", "#4a4a52", "#9a8a68"][v % 3], belt: "#e8d8a8" }; break;
    case "police": o = { jacket: "#24305a", pants: "#1e2438", boots: INK, skin, hat: "police", cap: "#24305a", buttons: "#e8c45a", badge: true, tie: "#16171b",
      moustache: v % 2 ? "#3a2a24" : undefined }; break;
    case "chef": o = { jacket: "#f2f2ee", pants: "#3a3a44", boots: INK, skin, hat: "toque", buttons: "#3a3a44", apron: "#f7f7f2", moustache: v % 2 ? "#4a3020" : undefined }; break;
    case "pharaoh": o = { jacket: "#f2ead2", pants: "#f2ead2", boots: "#c8a24a", skin: SKINS[3 - (v % 2)], hat: "nemes", sash: "#2a4a9a", buttons: "#e8c45a", dress: v % 2 ? "#f2ead2" : undefined }; break;
    case "roman": o = { jacket: "#a83a32", pants: "#6a4a2c", boots: "#5a3b22", skin, hat: "roman", armor: true, cape: v % 2 ? "#a83a32" : undefined, sword: true }; break;
    case "nurse": o = { jacket: "#f2f2ee", pants: "#f2f2ee", boots: "#f2f2ee", skin, hat: "hair", hair: HAIRS[v % 5], dress: "#dfe9f2", buttons: "#c8323a", apron: "#ffffff" }; break;
    case "artist": o = { jacket: ["#3a6ab0", "#7a3a5a", "#2e2a26"][v % 3], pants: "#3a3a44", boots: "#4a3426", skin, hat: "beret", cap: ["#2e2a26", "#c8323a"][v % 2],
      moustache: v % 2 ? HAIRS[v % 5] : undefined, beard: v % 3 === 2 ? HAIRS[v % 5] : undefined }; break;
    case "detective": o = { jacket: "#9a7a52", pants: "#3a3a44", boots: INK, skin, hat: "bowler", cap: "#3a3430", tie: "#7a2a2a", moustache: v % 2 ? "#3a2a24" : undefined }; break;
    default: o = { jacket: COATS[v % 8], pants: ["#3b3f52", "#5a4a3a", "#2f3a4a"][v % 3], boots: "#4a3426", skin, hat: v % 3 === 0 ? "cap" : "hair", cap: ["#8a5a2c", "#3a4a5a", "#5a3a2a"][v % 3], hair: HAIRS[v % 5],
      moustache: v % 4 === 1 ? "#4a3426" : undefined, beard: v % 9 === 4 ? HAIRS[(v + 1) % 5] : undefined, build: v % 5 === 2 ? "stout" : undefined };
  }
  if (o.hat === "hair" && !o.hairStyle) {   // 12/12: peinados distintos (antes todos el mismo casquito)
    const fem = !!o.dress || look === "woman" || look === "townswoman" || look === "nurse";
    const st = fem ? (["long", "bun", "long", "curly", "short"] as const)[v % 5]
      : (["short", "spiky", "short", "bald", "curly", "short", "spiky"] as const)[v % 7];
    o.hairStyle = look === "priest" ? (v % 2 ? "bald" : "short") : st;
  }
  return shoes ? { ...o, boots: shoes } : o;
};
/** 12/12: la multitud no hace toda lo mismo: cada persona varía un poco la acción y la cara de la línea */
const crowdAct = (act: Act | undefined, r: number): Act | undefined => {
  if (act === "cheer") return r < 0.14 ? "jump" : r < 0.24 ? "wave" : r < 0.3 ? "stand" : act;
  if (act === "stand" || act === undefined) return r < 0.08 ? "think" : r < 0.13 ? "wave" : act;
  if (act === "cower") return r < 0.25 ? "stand" : act;
  return act;
};
const crowdExpr = (e: Expr, r: number): Expr => {
  const fam: Partial<Record<Expr, Expr[]>> = {
    neutral: ["neutral", "neutral", "smile", "stern", "smile_closed"], shock: ["shock", "shock", "nervous", "shock", "pained"],
    laugh: ["laugh", "grin", "laugh", "relief_open", "smile_closed"], grin: ["grin", "laugh", "smile", "grin"], stern: ["stern", "stern", "neutral", "pained"],
    nervous: ["nervous", "shock", "nervous", "pained"], smile: ["smile", "smile_closed", "grin", "neutral"],
    angry: ["angry", "stern", "angry", "suspicious"], sad: ["sad", "pained", "sad", "neutral"], suspicious: ["suspicious", "stern", "suspicious", "neutral"],
  };
  const l = fam[e]; return l ? l[Math.floor(r * l.length) % l.length] : e;
};
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

type Placed = { key: string; draw: (p: Pen) => void; x: number; y: number; z: number; mirror: boolean; size: [number, number, number]; scale: number; wide?: boolean; big?: boolean; pop?: [number, number, number]; lean?: number };
type FxPlaced = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; blob?: boolean };

const actAt = (a: ActorSpec, f: number): Act => { let act = a.act ?? "stand"; for (const [t, x] of a.actAt ?? []) if (f >= t) act = x; return act; };
/** 19/12: objeto en la mano en el cuadro f (null = manos libres) */
const holdAt = (a: ActorSpec, f: number): Hold | null => { let h: Hold | null = (a.hold as Hold) ?? null; for (const [t, x] of a.holdAt ?? []) if (f >= t) h = (x as Hold) ?? null; return h; };
/** 28/12: contextura (gordo, flaco) y a quién lleva cargado en el cuadro f */
const bodyAt = (a: ActorSpec, f: number) => { let b = a.body; for (const [t, x] of a.bodyAt ?? []) if (f >= t) b = x; return b; };
const carryAt = (a: ActorSpec, f: number) => { let c: Carried | null = null; for (const [t, x] of a.carryAt ?? []) if (f >= t) c = x; return c; };
const withBody = (o: Outfit, b?: string): Outfit => (b === "fat" || b === "thin" ? { ...o, build: b } : b === "normal" && o.build === "stout" ? { ...o, build: undefined } : o);
/** 31/12: boca al hablar: por cada palabra del diálogo, cada sílaba abre (2, a veces 1) y cierra; entre palabras, la boca del gesto */
const talkAt = (a: ActorSpec, fs: number): number => {
  for (const [f0, f1, ns] of a.talk ?? []) if (fs >= f0 && fs < f1) {
    const d = (f1 - f0) / Math.max(1, ns), j = Math.floor((fs - f0) / d), u = (fs - f0 - j * d) / d;
    if (d < 3) return j % 2 ? 1 : 2;
    return u < 0.25 || u > 0.8 ? 1 : hh(f0 + j, 5) < 0.3 ? 1 : 2;
  }
  return 0;
};
const exprAt = (a: ActorSpec, f: number): Expr => { let e = a.expr ?? "neutral"; for (const [t, x] of a.exprAt ?? []) if (f >= t) e = x; return e; };
/** eyelid: a 4-frame blink every 0.5-2.3 s per character */
const LID = [0.5, 1, 1, 0.5];
const lidAt = (f: number, i: number) => {
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) { const k = f - s; if (k >= 0 && k < 4) return LID[k]; s += Math.round(75 + 55 * hh(i * 31 + n, 13)); }   // 28/12: un parpadeo cada 2,5-4,3 s
  return 0;
};

/** 28/12: mirada: cada 1,5-3,5 s elige otro punto; los OJOS van primero (en 3 cuadros) y la cabeza los sigue 6 cuadros después */
const gazeAt = (f: number, i: number, bias: number): { look: number; tilt: number } => {
  let s = -Math.round(40 * hh(i, 21)), a = 0, b = 0;
  const pick = (n: number) => { const r = hh(i * 17 + n, 23); return r < 0.45 ? bias * 0.8 : r < 0.72 ? -0.9 : 0.9; };
  for (let n = 0; n < 400; n++) { const e = s + 45 + Math.round(60 * hh(i * 13 + n, 25)); if (f < e) { a = n ? pick(n - 1) : 0; b = pick(n); break; } s = e; }
  const u = (d: number, l: number) => { const k = Math.max(0, Math.min(1, d / l)); return k * k * (3 - 2 * k); };
  return { look: q(a + (b - a) * u(f - s, 3), 4), tilt: q(4.5 * (a + (b - a) * u(f - s - 6, 9)), 1) };
};
/** 28/12: rebote al cambiar de gesto o de acción: se achica (anticipa), se estira de más y asienta. [ancho, alto] */
const popAt = (a: ActorSpec, fs: number): [number, number, number] => {
  let last = -1e9;
  for (const [t] of [...(a.exprAt ?? []), ...(a.actAt ?? []), ...(a.bodyAt ?? [])] as [number, unknown][]) if (t <= fs && t > last) last = t;
  if (a.from !== undefined && a.from > 0 && a.from <= fs && a.from > last) last = a.from;
  const d = fs - last; if (d > 18) return [1, 1, d];
  const k = d < 3 ? -0.075 * (d + 1) / 3 : 0.085 * Math.exp(-(d - 3) / 4.5) * Math.cos((d - 3) * 0.72);
  return [1 - 0.7 * k, 1 + k, d];
};

/** 29/12: salto con peso. Cada salto: en el piso se agacha (amortigua la caída y toma impulso), despega estirado,
 *  vuela en parábola y cae. d = cuadros desde que empezó a saltar (arranca agachándose: anticipación). */
const JUMP_F = 24, JUMP_G = 0.34, JUMP_H = 0.46;
const jumpAt = (d: number) => {
  const u = (((d / JUMP_F) % 1) + 1) % 1;
  if (u < JUMP_G) { const e = Math.sin((Math.PI * u) / JUMP_G); return { y: 0, sx: 1 + 0.09 * e, sy: 1 - 0.15 * e, air: false }; }
  const s = (u - JUMP_G) / (1 - JUMP_G), st = s < 0.45 ? 0.11 * (1 - s / 0.45) : s > 0.8 ? 0.04 * (s - 0.8) / 0.2 : 0;
  return { y: JUMP_H * 4 * s * (1 - s), sx: 1 - 0.6 * st, sy: 1 + st, air: true };
};
/** 29/12: arranques y frenadas de un recorrido: cuadros que faltan para arrancar (pre, anticipación), desde que arrancó
 *  (post), desde que frenó (stop) y hacia dónde va o va a ir (dx, dz por cuadro). */
const ANT = 7;
const moveInfo = (a: ActorSpec, fs: number, len: number) => {
  const segs: [number, number, number, number][] = [];   // [f0, f1, dx, dz] de los tramos con movimiento
  if (a.path && a.path.length > 1) {
    const P = a.path;
    for (let k = 1; k < P.length; k++) {
      const dx = P[k][1] - P[k - 1][1], dz = P[k][2] - P[k - 1][2], n = Math.max(1, P[k][0] - P[k - 1][0]);
      if (Math.hypot(dx, dz) > 1e-3) segs.push([P[k - 1][0], P[k][0], dx / n, dz / n]);
    }
  } else if (a.to) {
    const w0 = a.walk ? a.walk[0] : (a.from ?? 0), w1 = a.walk ? a.walk[1] : len, n = Math.max(1, w1 - w0);
    if (Math.hypot(a.to[0] - a.x, a.to[1] - a.z) > 1e-3) segs.push([w0, w1, (a.to[0] - a.x) / n, (a.to[1] - a.z) / n]);
  }
  let pre = 1e9, post = 1e9, stop = 1e9, dx = 0, dz = 0, sx = 0, sz = 0;
  for (let i = 0; i < segs.length; i++) {
    const [f0, f1, vx, vz] = segs[i];
    const start = i === 0 || segs[i - 1][1] < f0, end = i === segs.length - 1 || segs[i + 1][0] > f1;
    if (start && f0 > fs && f0 - fs <= ANT && f0 - fs < pre) { pre = f0 - fs; dx = vx; dz = vz; }
    if (start && f0 <= fs && fs - f0 < post) post = fs - f0;
    if (end && f1 <= fs && fs - f1 < stop) { stop = fs - f1; sx = vx; sz = vz; }
    if (fs >= f0 && fs < f1) { dx = vx; dz = vz; }
  }
  return { pre, post, stop, dx, dz, sx, sz };
};

// ---------------- world ----------------
export class World {
  root = new THREE.Group();
  /** 22/12: decorado del set (para la capa de personajes de Blender se oculta: el fondo lo hace Blender) */
  setsGroup = new THREE.Group();
  private pool = new Pool(); private actors: Actor[] = []; private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private warm: THREE.PointLight[] = [];
  private lampLights: THREE.PointLight[] = []; private halos?: THREE.Points;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial; private fog = new THREE.Fog("#bccbec", 25, 420);
  private clouds: THREE.Mesh[] = []; private cloudMaps: Record<"day" | "golden" | "night", THREE.Texture[]>;
  private props = new THREE.Group(); private propKey = "";
  // StickRider 26/11: cielo de noche (estrellas + luna) y partículas de ambiente (nieve, arena, polvo dorado)
  private stars!: THREE.Points; private moon!: THREE.Mesh; private parts!: THREE.Points; private partMat!: THREE.PointsMaterial;
  private skies: Record<string, THREE.Texture> | null = null;
  private sunDir = new THREE.Vector3(); private frustum = new THREE.Frustum(); private m4 = new THREE.Matrix4(); private sph = new THREE.Sphere();

  constructor(private spec: Spec) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el)); gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK); R.add(this.sky);
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    R.add(this.hemi, this.sun, this.sun.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)), night: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.night.cloud)) };
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      m.layers.set(NOINK); m.userData.k = i; this.clouds.push(m); R.add(m);
    }
    REAL.on = spec.look === "real";   // 03/12: mundo con materiales reales y cielo HDRI (personajes siguen dibujados)
    if (REAL.on) {   // 07/12: luz cálida de la lámpara y la vela del cuarto (solo se prende de noche en el cuarto)
      const [rx, rz] = ORIGIN.room;
      for (const [x, y, z] of ROOM_LIGHTS) { const pl = new THREE.PointLight("#ffa850", 0, 14, 1.4); pl.position.set(rx + x, y, rz + z); this.warm.push(pl); R.add(pl); }
    }
    if (REAL.on) this.skies = realSkies();
    R.add(this.setsGroup); buildSets(this.setsGroup);
    R.add(this.props);
    if (REAL.on) {   // 08/12: faroles y antorchas de noche — 4 luces cálidas que se ponen en los más cercanos a la toma + halos
      for (let i = 0; i < 4; i++) { const pl = new THREE.PointLight("#ffb060", 0, 11, 2); this.lampLights.push(pl); R.add(pl); }
      const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, "rgba(255,236,190,1)"); gr.addColorStop(0.12, "rgba(255,200,120,0.75)"); gr.addColorStop(0.4, "rgba(255,160,70,0.22)"); gr.addColorStop(1, "rgba(255,140,50,0)");
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
      const hg = new THREE.BufferGeometry(); hg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(LAMPS.flatMap(([x, y, z]) => [x, y, z])), 3));
      this.halos = new THREE.Points(hg, new THREE.PointsMaterial({ map: tx, size: 3.0, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      this.halos.layers.set(NOINK); this.halos.frustumCulled = false; this.halos.renderOrder = 2; this.halos.visible = false; R.add(this.halos);
    }
    const dot = (soft: number) => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!;
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(soft, "rgba(255,255,255,0.9)"); gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    { const n = 700, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const a = hh(i, 1) * Math.PI * 2, e = 0.12 + hh(i, 2) * 1.35; pos.set([Math.cos(a) * Math.cos(e) * 1000, Math.sin(e) * 1000, Math.sin(a) * Math.cos(e) * 1000], i * 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      this.stars = new THREE.Points(g, new THREE.PointsMaterial({ map: dot(0.3), size: 3.2, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false, color: "#fffbe8" }));
      this.stars.layers.set(NOINK); this.stars.frustumCulled = false; this.stars.renderOrder = -0.5; R.add(this.stars);
      this.moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: dot(0.82), color: "#fff6d8", transparent: true, depthWrite: false, fog: false }));
      this.moon.layers.set(NOINK); this.moon.renderOrder = -0.5; R.add(this.moon); }
    { const n = 420, g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      this.partMat = new THREE.PointsMaterial({ map: dot(0.45), size: 0.07, transparent: true, depthWrite: false, fog: true });
      this.parts = new THREE.Points(g, this.partMat); this.parts.layers.set(NOINK); this.parts.frustumCulled = false; R.add(this.parts); }
  }

  /** 22/12: capa de personajes para Blender: sin decorado, cielo, nubes, estrellas ni luna; fondo transparente.
   *  Quedan los personajes, sus sombras de contacto, los objetos de la toma, los efectos y las partículas. */
  bgOff(scene: THREE.Scene) {
    this.setsGroup.visible = false; this.sky.visible = false; this.stars.visible = false; this.moon.visible = false;
    for (const m of this.clouds) m.visible = false;
    if (this.halos) this.halos.visible = false;
    scene.background = null;
  }

  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  /** pose the world for shot s at frame f (absolute). Returns the camera look point (for the lens focus). */
  update(s: ShotSpec, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const fs = f - s.a, t = f / this.spec.fps, L = LIGHTS[s.light], K = LOOK[s.light];
    WATER_T.value = t;   // 15/12: las olas del mar se mueven con el video
    const [ox, oz] = ORIGIN[s.set], W = (p: V3) => V(p[0] + ox, p[1], p[2] + oz);
    // ---- camera ----
    const c = camAt(s, fs);
    cam.position.copy(W(c.pos)); cam.up.set(0, 1, 0); cam.lookAt(W(c.look));
    if (c.roll) cam.rotateZ((c.roll * Math.PI) / 180);   // 15/12: escora del barco
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cam.layers.enable(NOINK);
    const focus = W(c.look), dist = cam.position.distanceTo(focus);
    // ---- sun: camera-relative, frozen per shot (from the shot's first camera key) ----
    const c0 = camAt(s, 0), fw = W(c0.look).sub(W(c0.pos)).setY(0).normalize();
    const az = THREE.MathUtils.degToRad(L.az), el = THREE.MathUtils.degToRad(L.el);
    const hor = fw.clone().applyAxisAngle(V(0, 1, 0), -az);
    this.sunDir.copy(hor).multiplyScalar(Math.cos(el)).setY(Math.sin(el)).normalize();
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    this.sun.position.copy(focus).addScaledVector(this.sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera; sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog, clouds ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    // ---- noche: estrellas y luna; ambiente: partículas según el lugar ----
    const night = s.light === "night";
    this.stars.visible = night; this.stars.position.copy(cam.position);
    this.moon.visible = night;
    for (const gm of NIGHT_GLOW) (gm as THREE.MeshStandardMaterial).emissiveIntensity = night ? 1.6 : 0;   // 06/12: ventanas encendidas
    if (night) {
      const md = this.sunDir.clone().setY(0).normalize().multiplyScalar(-1).applyAxisAngle(V(0, 1, 0), 0.5);
      this.moon.position.copy(cam.position).addScaledVector(md, 900).setY(cam.position.y + 330);
      this.moon.scale.setScalar(70); this.moon.lookAt(cam.position);
    }
    {
      const kind = s.set === "snow" ? "snow" : (s.set === "desert" || s.set === "western") ? "sand" : (s.light === "golden" && s.set !== "room" && s.set !== "city") ? "dust" : night && s.set !== "room" && s.set !== "city" && s.set !== "sea" ? "firefly" : "";
      this.parts.visible = !!kind;
      if (kind) {
        const arr = (this.parts.geometry.getAttribute("position") as THREE.BufferAttribute).array as Float32Array;
        const fw2 = V(0, 0, 0); cam.getWorldDirection(fw2); fw2.setY(0).normalize();
        const cx = cam.position.x + fw2.x * 7, cz = cam.position.z + fw2.z * 7, n = arr.length / 3;
        const BX = 16, BZ = 16, BY = kind === "sand" ? 2.2 : 9;
        for (let i = 0; i < n; i++) {
          let x = hh(i, 11) * BX, y = hh(i, 12) * BY, z = hh(i, 13) * BZ;
          if (kind === "snow") { y -= t * (0.9 + 0.5 * hh(i, 14)); x += 0.35 * Math.sin(t * 0.9 + i); }
          else if (kind === "sand") { x += t * (5 + 3 * hh(i, 14)); y += 0.2 * Math.sin(t * 2 + i); }
          else if (kind === "dust") { x += 0.25 * Math.sin(t * 0.3 + i); y += t * 0.08 + 0.2 * Math.sin(t * 0.5 + i * 2); }
          else { x += 0.6 * Math.sin(t * 0.7 + i); y = 0.4 + (y % 2.5) + 0.3 * Math.sin(t * 1.3 + i); }
          const m = (v: number, L: number) => ((v % L) + L) % L;
          arr[i * 3] = cx - BX / 2 + m(x, BX); arr[i * 3 + 1] = m(y, BY); arr[i * 3 + 2] = cz - BZ / 2 + m(z, BZ);
        }
        (this.parts.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
        this.partMat.size = kind === "snow" ? 0.09 : kind === "sand" ? 0.05 : kind === "dust" ? 0.045 : 0.08;
        this.partMat.color.set(kind === "snow" ? "#ffffff" : kind === "sand" ? "#f3d9a0" : kind === "dust" ? "#ffe2a8" : "#fff27a");
        this.partMat.opacity = kind === "sand" ? 0.55 : kind === "dust" ? 0.6 : 0.95;
      }
    }
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar; scene.fog = this.fog; scene.background = null;
    if (this.skies) {
      // mundo real: el cielo de verdad ilumina, se refleja y se ve de fondo; la niebla solo para la distancia
      const RL = REAL_LIGHT[s.light], sky = this.skies[s.light];
      scene.environment = s.set === "room" ? this.skies.interior : sky; scene.environmentIntensity = RL.env;
      const roomNight = s.set === "room" && night;   // 07/12: de noche el cuarto queda en penumbra con la lámpara prendida
      if (roomNight) scene.environmentIntensity = 0.32;
      ROOM_LIGHTS.forEach(([, , , k], i) => { if (this.warm[i]) this.warm[i].intensity = roomNight ? 26 * k : 0; });
      scene.background = sky; scene.backgroundIntensity = RL.bg; scene.backgroundBlurriness = 0;
      const yaw = Math.atan2(this.sunDir.x, this.sunDir.z);
      scene.backgroundRotation.set(0, yaw, 0); scene.environmentRotation.set(0, yaw, 0);
      this.sky.visible = false; this.stars.visible = false; this.moon.visible = false;
      for (const m of this.clouds) m.visible = false;
      this.sun.intensity = RL.sun; this.hemi.intensity = RL.hemi;
      { // 08/12: de noche los faroles y antorchas cercanos iluminan de verdad (piso, paredes, personajes) y tienen halo
        const near = night && s.set !== "room" ? LAMPS.map((L, i) => ({ L, i, d: Math.hypot(L[0] - focus.x, L[2] - focus.z) })).filter((o) => o.d < 40).sort((p, q) => p.d - q.d) : [];
        this.lampLights.forEach((pl, k) => {
          const o = near[k];
          if (!o) { pl.intensity = 0; return; }
          const [x, y, z, kind] = o.L;
          pl.position.set(x, y - (kind ? 0 : 0.25), z);
          pl.color.set(kind ? "#ff9a40" : "#ffb868");
          pl.intensity = kind ? 16 * (0.85 + 0.1 * Math.sin(t * 11 + o.i) + 0.05 * Math.sin(t * 23 + o.i * 3)) : 22;
        });
        if (near.length) { scene.environmentIntensity *= 0.55; this.hemi.intensity *= 0.5; }   // la noche con faroles: más oscura, así se ven los charcos de luz
        if (this.halos) this.halos.visible = night && s.set !== "room";
      }
      this.fog.near = Math.max(60, L.fogNear * 2.5); this.fog.far = Math.max(700, L.fogFar * 2.5);
      // 09/12: la niebla de distancia toma el color del horizonte del cielo de verdad (de día y al atardecer), así
      // las montañas y lo lejano se funden con el cielo que tienen detrás (perspectiva aérea)
      const hz = SKY_HORIZON[s.light];
      if (hz && !night && s.set !== "room") { this.fog.color.copy(hz).multiplyScalar(RL.bg); }
      const hzAz = SKY_HORIZON_AZ[s.light];
      if (hzAz && s.light === "golden" && s.set !== "room") {   // 20/12: atardecer: el horizonte que la cámara tiene adelante
        const f2 = W(c.look).sub(cam.position).setY(0).normalize(), sd = this.sunDir.clone().setY(0).normalize();
        const deg = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(f2.dot(sd), -1, 1))) / 10;
        const i0 = Math.min(17, Math.floor(deg)), k = Math.min(1, deg - i0);
        this.fog.color.copy(hzAz[i0]).lerp(hzAz[i0 + 1], k).multiplyScalar(RL.bg);
      }
      MTN_FILL.value = night ? 0.02 : s.light === "golden" ? 0.3 : 0.25;
      this.sun.shadow.radius = 4; this.sun.shadow.blurSamples = 16;
    }
    for (const m of this.clouds) {
      const i = m.userData.k as number, a = (i / 10) * Math.PI * 2 + 0.3 + t * 0.004, d = 620 + (i % 3) * 60, w = 130 + (i % 4) * 30;
      m.position.set(cam.position.x + Math.cos(a) * d, 120 + (i % 4) * 38, cam.position.z + Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4];
    }
    // ---- props of this shot ----
    const pk = `${this.spec.shots.indexOf(s)}`;
    if (pk !== this.propKey) {
      this.props.clear();
      for (const p of s.props ?? []) {
        const tpl = propObject(p);
        if (!tpl) continue;
        const o = tpl.clone(); o.position.copy(W([p.x, p.y ?? 0, p.z]));   // 15/12: y = cubierta del barco o.rotation.y = p.yaw ?? 0; o.scale.setScalar(p.s ?? 1);
        o.traverse((m) => { const mm = m as THREE.Mesh; if (mm.isMesh) { mm.castShadow = true; mm.receiveShadow = true; } });
        this.props.add(o);
      }
      this.propKey = pk;
    }
    // ---- cast ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const light2D = (mirror: boolean) => {
      const sx = this.sunDir.dot(right) * (mirror ? -1 : 1), sy = -this.sunDir.y;
      return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
    };
    const places: Placed[] = [], fx: FxPlaced[] = [];
    const contact = (x: number, z: number, sc2: number, y = 0, wd = 0.6) => {
      const col = s.light === "golden" ? "#7a6a8a" : s.light === "night" ? "#30304a" : "#5a5a78";
      fx.push({ key: `blob|contact|${col}`, cw: 128, ch: 128, draw: (p) => fxContact(p, col), x, y: y + 0.022, z, w: wd * sc2, h: (wd > 0.6 ? 0.5 : 0.45) * sc2, flat: true, blob: true });
    };
    const person = (a: ActorSpec, idx: number, fx2: number) => {
      if (a.from !== undefined && fs < a.from) return;
      if (a.hidden && a.hidden.some(([h0, h1]) => fs >= h0 && fs < h1)) return;   // 07/12: salió de cuadro
      let lx = a.x, lz = a.z, vx = 0, vz = 0;
      if (a.path && a.path.length) {   // 07/12: recorrido por puntos (entrar, dar pasos, salir corriendo)
        const P = a.path;
        if (fs <= P[0][0]) { lx = P[0][1]; lz = P[0][2]; }
        else if (fs >= P[P.length - 1][0]) { lx = P[P.length - 1][1]; lz = P[P.length - 1][2]; }
        else for (let k = 1; k < P.length; k++) if (fs <= P[k][0]) {
          const d = Math.max(1, P[k][0] - P[k - 1][0]), u = (fs - P[k - 1][0]) / d;
          lx = P[k - 1][1] + (P[k][1] - P[k - 1][1]) * u; lz = P[k - 1][2] + (P[k][2] - P[k - 1][2]) * u;
          vx = (P[k][1] - P[k - 1][1]) / d; vz = (P[k][2] - P[k - 1][2]) / d;
          break;
        }
      } else {
        const len = Math.max(1, s.b - s.a), w0 = a.walk ? a.walk[0] : (a.from ?? 0), w1 = a.walk ? a.walk[1] : len;
        const u = a.to ? Math.min(1, Math.max(0, (fs - w0) / Math.max(1, w1 - w0))) : 0;
        if (a.to) { lx = a.x + (a.to[0] - a.x) * u; lz = a.z + (a.to[1] - a.z) * u; if (u > 0 && u < 1) { vx = (a.to[0] - a.x) / Math.max(1, w1 - w0); vz = (a.to[1] - a.z) / Math.max(1, w1 - w0); } }
      }
      const act0 = actAt(a, fs), expr = exprAt(a, fs), seed = (idx % 7) + 1, ph = hh(idx, 3);
      const tt = fx2 / this.spec.fps;
      // 07/12: temblar de miedo (sacudida rápida), saltar (rebote)
      if (act0 === "cower") lx += 0.025 * Math.sin(fs * 2.3 + idx);
      // 29/12: anticipación y peso — antes de arrancar a caminar/correr se agacha y se echa para atrás; al arrancar se
      // estira y se inclina hacia donde va; al frenar se asienta. El salto se agacha, despega, vuela y cae amortiguando.
      const mv = moveInfo(a, fs, s.b - s.a);
      let js = -1;
      if (act0 === "jump") { js = a.act === "jump" ? (a.from ?? 0) : 0; let cur = a.act ?? "stand"; for (const [t, x] of a.actAt ?? []) if (t <= fs) { if (x === "jump" && cur !== "jump") js = t; cur = x; } }
      const jp = act0 === "jump" && mv.pre > ANT ? jumpAt(fs - js + (idx >= 100 ? Math.floor(JUMP_F * hh(idx, 41)) : 0)) : null;
      const hop = jp ? jp.y : 0;
      const x = lx + ox, z = lz + oz, sc2 = a.scale ?? 1, y0 = (a.y0 ?? 0) + hop;
      if (!this.frustum.intersectsSphere(this.sph.set(V(x, y0 + 1.1 * sc2, z), 3))) return;
      const d = cam.position.distanceTo(V(x, 1.2, z)) / sc2, [w, h, k] = tier(d);
      const moving = Math.hypot(vx, vz) > 1e-4;
      // si se mueve y no lo dice el guion, camina (o corre si va rápido); quieto, "walk"/"run" no tienen sentido
      const act = moving ? (act0 === "run" || Math.hypot(vx, vz) * this.spec.fps > 4.5 ? "run" : "walk") : (act0 === "walk" || act0 === "run" ? "stand" : act0);
      const o = withBody(outfitOf(a.look, a.v ?? idx, a.shoes, a.costume), bodyAt(a, fs)), okey = JSON.stringify(o);
      let pop = idx < 100 && !moving ? popAt(a, fs) : undefined, lean = 0;
      {   // 29/12: anticipación / arranque / frenada (lean: inclinación en el plano del dibujo, + = la cabeza va a la izquierda de la pantalla)
        const me = cam.matrixWorld.elements, lat = (vx2: number, vz2: number) => { const n = Math.hypot(vx2, vz2); return n > 1e-6 ? (vx2 * me[0] + vz2 * me[2]) / n : 0; };
        const fast = (u: number) => act0 === "run" || u * this.spec.fps > 4.5, D = Math.PI / 180;
        if (mv.pre <= ANT) {
          const e = Math.sin((Math.PI / 2) * (1 - mv.pre / ANT)), g = fast(Math.hypot(mv.dx, mv.dz)) ? 1.4 : 1;
          pop = [1 + 0.06 * g * e, 1 - 0.09 * g * e, 99]; lean = 5 * g * e * lat(mv.dx, mv.dz) * D;
        } else if (moving) {
          const g = act === "run" ? 1 : 0, k = Math.min(1, mv.post / 6), sm = k * k * (3 - 2 * k);
          lean = -(g ? 8 : 2.5) * sm * lat(vx, vz) * D;
          if (mv.post < 6) pop = [1 - 0.04 * (1 - k) * (1 + g), 1 + 0.06 * (1 - k) * (1 + g), 99];
        } else if (mv.stop < 12) {
          const k = mv.stop, g = fast(Math.hypot(mv.sx, mv.sz)) ? 1 : 0.45, e = Math.exp(-k / 3.2) * Math.cos(k * 0.75);
          lean = -7 * g * e * lat(mv.sx, mv.sz) * D; pop = [1 + 0.05 * g * Math.max(0, e), 1 - 0.07 * g * Math.max(0, e), 99];
        }
        if (jp) pop = [jp.sx, jp.sy, 99];
      }
      const gz = idx < 100 ? gazeAt(f, idx, a.facing ?? 0) : { look: 0, tilt: 0 };
      const blink = act === "dance" ? 0 : pop && pop[2] < 3 ? 1 : lidAt(f, idx);   // el cambio de gesto arranca con un parpadeo
      const tk = idx < 100 ? talkAt(a, fs) : 0;
      const n0 = places.length;
      if (isAnimal(a.look)) {
        // animales: siempre de perfil; miran hacia donde caminan o hacia quien les habla
        const mirror = a.mirror ?? (moving && Math.abs(vx) > 1e-4 ? vx < 0 : a.facing === -1);
        const mode: AnimalMode = act === "walk" || act === "run" ? "walk" : act === "dance" || act === "cheer" || act === "jump" ? "hop" : act === "sit" ? "sit" : act === "fall" ? "fall"
          : act === "wave" || act === "play" ? "wag" : "stand";
        const ao: AnimalOpts = { mode, phase: q((tt * (act === "run" ? 2.4 : mode === "walk" ? 1.3 : mode === "hop" ? 1.1 : 0.6) + ph) % 1, 24), expr, blink: blink >= 1 ? 1 : 0, light: light2D(mirror), v: a.v ?? idx };
        const sp = a.look;
        places.push({ key: `A|${sp}|${JSON.stringify(ao)}`, draw: (p) => drawAnimal(p, sp, ao), x, y: y0, z, mirror, size: [Math.round(w * 1400 / 600), h, k], scale: sc2, wide: true });
        contact(x, z, sc2, y0 - hop, ANIMAL_SIZE[sp].shadow);
        return;
      }
      // 07/12: si cruza el cuadro de costado, se lo dibuja de perfil caminando o corriendo (antes "se deslizaba" de frente)
      const across = moving && Math.abs(vx) > Math.abs(vz) * 0.8;
      const load = carryAt(a, fs);
      if (load && !isAnimal(load.look)) {   // 28/12: lleva a otra persona (en brazos o a caballito), con un balanceo de esfuerzo
        const o2 = { ...withBody(outfitOf(load.look, load.v ?? 0, undefined, load.costume), load.body), rifle: false, sword: false }, st: CarryStyle = load.style ?? "arms";
        const fa: FrontOpts = { expr, light: light2D(false), seed, facing: a.facing ?? 0, blink, look: gz.look, headTilt: gz.tilt, tilt: q(2.5 * Math.sin(2 * Math.PI * (tt * 0.8 + ph)), 1) };
        const fb: FrontOpts = { expr: load.expr ?? "nervous", light: light2D(false), seed: ((idx + 3) % 7) + 1, facing: 0, blink: lidAt(f, idx + 31) };
        const wob = 0.03 * Math.sin(2 * Math.PI * (tt * 0.8 + ph));
        places.push({ key: `C|${st}|${okey}|${JSON.stringify(o2)}|${JSON.stringify(fa)}|${JSON.stringify(fb)}`, draw: (p) => { p.g.translate(400, 300); carryFront(p, o, fa, o2, fb, st); },
          x: x + wob, y: y0, z, mirror: false, size: [Math.round(w * 1400 / 600), Math.round(h * 1.3), k], scale: sc2, big: true });
        if (pop) for (let j = n0; j < places.length; j++) places[j].pop = pop;
        contact(x, z, sc2, y0 - hop, st === "arms" ? 1.1 : 0.7);
        return;
      }
      if (a.side || across) {
        const mirror = across ? vx < 0 : !!a.mirror, run = act === "run";
        const so: SideOpts = { expr, mode: act === "walk" || run ? "march" : "stand", phase: q((tt * (run ? 2.6 : across ? 1.5 : 1.0) + ph) % 1), stride: run ? 1.25 : 0.8, light: light2D(mirror), seed, blink };
        const hs = holdAt(a, fs);
        if (hs) { so.hold = hs; so.holdT = ["torch", "flag", "whiteflag"].includes(hs) ? q(tt % 2, 8) : 0; }
        if (tk) so.talk = tk;
        places.push({ key: `S|${okey}|${JSON.stringify(so)}`, draw: (p) => bodySide(p, o, so), x, y: y0, z, mirror, size: [w, h, k], scale: sc2 });
      } else {
        let fo: FrontOpts = { expr, mode: "stand", light: light2D(false), seed, facing: a.facing ?? 0, blink, look: gz.look, headTilt: gz.tilt };
        if (act === "dance") {
          const dp = q((tt * 1.8 + ph) % 1, 24);
          fo = { ...fo, mode: "march", phase: dp, lift: 95, dance: q((tt * 1.8 + ph * 0.6) % 1, 24), tilt: q(10 * Math.sin(2 * Math.PI * (tt * 0.9 + ph)), 1) };
        } else if (act === "walk") fo = { ...fo, mode: "stroll", phase: q((tt * 1.3 + ph) % 1, 24) };
        else if (act === "run") fo = { ...fo, mode: "march", phase: q((tt * 2.6 + ph) % 1, 24), lift: 90 };
        else if (act === "jump") fo = jp && !jp.air ? { ...fo, tilt: 0 } : { ...fo, mode: "march", phase: q((tt * 1.7 + ph) % 1, 24), lift: 30, arms: "up" };   // 29/12: agachado, brazos abajo; en el aire, arriba
        else if (act === "point") {   // 30/12: recoge el brazo (4 cuadros), lo dispara con latigazo (3) y se asienta; el cuerpo se va hacia donde señala
          let ps = a.act === "point" ? (a.from ?? 0) : 0, cur = a.act ?? "stand";
          for (const [t, x] of a.actAt ?? []) if (t <= fs) { if (x === "point" && cur !== "point") ps = t; cur = x; }
          const n = Math.max(0, fs - ps) + (idx >= 100 ? Math.floor(14 * hh(idx, 43)) : 0), sm = (v: number) => v * v * (3 - 2 * v);
          const k = n < 4 ? -1 + sm(n / 4) : n < 7 ? 1.14 * sm((n - 4) / 3) : 1 + 0.14 * Math.exp(-(n - 7) / 2.2) * Math.cos((n - 7) * 0.9);
          const pk = Math.round(k * 20) / 20, sf = (a.facing || 1) as -1 | 1;
          fo = { ...fo, pose: "point", pointK: pk, facing: sf, tilt: q(sf * 5 * Math.max(0, Math.min(1.1, pk)), 2) };
        }
        else if (act === "think") fo = { ...fo, pose: "think", headTilt: 6 };
        else if (act === "cower") fo = { ...fo, pose: "cower", tilt: -4 };
        else if (act === "wave") fo = { ...fo, wave: q(0.5 + 0.5 * Math.sin(tt * 7 + ph * 6), 12) };
        else if (act === "cheer") fo = { ...fo, mode: "march", phase: q((tt * 1.4 + ph) % 1, 24), lift: 40, arms: "up" };
        else if (act === "play") fo = { ...fo, wave: q(0.5 + 0.5 * Math.sin(tt * 14 + ph * 6), 8) };
        else if (act === "sit") fo = { ...fo, mode: "sit" };
        else if (act === "fall") fo = { ...fo, mode: "fall" };
        else if (act === "stand" && idx < 100) fo = { ...fo, tilt: q(1.6 * Math.sin(2 * Math.PI * (tt * 0.33 + ph)), 1),   // 12/12: quieto pero vivo:
          headTilt: gz.tilt };                              // se balancea; la cabeza sigue a los ojos
        const hd = holdAt(a, fs);
        if (hd) fo = { ...fo, hold: hd, holdT: ["torch", "flag", "whiteflag"].includes(hd) ? q(tt % 2, 8) : 0 };
        if (tk) fo = { ...fo, talk: tk };
        if (o.build === "fat" || act === "point") places.push({ key: `F|big|${okey}|${JSON.stringify(fo)}`, draw: (p) => { p.g.translate(400, 300); bodyFront(p, o, fo); }, x, y: y0 + (act === "fall" ? -0.25 : 0), z, mirror: false,
          size: [Math.round(w * 1400 / 600), Math.round(h * 1.3), k], scale: sc2, big: true });
        else places.push({ key: `F|${okey}|${JSON.stringify(fo)}`, draw: (p) => bodyFront(p, o, fo), x, y: y0 + (act === "fall" ? -0.25 : 0), z, mirror: false, size: [w, h, k], scale: sc2 });
      }
      if (pop) for (let j = n0; j < places.length; j++) places[j].pop = pop;
      if (lean) for (let j = n0; j < places.length; j++) places[j].lean = lean;
      if (act !== "fall") contact(x, z, sc2, y0 - hop, o.build === "fat" ? 1.05 : 0.6);
    };
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    (s.actors ?? []).forEach((a, i) => person(a, i, fs + i * 7));
    (s.crowd ?? []).forEach((cr, ci) => {
      const seed = (cr.seed ?? 1) * 101 + ci * 977, looks = cr.looks ?? ["townsman", "townswoman"];
      for (let k = 0; k < cr.n; k++) {
        const at = cr.grow ? cr.grow[0] + ((cr.grow[1] - cr.grow[0]) * k) / cr.n : 0;
        if (fs < at) continue;
        const a: ActorSpec = { look: looks[k % looks.length], v: k + ci * 3, scale: 0.9 + 0.18 * hh(seed + k, 3), /* 12/12: alturas distintas */ x: cr.x[0] + (cr.x[1] - cr.x[0]) * hh(seed + k, 1), z: cr.z[0] + (cr.z[1] - cr.z[0]) * hh(seed + k, 2),
          act: crowdAct(cr.act, hh(seed + k, 4)), y0: cr.y0, expr: crowdExpr(cr.expr ?? (cr.act === "dance" ? (["dazed", "pained", "laugh", "shock", "nervous"] as Expr[])[k % 5] : "neutral"), hh(seed + k, 5)) };
        if (cr.act === "carry" || cr.act === "carry_back")   // 28/12: una multitud de gente cargando gente
          a.carryAt = [[0, { look: looks[(k + 1) % looks.length], v: k + 5, style: cr.act === "carry" ? "arms" : "back", expr: crowdExpr("nervous", hh(seed + k, 6)) }]];
        person(a, 100 + ci * 300 + k, fs + k * 3);
      }
    });
    // ---- effects: music notes, drums ----
    if (s.notes) for (let k = 0; k < 6; k++) {
      const u = (t * 0.35 + k / 6) % 1, mus = (s.actors ?? []).filter((a) => a.look === "musician");
      const m = mus[k % Math.max(1, mus.length)]; if (!m) break;
      const kind = k % 2, col = ["#1f2a44", "#7a2a3a", "#2a5a3a"][k % 3];
      fx.push({ key: `note|${kind}|${col}`, cw: 220, ch: 260, draw: (p) => fxNote(p, kind, col), x: m.x + ox + 0.5 * Math.sin(u * 6 + k), y: 2.2 + u * 2.2 + (m.y0 ?? 0), z: m.z + oz, w: 0.45, h: 0.53 });
    }
    for (const a of s.actors ?? []) if (a.look === "musician" && (a.act === "play")) {
      fx.push({ key: "drum", cw: 260, ch: 240, draw: (p) => fxDrum(p), x: a.x + ox + 0.5, y: 0.55 + (a.y0 ?? 0), z: a.z + oz + 0.25, w: 0.75, h: 0.7 });
    }
    for (const e of s.fx ?? []) {
      const sz = e.size ?? 1;
      if (e.kind === "puddle") {   // 07/12: el charco queda en el piso (crece rápido y ondula)
        if (fs < e.at || fs >= (e.until ?? s.b - s.a)) continue;
        const g = Math.min(1, (fs - e.at) / 8), t2 = ((fs - e.at) % 40) / 40, kq = Math.round(g * 8) / 8, tq = Math.round(t2 * 10) / 10;
        fx.push({ key: `fx|puddle|${kq}|${tq}`, cw: 512, ch: 320, draw: (pp) => fxPuddle(pp, tq, 0.35 + 0.65 * kq), x: e.x + ox, y: e.y, z: e.z + oz, w: 1.9 * sz, h: 1.2 * sz, flat: true });
        continue;
      }
      const D = e.dur ?? 14, u = (fs - e.at) / D;
      if (u < 0 || u >= 1) continue;
      const k = Math.round(u * D) / D, draw = (pp: Pen) => {
        if (e.kind === "burst") fxBurst(pp, k); else if (e.kind === "stars") fxStars(pp, k); else if (e.kind === "puff") fxPuff(pp, k);
        else if (e.kind === "exclaim") fxExclaim(pp, k); else if (e.kind === "question") fxQuestion(pp, k); else if (e.kind === "sweat") fxSweat(pp, k);
        else if (e.kind === "anger") fxAnger(pp, k); else fxSplash(pp, k);
      };
      const [cw, ch] = ({ burst: [500, 500], splash: [800, 800], puff: [300, 300], stars: [420, 220], exclaim: [220, 320], question: [240, 320], sweat: [200, 260], anger: [240, 240] } as Record<string, [number, number]>)[e.kind];
      fx.push({ key: `fx|${e.kind}|${k}`, cw, ch, draw, x: e.x + ox, y: e.y, z: e.z + oz, w: 1.6 * sz, h: (1.6 * sz * ch) / cw });
    }
    // red shoes close-up
    for (const p of s.props ?? []) if (p.kind === "shoes") {
      fx.push({ key: "shoes2", cw: 520, ch: 260, draw: (pp) => {
        for (const dx of [0, 250]) {
          pp.poly([[22 + dx, 205], [26 + dx, 120], [60 + dx, 92], [120 + dx, 92], [150 + dx, 140], [215 + dx, 160], [236 + dx, 190], [232 + dx, 215], [22 + dx, 215]], "#d0283a", 9);
          pp.poly([[18 + dx, 212], [240 + dx, 212], [236 + dx, 232], [22 + dx, 232]], "#5a1a22", 8);
          pp.ell(96 + dx, 112, 34, 12, "#5a1020", 0);
          pp.ell(150 + dx, 150, 16, 9, "#e8c45a", 5);
          pp.line([[48 + dx, 135], [70 + dx, 112]], "#ff9aa6", 7, false);
        }
      }, x: p.x + ox, y: 0.14 * (p.s ?? 1), z: p.z + oz, w: 0.7 * (p.s ?? 1), h: 0.35 * (p.s ?? 1) });
    }
    // ---- mesh assignment ----
    const tint = s.light === "golden" ? "#ffcf9e" : s.light === "night" ? "#b8c8ff" : "#ffffff";
    let ai = 0;
    for (const p of places) {
      const a = this.actor(ai++);
      a.r = this.pool.req(p.key, p.size[0], p.size[1], p.size[2], p.draw);
      a.mesh.visible = true; a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.geometry = p.big ? BIG : p.wide ? WIDE : BODY;
      a.mesh.rotation.set(0, Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.lean ?? 0);
      const [px, py] = p.pop ?? [1, 1];
      a.mesh.scale.set((p.mirror ? -p.scale : p.scale) * px, p.scale * py, p.scale);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow || REAL.on;   // 28/12: sombra proyectada de los personajes también de día y de noche
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    for (const p of fx) {
      const e = this.fx(fi++);
      e.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw); e.isBlob = !!p.blob;
      e.mesh.visible = true; e.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e.mesh.rotation.set(-Math.PI / 2, 0, 0); else e.mesh.quaternion.copy(cam.quaternion);
      e.mesh.scale.set(p.w, p.h, 1);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (let i = 0; i < ai; i++) this.actors[i].bind();
    for (let i = 0; i < fi; i++) this.fxs[i].bind();
    return focus;
  }
}
