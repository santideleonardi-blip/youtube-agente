// Our own flat 2D cartoon cast (riflemen, officer, townsfolk, kid, parent) + 2D effects, drawn on a canvas.
// Construction v2 (characters.md, our own cast): superellipse heads (pointed crown 1.75 / full jaw 2.3, chin taper,
// seeded side bulge + tilt), bean torsos, single-stroke limbs with ink-dot hands, a thick-thin plum outline weighted
// away from the light, soft painted crescents, deadpan lidded eyes, no blush, no catchlights.
// Design space 600 x 1000 units (soles at y = 975); the canvas transform scales it.
export const INK = "#241726";
export const SKIN = "#ffe2c2";
const WHITE = "#ffffff";
const MOUTH = "#5a1e28";
const TONGUE = "#e86e78";
type C3 = [number, number, number];
const SH_SKIN: C3 = [0.96, 0.86, 0.84]; // measured shadow/lit ratio on skin heads
const SH_CLOTH: C3 = [0.64, 0.66, 0.74]; // torsos: lit side -> far side ~0.65
const SH_FELT: C3 = [0.62, 0.62, 0.7];

export type Build = "adult" | "stout" | "kid" | "fat" | "thin";   // 28/12: + muy gordo y flaco
export type Outfit = {
  jacket: string; pants: string; boots: string; hat?: string | null; belt?: string | null; buttons?: string; rifle?: boolean;
  sash?: string; sword?: boolean; moustache?: string; skin?: string; head?: number; cap?: string; hair?: string; dress?: string;
  build?: Build;
  /** StickRider: Old West extras (vest colour, red neckerchief colour, sheriff star) */
  vest?: string; bandana?: string; badge?: boolean;
  /** StickRider 07/12: vestuario — corbata, delantal, capa, armadura, cuello de cura, rayas, pluma del casco y extras de cara */
  tie?: string; apron?: string; cape?: string; armor?: boolean; collar?: boolean; stripes?: string; plume?: string;
  beard?: string; glasses?: boolean; eyepatch?: boolean;
  /** StickRider 12/12: peinado cuando hat = "hair" (por defecto "short", el de siempre) */
  hairStyle?: "short" | "long" | "bun" | "spiky" | "bald" | "curly";
};
type P2 = [number, number];

const rad = (d: number) => (d * Math.PI) / 180;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const mul = (c: string, m: C3) => {
  const n = parseInt(c.slice(1), 16);
  const ch = (v: number, k: number) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, "0");
  return `#${ch((n >> 16) & 255, m[0])}${ch((n >> 8) & 255, m[1])}${ch(n & 255, m[2])}`;
};
export const shade = (c: string, k: number) => mul(c, [k, k, k]);
export const mix = (a: string, b: string, t: number) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
};
/** deterministic per-character random in [0, 1) */
const rnd = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const rotPts = (pts: P2[], a: number, cx: number, cy: number): P2[] =>
  pts.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);
const rotAbout = (q: P2, a: number, c: P2): P2 => rotPts([q], a, c[0], c[1])[0];
const lerp2 = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** smooth curve from a through (near) k to b, as a polyline */
const curve = (a: P2, k: P2, b: P2, n = 10): P2[] => {
  const c: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2], out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    out.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]);
  }
  return out;
};

export const RIFLEMAN: Outfit = { jacket: "#357650", pants: "#3d4440", boots: INK, hat: "shako", belt: "#f1efe6", buttons: "#d9dde0", rifle: true };
export const OFFICER: Outfit = { ...RIFLEMAN, hat: "shako_tall", buttons: "#e8c45a", sash: "#c0353a", sword: true, moustache: "#4a3020", rifle: false, belt: null, build: "stout" };
export const KID: Outfit = { jacket: "#f08a2c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "cap", cap: "#e2453c", build: "kid" };
export const PARENT: Outfit = { jacket: "#7b5ac9", pants: "#3b3f52", boots: "#5a3b2a", hat: "hair", hair: "#5a3b2a" };
export const SKINS = [SKIN, "#f5c9a0", "#ecd0b6", "#c99067"];
/** 28/12: cara muy clara (casi blanca, con un toque del tono de piel): cejas, ojos y boca se leen aun en miniatura */
const paper = (skin: string) => mix(skin, "#fdfaf6", 0.68);
const LIMB = "#2b1a22";                                   // brazos y piernas: tinta, como un muñeco de palito
const limbCol = (cloth: string) => mix(LIMB, cloth, 0.12);
/** 28/12: terminación de la ropa (dentro del recorte de la prenda): sombra con borde neto del lado contrario a la luz, brillo
 *  suave, sombra de la cabeza, costuras, pliegues. x, a = centro y media anchura; y0-y1 = alto. */
const cloth = (p: Pen, base: string, x: number, a: number, y0: number, y1: number, u: number, light: number, opt: { placket?: boolean; pockets?: boolean; lapel?: string; hem?: boolean; folds?: boolean } = {}) => {
  const s = Math.cos(light) < 0 ? 1 : -1, h = y1 - y0, dark = "rgba(28,10,30,0.20)", line = mix(base, INK, 0.62);
  const edge: P2[] = []; for (let i = 0; i <= 12; i++) { const t = i / 12; edge.push([x + s * a * (0.5 + 0.12 * Math.sin(t * 3.1) - 0.1 * t), y0 - 0.1 * h + t * 1.2 * h]); }
  p.poly([...edge, [x + s * 2 * a, y1 + 0.2 * h], [x + s * 2 * a, y0 - 0.2 * h]], dark, 0);                      // sombra propia
  p.ell(x, y0 + 0.01 * h, 0.98 * a, 0.15 * h, "rgba(28,10,30,0.26)", 0);                                        // sombra de la cabeza
  p.stroke(curve([x - s * 0.62 * a, y0 + 0.24 * h], [x - s * 0.8 * a, y0 + 0.5 * h], [x - s * 0.72 * a, y0 + 0.74 * h]), 0.13 * a, "rgba(255,255,255,0.17)");   // brillo
  if (opt.folds !== false) for (const [fx, fy, l] of [[-0.55, 0.86, 0.12], [0.5, 0.82, 0.14]] as const)
    p.stroke(curve([x + fx * a, y0 + fy * h], [x + (fx * 0.8) * a, y0 + (fy + l * 0.5) * h], [x + fx * 0.86 * a, y0 + (fy + l) * h]), 1.3 * u, line);
  if (opt.placket) p.stroke([[x + 5.5 * u, y0 + 0.02 * h], [x + 5.5 * u, y1]], 1.2 * u, line);
  if (opt.pockets) for (const k of [-1, 1]) {
    const cx = x + k * 0.5 * a, cy = y0 + 0.4 * h, w = 0.25 * a, ph = 0.13 * h;
    p.poly([[cx - w, cy], [cx + w, cy], [cx + w, cy + ph], [cx + 0.5 * w, cy + ph * 1.18], [cx - 0.5 * w, cy + ph * 1.18], [cx - w, cy + ph]], mix(base, "#ffffff", 0.07), 1.5 * u);
    p.poly([[cx - w * 1.08, cy - ph * 0.12], [cx + w * 1.08, cy - ph * 0.12], [cx + w * 1.08, cy + ph * 0.32], [cx, cy + ph * 0.56], [cx - w * 1.08, cy + ph * 0.32]], mix(base, "#ffffff", 0.12), 1.5 * u);
    p.dot(cx, cy + ph * 0.34, 1.5 * u, line);
  }
  if (opt.lapel) for (const k of [-1, 1])
    p.poly([[x + k * 1.5 * u, y0 + 0.36 * h], [x + k * 0.2 * a, y0 - 0.06 * h], [x + k * 0.62 * a, y0 - 0.02 * h], [x + k * 0.52 * a, y0 + 0.17 * h], [x + k * 0.36 * a, y0 + 0.17 * h]], opt.lapel, 1.6 * u);
  if (opt.hem) p.stroke([[x - 1.2 * a, y1 - 0.075 * h], [x + 1.2 * a, y1 - 0.075 * h]], 1.1 * u, line);
};
/** cinturón con hebilla */
const beltOn = (p: Pen, x: number, a: number, y: number, w: number, u: number, col: string, metal = "#e2b94a") => {
  p.band([[x - 1.4 * a, y], [x, y + 0.16 * w], [x + 1.4 * a, y]], col, w, 1.4 * u);
  p.stroke([[x - 1.2 * a, y - 0.26 * w], [x + 1.2 * a, y - 0.26 * w]], 0.9 * u, "rgba(255,255,255,0.22)");
  p.poly(rrect(x - 0.62 * w, y - 0.6 * w, x + 0.62 * w, y + 0.76 * w, 0.16 * w), metal, 1.5 * u);
  p.poly(rrect(x - 0.3 * w, y - 0.28 * w, x + 0.3 * w, y + 0.44 * w, 0.08 * w), col, 1.1 * u);
};
const POCKETS = ["shako", "police", "helmet", "pith", "cowboy"];

export const soldier = (v = 0, extra: Partial<Outfit> = {}): Outfit => {
  const o: Outfit = { ...RIFLEMAN, skin: SKINS[v % 4] };
  if (v % 4 === 1) o.moustache = "#4a3426";
  if (v % 4 === 3) o.moustache = "#2a201a";
  return { ...o, ...extra };
};

export const townsfolk = (v = 0): Outfit => {
  const coats = ["#3f6fb5", "#8c3b4a", "#5d7a3a", "#b5653f", "#2f5f6a", "#7b5ac9"];
  const o: Outfit = { jacket: coats[v % 6], pants: "#3b3f52", boots: "#4a3426", skin: SKINS[v % 4] };
  return v % 2 ? { ...o, hat: "bonnet", dress: ["#d9a441", "#c25a7a", "#5a8fc2"][v % 3] } : { ...o, hat: "tophat" };
};

export class Pen {
  g: CanvasRenderingContext2D;
  ol = 12;
  /** [angle, cx, cy] rotation about (cx, cy), optional post-translation [.., dx, dy] */
  rot: number[] | null = null;
  constructor(g: CanvasRenderingContext2D) { this.g = g; }
  P(x: number, y: number): P2 {
    if (!this.rot) return [x, y];
    const r = this.rot, a = r[0], cx = r[1], cy = r[2], dx = r.length > 3 ? r[3] : 0, dy = r.length > 4 ? r[4] : 0, c = Math.cos(a), s = Math.sin(a);
    return [cx + (x - cx) * c - (y - cy) * s + dx, cy + (x - cx) * s + (y - cy) * c + dy];
  }
  path(pts: P2[], close: boolean) {
    const g = this.g;
    g.beginPath();
    pts.forEach((p, i) => { const [x, y] = this.P(p[0], p[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    if (close) g.closePath();
  }
  /** filled shape with an ink outline; fill=null draws the outline only */
  poly(pts: P2[], fill: string | null, ol?: number) {
    const g = this.g, w = ol ?? this.ol;
    this.path(pts, true);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke(); }
  }
  ell(cx: number, cy: number, rx: number, ry: number, fill: string | null, ol?: number, a0 = 0, a1 = 360, rot = 0) {
    this.poly(ellPts(cx, cy, rx, ry, a0, a1, rot), fill, ol);
  }
  /** thick round-capped limb with an ink rim (effects, rope) */
  line(pts: P2[], fill: string, w: number, ink = true) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    if (ink) { this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * this.ol * 0.9; g.stroke(); }
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  stroke(pts: P2[], w: number, fill = INK) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w: number, fill = INK) {
    const pts: P2[] = [];
    for (let i = 0; i <= 24; i++) pts.push([cx + rx * Math.cos(rad(a0 + ((a1 - a0) * i) / 24)), cy + ry * Math.sin(rad(a0 + ((a1 - a0) * i) / 24))]);
    this.stroke(pts, w, fill);
  }
  dot(cx: number, cy: number, r: number, fill = INK) {
    const [x, y] = this.P(cx, cy);
    this.g.beginPath(); this.g.arc(x, y, r, 0, Math.PI * 2); this.g.fillStyle = fill; this.g.fill();
  }
  /** draw with a closed shape as clip */
  clip(pts: P2[], fn: () => void) { const g = this.g; g.save(); this.path(pts, true); g.clip(); fn(); g.restore(); }
  /** flat fill + soft crescent on the side away from the light (light = canvas angle the light comes FROM).
   *  Radial ramp centred `shift` R toward the light: flat out to ~0.6 R on the far side, full shadow by ~0.8 R. */
  shadedFill(pts: P2[], base: string, shadow: string, light: number, R: number, shift = 0.45, r0 = 1.05, r1 = 1.25) {
    const g = this.g, n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const [gx, gy] = this.P(cx + Math.cos(light) * shift * R, cy + Math.sin(light) * shift * R);
    const gr = g.createRadialGradient(gx, gy, 0, gx, gy, r1 * R);
    gr.addColorStop(0, base); gr.addColorStop(r0 / r1, base); gr.addColorStop(1, shadow);
    this.path(pts, true); g.fillStyle = gr; g.fill();
  }
  /** broad gradient across a shape along the light: lit edge = base, far edge = shadow (torsos, coats) */
  gradFill(pts: P2[], base: string, shadow: string, light: number, flat = 0.22) {
    const g = this.g, dx = Math.cos(light), dy = Math.sin(light), n = pts.length;
    let cx = 0, cy = 0, lo = Infinity, hi = -Infinity;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; const d = x * dx + y * dy; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    const dc = cx * dx + cy * dy;
    const [ax, ay] = this.P(cx + dx * (hi - dc), cy + dy * (hi - dc)), [bx, by] = this.P(cx + dx * (lo - dc), cy + dy * (lo - dc));
    const gr = g.createLinearGradient(ax, ay, bx, by);
    gr.addColorStop(0, base); gr.addColorStop(flat, base); gr.addColorStop(1, shadow);
    this.path(pts, true); g.fillStyle = gr; g.fill();
  }
  /** thick-thin ink ring: w(θ) = w0 (1 + k cos(θ − thick)), θ from the contour centroid (canvas angles) */
  inkRing(pts: P2[], w0: number, thick: number, k = 0.45, col = INK) {
    const n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const out: P2[] = [], inn: P2[] = [];
    pts.forEach((q, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
      let nx = b[1] - a[1], ny = a[0] - b[0]; // outward normal for clockwise-on-screen contours
      const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const h = 0.5 * w0 * (1 + k * Math.cos(Math.atan2(q[1] - cy, q[0] - cx) - thick));
      out.push([q[0] + nx * h, q[1] + ny * h]); inn.push([q[0] - nx * h, q[1] - ny * h]);
    });
    const g = this.g;
    const trace = (r: P2[]) => { r.forEach(([x0, y0], i) => { const [x, y] = this.P(x0, y0); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); };
    g.beginPath(); trace(out); trace(inn.reverse());
    g.fillStyle = col; g.fill("evenodd");
  }
  /** flat strap with a thin ink rim (cross belts, sash, rifle, handles) */
  band(pts: P2[], fill: string, w: number, rim: number, cap: CanvasLineCap = "butt") {
    const g = this.g; g.lineCap = cap; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * rim; g.stroke();
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
    g.lineCap = "round";
  }
}

const ellPts = (cx: number, cy: number, rx: number, ry: number, a0 = 0, a1 = 360, rot = 0, n = 48): P2[] => {
  const r = rad(rot), pts: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = rad(a0 + ((a1 - a0) * i) / n), x = rx * Math.cos(a), y = ry * Math.sin(a);
    pts.push([cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]);
  }
  return pts;
};

const rrect = (x0: number, y0: number, x1: number, y1: number, r: number, n = 8): P2[] => {
  const pts: P2[] = [];
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]])
    for (let i = 0; i <= n; i++) pts.push([cx + r * Math.cos(rad(a + (90 * i) / n)), cy + r * Math.sin(rad(a + (90 * i) / n))]);
  return pts;
};

/** tapered stroke, thick end at a: brows, moustache halves */
const taper = (p: Pen, a: P2, b: P2, wa: number, wb: number, col = INK) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  p.poly([[a[0] + nx * wa / 2, a[1] + ny * wa / 2], [b[0] + nx * wb / 2, b[1] + ny * wb / 2],
    [b[0] - nx * wb / 2, b[1] - ny * wb / 2], [a[0] - nx * wa / 2, a[1] - ny * wa / 2]], col, 0);
  p.dot(a[0], a[1], wa / 2, col); p.dot(b[0], b[1], wb / 2, col);
};

// ---------------- contours ----------------
export type Blob = { a: number; b: number; nTop: number; nBot: number; egg: number; asym: number; rot: number; noise: number; seed: number };

/** superellipse "bean": separate crown / jaw exponents, egg taper (neg = narrower chin), one-side bulge, soft noise.
 *  Points run right -> down -> left -> up (clockwise on screen). */
