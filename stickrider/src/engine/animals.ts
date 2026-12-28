// StickRider 02/12: animales (cerdo, perro, gallina, oveja, vaca, caballo) en el mismo estilo plano de los
// personajes: relleno con degradé hacia la luz, borde de tinta, ojos de punto. Siempre de perfil.
// Lienzo de diseño ANCHO: 1400 x 1000 unidades (suelo en y = 975, mirando a la derecha). Misma escala que las
// personas (1000 unidades = 2,16 m), así un cerdo mide lo que tiene que medir al lado de un humano.
import { Pen, INK, mix, mul, Expr } from "./toon";

type P2 = [number, number];
export type Species = "pig" | "dog" | "chicken" | "sheep" | "cow" | "horse";
export const SPECIES: Species[] = ["pig", "dog", "chicken", "sheep", "cow", "horse"];
export const isAnimal = (look: string): look is Species => (SPECIES as string[]).includes(look);
export type AnimalMode = "stand" | "walk" | "hop" | "sit" | "fall" | "wag";
export type AnimalOpts = { mode: AnimalMode; phase: number; expr: Expr; blink: number; light: number; v: number };
/** ancho de la sombra de contacto (m) y altura de la cabeza (m) de cada especie */
export const ANIMAL_SIZE: Record<Species, { shadow: number; head: number }> = {
  pig: { shadow: 1.25, head: 0.6 }, dog: { shadow: 1.0, head: 0.75 }, chicken: { shadow: 0.45, head: 0.5 },
  sheep: { shadow: 1.1, head: 0.7 }, cow: { shadow: 1.8, head: 1.3 }, horse: { shadow: 1.7, head: 1.75 },
};

const G = 975;
const TWO = Math.PI * 2;
const rad = (d: number) => (d * Math.PI) / 180;
const shadowOf = (c: string) => mul(c, [0.7, 0.68, 0.8]);
const far = (c: string) => mix(c, INK, 0.28);

const ellPts = (cx: number, cy: number, rx: number, ry: number, rot = 0, n = 48, bump?: (a: number) => number): P2[] => {
  const pts: P2[] = [], r = rad(rot);
  for (let i = 0; i < n; i++) {
    const a = (TWO * i) / n, k = bump ? bump(a) : 1, x = rx * k * Math.cos(a), y = ry * k * Math.sin(a);
    pts.push([cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]);
  }
  return pts;
};
/** forma rellena con degradé hacia la luz + borde de tinta */
const shape = (p: Pen, pts: P2[], col: string, light: number, ol = 12) => {
  p.gradFill(pts, col, shadowOf(col), light, 0.3);
  p.poly(pts, null, ol);
};
const blob = (p: Pen, cx: number, cy: number, rx: number, ry: number, col: string, light: number, rot = 0, ol = 12) =>
  shape(p, ellPts(cx, cy, rx, ry, rot), col, light, ol);

/** pata: de la cadera hacia abajo, con ángulo (positivo = hacia adelante) y rodilla suave */
const leg = (p: Pen, hip: P2, len: number, ang: number, w: number, col: string, hoof: string | null, bend = 0) => {
  const foot: P2 = [hip[0] + len * Math.sin(ang), hip[1] + len * Math.cos(ang)];
  const knee: P2 = [(hip[0] + foot[0]) / 2 + bend, (hip[1] + foot[1]) / 2];
  p.line([hip, knee, foot], col, w);
  if (hoof) p.line([[foot[0] - w * 0.1, foot[1] - w * 0.35], [foot[0] + w * 0.15, foot[1]]], hoof, w * 0.95);
  return foot;
};