export const blobPts = (cx: number, cy: number, B: Blob, n = 72): P2[] => {
  const ph = [rnd(B.seed, 11), rnd(B.seed, 12), rnd(B.seed, 13)].map((v) => v * Math.PI * 2);
  const pts: P2[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = 2 / (s < 0 ? B.nTop : B.nBot);
    let X = Math.sign(c) * Math.abs(c) ** e;
    const Y = Math.sign(s) * Math.abs(s) ** e;
    X *= (1 + B.egg * Y) * (1 + B.asym * Math.sign(X));
    const r = 1 + B.noise * (Math.cos(2 * t + ph[0]) + 0.7 * Math.cos(3 * t + ph[1]) + 0.5 * Math.cos(4 * t + ph[2]));
    const x = B.a * X * r, y = B.b * Y * r;
    pts.push([cx + x * Math.cos(B.rot) - y * Math.sin(B.rot), cy + x * Math.sin(B.rot) + y * Math.cos(B.rot)]);
  }
  return pts;
};

/** measured head: H/W 0.94, slightly pointed crown (1.75), fuller jaw (2.3), chin taper -0.12, 8 % bulge to the facing side */
export const headBlob = (seed: number, a = 118, facing = 0): Blob => ({
  a, b: a * (0.94 + 0.08 * (rnd(seed, 1) - 0.5)),
  nTop: 1.75 + 0.3 * (rnd(seed, 2) - 0.5), nBot: 2.3 + 0.3 * (rnd(seed, 3) - 0.5),
  egg: -0.12 + 0.06 * (rnd(seed, 4) - 0.5),
  asym: (0.06 + 0.04 * rnd(seed, 5)) * (facing || (rnd(seed, 6) < 0.5 ? -1 : 1)),
  rot: rad(8 * (rnd(seed, 7) - 0.5)), noise: 0.008, seed,
});

/** thickest outline direction: away from the light, pulled toward the ground (64 deg measured for upper-left light) */
export const thickAngle = (light: number) => Math.atan2(-Math.sin(light) + 0.8, -Math.cos(light));
const DEF_LIGHT = rad(-120);

// ---------------- faces ----------------
export type Expr = "neutral" | "stern" | "grin" | "laugh" | "whistle" | "nervous" | "shock" | "relief" | "relief_open" | "dazed"
  | "pained" | "smile" | "smile_closed" | "lick" | "yawn"
  | "angry" | "sad" | "suspicious";   // 28/12
type EyeK = "dot" | "small" | "lid" | "slit" | "happy" | "dash" | "squeeze" | "shock" | "shockHalf" | "spiral";
type MouthK = "dash" | "frown" | "smirk" | "smile" | "smileWide" | "grin" | "laugh" | "o" | "O" | "wave" | "teeth" | "lick";
/** eyes [back, front], brows [inner, outer] offsets in u (+ = down), mouth kind */
const FACE: Record<Expr, { eye: [EyeK, EyeK]; brow: [number, number]; mouth: MouthK }> = {
  neutral: { eye: ["lid", "lid"], brow: [0, -1], mouth: "dash" },
  stern: { eye: ["lid", "lid"], brow: [3, -2], mouth: "frown" },
  grin: { eye: ["happy", "happy"], brow: [-3, -3], mouth: "grin" },
  laugh: { eye: ["squeeze", "squeeze"], brow: [-4, -4], mouth: "laugh" },
  whistle: { eye: ["dash", "dash"], brow: [-2, -4], mouth: "o" },
  nervous: { eye: ["small", "small"], brow: [-3, 2], mouth: "wave" },
  shock: { eye: ["shock", "shock"], brow: [-7, -6], mouth: "O" },
  yawn: { eye: ["squeeze", "squeeze"], brow: [-6, -6], mouth: "O" },
  relief: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "smileWide" },
  relief_open: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "grin" },
  dazed: { eye: ["spiral", "spiral"], brow: [-3, 2], mouth: "wave" },
  pained: { eye: ["squeeze", "lid"], brow: [-3, 2], mouth: "teeth" },
  smile: { eye: ["dot", "dot"], brow: [0, -1], mouth: "smirk" },
  smile_closed: { eye: ["happy", "happy"], brow: [0, -1], mouth: "smile" },
  angry: { eye: ["lid", "lid"], brow: [8, -5], mouth: "teeth" },
  sad: { eye: ["small", "small"], brow: [-7, 5], mouth: "frown" },
  suspicious: { eye: ["slit", "lid"], brow: [5, -3], mouth: "dash" },
  lick: { eye: ["dot", "dot"], brow: [0, -1], mouth: "lick" },
};
const halfLid = (k: EyeK): EyeK => (k === "dot" || k === "small" ? "lid" : k === "lid" ? "slit" : k === "shock" ? "shockHalf" : k);
const eyeKind = (k: EyeK, lid: number): EyeK =>
  lid >= 1 && k !== "happy" && k !== "squeeze" && k !== "spiral" ? "dash" : lid > 0 ? halfLid(k) : k;
const lidOf = (b: boolean | number | undefined) => (b === true ? 1 : Number(b) || 0);

const eye = (p: Pen, kind: EyeK, x: number, ey: number, u: number, side: number, look: number, skin: string) => {
  const lx = x + look * 3 * u, lw = 3.8 * u;
  switch (kind) {
    case "dot": p.ell(lx, ey, 3.8 * u, 5.5 * u, INK, 0); break;
    case "small": p.ell(lx, ey, 3 * u, 4.4 * u, INK, 0); break;
    case "lid": p.ell(lx, ey - u, 7 * u, 6 * u, INK, 0, 0, 180); p.stroke([[x - 9 * u, ey - u], [x + 9 * u, ey - u]], lw); break;
    case "slit": p.ell(lx, ey, 7 * u, 2.6 * u, INK, 0, 0, 180); p.stroke([[x - 9 * u, ey], [x + 9 * u, ey]], lw); break;
    case "happy": p.arc(x, ey + 3 * u, 8 * u, 6 * u, 200, 340, lw); break;
    case "dash": p.stroke([[x - 8.5 * u, ey], [x + 8.5 * u, ey]], lw); break;
    case "squeeze": p.stroke([[x + 6 * u * side, ey - 5 * u], [x - 6 * u * side, ey], [x + 6 * u * side, ey + 5 * u]], lw); break;
    case "shock": case "shockHalf":
      p.ell(x, ey, 11 * u, 11 * u, WHITE, 2.6 * u); p.dot(lx - side * 1.5 * u, ey + 1.5 * u, 3 * u);
      if (kind === "shockHalf") { p.ell(x, ey, 11 * u, 11 * u, skin, 0, 180, 360); p.stroke([[x - 11 * u, ey], [x + 11 * u, ey]], 2.6 * u); }
      break;
    default: {
      const s: P2[] = [];
      for (let t = 1; t < 15; t++) s.push([x + Math.cos(t * 0.9) * t * 0.55 * u, ey + Math.sin(t * 0.9) * t * 0.55 * u]);
      p.stroke(s, 2.4 * u);
    }
  }
};

/** open "D" mouth with a white teeth band (+ tongue) */
const dmouth = (p: Pen, mx: number, y: number, rx: number, ry: number, u: number, tongue = false) => {
  p.ell(mx, y, rx, ry, MOUTH, 0, 0, 180);
  p.clip([[mx - rx, y], [mx + rx, y], [mx + rx, y + 3 * u], [mx - rx, y + 3 * u]], () => p.ell(mx, y, rx, ry, WHITE, 0, 0, 180));
  if (tongue) p.ell(mx + 2 * u, y + 0.62 * ry, 0.4 * rx, 0.28 * ry, TONGUE, 0);
  p.ell(mx, y, rx, ry, null, 3 * u, 0, 180);
};

const mouth = (p: Pen, kind: MouthK, mx: number, my: number, u: number, k = 1) => {
  const mw = 4 * u;
  switch (kind) {
    case "dash": p.stroke([[mx - 5.5 * u * k, my], [mx + 5.5 * u * k, my - 0.8 * u]], mw); break;
    case "frown": p.arc(mx, my + 3 * u, 6.5 * u * k, 3.5 * u, 200, 340, mw); break;
    case "smirk": p.arc(mx + u, my - 3 * u, 7 * u * k, 4 * u, 10, 150, mw); break;
    case "smile": p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); break;
    case "smileWide": p.arc(mx, my - 4 * u, 11 * u * k, 6 * u, 15, 165, mw); break;
    case "grin": dmouth(p, mx, my - u, 12 * u * k, 8 * u, u); break;
    case "laugh": dmouth(p, mx, my, 16 * u * k, 11 * u, u, true); break;
    case "o": p.ell(mx + 4 * u, my, 3.5 * u, 4 * u, MOUTH, 2.8 * u); break;
    case "O": p.ell(mx, my + 2 * u, 9 * u * k, 11 * u, MOUTH, 3.2 * u); break;
    case "wave": { const s: P2[] = []; for (let i = 0; i <= 12; i++) s.push([mx - 9 * u * k + i * 1.5 * u * k, my + 1.5 * u * Math.sin(i * 1.3)]); p.stroke(s, 3 * u); break; }
    case "teeth":
      p.poly([[mx - 12 * u * k, my - 4 * u], [mx + 12 * u * k, my - 4 * u], [mx + 11 * u * k, my + 4 * u], [mx - 11 * u * k, my + 4 * u]], WHITE, 3 * u);
      for (const j of [-1, 0, 1]) p.stroke([[mx + j * 6 * u * k, my - 4 * u], [mx + j * 6 * u * k, my + 4 * u]], 1.5 * u);
      break;
    case "lick": p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); p.ell(mx + 6 * u * k, my + 3 * u, 3.6 * u, 4.6 * u, TONGUE, 2.4 * u); break;
  }
};

/** 31/12: boca que habla (lvl 1 = entreabierta, 2 = abierta), según la boca del gesto: sonriendo habla sonriendo,
 *  enojado grita con los dientes, asustado con la "O". */
const SMILEY: MouthK[] = ["smile", "smileWide", "grin", "laugh", "smirk", "lick"];
const talkMouth = (p: Pen, base: MouthK, lvl: number, mx: number, my: number, u: number, k = 1) => {
  if (base === "O") { if (lvl >= 2) mouth(p, "O", mx, my, u, k); else p.ell(mx, my + 2 * u, 6 * u * k, 7 * u, MOUTH, 3 * u); return; }
  if (SMILEY.includes(base)) { if (lvl >= 2) dmouth(p, mx, my - 2 * u, 11 * u * k, 10 * u, u, true); else dmouth(p, mx, my - 2 * u, 9.5 * u * k, 5.5 * u, u); return; }
  if (base === "teeth") { if (lvl >= 2) dmouth(p, mx, my - 3 * u, 13 * u * k, 12 * u, u, true); else mouth(p, "teeth", mx, my, u, k); return; }
  if (lvl >= 2) {
    p.ell(mx, my + u, 7.5 * u * k, 8 * u, MOUTH, 0);
    p.clip([[mx - 9 * u * k, my - 8 * u], [mx + 9 * u * k, my - 8 * u], [mx + 9 * u * k, my - 4 * u], [mx - 9 * u * k, my - 4 * u]], () => p.ell(mx, my + u, 7.5 * u * k, 8 * u, WHITE, 0));
    p.ell(mx + u, my + 5.5 * u, 4 * u * k, 3 * u, TONGUE, 0);
    p.ell(mx, my + u, 7.5 * u * k, 8 * u, null, 3 * u);
  } else p.ell(mx, my + u, 6 * u * k, 3.6 * u, MOUTH, 3 * u);
};

/** face v2 (front / 3-4). u = 1 % of the head path width W. Eyes 26u apart on the centre line, brows 20u up, mouth 20u
 *  down, everything slid toward the facing side. No blush, no catchlights. */
type FaceX = { beard?: string; glasses?: boolean; eyepatch?: boolean; talk?: number };
const faceFront = (p: Pen, cx: number, cy: number, W: number, expr: Expr, facing: number, look: number, lid: number, brim: boolean,
  skin: string, moustache?: string, stout = false, X: FaceX = {}) => {
  const u = W / 100, F = FACE[expr], fx = cx + 7 * u * facing;
  brim = true;
  const ex = (F.eye[0] === "shock" ? 12 : 13) * u, ey = cy;
  if (X.beard) {   // 07/12: barba: medialuna de mejilla a mejilla, la boca se dibuja encima
    const bp: P2[] = [];
    for (let i = 0; i <= 20; i++) { const t = Math.PI * (i / 20); bp.push([cx + 8 * u * facing + 40 * u * Math.cos(t), cy + 6 * u + 44 * u * Math.sin(t) * (0.55 + 0.45 * Math.sin(t))]); }
    for (let i = 20; i >= 0; i--) { const t = Math.PI * (i / 20); bp.push([cx + 8 * u * facing + 30 * u * Math.cos(t), cy + 14 * u + 22 * u * Math.sin(t)]); }
    p.poly(bp, X.beard, 2.2 * u);
  }
  for (const side of [-1, 1]) {
    const x = fx + side * ex;
    const kind = eyeKind(F.eye[(facing ? side === facing : side > 0) ? 1 : 0], lid);
    eye(p, kind, x, ey, u, side, look, skin);
    const [dI, dO] = F.brow, by = ey - (brim ? 13.5 : 18) * u, up = (d: number) => (brim ? Math.max(d, -3) : d) * 1.25 * u;   // 28/12: siempre debajo del pelo o el sombrero
    if (kind === "shock" || kind === "shockHalf") p.arc(x, by - (brim ? 1.5 : 6) * u, 9.5 * u, 3.4 * u, 200, 340, 4.4 * u);
    else taper(p, [x - side * 8 * u, by + up(dI)], [x + side * 10 * u, by + up(dO)], 6.4 * u, 2.8 * u);
  }
  const mx = cx + 8 * u * facing, my = cy + 20 * u;
  if (X.talk) talkMouth(p, F.mouth, X.talk, mx, my, u); else mouth(p, F.mouth, mx, my, u);
  if (moustache) for (const s of [-1, 1])
    taper(p, [mx + s * 1.5 * u, cy + 12.5 * u], [mx + s * (stout ? 19 : 15) * u, cy + (stout ? 10.5 : 15) * u], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
  if (expr === "nervous") p.ell(cx + 40 * u * (facing || 1), cy - 22 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
  if (expr === "sad") p.poly([[fx - ex - 6 * u, ey + 15 * u], [fx - ex - 3 * u, ey + 8 * u], [fx - ex, ey + 15 * u], [fx - ex - 1 * u, ey + 19 * u], [fx - ex - 5 * u, ey + 19 * u]], "#9fd4ff", 1.8 * u);   // lágrima
  if (X.glasses) {   // 07/12: anteojos redondos
    for (const side of [-1, 1]) p.ell(fx + side * ex, ey, 11 * u, 10 * u, null, 2.6 * u);
    p.arc(fx, ey - 2 * u, ex - 11 * u, 3 * u, 200, 340, 2.4 * u);
  }
  if (X.eyepatch) {  // 07/12: parche de pirata en el ojo izquierdo, con la cinta
    const x = fx - ex;
    p.stroke([[x - 30 * u, ey - 22 * u], [x + 40 * u, ey - 34 * u]], 2.4 * u);
    p.ell(x, ey + u, 10 * u, 9 * u, INK, 0);
  }
};

/** profile face (facing screen-right): one eye, brow, nose tick, mouth near the front edge; no skin bump nose, no ear */
const faceSide = (p: Pen, hx: number, hy: number, W: number, expr: Expr, lid: number, brim: boolean, skin: string, moustache?: string, stout = false, talk = 0) => {
  const u = W / 100, F = FACE[expr], ex = hx + 27 * u, ey = hy;
  const kind = eyeKind(F.eye[1], lid);
  eye(p, kind, ex, ey, u, 1, 0.6, skin);
  const by = ey - (brim ? 13.5 : 18) * u, [dI, dO] = F.brow, up = (d: number) => (brim ? Math.max(d, -3) : d) * 1.25 * u;
  if (kind === "shock" || kind === "shockHalf") p.arc(ex, by - (brim ? 1.5 : 6) * u, 9 * u, 3 * u, 200, 340, 4.4 * u);
  else taper(p, [ex + 9 * u, by + up(dI)], [ex - 7 * u, by - u + up(dO)], 6.4 * u, 2.8 * u);
  p.stroke([[hx + 44 * u, hy + 4 * u], [hx + 47.5 * u, hy + 9 * u], [hx + 43 * u, hy + 10 * u]], 3 * u);
  if (talk) talkMouth(p, F.mouth, talk, hx + 33 * u, hy + 21 * u, u, 0.62); else mouth(p, F.mouth, hx + 33 * u, hy + 21 * u, u, 0.62);
  if (moustache) taper(p, [hx + 41 * u, hy + 13.5 * u], [hx + 25 * u, hy + (stout ? 11.5 : 16) * u], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
  if (expr === "nervous") p.ell(hx - 30 * u, hy - 24 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};

// ---------------- hats ----------------
const BONNET = "#e9cf8f", BONNET_BRIM = "#d6b46a";
/** parts of a hat that sit behind the head (bonnet) */
const hatBehind = (p: Pen, o: Outfit, H: Blob, cx: number, hc: number, light: number, thick: number, ow: number, side: boolean) => {
  const u = H.a / 50, W = 2 * H.a, HH = 2 * H.b;
  if (o.hat === "wig") {   // 07/12: peluca de juez: rulos blancos a los costados, por detrás de la cara
    const col = o.hair ?? "#f2efe6";
    for (const s of side ? [-1] : [-1, 1]) for (let k = 0; k < 4; k++) {
      const x = cx + s * (H.a * 0.98 + (k % 2) * 6 * u), y = hc - 0.15 * H.b + k * 0.42 * H.b;
      p.ell(x, y, 15 * u, 12 * u, col, ow * 0.7);
    }
    return;
  }
  if (o.hat === "hood") {  // 07/12: capucha de monje: tela alrededor de la cabeza
    const col = o.cap ?? "#6a4a2c";
    const bb = blobPts(cx, hc + 0.06 * HH, { ...H, a: H.a * 1.24, b: H.b * 1.16, asym: 0, egg: 0.1, seed: H.seed + 4 });
    p.shadedFill(bb, col, mul(col, SH_CLOTH), light, H.a * 1.24);
    p.inkRing(bb, ow * 0.85, thick);
    return;
  }
  if (o.hat === "nemes") { // 07/12: tocado de faraón: paños a rayas azul y oro que caen a los hombros
    const pts: P2[] = [[cx - 0.66 * W, hc + 1.05 * H.b], [cx - 0.42 * W, hc - 0.55 * H.b], [cx + 0.42 * W, hc - 0.55 * H.b], [cx + 0.66 * W, hc + 1.05 * H.b]];
    p.poly(pts, "#e8c45a", ow * 0.85);
    p.clip(pts, () => { for (let k = 0; k < 9; k++) { const y = hc - 0.5 * H.b + k * 0.2 * H.b; p.band([[cx - W, y], [cx + W, y]], "#2a4a9a", 0.06 * HH, 0); } });
    p.poly(pts, null, ow * 0.85);
    return;
  }
  if (o.hat === "hair" && o.hairStyle === "long") {   // 12/12: pelo largo: cae por los costados hasta los hombros
    const col = o.hair ?? "#5a3b2a", A = H.a, B = H.b, sx = side ? -8 * u : 0;
    const top: P2[] = [];
    for (let i = 0; i <= 16; i++) { const t = Math.PI + (i / 16) * Math.PI; top.push([cx + sx + Math.cos(t) * A * 1.1, hc - 0.05 * B + Math.sin(t) * B * 1.08]); }
    const pts: P2[] = side
      ? [[cx + sx + 0.2 * A, hc + 0.5 * B], [cx + sx - 0.35 * A, hc + 1.35 * B], [cx + sx - 1.05 * A, hc + 1.3 * B], [cx + sx - 1.16 * A, hc + 0.4 * B], ...top.slice(0, 9)]
      : [[cx + 0.3 * A, hc + 0.55 * B], [cx + 0.62 * A, hc + 1.32 * B], [cx + 1.08 * A, hc + 1.36 * B], [cx + 1.16 * A, hc + 0.5 * B], ...top.reverse(),
        [cx - 1.16 * A, hc + 0.5 * B], [cx - 1.08 * A, hc + 1.36 * B], [cx - 0.62 * A, hc + 1.32 * B], [cx - 0.3 * A, hc + 0.55 * B]];
    p.shadedFill(pts, col, mul(col, SH_FELT), light, A * 1.2, 0.35);
    p.poly(pts, null, ow * 0.85);
    return;
  }
  if (o.hat === "hair" && o.hairStyle === "curly") {   // 12/12: rulos alrededor de la cabeza
    const col = o.hair ?? "#5a3b2a";
    for (let k = 0; k < 11; k++) {
      const a = Math.PI * (0.92 + (k / 10) * 1.16), x = cx + Math.cos(a) * H.a * 1.06 - (side ? 6 * u : 0), y = hc - 0.05 * H.b + Math.sin(a) * H.b * 1.05;
      p.ell(x, y, 13 * u, 12 * u, col, ow * 0.7);
    }
    return;
  }
  if (o.hat !== "bonnet") return;
  const bb = blobPts(cx - (side ? 12 : 0) * (H.a / 50), hc - 0.07 * 2 * H.b, { ...H, a: H.a * 1.17, b: H.b * 1.13, asym: 0, egg: 0.04, seed: H.seed + 3 });
  p.shadedFill(bb, BONNET, mul(BONNET, SH_CLOTH), light, H.a * 1.17);
  p.inkRing(bb, ow * 0.85, thick);
};

const hatOn = (p: Pen, o: Outfit, hp: P2[], H: Blob, cx: number, hc: number, light: number, seed: number, facing: number, side: boolean) => {
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, crown = hc - H.b, ow = 0.85 * 5 * u;
  const a = H.rot + rad(4 * (rnd(seed, 20) - 0.5)); // tilt with the head, +-2 deg extra
  const R = (pts: P2[]) => rotPts(pts, a, cx, hc);
  const sag = (yb: number, wb: number): P2[] => {
    const base: P2[] = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; base.push([cx + wb * (2 * t - 1), yb + 3 * u * (1 - (2 * t - 1) ** 2)]); }
    return base;
  };
  if (o.hat === "shako" || o.hat === "shako_tall") {
    const tall = o.hat === "shako_tall", yb = crown + 0.2 * HH, ht = (tall ? 0.66 : 0.56) * HH, wb = 46 * u, wt = 52 * u;
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, "#3a3d47", "#24262d", light, wt, 0.4);
    if (tall) p.clip(body, () => p.band(R([[cx - wt - 5 * u, yb - ht + 0.07 * HH], [cx + wt + 5 * u, yb - ht + 0.07 * HH]]), "#e8c45a", 0.06 * HH, 1.5 * u));
    p.poly(body, null, ow);
    const deg = (a * 180) / Math.PI;
    if (side) {
      p.poly(R([[cx + 36 * u, yb - 1 * u], [cx + 60 * u, yb + 8 * u], [cx + 34 * u, yb + 6 * u]]), "#16171b", 2.5 * u);
      const [tx, ty] = R([[cx + 24 * u, yb - ht - 6 * u]])[0];
      p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u);
    } else {
      const [px, py] = R([[cx + 3 * u * facing, yb + 3 * u]])[0];
      p.ell(px, py, 34 * u, 0.045 * HH, "#16171b", 2.5 * u, 0, 180, deg); // peak
      const [bx, by] = R([[cx, yb - 0.45 * ht]])[0];
      p.ell(bx, by, 7 * u, 6 * u, tall ? "#e8c45a" : "#c9ccd2", 2 * u, 0, 360, deg); // badge plate
      p.arc(bx, by, 3.5 * u, 2.8 * u, 200, 500, 1.6 * u);
      const [tx, ty] = R([[cx, yb - ht - 6 * u]])[0];
      p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u); // green tuft
    }
  } else if (o.hat === "hair" && o.hairStyle === "bald") {   // 12/12: pelado con pelo a los costados
    const col = o.hair ?? "#5a3b2a";
    for (const sx of side ? [-1] : [-1, 1]) {
      const [x, y] = R([[cx + sx * H.a * 0.93 - (side ? 4 * u : 0), hc - 0.22 * H.b]])[0];
      p.ell(x, y, 6 * u, 13 * u, col, ow * 0.7, 0, 360, (a * 180) / Math.PI + sx * 18);
    }
    p.arc(cx - 0.18 * W, crown + 0.16 * HH, 0.1 * W, 0.04 * HH, 200, 330, 1.2 * u);   // brillo de la pelada
  } else if (o.hat === "cap" || o.hat === "hair" || o.hat === "hood" || o.hat === "wig") {
    const wig = o.hat === "wig", hairy = o.hat === "hair" || wig;
    const cut = crown + (o.hat === "hair" ? 0.32 : wig ? 0.32 : o.hat === "hood" ? 0.24 : 0.23) * HH;
    const keep = (x: number, y: number) => y < cut || (side && hairy && x < cx - 6 * u && y < hc + 0.42 * H.b);
    // start the arc at the first kept point after a dropped one, so the kept run is contiguous and the cut closes it
    const n = hp.length, startIdx = Math.max(0, hp.findIndex(([x, y], i) => keep(x, y) && !keep(hp[(i + n - 1) % n][0], hp[(i + n - 1) % n][1])));
    const arc = [...hp.slice(startIdx), ...hp.slice(0, startIdx)].filter(([x, y]) => keep(x, y))
      .map(([x, y]) => [cx + (x - cx) * 1.03, hc + (y - hc) * 1.03] as P2);
    if (arc.length < 3) return;
    if (hairy) { // scalloped lower edge
      const [x0, y0] = arc[arc.length - 1], [x1, y1] = arc[0];
      const part = side ? 0.8 : 0.5 + 0.2 * (facing || (rnd(seed, 22) < 0.5 ? -1 : 1));   // 28/12: flequillo en mechones con raya al costado
      for (let i = 1; i < 24; i++) { const t = i / 24, d = Math.abs(t - part) / Math.max(part, 1 - part), lock = Math.abs(Math.sin(t * Math.PI * 5));
        arc.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - (wig ? 0 : (1 - d) * 8 * u) + lock * (wig ? 3 : 4.4) * u * (0.35 + 0.65 * d)]); }
    }
    const col = wig ? (o.hair ?? "#f2efe6") : o.hat === "hair" ? o.hair! : o.hat === "hood" ? (o.cap ?? "#6a4a2c") : o.cap!;
    p.shadedFill(arc, col, mul(col, SH_FELT), light, H.a, 0.35);
    p.poly(arc, null, ow);
    if (wig) for (let k = -2; k <= 2; k++) p.arc(cx + k * 0.12 * W, cut - 0.1 * HH, 0.06 * W, 0.05 * HH, 200, 520, 1.4 * u);
    if (o.hat === "hair") {
      const s = side ? -1 : facing || 1;
      const hl = mix(col, "#fff3d8", 0.3), dk = mix(col, INK, 0.55);
      p.clip(arc, () => {   // 28/12: mechones y brillo
        for (let k = 0; k < 7; k++) { const x = cx + (k - 3) * 0.125 * W; p.stroke(curve([cx + s * 0.1 * W + (k - 3) * 0.05 * W, crown - 2 * u], [x, crown + 6 * u], [x + (k - 3) * 1.6 * u, cut + 2 * u]), 1.2 * u, dk); }
        p.arc(cx - 0.12 * W, crown + 0.34 * HH, 0.3 * W, 0.24 * HH, 205, 262, 3 * u, hl);
      });
      if (o.hairStyle === "spiky") for (let k = -2; k <= 2; k++) {   // 12/12: mechones parados arriba
        const bx = cx + k * 0.16 * W, by = crown + 0.03 * HH + Math.abs(k) * 0.03 * HH, tip = 0.085 * HH * (1 - Math.abs(k) * 0.2);
        const tri = R([[bx - 0.075 * W, by + 6 * u], [bx + (k + 0.6) * 3 * u, by - tip], [bx + 0.075 * W, by + 6 * u]]);
        p.poly(tri, col, ow * 0.8);
      }
      if (o.hairStyle === "bun") {   // 12/12: rodete arriba
        const [bx, by] = R([[cx + (side ? -0.2 * W : 0), crown - 0.06 * HH]])[0];
        p.ell(bx, by, 0.17 * W, 0.11 * HH, col, ow * 0.85);
        p.arc(bx, by, 0.09 * W, 0.05 * HH, 200, 340, 1.2 * u);
      }
    }
    if (o.hat === "cap") {
      const deg = (a * 180) / Math.PI;
      if (side) p.poly(R([[cx + 40 * u, cut - 2 * u], [cx + 74 * u, cut + 4 * u], [cx + 40 * u, cut + 6 * u]]), shade(col, 0.8), ow);
      else {
        const s = facing || (rnd(seed, 21) < 0.5 ? -1 : 1), [px, py] = R([[cx + s * 4 * u, cut + 1.5 * u]])[0];
        p.clip(arc, () => {   // 28/12: gajos, cinta y brillo de la gorra
          p.arc(cx - 0.1 * W, crown + 0.3 * HH, 0.3 * W, 0.22 * HH, 205, 262, 3 * u, mix(col, "#ffffff", 0.32));
          for (const k of [-1, 1]) p.stroke(curve([cx, crown - 2 * u], [cx + k * 0.17 * W, crown + 4 * u], [cx + k * 0.2 * W, cut]), 1.2 * u, mix(col, INK, 0.5));
          p.band(R([[cx - 0.6 * W, cut - 4 * u], [cx + 0.6 * W, cut - 4 * u]]), shade(col, 0.78), 6 * u, 1 * u);
        });
        p.poly(arc, null, ow); p.ell(cx, crown - 1.5 * u, 4 * u, 2.6 * u, shade(col, 0.85), 1.5 * u);
        p.ell(px, py - 3.5 * u, 35 * u, 0.095 * HH, shade(col, 0.74), ow * 0.7, 0, 180, deg);
      }
    }
  } else if (o.hat === "tophat") {
    const yb = crown + 0.22 * HH, ht = 0.8 * HH, wb = 0.31 * W, wt = 0.33 * W, col = "#2e2a36";
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, col, mul(col, SH_FELT), light, wt, 0.4);
    p.clip(body, () => p.band(R([[cx - wt - 4 * u, yb - 0.13 * HH], [cx + wt + 4 * u, yb - 0.13 * HH]]), shade(o.jacket, 0.9), 0.14 * HH, 0.8 * u));
    p.poly(body, null, ow);
    const [bx, by] = R([[cx, yb + 1 * u]])[0];
    p.ell(bx, by, 0.45 * W, 0.05 * HH, "#1d1b22", ow, 0, 360, (a * 180) / Math.PI);
  } else if (o.hat === "crown") {
    // StickRider: gold crown with three points and red gems
    const yb = crown + 0.2 * HH, ht = 0.34 * HH, wb = 0.3 * W, col = "#f2c23a";
    const body = R([...sag(yb, wb).reverse(), [cx - wb, yb - ht], [cx - 0.5 * wb, yb - 0.55 * ht], [cx, yb - ht * 1.1], [cx + 0.5 * wb, yb - 0.55 * ht], [cx + wb, yb - ht]]);
    p.shadedFill(body, col, mul(col, [0.8, 0.7, 0.5]), light, wb, 0.4);
    p.poly(body, null, ow);
    for (const k of [-0.5, 0, 0.5]) { const [gx, gy] = R([[cx + k * wb * 1.2, yb - 0.25 * ht]])[0]; p.ell(gx, gy, 4 * u, 4 * u, "#d03040", 1.5 * u); }
  } else if (o.hat === "helmet") {
    // StickRider: round helmet (hard hat / soldier / pilot), colour = o.cap
    const col = o.cap ?? "#e8b830", yb = crown + 0.3 * HH;
    const dome: P2[] = [];
    for (let i = 0; i <= 16; i++) { const t = Math.PI * (i / 16); dome.push([cx - 0.36 * W * Math.cos(t), yb - 0.42 * HH * Math.sin(t)]); }
    const body = R(dome);
    p.shadedFill(body, col, mul(col, [0.75, 0.75, 0.8]), light, 0.36 * W, 0.4);
    p.poly(body, null, ow);
    const [bx, by] = R([[cx, yb + 1 * u]])[0];
    p.ell(bx, by, 0.42 * W, 0.045 * HH, shade(col, 0.82), ow, 0, 360, (a * 180) / Math.PI);
  } else if (o.hat === "cowboy") {
    // StickRider: cowboy hat, pinched crown + wide brim curled up at the sides; colour = o.cap
    const col = o.cap ?? "#a8743a", yb = crown + 0.23 * HH, cw = 0.3 * W, ct = 0.5 * HH;
    const body = R([...sag(yb, cw).reverse(), [cx - 0.27 * W, yb - 0.82 * ct], [cx - 0.12 * W, yb - ct], [cx, yb - 0.86 * ct],
      [cx + 0.12 * W, yb - ct], [cx + 0.27 * W, yb - 0.82 * ct]]);
    p.shadedFill(body, col, mul(col, SH_FELT), light, cw, 0.4);
    p.clip(body, () => p.band(R([[cx - cw - 4 * u, yb - 0.1 * HH], [cx + cw + 4 * u, yb - 0.1 * HH]]), shade(col, 0.5), 0.08 * HH, 0.8 * u));
    p.poly(body, null, ow);
    const lo: P2[] = [], hi: P2[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = 2 * (i / 16) - 1, x = cx + 0.64 * W * t, y = yb + 0.05 * HH - 0.17 * HH * t ** 4;
      lo.push([x, y]); hi.push([x, y - 0.045 * HH * (1 - t * t) - 0.014 * HH]);
    }
    const brim = R([...lo, ...hi.reverse()]);
    p.shadedFill(brim, shade(col, 0.92), mul(col, SH_FELT), light, 0.64 * W, 0.4);
    p.poly(brim, null, ow);
  } else if (o.hat === "knight" || o.hat === "roman" || o.hat === "pith" || o.hat === "bowler") {
    // 07/12: cascos y sombreros de copa redonda: caballero (acero + pluma), romano (acero + cresta roja y
    // carrilleras), explorador (salacot beige con ala) y bombín (1900s)
    const col = o.hat === "pith" ? (o.cap ?? "#d9c49a") : o.hat === "bowler" ? (o.cap ?? "#2e2a36") : "#a7b0ba";
    const yb = crown + (o.hat === "bowler" ? 0.24 : 0.3) * HH, rw = (o.hat === "bowler" ? 0.31 : 0.37) * W, rh = (o.hat === "bowler" ? 0.36 : 0.44) * HH;
    if (o.hat === "roman") {
      for (const s2 of [-1, 1]) p.poly(R([[cx + s2 * 0.33 * W, yb - 2 * u], [cx + s2 * 0.4 * W, yb - 2 * u], [cx + s2 * 0.38 * W, yb + 0.3 * HH], [cx + s2 * 0.3 * W, yb + 0.26 * HH]]), col, ow);
      const [tx, ty] = R([[cx, yb - rh - 0.1 * HH]])[0];
      p.ell(tx, ty, (side ? 0.42 : 0.13) * W, 0.17 * HH, "#c8323a", ow, 0, 360, (a * 180) / Math.PI);
    }
    if (o.hat === "knight") {
      const pl = o.plume ?? "#c8323a", [tx, ty] = R([[cx + 0.06 * W, yb - rh - 0.06 * HH]])[0];
      p.ell(tx, ty, 0.11 * W, 0.17 * HH, pl, ow, 0, 360, 20 + (a * 180) / Math.PI);
    }
    const dome: P2[] = [];
    for (let i = 0; i <= 16; i++) { const t = Math.PI * (i / 16); dome.push([cx - rw * Math.cos(t), yb - rh * Math.sin(t)]); }
    const body = R(dome);
    p.shadedFill(body, col, mul(col, o.hat === "pith" || o.hat === "bowler" ? SH_FELT : [0.62, 0.66, 0.74]), light, rw, 0.4);
    if (o.hat === "knight" || o.hat === "roman") p.clip(body, () => p.band(R([[cx - rw, yb - 0.5 * rh], [cx + rw, yb - 0.5 * rh]]), "#e6ebef", 0.035 * HH, 0));
    if (o.hat === "pith") p.clip(body, () => p.band(R([[cx - rw, yb - 0.12 * HH], [cx + rw, yb - 0.12 * HH]]), shade(col, 0.7), 0.06 * HH, 0.8 * u));
    p.poly(body, null, ow);
    const [bx, by] = R([[cx, yb + 1 * u]])[0], deg = (a * 180) / Math.PI;
    const brimW = o.hat === "pith" ? 0.5 * W : o.hat === "bowler" ? 0.4 * W : 0.41 * W;
    p.ell(bx, by, brimW, (o.hat === "pith" ? 0.07 : 0.045) * HH, shade(col, 0.84), ow, 0, 360, deg);
    if (o.hat === "knight" && !side) p.band(R([[cx + 4 * u * facing, yb], [cx + 4 * u * facing, yb + 0.2 * HH]]), "#a7b0ba", 4 * u, 1.2 * u, "round");   // nasal
  } else if (o.hat === "tricorn") {
    // 07/12: tricornio de pirata / siglo XVIII, negro con ribete dorado
    const col = o.cap ?? "#24202a", yb = crown + 0.24 * HH;
    const body = R([[cx - 0.6 * W, yb + 0.03 * HH], [cx - 0.36 * W, yb - 0.44 * HH], [cx - 0.12 * W, yb - 0.36 * HH], [cx, yb - 0.4 * HH],
      [cx + 0.12 * W, yb - 0.36 * HH], [cx + 0.36 * W, yb - 0.44 * HH], [cx + 0.6 * W, yb + 0.03 * HH], [cx, yb + 0.1 * HH]]);
    p.shadedFill(body, col, mul(col, SH_FELT), light, 0.6 * W, 0.4);
    p.poly(body, null, ow);
    p.stroke(R([[cx - 0.56 * W, yb + 0.01 * HH], [cx, yb + 0.07 * HH], [cx + 0.56 * W, yb + 0.01 * HH]]), 3 * u, "#e8c45a");
    if (o.badge === undefined && o.eyepatch) { const [sx, sy] = R([[cx, yb - 0.17 * HH]])[0]; p.ell(sx, sy, 7 * u, 6 * u, "#f2efe6", 1.4 * u); }
  } else if (o.hat === "police") {
    // 07/12: gorra de policía / cartero / chofer: copa ancha, banda negra, visera y chapa dorada
    const col = o.cap ?? "#24305a", yb = crown + 0.26 * HH, ht = 0.3 * HH, wb = 44 * u, wt = 58 * u;
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx - wt * 0.9, yb - ht * 1.12], [cx + wt * 0.9, yb - ht * 1.12], [cx + wt, yb - ht]]);
    p.shadedFill(body, col, mul(col, SH_FELT), light, wt, 0.4);
    p.clip(body, () => p.band(R([[cx - wt, yb - 0.07 * HH], [cx + wt, yb - 0.07 * HH]]), "#16171b", 0.1 * HH, 0));
    p.poly(body, null, ow);
    const deg = (a * 180) / Math.PI, [px, py] = R([[cx + 3 * u * facing, yb + 3 * u]])[0];
    if (!side) p.ell(px, py, 34 * u, 0.045 * HH, "#16171b", 2.5 * u, 0, 180, deg);
    const [bx, by] = R([[cx + 2 * u * facing, yb - 0.62 * ht]])[0];
    p.ell(bx, by, 6 * u, 6.5 * u, "#e8c45a", 1.8 * u, 0, 360, deg);
  } else if (o.hat === "toque") {
    // 07/12: gorro de cocinero
    const yb = crown + 0.27 * HH, col = "#f7f7f2";
    for (const [dx, r] of [[-0.2, 0.2], [0.2, 0.2], [0, 0.24]] as [number, number][]) {
      const [ex, ey] = R([[cx + dx * W, yb - 0.5 * HH - (dx === 0 ? 0.06 * HH : 0)]])[0];
      p.ell(ex, ey, r * W, r * W * 0.85, col, ow);
    }
    const band = R([[cx - 0.33 * W, yb], [cx - 0.33 * W, yb - 0.3 * HH], [cx + 0.33 * W, yb - 0.3 * HH], [cx + 0.33 * W, yb]]);
    p.shadedFill(band, col, mul(col, SH_CLOTH), light, 0.33 * W, 0.4);
    p.poly(band, null, ow);
  } else if (o.hat === "nemes") {
    // 07/12: frente del tocado de faraón (los paños van por detrás, en hatBehind) + cobra dorada
    const cut = crown + 0.3 * HH;
    const arc = hp.filter(([, y]) => y < cut).map(([x, y]) => [cx + (x - cx) * 1.04, hc + (y - hc) * 1.04] as P2);
    if (arc.length > 2) {
      p.poly(arc, "#e8c45a", ow);
      p.clip(arc, () => { for (let k = 0; k < 5; k++) { const y = crown + k * 0.07 * HH; p.band([[cx - W, y], [cx + W, y]], "#2a4a9a", 0.03 * HH, 0); } });
      p.band([[cx - 0.5 * W, cut], [cx + 0.5 * W, cut]], "#e8c45a", 0.05 * HH, 1.2 * u);
    }
    p.ell(cx + 3 * u * facing, cut - 0.08 * HH, 6 * u, 9 * u, "#f2c23a", 1.6 * u);
  } else if (o.hat === "beret") {
    // 07/12: boina (pintores, franceses, 1900s)
    const col = o.cap ?? "#2e2a36", [bx, by] = R([[cx + 0.08 * W, crown + 0.07 * HH]])[0];
    p.ell(bx, by, 0.42 * W, 0.13 * HH, col, ow, 0, 360, -8 + (a * 180) / Math.PI);
    p.dot(bx + 0.05 * W, by - 0.13 * HH, 3.5 * u);
  } else if (o.hat === "bonnet") {
    const [bx, by] = R([[cx + (side ? 6 * u : 0), crown + 0.16 * HH]])[0];
    p.arc(bx, by, 0.5 * W, 0.2 * HH, 200, 340, 7 * u, BONNET_BRIM);
    p.arc(bx, by, 0.5 * W + 3.5 * u, 0.2 * HH + 3.5 * u, 200, 340, 1.2 * u);
    const cy = hc + H.b * 0.98;
    p.stroke([[cx - 14 * u, cy - 4 * u], [cx, cy + 2 * u], [cx + 14 * u, cy - 4 * u]], 2 * u, BONNET_BRIM);
  }
};