// ---------------- caras ----------------
const eye = (p: Pen, x: number, y: number, r: number, expr: Expr, blink: number, light = false) => {
  const k = blink >= 1 && !["grin", "laugh", "relief", "relief_open", "smile_closed", "dazed", "pained", "yawn"].includes(expr) ? "blink" : expr;
  const w = Math.max(5, r * 0.55);
  if (light) p.ell(x, y, r * 1.35, r * 1.5, "#ffffff", 5); // cara oscura (oveja): ojo con blanco
  switch (k) {
    case "blink": p.stroke([[x - r, y], [x + r, y]], w); break;
    case "shock": p.ell(x, y, r * 1.7, r * 1.9, "#ffffff", 6); p.dot(x + r * 0.25, y, r * 0.75); break;
    case "grin": case "relief": case "relief_open": case "smile_closed": p.arc(x, y + r * 0.6, r * 1.1, r * 1.1, 200, 340, w); break;
    case "laugh": case "pained": case "yawn":
      p.stroke([[x - r, y - r], [x + r * 0.6, y], [x - r, y + r]], w); break;
    case "dazed": {
      const pts: P2[] = [];
      for (let i = 0; i <= 30; i++) { const a = i * 0.45, rr = (r * 1.3 * i) / 30; pts.push([x + rr * Math.cos(a), y + rr * Math.sin(a)]); }
      p.stroke(pts, w * 0.7); break;
    }
    case "nervous": p.ell(x, y, r * 0.7, r * 0.9, INK, 0); break;
    case "stern": p.ell(x, y, r * 0.85, r * 0.95, INK, 0); p.stroke([[x - r * 1.4, y - r * 2.2], [x + r * 1.3, y - r * 1.2]], w); break;
    default: p.ell(x, y, r * 0.85, r * 1.05, INK, 0);
  }
};
const sweat = (p: Pen, x: number, y: number, s: number) =>
  p.poly([[x, y - 22 * s], [x + 11 * s, y], [x + 7 * s, y + 10 * s], [x - 7 * s, y + 10 * s], [x - 11 * s, y]], "#bfe6ff", 5);
const mouth = (p: Pen, x: number, y: number, s: number, expr: Expr) => {
  if (["shock", "laugh", "yawn", "grin", "relief_open"].includes(expr)) {
    const ry = expr === "shock" || expr === "yawn" ? 22 : 15;
    p.ell(x, y, 20 * s, ry * s, "#5a1e28", 6);
    p.ell(x + 2 * s, y + ry * s * 0.45, 11 * s, 6 * s, "#e86e78", 0);
  } else if (["smile", "smile_closed", "relief", "lick", "whistle"].includes(expr)) p.arc(x - 6 * s, y - 8 * s, 18 * s, 14 * s, 30, 150, 7 * s);
  else if (["stern", "pained", "nervous", "dazed", "angry", "sad"].includes(expr)) p.arc(x - 6 * s, y + 8 * s, 16 * s, 10 * s, 200, 340, 7 * s);
};

// ---------------- pose común ----------------
const pose = (o: AnimalOpts, L = 120) => {
  const ph = o.phase, fl = o.mode === "fall" ? 1 : 0;
  const walk = o.mode === "walk", hop = o.mode === "hop";
  const bob = fl ? 0.82 * L : walk ? -8 * Math.abs(Math.cos(TWO * ph)) : hop ? -95 * Math.abs(Math.sin(Math.PI * ph * 2)) : o.mode === "wag" ? -4 * Math.abs(Math.sin(TWO * ph * 2)) : 0;
  const swing = (off: number) => (walk ? rad(24) * Math.sin(TWO * (ph + off)) : 0);
  const tuck = hop ? Math.abs(Math.sin(Math.PI * ph * 2)) : 0;
  const wag = o.mode === "wag" || hop ? Math.sin(TWO * ph * 3) : 0.15 * Math.sin(TWO * ph);
  /** caído: las patas quedan estiradas hacia los costados (desplomado en el piso) */
  const splay = (base: number) => (fl ? (base >= 0 ? 1 : -1) * 1.2 : 0);
  return { bob, swing, tuck, wag, splay };
};

/** sentado: el cuerpo gira hacia atrás (la cola baja); devuelve la rotación para Pen.rot */
const sitRot = (rearX: number): number[] => [rad(-24), rearX, G - 40];

/** dibuja una pata delantera vertical desde el hombro (ya girado) hasta el piso */
const rotP = (r: number[] | null, q: P2): P2 => {
  if (!r) return q;
  const [a, cx, cy] = r, c = Math.cos(a), s = Math.sin(a);
  return [cx + (q[0] - cx) * c - (q[1] - cy) * s, cy + (q[0] - cx) * s + (q[1] - cy) * c];
};

// ---------------- especies ----------------
const PIG_COLS = ["#f4a7b5", "#f2b8a6", "#eb9fae", "#c99a80", "#f6c4cc", "#e8a4a0", "#f0b0bc", "#b98f78", "#f4a7b5", "#eaa8b0"];
const pig = (p: Pen, o: AnimalOpts) => {
  const col = PIG_COLS[o.v % 10], dark = mix(col, "#a0485a", 0.35), L = 108, lw = 36, { bob, swing, tuck, wag, splay } = pose(o, L);
  const bx = 640, by = G - L - 118 + bob, rx = 238, ry = 132, hoof = "#5a3a40";
  const sit = o.mode === "sit", rot = sit ? sitRot(bx - 150) : null;
  const hipB: P2 = [bx - 150, by + 72], hipF: P2 = [bx + 140, by + 72];
  const legA = (base: number, off: number) => base + swing(off) + splay(base) - (tuck ? (base >= 0 ? 0.6 : -0.6) * tuck : 0);
  // patas de atrás (lejanas)
  if (!sit) {
    leg(p, [hipF[0] + 28, hipF[1]], L + 15, legA(0.04, 0.5), lw, far(col), far(hoof));
    leg(p, [hipB[0] + 28, hipB[1]], L + 15, legA(-0.04, 0), lw, far(col), far(hoof));
  } else {
    const sh = rotP(rot, [hipF[0] + 28, hipF[1]]);
    leg(p, sh, G - sh[1], 0.05, lw, far(col), far(hoof));
  }
  p.rot = rot;
  // cola enrulada
  const tx = bx - rx + 12, ty = by - 45, tail: P2[] = [];
  for (let i = 0; i <= 24; i++) { const a = i * 0.42 + wag * 0.5, r = 34 - i * 0.9; tail.push([tx - 18 - r * Math.cos(a) * 0.9, ty - 10 + r * Math.sin(a) * 0.9 - i * 1.4]); }
  p.line(tail, dark, 10);
  // cuerpo
  const bodyPts = ellPts(bx, by, rx, ry);
  shape(p, bodyPts, col, o.light);
  const dressed = o.v % 10 >= 8; // v 8-9: vestida con ropa de persona (la cerda de Falaise, 1386)
  if (dressed) {
    const coat = o.v % 10 === 8 ? "#3f5fa5" : "#8c3b4a";
    p.clip(bodyPts, () => {
      p.gradFill([[bx - 20, by - ry - 10], [bx + rx + 10, by - ry - 10], [bx + rx + 10, by + ry + 10], [bx - 60, by + ry + 10]], coat, shadowOf(coat), o.light, 0.3);
      p.gradFill([[bx - rx - 10, by + 25], [bx - 20, by + 25], [bx - 60, by + ry + 10], [bx - rx - 10, by + ry + 10]], "#5a4a3a", shadowOf("#5a4a3a"), o.light, 0.3);
    });
    p.stroke([[bx - 20, by - ry + 4], [bx - 60, by + ry - 4]], 10);
    for (let k = 0; k < 3; k++) p.ell(bx + 30 + k * 12, by - 70 + k * 55, 9, 9, "#e8c45a", 5);
    p.poly(bodyPts, null, 12);
  }
  if (sit) { // pata trasera doblada
    blob(p, bx - 150, by + 70, 70, 52, col, o.light);
    p.line([[bx - 110, G - 52], [bx - 40, G - 52]], col, lw); p.line([[bx - 40, G - 64], [bx - 22, G - 52]], hoof, lw * 0.9);
  }
  // cabeza
  const hx = bx + rx - 28, hy = by - 38 + (o.mode === "wag" ? 6 * Math.sin(TWO * o.phase * 2) : 0);
  p.poly([[hx - 40, hy - 70], [hx - 20, hy - 140], [hx + 10, hy - 72]], dark, 10); // oreja lejana
  blob(p, hx, hy, 108, 98, col, o.light);
  blob(p, hx + 102, hy + 14, 34, 44, mix(col, "#e0607a", 0.25), o.light, 0, 10); // hocico
  p.ell(hx + 96, hy, 6, 11, "#6a2a3a", 0); p.ell(hx + 112, hy + 26, 6, 11, "#6a2a3a", 0);
  p.poly([[hx - 5, hy - 75], [hx + 25, hy - 150], [hx + 55, hy - 62]], col, 10); // oreja cerca
  p.poly([[hx + 8, hy - 82], [hx + 25, hy - 128], [hx + 40, hy - 72]], dark, 0);
  eye(p, hx + 42, hy - 22, 11, o.expr, o.blink);
  mouth(p, hx + 68, hy + 62, 1, o.expr);
  if (o.expr === "nervous") sweat(p, hx - 40, hy - 60, 1.2);
  p.rot = null;
  // patas de adelante (cercanas)
  const dressedF = o.v % 10 >= 8, sleeve = o.v % 10 === 8 ? "#3f5fa5" : "#8c3b4a", glove = "#f4f1ea";
  if (!sit) {
    leg(p, hipB, L + 15, legA(-0.04, 0.5), lw, dressedF ? "#5a4a3a" : col, dressedF ? glove : hoof);
    leg(p, hipF, L + 15, legA(0.04, 0), lw, dressedF ? sleeve : col, dressedF ? glove : hoof);
  } else {
    const sh = rotP(rot, hipF);
    leg(p, sh, G - sh[1], 0.02, lw, dressedF ? sleeve : col, dressedF ? glove : hoof);
  }
};