// ---------------- Old West extras (StickRider 01/12) ----------------
/** gold five-point sheriff star */
const star = (p: Pen, x: number, y: number, r: number, u: number) => {
  const pts: P2[] = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? 0.45 : 1; pts.push([x + r * k * Math.cos(a), y + r * k * Math.sin(a)]); }
  p.poly(pts, "#f2c23a", 1.4 * u);
  for (let i = 0; i < 10; i += 2) { const a = -Math.PI / 2 + (i * Math.PI) / 5; p.dot(x + r * Math.cos(a), y + r * Math.sin(a), 1.6 * u, "#f2c23a"); }
};
/** vest panels, neckerchief and star on the front torso (drawn inside the torso clip) */
const westFront = (p: Pen, o: Outfit, tcx: number, ta: number, chin: number, bot: number, HH: number, u: number, facing: number) => {
  if (o.vest) for (const s of [-1, 1]) {
    p.poly([[tcx + s * 0.32 * ta, chin - 0.1 * HH], [tcx + s * 1.5 * ta, chin - 0.1 * HH], [tcx + s * 1.5 * ta, bot + 0.1 * HH],
      [tcx + s * 0.38 * ta, bot - 0.05 * HH], [tcx + s * 0.18 * ta, bot - 0.2 * HH]], o.vest, 1.8 * u);
  }
  if (o.bandana) p.poly([[tcx - 0.62 * ta, chin - 0.06 * HH], [tcx + 0.62 * ta, chin - 0.06 * HH], [tcx + 0.04 * ta, chin + 0.2 * HH]], o.bandana, 1.8 * u);
  if (o.badge) star(p, tcx - (facing || 1) * 0.72 * ta, chin + 0.32 * HH, 10 * u, u);
};
const westSide = (p: Pen, o: Outfit, tcx: number, ta: number, chin: number, bot: number, HH: number, u: number) => {
  if (o.vest) p.poly([[tcx - 1.5 * ta, chin - 0.1 * HH], [tcx + 0.45 * ta, chin - 0.1 * HH], [tcx + 0.3 * ta, bot + 0.1 * HH], [tcx - 1.5 * ta, bot + 0.1 * HH]], o.vest, 1.8 * u);
  if (o.bandana) p.poly([[tcx - 0.2 * ta, chin - 0.06 * HH], [tcx + 1.2 * ta, chin - 0.06 * HH], [tcx + 0.85 * ta, chin + 0.16 * HH]], o.bandana, 1.8 * u);
  if (o.badge) star(p, tcx + 0.5 * ta, chin + 0.32 * HH, 9 * u, u);
};

/** 07/12: prendas sobre el torso (dentro del recorte del torso): rayas, armadura, delantal, corbata, cuello de cura */
const costumeFront = (p: Pen, o: Outfit, tcx: number, ta: number, chin: number, bot: number, HH: number, u: number, facing: number) => {
  if (o.stripes) for (let k = 0; k < 6; k++) { const y = chin + 0.1 * HH + k * 0.19 * HH; p.band([[tcx - 2 * ta, y], [tcx + 2 * ta, y]], o.stripes, 0.07 * HH, 0); }
  if (o.armor) {
    for (let k = 1; k < 4; k++) { const y = chin + k * ((bot - chin) / 4); p.arc(tcx, y - 0.1 * HH, 1.3 * ta, 0.12 * HH, 20, 160, 2 * u); }
    p.stroke([[tcx + 2 * u * facing, chin + 0.05 * HH], [tcx + 2 * u * facing, bot - 0.1 * HH]], 1.6 * u);
    for (const s of [-1, 1]) p.dot(tcx + s * 0.55 * ta, chin + 0.2 * HH, 2.6 * u, "#e6ebef");
  }
  if (o.apron) {
    const ap: P2[] = [[tcx - 0.62 * ta, chin + 0.3 * HH], [tcx + 0.62 * ta, chin + 0.3 * HH], [tcx + 0.85 * ta, bot + 0.2 * HH], [tcx - 0.85 * ta, bot + 0.2 * HH]];
    p.poly(ap, o.apron, 1.8 * u);
    p.stroke([[tcx - 0.62 * ta, chin + 0.3 * HH], [tcx - 0.4 * ta, chin - 0.05 * HH]], 1.8 * u);
    p.stroke([[tcx + 0.62 * ta, chin + 0.3 * HH], [tcx + 0.4 * ta, chin - 0.05 * HH]], 1.8 * u);
  }
  if (o.tie) {
    const x = tcx + 2 * u * facing;
    p.poly([[x - 4 * u, chin + 0.02 * HH], [x + 4 * u, chin + 0.02 * HH], [x + 2.5 * u, chin + 0.09 * HH], [x - 2.5 * u, chin + 0.09 * HH]], o.tie, 1.4 * u);
    p.poly([[x - 2.5 * u, chin + 0.09 * HH], [x + 2.5 * u, chin + 0.09 * HH], [x + 5 * u, chin + 0.62 * HH], [x, chin + 0.7 * HH], [x - 5 * u, chin + 0.62 * HH]], o.tie, 1.4 * u);
  }
  if (o.collar) p.poly([[tcx - 6 * u, chin - 0.01 * HH], [tcx + 6 * u, chin - 0.01 * HH], [tcx + 5 * u, chin + 0.08 * HH], [tcx - 5 * u, chin + 0.08 * HH]], "#f7f7f2", 1.4 * u);
};

// ---------------- 19/12: objetos en la mano ----------------
/** objeto que el personaje tiene en la mano (lo pone el guionista/director cuando la línea lo nombra) */
export type Hold = "sword" | "spear" | "torch" | "scroll" | "map" | "bag" | "lantern" | "book" | "flag" | "whiteflag"
  | "cup" | "flower" | "key" | "spyglass";
/** los que cuelgan de la mano (brazo estirado al costado); los demás se sostienen con el antebrazo levantado */
export const HOLD_HANGS: Hold[] = ["bag", "lantern", "book", "scroll", "map"];
/** se pueden llevar en la mano izquierda colgando mientras la derecha señala o saluda */
const HOLD_LEFT: Hold[] = [...HOLD_HANGS, "sword"];