const DOG_COLS = ["#c8894a", "#8a5a3a", "#e8d8c0", "#3a3230", "#d9b070", "#a06a3a", "#f0e6d6", "#5a4030", "#c8a070", "#b0703a"];
const dog = (p: Pen, o: AnimalOpts) => {
  const col = DOG_COLS[o.v % 10], light2 = mix(col, "#ffffff", 0.45), ear = mix(col, INK, 0.35);
  const L = 178, lw = 28, { bob, swing, tuck, wag, splay } = pose(o, L);
  const bx = 640, by = G - L - 48 + bob, rx = 178, ry = 76, sit = o.mode === "sit", rot = sit ? [rad(-26), bx - 130, G - 50] : null;
  const hipB: P2 = [bx - 125, by + 40], hipF: P2 = [bx + 125, by + 40];
  const legA = (base: number, off: number) => base + swing(off) + splay(base) + (tuck ? (base >= 0 ? -0.7 : 0.7) * tuck : 0);
  if (!sit) {
    leg(p, [hipF[0] + 26, hipF[1]], L, legA(0.05, 0.5), lw, far(col), null, 8);
    leg(p, [hipB[0] + 26, hipB[1]], L, legA(-0.05, 0), lw, far(col), null, -10);
  } else { const sh = rotP(rot, [hipF[0] + 24, hipF[1]]); leg(p, sh, G - sh[1], 0.04, lw, far(col), null); }
  p.rot = rot;
  // cola
  const ta = rad(-55 + 30 * wag), t0: P2 = [bx - rx + 15, by - 25];
  p.line([t0, [t0[0] - 60 * Math.cos(ta + 0.3), t0[1] + 60 * Math.sin(ta + 0.3)], [t0[0] - 110 * Math.cos(ta), t0[1] + 110 * Math.sin(ta)]], col, 22);
  blob(p, bx, by, rx, ry, col, o.light);
  if (sit) { blob(p, bx - 120, by + 45, 62, 50, col, o.light); p.line([[bx - 90, G - 42], [bx - 20, G - 40]], col, lw); }
  // cuello y cabeza
  const hx = bx + rx + 8, hy = by - 118 + (o.mode === "wag" ? 5 * Math.sin(TWO * o.phase * 2) : 0);
  shape(p, [[bx + rx - 95, by - 40], [hx - 55, hy + 20], [hx + 15, hy + 30], [bx + rx + 10, by + 10]], col, o.light);
  blob(p, hx, hy, 80, 74, col, o.light);
  blob(p, hx + 72, hy + 26, 58, 36, light2, o.light, 0, 10); // hocico
  p.ell(hx + 125, hy + 12, 17, 14, INK, 0);
  blob(p, hx - 28, hy + 2, 28, 62, ear, o.light, 18, 10); // oreja caída
  eye(p, hx + 30, hy - 22, 10, o.expr, o.blink);
  mouth(p, hx + 88, hy + 66, 1, o.expr);
  if (o.expr === "nervous") sweat(p, hx - 50, hy - 60, 1.1);
  p.rot = null;
  if (!sit) {
    leg(p, hipB, L, legA(-0.05, 0.5), lw, col, null, -10);
    leg(p, hipF, L, legA(0.05, 0), lw, col, null, 8);
  } else { const sh = rotP(rot, hipF); leg(p, sh, G - sh[1], 0.02, lw, col, null); }
};