const drawHeld = (p: Pen, kind: Hold, hx: number, hy: number, ang: number, u0: number, t = 0) => {
  const ol = 2.2 * u0, u = 1.4 * u0;   // 1,4: que se lean bien en plano medio
  const T = (pts: P2[]): P2[] => rotPts(pts.map(([x, y]) => [hx + x * u, hy + y * u] as P2), rad(ang), hx, hy);
  const E = (cx: number, cy: number, rx: number, ry: number, a0 = 0, a1 = 360): P2[] => T(ellPts(cx, cy, rx, ry, a0, a1, 0));
  const fist = () => p.dot(hx, hy, 5.5 * u0);
  switch (kind) {
    case "sword": {
      p.poly(T([[-4.6, -12], [4.6, -12], [4.2, -96], [0, -110], [-4.2, -96]]), "#d9dee4", ol);
      p.stroke(T([[0, -16], [0, -92]]), 1.4 * u, "#a9b1ba");
      p.poly(T([[-15, -13], [15, -13], [16, -8], [-16, -8]]), "#c9a03a", ol);
      p.poly(T([[-3.2, -8], [3.2, -8], [3.2, 11], [-3.2, 11]]), "#5a3520", ol);
      p.poly(E(0, 14, 5, 4.5), "#d8b04a", 1.8 * u);
      fist(); break;
    }
    case "spear": {
      p.band(T([[0, 48], [0, -118]]), "#8a5a34", 4.2 * u, 1.5 * u, "round");
      p.poly(T([[0, -150], [6.5, -128], [3.2, -116], [-3.2, -116], [-6.5, -128]]), "#c9ced5", ol);
      p.poly(T([[-3.8, -118], [3.8, -118], [3.4, -110], [-3.4, -110]]), "#5a5f66", 1.6 * u);
      fist(); break;
    }
    case "torch": {
      p.poly(T([[-3.6, 20], [3.6, 20], [5.2, -38], [-5.2, -38]]), "#6e4527", ol);
      p.poly(T([[-6.5, -38], [6.5, -38], [6, -48], [-6, -48]]), "#4a3a2e", ol);
      const k = 0.85 + 0.15 * Math.sin(t * 9.0), k2 = Math.sin(t * 6.3);
      p.poly(T([[-11, -48], [11, -48], [12, -60], [5 + 3 * k2, -72 * k], [2, -66], [-2 + 2 * k2, -86 * k], [-6, -66], [-10 - 2 * k2, -70 * k], [-12, -58]]), "#f08a24", 1.6 * u);
      p.poly(T([[-6, -49], [6, -49], [6.5, -58], [1 + k2, -70 * k], [-3, -60], [-6.5, -57]]), "#ffd75a", 0);
      fist(); break;
    }
    case "scroll": case "map": {   // hoja enrollada arriba y abajo, colgando de la mano
      const x0 = -2, w = 34, y0 = 2, h = 42;
      p.poly(T([[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]]), kind === "map" ? "#e8d29a" : "#f1e4c0", ol);
      if (kind === "map") {
        p.stroke(T([[x0 + 5, y0 + 30], [x0 + 12, y0 + 22], [x0 + 18, y0 + 26], [x0 + 26, y0 + 14]]), 1.6 * u, "#b4552f");
        p.poly(T([[x0 + 7, y0 + 8], [x0 + 15, y0 + 6], [x0 + 17, y0 + 13], [x0 + 9, y0 + 15]]), "#8fa66a", 1.2 * u);
        p.stroke(T([[x0 + 24, y0 + 10], [x0 + 30, y0 + 16]]), 2 * u, "#a8322a"); p.stroke(T([[x0 + 30, y0 + 10], [x0 + 24, y0 + 16]]), 2 * u, "#a8322a");
      } else for (let i = 0; i < 5; i++) p.stroke(T([[x0 + 6, y0 + 10 + i * 6.5], [x0 + w - (i === 4 ? 16 : 6), y0 + 10 + i * 6.5]]), 1.3 * u, "#8a7a5a");
      for (const yy of [y0, y0 + h]) p.poly(T([[x0 - 3, yy - 3.5], [x0 + w + 3, yy - 3.5], [x0 + w + 3, yy + 3.5], [x0 - 3, yy + 3.5]]), "#dcc898", 1.8 * u);
      if (kind === "scroll") p.poly(E(x0 + w / 2, y0 + h + 6, 4.5, 4.5), "#b0302a", 1.4 * u);   // sello de lacre
      fist(); break;
    }
    case "bag": {   // bolsa de monedas atada, colgando
      p.poly(T([[-4, 2], [4, 2], [7, 10], [17, 20], [20, 33], [15, 44], [0, 47], [-15, 44], [-20, 33], [-17, 20], [-7, 10]]), "#b58a52", ol);
      p.poly(T([[-6, 7], [6, 7], [6, 11], [-6, 11]]), "#6b4a2a", 1.6 * u);
      p.ell(...(T([[0, 29]])[0]), 7.5 * u, 7.5 * u, "#e7bd3f", 1.6 * u);
      p.stroke(T([[-1.5, 25], [1.5, 25], [-1.5, 33], [1.5, 33]]), 1.4 * u, "#8a6a1a");
      fist(); break;
    }
    case "lantern": {
      p.arc(hx, hy + 6 * u, 7 * u, 7 * u, 200, 340, 2 * u);
      p.poly(T([[-10, 8], [10, 8], [7, 14], [-7, 14]]), "#2e3136", ol);
      p.poly(T([[-9, 14], [9, 14], [10, 34], [-10, 34]]), "#ffd36a", ol);
      p.ell(...(T([[0, 24]])[0]), 3 * u, 5 * u, "#fff3c2", 0);
      for (const xx of [-4, 4]) p.stroke(T([[xx, 15], [xx, 33]]), 1.6 * u, "#2e3136");
      p.poly(T([[-12, 34], [12, 34], [12, 39], [-12, 39]]), "#2e3136", ol);
      p.dot(hx, hy, 5.5 * u0); break;
    }
    case "book": {   // libro tomado por el lomo, colgando
      p.poly(T([[-3, 0], [25, 4], [25, 42], [-3, 38]]), "#f3ecd8", ol);
      p.poly(T([[-6, -1], [22, 3], [22, 41], [-6, 37]]), "#7a2a2a", ol);
      p.poly(T([[0, 12], [16, 14], [16, 18], [0, 16]]), "#d8b04a", 0);
      p.stroke(T([[-6, -1], [-6, 37]]), 2.4 * u, "#4e1a1a");
      fist(); break;
    }
    case "flag": case "whiteflag": {
      p.band(T([[0, 30], [0, -132]]), "#7a4e2c", 3.8 * u, 1.4 * u, "round");
      p.dot(...(T([[0, -134]])[0]), 4 * u, "#d8b04a");
      const pts: P2[] = [];
      for (let i = 0; i <= 8; i++) pts.push([2 + i * 5.5, -128 + 3.5 * Math.sin(i * 0.9 + t * 5)]);
      for (let i = 8; i >= 0; i--) pts.push([2 + i * 5.5, -96 + 3.5 * Math.sin(i * 0.9 + t * 5 + 0.4)]);
      const cloth = T(pts);
      p.poly(cloth, kind === "whiteflag" ? "#f4f2ec" : "#c4302b", ol);
      if (kind === "flag") p.clip(cloth, () => p.stroke(T([[2, -112], [50, -112]]), 8 * u, "#f0c64a"));
      p.poly(cloth, null, ol);
      fist(); break;
    }
    case "cup": {   // copa dorada
      p.poly(E(0, -22, 12, 13, 0, 180).concat(T([[-12, -22], [-12, -26], [12, -26]])), "#e0b643", ol);
      p.poly(E(0, -26, 12, 3.5), "#7a1c2a", 1.6 * u);
      p.poly(T([[-2.2, -10], [2.2, -10], [2.2, 8], [-2.2, 8]]), "#d4a83a", 1.6 * u);
      p.poly(E(0, 10, 9, 3.2), "#d4a83a", 1.6 * u);
      fist(); break;
    }
    case "flower": {
      p.stroke(T([[0, 8], [1, -30], [0, -50]]), 3 * u, "#3d7a35");
      p.poly(T([[1, -28], [12, -38], [16, -32], [4, -24]]), "#4d8a3f", 1.4 * u);
      p.poly(T([[-9, -50], [-10, -62], [-5, -58], [0, -66], [5, -58], [10, -62], [9, -50], [0, -45]]), "#d8344a", ol);
      p.stroke(T([[0, -48], [0, -60]]), 1.2 * u, "#a32236");
      fist(); break;
    }
    case "key": {
      p.poly(E(0, -34, 9, 9), null, 3.2 * u);
      p.stroke(T(ellPts(0, -34, 9, 9, 0, 360, 0)), 3 * u, "#d8b04a");
      p.band(T([[0, -25], [0, 14]]), "#d8b04a", 4 * u, 1.4 * u, "round");
      p.poly(T([[0, 6], [9, 6], [9, 10], [6, 10], [6, 13], [0, 13]]), "#d8b04a", 1.4 * u);
      fist(); break;
    }
    case "spyglass": {   // catalejo de bronce, apuntando hacia afuera y arriba
      p.poly(T([[-4, 14], [4, 14], [4.6, -14], [-4.6, -14]]), "#6b4a2a", ol);
      p.poly(T([[-5.6, -14], [5.6, -14], [6.2, -44], [-6.2, -44]]), "#c9a03a", ol);
      p.poly(T([[-7, -44], [7, -44], [7.4, -62], [-7.4, -62]]), "#d8b04a", ol);
      p.poly(E(0, -62, 7.4, 2.4), "#2b3a4a", 1.4 * u);
      fist(); break;
    }
  }
};

// ---------------- bodies ----------------
export type Arms = [P2[], P2[]];
/** held prop; for the hammer the number is the strike 0 (raised) .. 1 (struck) */
export type Prop = null | "icecream" | "shako" | ["hammer", number];

const BUILD: Record<Build, { a: number; torso: number; legs: number; tw: number }> = {
  adult: { a: 118, torso: 1.1, legs: 1.4, tw: 0.8 },
  stout: { a: 118, torso: 1.15, legs: 1.32, tw: 0.92 },
  kid: { a: 112, torso: 0.85, legs: 1.0, tw: 0.72 },
  fat: { a: 122, torso: 1.32, legs: 1.02, tw: 1.75 },    // 28/12: panza enorme, patas cortas (va en el lienzo grande)
  thin: { a: 114, torso: 1.12, legs: 1.48, tw: 0.52 },
};

export type FrontOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stroll" | "stand" | "sit" | "fall"; look?: number; blink?: boolean | number; lift?: number;
  prop?: Prop; tilt?: number; headTilt?: number; wave?: number;
  /** StickRider: both arms up and swinging (dance, 0..1 cycle) or raised in a cheer (arms = "up") */
  dance?: number; arms?: "up";
  /** 07/12: poses de brazos: señalar (hacia facing), mano en el mentón (pensar), manos juntas al pecho (miedo) */
  pose?: "point" | "think" | "cower" | "carry";   // carry (28/12): sin brazos; los dibuja carryFront
  /** 30/12: señalar con golpe: -1 brazo colgando, 0 brazo recogido al pecho (preparación), 1 estirado, >1 pasado (latigazo) */
  pointK?: number;
  /** 19/12: objeto en la mano (espada, antorcha, carta, bolsa de monedas...) y el tiempo en segundos (llama, bandera) */
  hold?: Hold; holdT?: number;
  /** 31/12: habla (0 boca del gesto, 1 entreabierta, 2 abierta) */
  talk?: number;
  /** canvas angle the key light comes FROM (painted crescent + thick outline side) */
  light?: number; facing?: -1 | 0 | 1; seed?: number;
};

const footStroke = (p: Pen, a: P2, b: P2, w: number, col: string) => {
  if (col !== INK) p.stroke([a, b], w + 3, INK);
  p.stroke([a, b], w, col);
};

export const bodyFront = (p: Pen, o: Outfit, opts: FrontOpts) => {
  const { phase = 0, expr = "neutral", mode = "march", look = 0, blink = false, lift = 60, prop = null, tilt = 0, headTilt = 0, wave,
    light = DEF_LIGHT, facing = 0, seed = 1, dance, arms: armsUp, pose, hold, holdT = 0, pointK = 1, talk = 0 } = opts;
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, face = paper(skin), two = Math.PI * 2, lid = lidOf(blink);
  const H = headBlob(seed, Bd.a, facing), W = 2 * H.a, HH = 2 * H.b, u = W / 100;
  const tall = (1 + Bd.torso + Bd.legs) * HH, sole = 975;
  // body bob 5 % (march) / 3 % (stroll) of the height, lowest at contact (phase 0 and 0.5)
  const bob = mode === "march" ? 0.025 * tall * Math.cos(2 * two * phase) : mode === "stroll" ? 0.015 * tall * Math.cos(2 * two * phase) : 0;
  const torsoBot = mode === "sit" ? sole - 0.2 * HH : sole - Bd.legs * HH + bob;
  const chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hipY = torsoBot - 0.12 * HH;
  const thick = thickAngle(light), ow = 3.7 * u;
  const legCol = limbCol(o.pants), armCol = limbCol(o.jacket), footCol = mix(o.boots, LIMB, 0.45);
  const fat = o.build === "fat", legX = fat ? 27 : 15, footX = fat ? 33 : 22;
  const legW = (fat ? 7.5 : 5.8) * u, footW = (fat ? 9 : 7.5) * u;
  // ---- legs + feet (not rotated) ----
  p.rot = null;
  if (mode === "sit") {
    for (const side of [-1, 1]) {
      const h: P2 = [300 + side * 15 * u, hipY], k: P2 = [300 + side * 36 * u, hipY + 0.2 * HH], f: P2 = [300 + side * 44 * u, sole - 8 * u];
      p.stroke(curve(h, k, f), legW, legCol);
      footStroke(p, [f[0] - side * 2 * u, f[1]], [f[0] + side * 12 * u, f[1] - 5 * u], footW, footCol);
    }
  } else if (mode === "fall") {
    const legs: [P2, P2, P2][] = [
      [[300 - 15 * u, hipY], [300 - 46 * u, hipY + 0.5 * HH], [300 - 70 * u, hipY + 0.72 * HH]],
      [[300 + 15 * u, hipY], [300 + 50 * u, hipY + 0.45 * HH], [300 + 76 * u, hipY + 0.22 * HH]],
    ];
    legs.forEach(([h, k, f], i) => {
      p.stroke(curve(h, k, f), legW, legCol);
      footStroke(p, f, [f[0] + (i ? 14 : -14) * u, f[1] + (i ? -6 : 4) * u], footW, footCol);
    });
  } else if (o.dress) {
    for (const side of [-1, 1]) {
      const fx = 300 + side * 12 * u, fy = sole - 4 * u;
      p.stroke([[fx, sole - 0.4 * HH], [fx + side * u, fy]], legW, legCol);
      footStroke(p, [fx - side * 3 * u, fy], [fx + side * 12 * u, fy + u], footW, footCol);
    }
  } else {
    const L = mode === "march" ? lift * 1.25 : mode === "stroll" ? lift * 0.55 : 0;
    for (const [side, ph] of [[-1, 0], [1, 0.5]] as const) {
      const up = Math.max(0, Math.sin(two * (phase + ph))) * L;
      const hx = 300 + side * legX * u, fx = 300 + side * footX * u, fy = sole - 4 * u - up;
      const k: P2 = [(hx + fx) / 2 + side * (1.5 * u + up * 0.16), (hipY + fy) / 2 - up * 0.08];
      p.stroke(curve([hx, hipY], k, [fx, fy]), legW, legCol);
      footStroke(p, [fx - side * 3 * u, fy], [fx + side * 13 * u, fy + 0.5 * u], footW, footCol);
    }
  }
  // ---- upper body: rotates about the hips (tilt + a small weight-shift sway on every step) ----
  const sway = mode === "march" ? 1.6 * Math.sin(two * phase) : mode === "stroll" ? 1.0 * Math.sin(two * phase) : 0;
  const A = tilt + sway;
  p.rot = A ? [rad(A), 300, hipY] : null;
  const dress = !!o.dress && mode !== "sit" && mode !== "fall";
  const T: Blob = { a: ((Bd.tw / 2) * W) / 1.06, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: fat ? 0.16 : o.build === "stout" ? 0.17 : 0.12,
    asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 3 * u * facing, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const sh = (side: number): P2 => [tcx + side * (fat ? 0.68 : 0.85) * T.a, chin + 0.12 * HH];
  const hang = (side: number, fwd: number): [P2, P2, P2] => {
    const S = sh(side), ex = tcx + side * (1.12 * T.a + 4 * u);
    const hx = ex + side * 3 * u - side * 6 * u * Math.max(0, fwd) + side * 4 * u * Math.max(0, -fwd);
    return [S, [ex, S[1] + 0.48 * HH], [hx, chin + 1.04 * HH - Math.abs(fwd) * 9 * u]];
  };
  const sw = mode === "march" || mode === "stroll" ? Math.sin(two * phase) : 0;
  // rifle at the order: butt by the right hip, held by the hanging right hand, muzzle past the crown
  const R0: P2 = [300 + 47 * u, torsoBot + 0.12 * HH], R1: P2 = [300 + 64 * u, crown - 0.32 * HH];
  const rifle = !!o.rifle && (mode === "march" || mode === "stand" || mode === "stroll");
  type Arm = { pts: [P2, P2, P2]; front: boolean; top?: boolean };
  const arms: Arm[] = [];
  if (pose === "carry") { /* 28/12: los brazos van encima de la persona cargada */ }
  else if (mode === "sit") for (const side of [-1, 1]) arms.push({ pts: [sh(side), [tcx + side * (1.1 * T.a + 6 * u), sh(side)[1] + 0.4 * HH], [tcx + side * (1.2 * T.a + 10 * u), torsoBot + 0.04 * HH]], front: false });
  else if (mode === "fall") for (const side of [-1, 1]) arms.push({ pts: [sh(side), [tcx + side * (1.15 * T.a + 12 * u), sh(side)[1] - 0.25 * HH], [tcx + side * (1.3 * T.a + 24 * u), sh(side)[1] - 0.68 * HH]], front: false });
  else if (dance !== undefined || armsUp) {
    // both arms raised; dancing: elbows and hands swing in opposite phase (wild, flailing)
    for (const side of [-1, 1]) {
      const S = sh(side), k = dance === undefined ? 0.5 : 0.5 + 0.5 * Math.sin(two * (dance + (side > 0 ? 0.5 : 0)));
      const E: P2 = [tcx + side * (1.15 * T.a + (8 + 10 * k) * u), S[1] - (0.05 + 0.25 * k) * HH];
      const Hd: P2 = [tcx + side * (1.0 * T.a + (6 + 22 * k) * u), S[1] - (0.35 + 0.45 * k) * HH];
      arms.push({ pts: [S, E, Hd], front: false });
    }
  }
  else if (pose === "point") {
    // 30/12: brazo entero estirado a la altura del hombro (antes medía 2/3 de un brazo y quedaba tapado por el pelo),
    // con preparación (recoge el brazo al pecho) y latigazo; va por delante del pelo (top) y en el lienzo grande
    const s = facing || 1, S = sh(s), k = pointK;
    arms.push({ pts: hang(-s, 0), front: false });
    const Hh = hang(s, 0);
    const C: [P2, P2] = [[tcx + s * (1.12 * T.a + 12 * u), S[1] + 0.40 * HH], [tcx + s * (0.55 * T.a + 6 * u), S[1] + 0.16 * HH]];   // codo, mano: recogido
    const L = 80 * u * Math.max(1, k), dir: P2 = [s * 0.94, -0.34];
    const F: [P2, P2] = [[S[0] + dir[0] * 0.5 * L, S[1] + dir[1] * 0.5 * L + 3 * u], [S[0] + dir[0] * L, S[1] + dir[1] * L]];
    const e = (A: P2, B: P2, t: number): P2 => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
    const pts: [P2, P2, P2] = k < 0 ? [S, e(C[0], Hh[1], -k), e(C[1], Hh[2], -k)] : [S, e(C[0], F[0], Math.min(1, k)), e(C[1], F[1], Math.min(1, k))];
    arms.push({ pts, front: true, top: true });
  } else if (pose === "think") {
    const S = sh(1);
    arms.push({ pts: hang(-1, 0), front: false });
    arms.push({ pts: [S, [tcx + 1.1 * T.a + 6 * u, S[1] + 0.42 * HH], [300 + 8 * u, chin + 0.03 * HH]], front: true });
  } else if (pose === "cower") {
    for (const side of [-1, 1]) {
      const S = sh(side);
      arms.push({ pts: [S, [tcx + side * (1.05 * T.a + 2 * u), S[1] + 0.38 * HH], [300 + side * 9 * u, chin + 0.12 * HH]], front: true });
    }
  }
  else {
    arms.push({ pts: prop === "shako" ? hang(-1, 0) : hang(-1, -sw), front: false });
    if (rifle) {
      const G = lerp2(R0, R1, 0.1);
      arms.push({ pts: [sh(1), [tcx + 1.12 * T.a + 5 * u, sh(1)[1] + 0.45 * HH], G], front: false });
    } else if (wave !== undefined) {
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.1 * T.a + 10 * u + 3 * u * wave, S[1] - 0.22 * HH], [tcx + 1.18 * T.a + 16 * u + 12 * u * wave, S[1] - 0.6 * HH]], front: false });
    } else if (prop === "icecream") {
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.05 * T.a + 4 * u, S[1] + 0.45 * HH], [tcx + 0.5 * T.a, S[1] + 0.4 * HH]], front: true });
    } else if (Array.isArray(prop)) {
      const S = sh(1), k = clamp(prop[1], 0, 1);
      const E = lerp2([tcx + 1.1 * T.a + 10 * u, S[1] - 0.15 * HH], [tcx + 1.2 * T.a + 10 * u, S[1] + 0.3 * HH], k);
      const Hd = lerp2([tcx + 1.15 * T.a + 14 * u, S[1] - 0.55 * HH], [tcx + 1.45 * T.a + 22 * u, S[1] + 0.35 * HH], k);
      arms.push({ pts: [S, E, Hd], front: true });
    } else if (hold && !HOLD_HANGS.includes(hold)) {   // 19/12: antebrazo levantado sosteniendo el objeto
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.12 * T.a + 5 * u, S[1] + 0.46 * HH], [tcx + 1.12 * T.a + 17 * u, S[1] + 0.34 * HH]], front: false });
    } else arms.push({ pts: hang(1, hold ? 0 : sw), front: false });
  }
  const drawArm = (a: Arm) => { p.stroke(curve(a.pts[0], a.pts[1], a.pts[2]), 5.2 * u, armCol); p.dot(a.pts[2][0], a.pts[2][1], 5.5 * u); };
  // behind the body: rifle, sword, arms
  if (rifle) {
    p.band([R0, R1], "#7a4b2a", 5 * u, 1.5 * u, "round");
    p.band([lerp2(R0, R1, 0.6), R1], "#8d949c", 2.4 * u, 1.2 * u, "round");
  }
  if (o.sword && mode !== "sit") {
    const s0: P2 = [tcx - 0.75 * T.a, torsoBot - 0.2 * HH];
    p.band([s0, [s0[0] - Math.sin(rad(25)) * 0.8 * HH, s0[1] + Math.cos(rad(25)) * 0.8 * HH]], "#c9ccd2", 3 * u, 1.2 * u, "round");
  }
  if (o.cape && mode !== "fall") {   // 07/12: capa corta (hasta medio muslo) por detrás: se ven las piernas
    const swing = mode === "march" || mode === "stroll" ? 4 * u * Math.sin(two * phase) : 0, yb = hipY + (mode === "sit" ? 0.05 : 0.42) * HH;
    const yt = chin + 0.02 * HH, wb = 1.42 * T.a;   // 28/12: caída curva, ruedo ondulado y pliegues
    const hemP: P2[] = []; for (let i = 0; i <= 24; i++) { const t = i / 24; hemP.push([tcx + wb * (1 - 2 * t) + swing, yb + 0.028 * HH * Math.cos(t * Math.PI * 8) + 0.05 * HH * Math.sin(t * Math.PI)]); }
    const cp: P2[] = [...curve([tcx + 0.78 * T.a, yt], [tcx + 1.2 * T.a, yt + 0.3 * HH], [tcx + wb + swing, yb], 10), ...hemP, ...curve([tcx - wb + swing, yb], [tcx - 1.2 * T.a, yt + 0.3 * HH], [tcx - 0.78 * T.a, yt], 10)];
    p.gradFill(cp, o.cape, mul(o.cape, [0.66, 0.62, 0.72]), light);
    p.clip(cp, () => { for (let k = -4; k <= 4; k++) { const x1 = tcx + (k / 4.4) * wb + swing; p.stroke(curve([tcx + (k / 4) * 0.7 * T.a, yt], [tcx + (k / 4) * T.a, (yt + yb) / 2], [x1, yb + 0.08 * HH]), 1.6 * u, mix(o.cape!, INK, 0.5)); } });
    p.poly(cp, null, ow * 0.85);
  }
  for (const a of arms) if (!a.front && !a.top) drawArm(a);
  // torso / dress: shaded fill -> clothing clipped to it -> thick-thin ink ring
  if (dress) {
    const D: Blob = { a: 0.5 * W * (fat ? 1.6 : o.build === "thin" ? 0.8 : 0.98), b: 0.5 * ((sole - 0.35 * HH) - (chin - 0.2 * HH)), nTop: 2.0, nBot: 3.0, egg: 0.35, asym: 0.03 * facing, rot: 0, noise: 0.006, seed: seed + 9 };
    const dp = blobPts(300, sole - 0.35 * HH - D.b, D);
    p.gradFill(dp, o.dress!, mul(o.dress!, [0.8, 0.8, 0.86]), light);
    const dBot = sole - 0.35 * HH, dl = mix(o.dress!, INK, 0.5);
    p.clip(dp, () => {   // 28/12: pliegues que se abren hacia abajo, puntilla del ruedo y cintura
      cloth(p, o.dress!, 300, D.a, chin + 0.3 * HH, dBot, u, light, { folds: false });
      for (const [k, l] of [[-0.6, 0.5], [-0.24, 0.34], [0.16, 0.42], [0.52, 0.3], [0.8, 0.55]] as const)
        p.stroke(curve([300 + k * 0.55 * D.a, dBot - l * 2 * D.b * 0.9], [300 + k * 0.8 * D.a, dBot - l * D.b], [300 + k * 1.02 * D.a, dBot + 4 * u]), 1.5 * u, dl);
      if (o.hat !== "hood" && !o.collar) { p.band([[300 - 1.2 * D.a, dBot - 0.17 * HH], [300, dBot - 0.13 * HH], [300 + 1.2 * D.a, dBot - 0.17 * HH]], mix(o.dress!, "#fff6e0", 0.6), 0.05 * HH, 1 * u); }
    });
    p.inkRing(dp, ow, thick);
    const Sw: Blob = { a: 0.37 * W, b: 0.3 * HH, nTop: 2.2, nBot: 2.4, egg: 0.1, asym: 0, rot: 0, noise: 0.006, seed: seed + 8 };
    const sp = blobPts(300, chin + 0.12 * HH, Sw);
    p.gradFill(sp, o.jacket, mul(o.jacket, [0.8, 0.8, 0.86]), light);
    p.clip(sp, () => { cloth(p, o.jacket, 300, Sw.a, chin - 0.02 * HH, chin + 0.42 * HH, u, light, { folds: false, placket: !o.collar });
      if (!o.collar && o.hat !== "hood") for (const k of [-1, 1]) p.poly([[300, chin + 0.17 * HH], [300 + k * 0.1 * W, chin - 0.06 * HH], [300 + k * 0.26 * W, chin + 0.0 * HH], [300 + k * 0.17 * W, chin + 0.16 * HH]], mix(o.jacket, "#fff6e0", 0.72), 1.5 * u); });
    p.inkRing(sp, ow * 0.9, thick);
    if (o.belt && o.hat === "hood") {   // 07/12: cordón del hábito
      const yb = chin + 0.62 * HH;
      p.band([[300 - 0.42 * W, yb], [300 + 0.42 * W, yb + 2 * u]], o.belt, 3 * u, 1.2 * u, "round");
      p.band([[300 + 0.12 * W, yb + u], [300 + 0.16 * W, yb + 0.5 * HH]], o.belt, 3 * u, 1.2 * u, "round");
    }
  } else {
    p.gradFill(tp, o.jacket, mul(o.jacket, [0.8, 0.8, 0.86]), light);
    const open = !!o.tie && !o.badge && o.hat !== "police", th = torsoBot - chin;
    p.clip(tp, () => {
      cloth(p, o.jacket, tcx, T.a, chin, torsoBot, u, light, { placket: !o.belt && !o.stripes && !o.vest && !o.armor && !o.apron && !open, pockets: POCKETS.includes(o.hat ?? "") && !o.vest && !o.armor,
        lapel: open ? mix(o.jacket, "#ffffff", 0.1) : undefined, hem: !o.sash });
      if (!o.sash && !o.apron && !o.armor && !open && o.hat !== "toque") beltOn(p, tcx, T.a, torsoBot - 0.2 * th, 0.085 * th, u, mix(o.boots, "#5a3a22", 0.5));
      if (o.belt && o.hat !== "pith" && o.hat !== "tricorn") {
        for (const s of [-1, 1]) p.band([[tcx - s * 0.75 * T.a, chin - 0.05 * HH], [tcx + s * 0.8 * T.a, torsoBot - 0.1 * HH]], o.belt!, 5.5 * u, 1.8 * u);
        const xc = tcx + 0.025 * T.a, yc = chin - 0.05 * HH + (torsoBot - 0.1 * HH - (chin - 0.05 * HH)) * (0.75 / 1.55);
        p.poly([[xc - 3.5 * u, yc - 3.5 * u], [xc + 3.5 * u, yc - 3.5 * u], [xc + 3.5 * u, yc + 3.5 * u], [xc - 3.5 * u, yc + 3.5 * u]], "#d9dde0", 1.5 * u);
      }
      if (o.sash) p.band([[tcx - 1.3 * T.a, torsoBot - 0.32 * HH], [tcx + 1.3 * T.a, torsoBot - 0.32 * HH]], o.sash, 0.13 * HH, 1.8 * u);
      for (let i = 0; i < 4; i++) {
        const y = chin + 0.12 * HH + i * 0.2 * HH;
        if (!o.sash && (y > torsoBot - 0.3 * th || (open && i < 2))) continue;
        if (o.sash && Math.abs(y - (torsoBot - 0.32 * HH)) < 0.08 * HH) continue;
        p.dot(tcx + 2 * u * facing, y, 3.6 * u, INK); p.dot(tcx + 2 * u * facing, y, 2.5 * u, o.buttons ?? mix(o.jacket, "#f4ead2", 0.55));
      }
      westFront(p, o, tcx, T.a, chin, torsoBot, HH, u, facing);
      costumeFront(p, o, tcx, T.a, chin, torsoBot, HH, u, facing);
    });
    if (o.sash) { const s = facing || 1; p.poly([[tcx + s * 0.55 * T.a, torsoBot - 0.3 * HH], [tcx + s * 0.75 * T.a, torsoBot + 0.05 * HH], [tcx + s * 0.45 * T.a, torsoBot + 0.02 * HH]], o.sash, 1.6 * u); }
    p.inkRing(tp, ow, thick);
  }
  // in front of the body: hands holding props
  for (const a of arms) if (a.front && !a.top) {
    drawArm(a);
    const [hx, hy] = a.pts[2];
    if (prop === "icecream") {
      p.poly([[hx - 8 * u, hy - 12 * u], [hx + 8 * u, hy - 12 * u], [hx, hy + 7 * u]], "#e0a35a", 1.8 * u);
      p.ell(hx, hy - 19 * u, 11 * u, 10 * u, "#f7c6d9", 2.2 * u);
      p.dot(hx, hy, 5.5 * u);
    } else if (Array.isArray(prop)) {
      const ang = rad(-70 + 105 * clamp(prop[1], 0, 1));
      const Rh = (pts: P2[]) => rotPts(pts, ang, hx, hy);
      p.band(Rh([[hx, hy + 12 * u], [hx, hy - 44 * u]]), "#8a5a34", 5 * u, 1.5 * u, "round");
      p.poly(Rh([[hx - 12 * u, hy - 58 * u], [hx + 20 * u, hy - 58 * u], [hx + 20 * u, hy - 42 * u], [hx - 12 * u, hy - 42 * u]]), "#7d848c", 2.2 * u);
      p.dot(hx, hy, 5.5 * u);
    }
  }
  // 19/12: objeto en la mano: en la derecha si está libre; si la derecha señala o saluda, en la izquierda (solo lo que cuelga y la espada)
  if (hold && mode !== "sit" && mode !== "fall" && dance === undefined && !armsUp && !rifle && prop === null && pose !== "think" && pose !== "cower") {
    const free = pose === undefined && wave === undefined;
    if (free) drawHeld(p, hold, arms[1].pts[2][0], arms[1].pts[2][1], HOLD_HANGS.includes(hold) ? 0 : 14, u, holdT);
    else if (HOLD_LEFT.includes(hold)) {
      const [hx, hy] = arms[0].pts[2], left = arms[0].pts[2][0] < 300;
      drawHeld(p, hold, hx, hy, hold === "sword" ? (left ? 200 : 160) : 0, u, holdT);
    }
  }
  if (prop === "shako") { // carried by the left hand
    const [hx, hy] = arms[0].pts[2];
    p.poly([[hx - 14 * u, hy + 3 * u], [hx + 14 * u, hy + 3 * u], [hx + 16 * u, hy + 30 * u], [hx - 16 * u, hy + 30 * u]], "#3a3d47", 2.2 * u);
    p.ell(hx, hy + 31 * u, 3.5 * u, 3.5 * u, "#2b7a4b", 1.5 * u);
    p.dot(hx, hy, 5.5 * u);
  }
  if (fat) p.arc(tcx, chin - 0.02 * HH, 0.36 * W, 0.17 * HH, 20, 160, 3 * u, mix(o.jacket, INK, 0.5));   // papada
  // ---- head: rotates with the body, plus its own tilt about the chin ----
  const Ah = A + headTilt, [cpx, cpy] = rotAbout([300, chin], rad(A), [300, hipY]);
  p.rot = Ah ? [rad(Ah), 300, chin, cpx - 300, cpy - chin] : null;
  hatBehind(p, o, H, 300, hc, light, thick, ow, false);
  const hp = blobPts(300, hc, H);
  p.shadedFill(hp, face, mul(face, [0.86, 0.8, 0.86]), light, H.a);
  if (o.hat && o.hat !== "crown" && o.hairStyle !== "bald") p.clip(hp, () => p.ell(300 + 2 * u, crown + 0.2 * HH, 0.5 * W, (o.hat === "hair" ? 0.185 : 0.2) * HH, "rgba(50,20,50,0.17)", 0));
  p.inkRing(hp, ow, thick);
  hatOn(p, o, hp, H, 300, hc, light, seed, facing, false);
  const brim = !!o.hat && !["hair", "bonnet", "cap", "crown", "wig", "hood", "nemes", "beret", "toque"].includes(o.hat);
  faceFront(p, 300, hc, W, expr, facing, look, lid, brim, face, o.moustache, o.build === "stout", { beard: o.beard, glasses: o.glasses, eyepatch: o.eyepatch, talk });
  // 30/12: el brazo que señala va por delante del pelo y la ropa: puño, dedo índice largo y pulgar
  for (const a of arms) if (a.top) {
    p.rot = A ? [rad(A), 300, hipY] : null;
    const [S, E, Hd] = a.pts;
    p.stroke(curve(S, E, Hd), 6.2 * u, armCol);
    const dx = Hd[0] - E[0], dy = Hd[1] - E[1], n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
    const ext = clamp(pointK, 0, 1);   // el dedo se estira con el brazo
    p.dot(Hd[0], Hd[1], 8.5 * u);
    if (ext > 0.3) {
      const fl = 21 * u * ext;
      p.stroke([[Hd[0] + ux * 3 * u, Hd[1] + uy * 3 * u - 2 * u], [Hd[0] + ux * (3 * u + fl), Hd[1] + uy * (3 * u + fl) - 2 * u]], 5.2 * u);
      p.stroke([[Hd[0] + ux * 2 * u, Hd[1] - 5 * u], [Hd[0] + ux * 8 * u, Hd[1] - 11 * u]], 4.2 * u);   // pulgar
    }
  }
  p.rot = null;
};