const SHEEP_FACE = ["#3a3230", "#2a2424", "#f0e0d0", "#3a3230", "#5a4a40"];
const sheep = (p: Pen, o: AnimalOpts) => {
  const wool = o.v % 7 === 3 ? "#5a5050" : "#f4f0e6", face = SHEEP_FACE[o.v % 5], dk = face !== "#f0e0d0";
  const L = 135, lw = 24, { bob, swing, tuck, splay } = pose(o, L);
  const bx = 640, by = G - L - 108 + bob, rx = 200, ry = 125;
  const hipB: P2 = [bx - 120, by + 70], hipF: P2 = [bx + 120, by + 70];
  const legA = (base: number, off: number) => base + swing(off) + splay(base) + (tuck ? (base >= 0 ? -0.6 : 0.6) * tuck : 0);
  leg(p, [hipF[0] + 24, hipF[1]], L + 10, legA(0.04, 0.5), lw, far(face), null);
  leg(p, [hipB[0] + 24, hipB[1]], L + 10, legA(-0.04, 0), lw, far(face), null);
  leg(p, hipB, L + 10, legA(-0.04, 0.5), lw, face, null);
  leg(p, hipF, L + 10, legA(0.04, 0), lw, face, null);
  shape(p, ellPts(bx, by, rx, ry, 0, 90, (a) => 1 + 0.07 * Math.abs(Math.sin(a * 9))), wool, o.light);
  const hx = bx + rx - 5, hy = by - 50;
  p.ell(hx - 50, hy - 18, 42, 16, face, 10, 0, 360, -15); // oreja
  blob(p, hx + 25, hy + 12, 58, 76, face, o.light, -28);
  shape(p, ellPts(hx - 2, hy - 60, 52, 34, 0, 40, (a) => 1 + 0.12 * Math.abs(Math.sin(a * 5))), wool, o.light, 10); // copete
  eye(p, hx + 38, hy - 4, 9, o.expr, o.blink, dk);
  if (o.expr === "nervous") sweat(p, hx - 40, hy - 90, 1.1);
  if (["shock", "laugh", "yawn"].includes(o.expr)) mouth(p, hx + 52, hy + 70, 0.8, o.expr);
};