export type SideOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stand" | "swing" | "push"; blink?: boolean | number; stomp?: number; pose?: number;
  /** step length as a multiple of 0.8 m (370 units): matches 1.6 m/s at 2 steps/s; scale by the view's foreshortening */
  stride?: number; light?: number; seed?: number;
  /** push mode: where the hands land at pose 1, in final canvas units (e.g. the swing kid's back) */
  hand?: [number, number];
  /** 19/12: objeto en la mano (de perfil, en la mano de adelante) */
  hold?: Hold; holdT?: number;
  talk?: number;
};

/** 28/12: una persona carga a otra. "arms": en brazos, acostada de costado; "back": a caballito, con la cabeza por encima.
 *  Va en el lienzo grande (world.ts BIG). */
export type CarryStyle = "arms" | "back";
export const carryFront = (p: Pen, A: Outfit, fa: FrontOpts, B: Outfit, fb: FrontOpts, style: CarryStyle) => {
  const g = p.g, light = fa.light ?? DEF_LIGHT, Bd = BUILD[A.build ?? "adult"], Bb = BUILD[B.build ?? "adult"];
  const H = headBlob(fa.seed ?? 1, Bd.a, fa.facing ?? 0), W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975;
  const torsoBot = sole - Bd.legs * HH, chin = torsoBot - Bd.torso * HH, ta = ((Bd.tw / 2) * W) / 1.06;
  const armA = limbCol(A.jacket), armB = limbCol(B.jacket), legB = limbCol(B.pants);
  const body = () => bodyFront(p, A, { ...fa, mode: "stand", pose: "carry", hold: undefined, tilt: 0 });
  p.rot = null;
  if (style === "arms") {
    body();
    const yc = chin + 0.6 * HH, a = rad(-82), sway = fa.tilt ?? 0;
    g.save();
    g.translate(322, yc); g.rotate(a + rad(sway)); g.scale(0.92, 0.92); g.translate(-300, -(sole - (Bb.legs + 0.32) * HH));
    bodyFront(p, B, { ...fb, mode: "stand", light: light - a, tilt: 0 });
    g.restore();
    p.rot = null;
    for (const s of [-1, 1]) {   // brazos por debajo, manos agarrando desde abajo
      const S: P2 = [300 + s * 0.8 * ta, chin + 0.13 * HH], E: P2 = [300 + s * (1.15 * ta + 16 * u), yc + 0.3 * HH], M: P2 = [300 + s * (0.55 * ta + 4 * u), yc + 0.36 * HH];
      if (s > 0 || true) p.stroke(curve(S, [300 + s * (1.2 * ta + 10 * u), yc - 0.05 * HH], E, 8).slice(5), 5.2 * u, armA);
      p.stroke(curve(E, [E[0] - s * 6 * u, M[1] + 5 * u], M), 5.2 * u, armA);
      p.dot(M[0], M[1], 6 * u);
    }
    return;
  }
  // a caballito: el de atrás primero (recortado a la altura de la cintura del que carga)
  const dx = 34 * u, dy = 1.02 * HH, hip = torsoBot - 0.1 * HH;
  g.save(); g.beginPath(); g.rect(-400, -300, 1400, 300 + hip); g.clip(); g.translate(dx, -dy);
  bodyFront(p, B, { ...fb, mode: "stand", pose: "carry", hold: undefined, tilt: 0, headTilt: -5 });
  g.restore();
  body();
  for (const s of [-1, 1]) {
    // piernas del pasajero alrededor de la cintura, con el pie colgando
    const K: P2 = [300 + s * (1.05 * ta + 13 * u), torsoBot - 0.3 * HH], F: P2 = [300 + s * (1.0 * ta + 8 * u), torsoBot + 0.3 * HH];
    p.stroke([[300 + s * 0.8 * ta, torsoBot - 0.42 * HH], K], 6.5 * u, legB); p.stroke([K, F], 6.5 * u, legB);
    footStroke(p, [F[0] - s * 2 * u, F[1]], [F[0] + s * 12 * u, F[1] + 2 * u], 7.5 * u, B.boots);
    // brazos del que carga: agarran las rodillas
    const S: P2 = [300 + s * 0.88 * ta, chin + 0.13 * HH], E: P2 = [300 + s * (1.15 * ta + 14 * u), chin + 0.55 * HH];
    p.stroke(curve(S, E, [K[0] - s * 2 * u, K[1] + 5 * u]), 5.2 * u, armA); p.dot(K[0] - s * 2 * u, K[1] + 5 * u, 6 * u);
  }
  // brazos del pasajero sobre el pecho del que carga
  for (const s of [-1, 1]) {
    const M: P2 = [300 + s * 5 * u, chin + 0.36 * HH];
    p.stroke(curve([300 + s * 0.7 * ta, chin + 0.06 * HH], [300 + s * 0.6 * ta, chin + 0.3 * HH], M), 5.2 * u, armB); p.dot(M[0], M[1], 5.5 * u);
  }
};

/** two-bone leg, knee bending forward (+x) */
const ik = (hip: P2, ank: P2, l1: number, l2: number): P2 => {
  const dx = ank[0] - hip[0], dy = ank[1] - hip[1], d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.01);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = Math.atan2(dy, dx) - A;
  return [hip[0] + l1 * Math.cos(k), hip[1] + l1 * Math.sin(k)];
};

/** hip height of the seated kid in `swing` mode (design units); swingKid seats the torso bottom on the plank */
const SWING_HIP = 733;

/** side view facing screen-right; march footfalls land at phase 0 (near foot) and 0.5 (far foot), like the front view.
 *  The stance foot is planted: it slides back at exactly the walking speed while the hip rises and falls over it. */
export const bodySide = (p: Pen, o: Outfit, opts: SideOpts) => {
  const { phase = 0, expr = "neutral", mode = "march", blink = false, stomp = 1, pose = 0, stride = 1, light = DEF_LIGHT, seed = 1, talk = 0 } = opts;
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, face = paper(skin), two = Math.PI * 2, lid = lidOf(blink);
  const H: Blob = { ...headBlob(seed, Bd.a, 1), asym: 0.12, rot: rad(3 + 3 * (rnd(seed, 7) - 0.5)) };
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975, ankY = sole - 4 * u;
  const thick = thickAngle(light), ow = 3.7 * u;
  const legLen = (Bd.legs + 0.12) * HH - 4 * u, l1 = legLen / 2, l2 = legLen / 2;
  const nearCol = limbCol(o.pants), farCol = mix(limbCol(o.pants), "#0c0509", 0.35), footCol = mix(o.boots, LIMB, 0.45);
  type LegS = { ank: P2; pitch: number; near: boolean };
  const legs: LegS[] = [];
  let hipY = ankY - legLen * 0.995, lean = 0, nearFwd = 0;
  if (mode === "march") {
    const S = 370 * stride, liftH = Math.max(22, 40 + 70 * (stomp - 1));
    const st = (ph: number) => {
      const c = (((phase + ph) % 1) + 1) % 1;
      if (c < 0.5) { const s = c / 0.5; return { x: S / 2 - S * s, h: 0, stance: true, s }; }
      const s = (c - 0.5) / 0.5; // swing: cycloid in world space, so the foot leaves and lands at zero ground speed
      return { x: -S / 2 + S * s - (S / Math.PI) * Math.sin(2 * Math.PI * s), h: liftH * Math.sin(Math.PI * s), stance: false, s };
    };
    const nL = st(0), fL = st(0.5), stance = nL.stance ? nL : fL;
    const Leff = legLen * (1 - 0.035 * Math.sin(Math.PI * stance.s));
    hipY = ankY - Math.sqrt(Math.max(1, Leff * Leff - stance.x * stance.x));
    for (const [L, near] of [[fL, false], [nL, true]] as const)
      legs.push({ ank: [300 + L.x, ankY - L.h], pitch: L.stance ? 0 : rad(35 * Math.sin(Math.PI * L.s) * (1 - 1.6 * L.s)), near });
    lean = 4 + 3 * Math.cos(2 * two * phase); // 7 deg at contact, 1 deg at passing
    nearFwd = nL.x / (S / 2);
  } else if (mode === "push") {
    hipY = ankY - 0.87 * legLen;
    legs.push({ ank: [300 - 0.5 * legLen, ankY], pitch: rad(-8), near: false }, { ank: [300 + 0.32 * legLen, ankY], pitch: 0, near: true });
    lean = 14 * pose;
  } else if (mode === "swing") {
    hipY = SWING_HIP;
    const a = rad(60 * pose);
    for (const [dx, near] of [[-6, false], [0, true]] as const) {
      const knee: P2 = [300 + l1 * 0.98 + dx * u, hipY + 6 * u];
      legs.push({ ank: [knee[0] + l2 * Math.sin(a), knee[1] + l2 * Math.cos(a)], pitch: -a * 0.5, near });
    }
  } else {
    legs.push({ ank: [300 - 4 * u, ankY], pitch: 0, near: false }, { ank: [300 + 4 * u, ankY], pitch: 0, near: true });
  }
  const torsoBot = hipY + 0.12 * HH, chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hip: P2 = [300, hipY];
  p.rot = null;
  for (const L of legs) {
    const knee = mode === "swing" ? ([300 + l1 * 0.98 + (L.near ? 0 : -6 * u), hipY + 6 * u] as P2) : ik(hip, L.ank, l1, l2);
    const hp0: P2 = [300 + (L.near ? 0 : -5 * u), hipY];
    p.stroke([hp0, knee, L.ank], 5.8 * u, L.near ? nearCol : farCol);
    const c = Math.cos(L.pitch), s = Math.sin(L.pitch);
    footStroke(p, [L.ank[0] - 3 * u * c, L.ank[1] - 3 * u * s], [L.ank[0] + 13 * u * c, L.ank[1] + 13 * u * s + 0.5 * u],
      7.5 * u, L.near ? footCol : footCol === INK ? INK : shade(footCol, 0.82));
  }
  // ---- upper body leans about the hip ----
  p.rot = lean ? [rad(lean), 300, hipY] : null;
  const T: Blob = { a: (o.build === "fat" ? 0.62 : o.build === "stout" ? 0.36 : o.build === "thin" ? 0.23 : 0.31) * W, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.5, egg: 0.1, asym: 0.06,
    rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 2 * u, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const armCol = limbCol(o.jacket), farArm = mix(limbCol(o.jacket), "#0c0509", 0.35);
  const S: P2 = [tcx + 0.05 * T.a, chin + 0.14 * HH], aLen = 0.95 * HH;
  const swingArm = (ang: number): [P2, P2, P2] => {
    const e: P2 = [S[0] + Math.sin(ang) * aLen * 0.5, S[1] + Math.cos(ang) * aLen * 0.5], a2 = ang + rad(16) * Math.sign(ang || 1);
    return [S, e, [e[0] + Math.sin(a2) * aLen * 0.5, e[1] + Math.cos(a2) * aLen * 0.5]];
  };
  const rifle = !!o.rifle && (mode === "march" || mode === "stand");
  const B0: P2 = [tcx + 0.72 * T.a, chin + 0.58 * HH], B1: P2 = [tcx - 0.95 * T.a - 22 * u, crown - 0.4 * HH];
  let near: [P2, P2, P2], far: [P2, P2, P2] | null;
  if (mode === "swing") { near = [S, [S[0] + 12 * u, S[1] - 0.16 * HH], [300 + 6 * u, chin - 0.3 * HH]]; far = [S, [S[0] + 8 * u, S[1] - 0.18 * HH], [300 + 2 * u, chin - 0.36 * HH]]; }
  else if (mode === "push") {
    const reach = 0.55 * HH + 0.45 * HH * pose;
    let hN: P2 = [S[0] + reach, S[1] + 0.06 * HH];
    if (opts.hand) {
      // target is in final canvas units; the arm is drawn inside the lean rotation, so undo it
      const th = -rad(lean), dx = opts.hand[0] - 300, dy = opts.hand[1] - hipY;
      const tg: P2 = [300 + dx * Math.cos(th) - dy * Math.sin(th), hipY + dx * Math.sin(th) + dy * Math.cos(th)];
      hN = [hN[0] + (tg[0] - hN[0]) * pose, hN[1] + (tg[1] - hN[1]) * pose];
    }
    near = [S, [(S[0] + hN[0]) / 2, (S[1] + hN[1]) / 2 + 0.06 * HH], hN];
    far = [S, [(S[0] + hN[0]) / 2 - 4 * u, (S[1] + hN[1]) / 2 - 0.02 * HH], [hN[0] - 6 * u, hN[1] - 0.08 * HH]];
  } else if (rifle) { near = [S, [S[0] - 4 * u, S[1] + 0.42 * HH], B0]; far = mode === "march" ? swingArm(rad(30) * nearFwd) : swingArm(0); }
  else if (opts.hold && !HOLD_HANGS.includes(opts.hold)) {   // 19/12: lo lleva adelante con el antebrazo levantado
    near = [S, [S[0] + 0.12 * HH, S[1] + 0.44 * HH], [S[0] + 0.55 * HH, S[1] + 0.3 * HH]];
    far = mode === "march" ? swingArm(rad(30) * nearFwd) : null;
  }
  else { near = swingArm(rad(opts.hold ? -8 : -30) * nearFwd); far = mode === "march" ? swingArm(rad(30) * nearFwd) : null; }
  if (far) { p.stroke(curve(far[0], far[1], far[2]), 5.2 * u, farArm); p.dot(far[2][0], far[2][1], 5.5 * u); }
  p.gradFill(tp, o.jacket, mul(o.jacket, [0.8, 0.8, 0.86]), light);
  p.clip(tp, () => {
    cloth(p, o.jacket, tcx, T.a, chin, torsoBot, u, light, { hem: !o.sash });
    if (!o.sash && !o.apron && !o.armor && !o.dress && !o.tie) beltOn(p, tcx + 0.7 * T.a, T.a * 1.4, torsoBot - 0.2 * (torsoBot - chin), 0.085 * (torsoBot - chin), u, mix(o.boots, "#5a3a22", 0.5));
    if (o.belt && o.hat !== "pith" && o.hat !== "tricorn") p.band([[tcx - 0.65 * T.a, chin - 0.05 * HH], [tcx + 0.75 * T.a, torsoBot - 0.1 * HH]], o.belt!, 5.5 * u, 1.8 * u);
    if (o.sash) p.band([[tcx - 1.3 * T.a, torsoBot - 0.32 * HH], [tcx + 1.3 * T.a, torsoBot - 0.32 * HH]], o.sash, 0.13 * HH, 1.8 * u);
    if (!o.dress) for (let i = 0; i < 3; i++) { const y = chin + 0.16 * HH + i * 0.24 * HH; p.dot(tcx + 0.8 * T.a, y, 3 * u, INK); p.dot(tcx + 0.8 * T.a, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7)); }
    westSide(p, o, tcx, T.a, chin, torsoBot, HH, u);
  });
  p.inkRing(tp, ow, thick);
  if (rifle) {
    p.band([B0, B1], "#7a4b2a", 5 * u, 1.5 * u, "round");
    p.band([lerp2(B0, B1, 0.6), B1], "#8d949c", 2.4 * u, 1.2 * u, "round");
  }
  p.stroke(curve(near[0], near[1], near[2]), 5.2 * u, armCol); p.dot(near[2][0], near[2][1], 5.5 * u);
  if (opts.hold && !rifle && mode !== "swing" && mode !== "push")
    drawHeld(p, opts.hold, near[2][0], near[2][1], HOLD_HANGS.includes(opts.hold) ? 0 : opts.hold === "spyglass" ? 70 : 30, u, opts.holdT ?? 0);
  // ---- head ----
  const hx = 300 + 4 * u;
  hatBehind(p, o, H, hx, hc, light, thick, ow, true);
  const hp = blobPts(hx, hc, H);
  p.shadedFill(hp, face, mul(face, [0.86, 0.8, 0.86]), light, H.a);
  p.inkRing(hp, ow, thick);
  hatOn(p, o, hp, H, hx, hc, light, seed, 1, true);
  const brim = !!o.hat && !["hair", "bonnet", "cap", "crown", "wig", "hood", "nemes", "beret", "toque"].includes(o.hat);
  faceSide(p, hx, hc, W, expr, lid, true, face, o.moustache, o.build === "stout", talk);
  p.rot = null;
};