const HEN_COLS = ["#f6f2ea", "#c8763a", "#a8542a", "#f6f2ea", "#3a3230", "#e0b070"];
const chicken = (p: Pen, o: AnimalOpts) => {
  const col = HEN_COLS[o.v % 6], L = 80, { bob, swing, tuck, wag, splay } = pose(o, L);
  const bx = 690, by = G - L - 70 + bob, legC = "#e8a830";
  for (const [k, off] of [[0, 0.5], [1, 0]] as const) {
    const hip: P2 = [bx - 10 + k * 22, by + 55], a = swing(off) - 0.5 * tuck + splay(k ? 1 : -1);
    const f = leg(p, hip, L + 15 - 30 * tuck, a, 11, k ? legC : far(legC), null);
    p.stroke([[f[0] - 18, f[1]], [f[0] + 30, f[1]]], 9, INK); p.stroke([[f[0] - 18, f[1]], [f[0] + 30, f[1]]], 5, k ? legC : far(legC));
  }
  // cola
  shape(p, [[bx - 70, by - 10], [bx - 150, by - 110], [bx - 120, by - 40], [bx - 165, by - 60], [bx - 85, by + 30]], mix(col, INK, 0.15), o.light, 10);
  blob(p, bx, by, 100, 82, col, o.light);
  // ala (aletea al saltar)
  const wa = o.mode === "hop" || o.mode === "wag" ? -25 + 25 * wag : 0;
  blob(p, bx - 15, by + 5, 58, 36, mix(col, INK, 0.12), o.light, wa - 10, 10);
  const hx = bx + 78, hy = by - 92;
  blob(p, hx, hy, 50, 52, col, o.light);
  for (let i = 0; i < 3; i++) p.ell(hx - 22 + i * 20, hy - 50 - (i === 1 ? 8 : 0), 14, 18, "#d8323a", 7); // cresta
  p.poly([[hx + 40, hy - 8], [hx + 82, hy + 4], [hx + 40, hy + 16]], "#f0b030", 8); // pico
  p.ell(hx + 36, hy + 34, 11, 17, "#d8323a", 7);
  eye(p, hx + 18, hy - 10, 8, o.expr, o.blink);
  if (o.expr === "nervous") sweat(p, hx - 40, hy - 40, 0.9);
};

const COW_COLS: [string, string | null][] = [["#f6f2ea", "#2e2a2a"], ["#a8643a", null], ["#f6f2ea", "#8a4a2a"], ["#3a3230", null], ["#d8b080", "#f6f2ea"]];
const cow = (p: Pen, o: AnimalOpts) => {
  const [col, spot] = COW_COLS[o.v % 5], L = 215, lw = 42, hoof = "#3a2a2a", { bob, swing, tuck, wag, splay } = pose(o, L);
  const bx = 600, by = G - L - 110 + bob, rx = 300, ry = 148;
  const hipB: P2 = [bx - 210, by + 85], hipF: P2 = [bx + 200, by + 85];
  const legA = (base: number, off: number) => base + swing(off) * 0.8 + splay(base) - 0.3 * tuck * Math.sign(base || 1);
  leg(p, [hipF[0] + 30, hipF[1]], L + 15, legA(0.03, 0.5), lw, far(col), hoof);
  leg(p, [hipB[0] + 30, hipB[1]], L + 15, legA(-0.03, 0), lw, far(col), hoof);
  const t0: P2 = [bx - rx + 10, by - 70], ta = 0.15 * wag;
  p.line([t0, [t0[0] - 40 + 20 * ta, t0[1] + 110], [t0[0] - 30 + 60 * ta, t0[1] + 220]], col, 12);
  p.ell(t0[0] - 30 + 60 * ta, t0[1] + 235, 14, 26, mix(col, INK, 0.5), 8);
  const body = ellPts(bx, by, rx, ry);
  shape(p, body, col, o.light);
  if (spot) p.clip(body, () => {
    p.ell(bx - 120, by - 60, 90, 70, spot, 0, 0, 360, 20); p.ell(bx + 120, by + 50, 70, 60, spot, 0, 0, 360, -30); p.ell(bx + 20, by - 130, 50, 40, spot, 0);
  });
  if (spot) p.poly(body, null, 12);
  const hx = bx + rx + 40, hy = by - 55 + (o.mode === "wag" ? 6 * Math.sin(TWO * o.phase * 2) : 0);
  p.poly([[hx - 30, hy - 75], [hx - 60, hy - 120], [hx - 10, hy - 85]], "#f0e6c8", 8); // cuerno
  p.ell(hx - 70, hy - 50, 48, 20, col, 10, 0, 360, -20); // oreja
  blob(p, hx, hy, 82, 102, col, o.light, -18);
  blob(p, hx + 40, hy + 82, 62, 42, "#f2b0b0", o.light, -18, 10);
  p.ell(hx + 30, hy + 80, 7, 10, "#6a2a3a", 0); p.ell(hx + 68, hy + 70, 7, 10, "#6a2a3a", 0);
  eye(p, hx + 28, hy - 30, 12, o.expr, o.blink);
  if (o.expr === "nervous") sweat(p, hx - 60, hy - 90, 1.3);
  leg(p, hipB, L + 15, legA(-0.03, 0.5), lw, col, hoof);
  leg(p, hipF, L + 15, legA(0.03, 0), lw, col, hoof);
};