/** rope + seat + seated kid on a 700 x 2300 canvas; the pivot is design (350, 20); kid drawn at 0.92 scale */
export const swingKid = (p: Pen, o: Outfit, kick: number, expr: Expr, light = DEF_LIGHT, blink: number = 0) => {
  const rope = 1830, k = 1.1, HH = 2 * headBlob(5, BUILD[o.build ?? "adult"].a, 1).b;
  // two ropes from the pivot to the ends of a wide plank, the kid framed between them: a single rope behind the kid
  // ended at the cap and read as a hanging. Far rope behind the kid, near rope drawn over (clear of the face).
  const seat = rope + 18, x0 = 150, x1 = 550;
  p.line([[350, 20], [x0 + 16, seat + 4]], "#a07a4c", 10);
  p.poly(rrect(x0, seat, x1, seat + 36, 10), "#b5653f", 9);
  const g = p.g;
  g.save();
  g.translate(350 - 300 * k, rope + 18 - (SWING_HIP + 0.12 * HH) * k);
  g.scale(k, k);
  bodySide(new Pen(g), o, { expr, mode: "swing", pose: kick, light, seed: 5, blink });
  g.restore();
  p.line([[350, 20], [x1 - 16, seat + 4]], "#a07a4c", 10);
};

// ---------------- effects ----------------
export const fxNote = (p: Pen, kind: number, col = "#1f2a44") => {
  p.ell(70, 200, 46, 34, col, 8, 0, 360, -20);
  p.stroke([[110, 190], [110, 40]], 14);
  if (kind === 0) p.poly([[110, 40], [170, 70], [170, 110], [110, 82]], col, 8);
  else {
    p.ell(150, 170, 40, 30, col, 8, 0, 360, -20);
    p.stroke([[186, 160], [186, 20]], 14);
    p.poly([[110, 40], [186, 20], [186, 50], [110, 70]], col, 8);
  }
};

/** spark / impact star on a 500 x 500 canvas; t in 0..1 */
export const fxBurst = (p: Pen, t: number, col = "#fff3b0", rays = 10, r0 = 40, r1 = 230) => {
  const c = 250, e = 1 - (1 - t) ** 3;
  for (let i = 0; i < rays; i++) {
    const a = rad((i * 360) / rays + 7 * (i % 2)), ra = r0 + (r1 - r0) * e * (0.75 + 0.25 * (i % 2));
    p.poly([[c + r0 * 0.5 * Math.cos(a + 0.18), c + r0 * 0.5 * Math.sin(a + 0.18)], [c + ra * Math.cos(a), c + ra * Math.sin(a)],
      [c + r0 * 0.5 * Math.cos(a - 0.18), c + r0 * 0.5 * Math.sin(a - 0.18)]], col, Math.max(3, 8 * (1 - t)));
  }
  if (t < 0.5) p.ell(c, c, r0 * (1.4 - t), r0 * (1.4 - t), WHITE, 8);
};

/** water splash crown on an 800 x 800 canvas; t in 0..1 */
export const fxSplash = (p: Pen, t: number) => {
  const c = 400, size = 800, rise = Math.sin(Math.min(1, t * 1.3) * Math.PI);
  const blue = "#bfe8ff", deep = "#6cc0f0";
  if (rise > 0.02) {
    const pts: P2[] = [];
    for (let i = 0; i < 19; i++) {
      const h = (i % 2 ? 260 : 130) * rise * (0.7 + 0.3 * Math.sin(i * 1.7));
      pts.push([c - 330 + (660 * i) / 18, size - 120 - h]);
    }
    p.poly([...pts, [c + 330, size - 90], [c - 330, size - 90]], blue, 10);
    p.ell(c, size - 100, 360, 46, deep, 10);
  }
  for (let i = 0; i < 8; i++) {
    const a = rad(200 + i * 18), d = 120 + 380 * t, y = size - 160 + d * Math.sin(a) + 520 * t * t, r = 26 * (1 - t) + 6;
    if (t > 0.08 && y < size - 40) p.ell(c + d * Math.cos(a), y, r, r * 1.25, blue, 7);
  }
};

// ---------------- 07/12: efectos nuevos ----------------
/** escala de "aparición" de un signo: crece rápido con un rebote, queda, y se achica al final (t en 0..1) */
const popK = (t: number) => (t < 0.18 ? 1.25 * Math.sin((t / 0.18) * Math.PI * 0.62) : t > 0.85 ? Math.max(0, 1 - (t - 0.85) / 0.15) : 1 + 0.05 * Math.sin(t * 30));
/** charco de agua visto desde arriba (lienzo 512 x 320, va acostado en el piso); t = 0..1 ondas, k = cuánto creció */
export const fxPuddle = (p: Pen, t: number, k: number) => {
  const pts: P2[] = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2, r = 1 + 0.12 * Math.sin(a * 3 + 1.3) + 0.07 * Math.sin(a * 5 + 0.4);
    pts.push([256 + 215 * k * r * Math.cos(a), 160 + 120 * k * r * Math.sin(a)]);
  }
  p.poly(pts, "rgba(96,140,178,0.78)", 5);
  p.clip(pts, () => {
    p.ell(220, 130, 120 * k, 50 * k, "rgba(196,226,246,0.55)", 0);
    for (let r = 0; r < 2; r++) { const u = (t * 1.6 + r * 0.5) % 1; p.ell(256, 165, 40 + 170 * u * k, 22 + 95 * u * k, null, 0); p.arc(256, 165, 40 + 170 * u * k, 22 + 95 * u * k, 0, 360, 4 * (1 - u), "rgba(235,246,255,0.8)"); }
  });
};
/** signo de exclamación rojo (lienzo 220 x 320) */
export const fxExclaim = (p: Pen, t: number) => {
  const k = popK(t), c = 110;
  if (k <= 0.01) return;
  p.poly([[c - 34 * k, 160 - 130 * k], [c + 34 * k, 160 - 130 * k], [c + 16 * k, 160 + 55 * k], [c - 16 * k, 160 + 55 * k]], "#e8323a", 9);
  p.ell(c, 160 + 110 * k, 24 * k, 24 * k, "#e8323a", 9);
};
/** signo de pregunta amarillo (lienzo 240 x 320) */
export const fxQuestion = (p: Pen, t: number) => {
  const k = popK(t), c = 120;
  if (k <= 0.01) return;
  const pts: P2[] = [];
  for (let i = 0; i <= 20; i++) { const a = rad(200 + i * 13.5); pts.push([c + 62 * k * Math.cos(a), 100 + 62 * k * Math.sin(a)]); }
  pts.push([c + 4 * k, 160 + 4 * k], [c + 4 * k, 190 + 10 * k]);
  p.line(pts.map(([x, y]) => [x, 160 + (y - 160)] as P2), "#ffd84a", 30 * k);
  p.ell(c + 4 * k, 160 + 105 * k, 20 * k, 20 * k, "#ffd84a", 9);
};
/** gotas de sudor (lienzo 200 x 260): nervios, susto, apuro */
export const fxSweat = (p: Pen, t: number) => {
  for (let i = 0; i < 3; i++) {
    const u = (t * 1.4 + i * 0.33) % 1, x = 60 + i * 45, y = 60 + 150 * u, r = 16 - 3 * i;
    if (u > 0.9) continue;
    p.poly([[x, y - 2.2 * r], [x + r, y], [x, y + r], [x - r, y]], "#9fd4ff", 6);
    p.ell(x, y + 0.1 * r, r, r, "#9fd4ff", 0);
  }
};
/** símbolo de enojo (cuatro curvas rojas, lienzo 240 x 240) */
export const fxAnger = (p: Pen, t: number) => {
  const k = popK(t) * (1 + 0.08 * Math.sin(t * 50)), c = 120;
  if (k <= 0.01) return;
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {   // cuatro esquinas curvas que apuntan al centro (💢)
    const a: P2 = [c + sx * 14 * k, c + sy * 70 * k], m: P2 = [c + sx * 20 * k, c + sy * 20 * k], b: P2 = [c + sx * 70 * k, c + sy * 14 * k];
    p.line(curve(a, m, b), "#e8323a", 16 * k);
  }
};

/** dust puff on a 300 x 300 canvas; t in 0..1 */
export const fxPuff = (p: Pen, t: number) => {
  for (let i = 0; i < 5; i++) {
    const a = rad(160 + i * 55), d = 40 + 70 * t, r = (34 + 20 * (i % 2)) * (1 - 0.6 * t);
    p.ell(150 + d * Math.cos(a), 180 + d * 0.45 * Math.sin(a), r, r * 0.8, `rgba(238,225,205,${(1 - t).toFixed(3)})`, 0);
  }
};

/** circling stars on a 420 x 210 canvas */
export const fxStars = (p: Pen, t: number) => {
  for (let i = 0; i < 4; i++) {
    const a = t * Math.PI * 2 + (i * Math.PI) / 2, x = 210 + 150 * Math.cos(a), y = 110 + 40 * Math.sin(a), pts: P2[] = [];
    for (let k = 0; k < 10; k++) { const r = k % 2 ? 14 : 34, b = rad(k * 36 - 90); pts.push([x + r * Math.cos(b), y + r * Math.sin(b)]); }
    p.poly(pts, "#ffd84a", 6);
  }
};

/** three jittering strain ticks on a 300 x 300 canvas */
export const fxCreak = (p: Pen, t: number) => {
  const j = 6 * Math.sin(t * 40);
  for (const a of [-30, 0, 30]) {
    const b = rad(a - 90);
    p.stroke([[150 + 70 * Math.cos(b) + j, 230 + 70 * Math.sin(b)], [150 + 100 * Math.cos(b) + 10 + j, 230 + 100 * Math.sin(b)],
      [150 + 130 * Math.cos(b) + j, 230 + 130 * Math.sin(b)]], 10);
  }
};

/** flat water ring (drawn top-down) on a 600 x 600 canvas; t in 0..1 */
export const fxRing = (p: Pen, t: number) => {
  // thin light water rings (white crest, pale blue trailing rings), thinning as they spread
  const g = p.g;
  for (let k = 0; k < 3; k++) {
    const u = t - k * 0.22;
    if (u <= 0 || u >= 1) continue;
    g.beginPath(); g.ellipse(300, 300, 60 + 230 * u, 60 + 230 * u, 0, 0, Math.PI * 2);
    g.strokeStyle = k === 0 ? "#f6fcff" : "#cfe8fa"; g.lineWidth = 9 * (1 - u) + 3; g.stroke();
  }
};

/** text-free sign on a 700 x 520 canvas: "no marching in step on the bridge". A bridge (deck + arch + piers), four
 *  identical pairs of marching legs in the same stride (in step), a bold red X over all of it. */
export const fxSign = (p: Pen) => {
  const g = p.g, RED = "#d42f2f";
  p.poly(rrect(14, 14, 686, 506, 40), "#f6ecd2", 0);
  p.poly(rrect(14, 14, 686, 506, 40), null, 14);
  // bridge: deck, stone arch underneath, two piers
  p.poly(rrect(70, 352, 630, 384, 8), "#8a5a3a", 9);
  g.beginPath(); g.moveTo(112, 470); g.quadraticCurveTo(350, 300, 588, 470);
  g.strokeStyle = INK; g.lineWidth = 16; g.lineCap = "round"; g.stroke();
  for (const x of [88, 612]) p.poly(rrect(x - 16, 384, x + 16, 470, 4), "#8a5a3a", 9);
  // four identical soldiers' legs mid-stride: same leg forward on every one = in step
  for (const x of [150, 278, 406, 534]) {
    p.poly(rrect(x - 30, 150, x + 30, 214, 14), "#357650", 9);                  // coat hem
    p.stroke([[x - 8, 210], [x + 34, 262], [x + 46, 338]], 15, INK);           // front leg
    p.stroke([[x + 6, 210], [x - 12, 274], [x - 36, 336]], 15, INK);           // back leg
    p.poly(rrect(x + 30, 330, x + 74, 350, 9), INK, 0);                          // boots point forward
    p.poly(rrect(x - 52, 328, x - 8, 348, 9), INK, 0);
  }
  // big red X
  for (const [a, b] of [[[96, 70], [604, 452]], [[604, 70], [96, 452]]] as [[number, number], [number, number]][]) {
    p.stroke([a, b], 58, "#ffffff");
    p.stroke([a, b], 42, RED);
  }
};

/** soft cartoon cloud on a 600 x 300 canvas */
export const fxCloud = (p: Pen, seed: number) => {
  const blobs: [number, number, number][] = [[150, 190, 80], [250, 150, 105], [360, 160, 95], [450, 195, 70], [300, 210, 90]];
  for (const [x, y, r] of blobs) p.ell(x + ((seed * 37) % 20) - 10, y, r, r * 0.8, "#ffffff", 0);
  p.ell(300, 235, 230, 40, "#ffffff", 0);
};

/** cast shadow on a 128 x 256 canvas: dark soft contact pool at the feet (y 205) and a softer tail that runs up the
 *  canvas = away from the sun, fading with distance; multiply colour (sRGB-encoded linear ratio), white = no change */
export const fxShadow = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 256);
  g.save(); g.filter = "blur(9px)";
  const lg = g.createLinearGradient(0, 205, 0, 22);
  lg.addColorStop(0, mix(col, WHITE, 0.08)); lg.addColorStop(0.55, mix(col, WHITE, 0.3)); lg.addColorStop(1, mix(col, WHITE, 0.85));
  g.fillStyle = lg;
  g.beginPath(); g.moveTo(40, 205); g.bezierCurveTo(36, 120, 46, 50, 64, 30); g.bezierCurveTo(82, 50, 92, 120, 88, 205); g.closePath(); g.fill();
  g.fillStyle = col; g.beginPath(); g.ellipse(64, 205, 30, 17, 0, 0, Math.PI * 2); g.fill();
  g.restore();
};

/** tight contact shadow right under the feet on a 128 x 128 canvas: dark core, short fall-off (multiply colour) */
export const fxContact = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.32, 0.02], [0.5, 0.22], [0.66, 0.58], [0.82, 0.88], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};

/** floating wooden plank, side-on, on a 320 x 110 canvas */
export const fxPlank = (p: Pen) => {
  p.poly(rrect(14, 30, 306, 78, 10), "#a8744a", 9);
  p.line([[40, 46], [150, 44], [270, 50]], "#7d5234", 4);
  p.line([[60, 62], [200, 64], [284, 60]], "#7d5234", 4);
  p.dot(36, 54, 5, INK); p.dot(284, 54, 5, INK);
};

/** floating marching drum (no text) on a 260 x 240 canvas: white shell, red hoops, ink zig-zag cord */
export const fxDrum = (p: Pen) => {
  p.poly(rrect(40, 70, 220, 190, 16), "#f1ece0", 9);
  p.poly(rrect(32, 58, 228, 86, 12), "#c9373a", 8);
  p.poly(rrect(32, 176, 228, 204, 12), "#c9373a", 8);
  p.line([[52, 88], [82, 172], [112, 88], [142, 172], [172, 88], [202, 172]], INK, 6);
  p.ell(130, 58, 98, 18, "#f7f3ea", 8);
};

/** soft ground contact blob on a 128 x 128 canvas, multiply colour (sRGB-encoded linear ratio) in the centre */
export const fxBlob = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  // soft contact shadow: flat core, then a long smooth (roughly gaussian) fall-off to white = no change
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.5, 0.04], [0.64, 0.18], [0.76, 0.42], [0.87, 0.72], [0.95, 0.92], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};