const HORSE_COLS = ["#8a5a3a", "#3a2a24", "#c8a070", "#e8e0d4", "#6a3a24", "#a0703a"];
const horse = (p: Pen, o: AnimalOpts) => {
  const col = HORSE_COLS[o.v % 6], mane = col === "#e8e0d4" || col === "#c8a070" ? "#8a7a6a" : "#2a2020";
  const L = 300, lw = 34, hoof = "#2a2020", { bob, swing, tuck, wag, splay } = pose(o, L);
  const bx = 580, by = G - L - 95 + bob, rx = 265, ry = 118;
  const hipB: P2 = [bx - 180, by + 70], hipF: P2 = [bx + 180, by + 70];
  const legA = (base: number, off: number) => base + swing(off) * 0.9 + splay(base) + (tuck ? (base >= 0 ? -0.6 : 0.6) * tuck : 0);
  leg(p, [hipF[0] + 28, hipF[1]], L, legA(0.04, 0.5), lw, far(col), hoof, 10);
  leg(p, [hipB[0] + 28, hipB[1]], L, legA(-0.04, 0), lw, far(col), hoof, -14);
  const t0: P2 = [bx - rx + 15, by - 60], ta = 0.2 * wag;
  p.line([t0, [t0[0] - 70, t0[1] + 60 + 30 * ta], [t0[0] - 60 + 40 * ta, t0[1] + 240]], mane, 30);
  shape(p, ellPts(bx, by, rx, ry), col, o.light);
  const hx = bx + rx + 110, hy = by - 250 + (o.mode === "wag" ? 6 * Math.sin(TWO * o.phase * 2) : 0);
  shape(p, [[bx + rx - 150, by - 70], [hx - 90, hy - 30], [hx - 20, hy + 10], [bx + rx + 20, by + 20]], col, o.light); // cuello
  for (let i = 0; i < 6; i++) { const u = i / 5; p.line([[bx + rx - 140 + (hx - 90 - bx - rx + 140) * u, by - 80 + (hy - 40 - by + 80) * u], [bx + rx - 175 + (hx - 90 - bx - rx + 140) * u, by - 40 + (hy - 40 - by + 80) * u]], mane, 26); }
  p.poly([[hx - 70, hy - 40], [hx - 60, hy - 105], [hx - 35, hy - 45]], col, 8); // oreja
  blob(p, hx, hy, 118, 56, col, o.light, 32);
  blob(p, hx + 85, hy + 55, 42, 36, mix(col, INK, 0.2), o.light, 32, 8);
  p.ell(hx + 100, hy + 48, 6, 10, INK, 0);
  eye(p, hx - 20, hy - 18, 11, o.expr, o.blink);
  if (o.expr === "nervous") sweat(p, hx - 90, hy - 80, 1.3);
  if (["shock", "laugh", "yawn", "grin"].includes(o.expr)) mouth(p, hx + 70, hy + 90, 1, o.expr);
  leg(p, hipB, L, legA(-0.04, 0.5), lw, col, hoof, -14);
  leg(p, hipF, L, legA(0.04, 0), lw, col, hoof, 10);
};

const DRAW: Record<Species, (p: Pen, o: AnimalOpts) => void> = { pig, dog, chicken, sheep, cow, horse };
/** dibuja el animal en el lienzo 1400 x 1000 ("fall" = desplomado en el piso, patas estiradas, mareado) */
export const drawAnimal = (p: Pen, sp: Species, o: AnimalOpts) =>
  DRAW[sp](p, o.mode === "fall" && o.expr === "neutral" ? { ...o, expr: "dazed" } : o);
