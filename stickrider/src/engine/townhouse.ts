// StickRider 26/12 (mejora diaria) — ventanas y puertas de verdad en las casas del pueblo (solo look real; sets street,
// square, field y snow). Antes la fachada era una lámina con las ventanas DIBUJADAS: vidrio azul liso con reflejos
// pintados en diagonal, postigos pintados y la puerta pintada; de cerca parecían calcomanías pegadas a la pared.
// Ahora la fachada va lisa (revoque, ladrillo o entramado) y cada ventana es un objeto:
//  - marco de piedra/madera clara que sale 12 cm de la pared (así el vidrio queda hundido y el marco hace sombra);
//  - hoja de madera pintada con 6 vidrios (parteluz y dos travesaños);
//  - vidrio que refleja el cielo, con el interior oscuro detrás y, en algunas, visillos o cortinas;
//  - postigos de tablillas (persianas de madera) en 3D, del color de cada casa: abiertos contra la pared, entornados
//    o cerrados; alguna ventana sin postigos;
//  - en algunas ventanas de arriba, jardinera de madera con malvones;
//  - de noche ~1 de cada 4 ventanas se prende con luz cálida (NIGHT_GLOW).
// La puerta: arco de piedra que sale de la pared, hoja de tablas con herrajes de hierro, aldaba y tirador.
import * as THREE from "three";
import { Batch, lam, boxGeo, V } from "./build";
import { ctex, rng } from "./paint";
import { realBush } from "./veg";
import { NIGHT_GLOW } from "./city";

const glow = (m: THREE.Material) => { if (!NIGHT_GLOW.includes(m)) NIGHT_GLOW.push(m); return m; };
const UB = new THREE.BoxGeometry(1, 1, 1);
const box = (b: Batch, mat: THREE.Material, M: THREE.Matrix4, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
  b.add(UB, mat, M.clone().multiply(new THREE.Matrix4().compose(V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), new THREE.Quaternion(), V(x1 - x0, y1 - y0, z1 - z0))));

// medidas de la ventana (las mismas que dibujaba facadeHD: 0,85 × 1,25 m, alféizar a 0,9 m de cada piso)
const WW = 0.85, WH = 1.25, TR = 0.08, SW = 0.45;

// ---------- texturas ----------
/** interior visto por el vidrio: oscuro, más claro arriba (luz del cuarto), a veces visillos o cortinas */
const glassTex = (v: number, lit: boolean) => ctex(`houseGlass${lit ? "L" : ""}${v}`, 128, 192, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 192);
  if (lit) { gr.addColorStop(0, "#ffd9a0"); gr.addColorStop(0.6, "#f0a860"); gr.addColorStop(1, "#b86a30"); }
  else { gr.addColorStop(0, "#3c3630"); gr.addColorStop(0.5, "#221e1b"); gr.addColorStop(1, "#141211"); }
  g.fillStyle = gr; g.fillRect(0, 0, 128, 192);
  // algo del cuarto: un mueble oscuro abajo, un cuadro
  g.fillStyle = lit ? "rgba(90,40,10,0.55)" : "rgba(0,0,0,0.35)";
  g.fillRect(10 + r() * 50, 130 + r() * 20, 40 + r() * 40, 70);
  if (r() < 0.5) { g.fillStyle = lit ? "rgba(120,60,20,0.4)" : "rgba(80,70,60,0.35)"; g.fillRect(70 + r() * 20, 30 + r() * 20, 26, 20); }
  const kind = v % 4;
  if (kind === 1 || kind === 3) {   // visillos blancos de encaje, de lado a lado, con pliegues
    const a = lit ? 0.55 : 0.5;
    for (let x = 0; x < 128; x += 4) {
      g.fillStyle = `rgba(${lit ? "255,235,200" : "225,222,212"},${(a * (0.7 + 0.3 * Math.sin(x * 0.45))).toFixed(3)})`;
      g.fillRect(x, kind === 3 ? 96 : 0, 3, kind === 3 ? 96 : 192);
    }
    if (kind === 3) { g.fillStyle = `rgba(230,226,215,${a})`; g.fillRect(0, 94, 128, 3); }   // visillo de media ventana con su barral
  } else if (kind === 2) {          // cortinas de color recogidas a los costados
    const col = ["158,52,48", "62,84,120", "170,140,80", "84,110,70"][Math.floor(r() * 4)];
    for (const s of [0, 1]) {
      g.fillStyle = `rgba(${col},${lit ? 0.75 : 0.85})`;
      g.beginPath();
      if (s === 0) { g.moveTo(0, 0); g.lineTo(44, 0); g.quadraticCurveTo(18, 90, 26, 192); g.lineTo(0, 192); }
      else { g.moveTo(128, 0); g.lineTo(84, 0); g.quadraticCurveTo(110, 90, 102, 192); g.lineTo(128, 192); }
      g.fill();
      g.fillStyle = "rgba(0,0,0,0.25)";
      for (let k = 0; k < 4; k++) g.fillRect(s === 0 ? 6 + k * 9 : 84 + k * 9, 0, 2, 192);
    }
  }
});
const glassMat = (v: number) => lam(`houseWinGlass${v}`, () => ({ map: glassTex(v, false), color: "#ffffff" }));   // real.ts: "glass" → refleja el cielo
const litMat = (v: number) => glow(lam(`houseWinGlassLit${v}`, () => ({ map: glassTex(v, false), color: "#ffffff", emissive: "#ffffff", emissiveMap: glassTex(v, true) })));

/** postigo de tablillas: bastidor, travesaño al medio y tablillas inclinadas (sombra abajo, luz arriba) */
const shutterTex = (col: string) => ctex(`houseShutterT${col}`, 128, 320, (g, r) => {
  g.fillStyle = col; g.fillRect(0, 0, 128, 320);
  g.fillStyle = "rgba(0,0,0,0.28)"; g.fillRect(14, 14, 100, 292);   // hueco entre bastidores
  for (let y = 16; y < 304; y += 9) {
    if (y > 150 && y < 170) continue;
    g.fillStyle = col; g.fillRect(14, y, 100, 6);
    g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(14, y, 100, 1.5);
    g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(14, y + 6, 100, 2);
  }
  g.fillStyle = col; g.fillRect(14, 152, 100, 16);                // travesaño
  g.fillStyle = "rgba(0,0,0,0.2)"; g.fillRect(14, 167, 100, 2);
  g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 2; g.strokeRect(1, 1, 126, 318); g.strokeRect(14, 14, 100, 292);
  for (let i = 0; i < 10; i++) {                                   // pintura gastada
    g.fillStyle = `rgba(${r() < 0.5 ? "255,250,235" : "60,45,30"},${(0.05 + r() * 0.08).toFixed(3)})`;
    g.beginPath(); g.ellipse(r() * 128, r() * 320, 6 + r() * 16, 3 + r() * 10, r() * 3, 0, 7); g.fill();
  }
});
const shutterMat = (col: string) => lam(`houseShutter${col}`, () => ({ map: shutterTex(col), color: "#ffffff" }));

/** puerta de tablas (1,1 × 2,1 m): 6 tablas con veta, dos bisagras largas de hierro con clavos, aldaba y tirador */
const DOOR_WOOD = ["#8a5c38", "#9a6a44", "#7e6244", "#7a4632", "#8e7048"];
const doorTex = (k: number) => ctex(`houseDoorT${k}`, 256, 490, (g, r) => {
  const base = DOOR_WOOD[k % DOOR_WOOD.length];
  g.fillStyle = base; g.fillRect(0, 0, 256, 490);
  const pw = 256 / 6;
  for (let i = 0; i < 6; i++) {
    const x = i * pw;
    g.fillStyle = `rgba(${r() < 0.5 ? "255,230,200" : "0,0,0"},${(0.04 + r() * 0.07).toFixed(3)})`; g.fillRect(x, 0, pw, 490);
    for (let j = 0; j < 9; j++) {   // veta
      g.strokeStyle = `rgba(30,18,10,${(0.12 + r() * 0.15).toFixed(3)})`; g.lineWidth = 1;
      g.beginPath(); let gx = x + 3 + r() * (pw - 6); g.moveTo(gx, 0);
      for (let y = 0; y < 490; y += 40) { gx += (r() - 0.5) * 2.5; g.lineTo(gx, y); }
      g.stroke();
    }
    g.fillStyle = "rgba(15,8,4,0.7)"; g.fillRect(x, 0, 2, 490);
    g.fillStyle = "rgba(255,230,200,0.12)"; g.fillRect(x + 2, 0, 1.5, 490);
  }
  for (const y of [120, 400]) {     // bisagras largas
    g.fillStyle = "#2a2624"; g.fillRect(0, y - 7, 200, 14);
    g.beginPath(); g.arc(200, y, 11, 0, 7); g.fill();
    g.fillStyle = "rgba(255,255,255,0.15)"; g.fillRect(0, y - 7, 200, 2);
    for (let x = 20; x < 200; x += 34) { g.fillStyle = "#4a4440"; g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); }
  }
  g.strokeStyle = "#2a2624"; g.lineWidth = 5; g.beginPath(); g.arc(205, 250, 15, 0.2, Math.PI - 0.2); g.stroke();   // aldaba
  g.fillStyle = "#2a2624"; g.beginPath(); g.arc(205, 250, 6, 0, 7); g.fill();
  g.fillStyle = "#1a1614"; g.fillRect(200, 285, 8, 14);                                                             // bocallave
  const v = g.createLinearGradient(0, 0, 0, 490); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.3)");
  g.fillStyle = v; g.fillRect(0, 0, 256, 490);                                                                      // sucio abajo
});

// ---------- piezas ----------
const trim = () => lam("houseWinTrim", () => ({ color: "#ece4d2" }));     // marco de piedra clara (revoque/piedra triplanar)
const sash = () => lam("houseSashPaint", () => ({ color: "#f2efe8" }));   // hoja de madera pintada de blanco
const sill = () => lam("houseBoxWood", () => ({ color: "#6a4a30" }));
const red = () => lam("geraniumRed", () => ({ color: "#c8282c" }));
const pink = () => lam("geraniumPink", () => ({ color: "#e0607a" }));
const FLOWER = new THREE.IcosahedronGeometry(0.035, 0);

/** una ventana. M: matriz con el origen en la pared, al pie del vano (alféizar), +z hacia afuera, +x a lo largo */
const realWindow = (b: Batch, M: THREE.Matrix4, shutter: string, r: () => number, upper: boolean) => {
  const t = trim(), s = sash(), hw = WW / 2;
  // marco que sale de la pared (el vidrio queda 10 cm adentro)
  box(b, t, M, -hw - TR, -hw, -0.08, WH + TR, 0, 0.12);
  box(b, t, M, hw, hw + TR, -0.08, WH + TR, 0, 0.12);
  box(b, t, M, -hw, hw, WH, WH + TR, 0, 0.12);
  box(b, t, M, -hw, hw, -0.08, 0, 0, 0.12);
  // hoja de madera: contorno, parteluz, dos travesaños (6 vidrios)
  const f = 0.055, zf0 = 0.01, zf1 = 0.045;
  box(b, s, M, -hw, -hw + f, 0, WH, zf0, zf1); box(b, s, M, hw - f, hw, 0, WH, zf0, zf1);
  box(b, s, M, -hw, hw, WH - f, WH, zf0, zf1); box(b, s, M, -hw, hw, 0, f * 1.4, zf0, zf1);
  box(b, s, M, -0.02, 0.02, 0, WH, zf0, zf1 - 0.005);
  for (const y of [WH * 0.36, WH * 0.68]) box(b, s, M, -hw, hw, y - 0.017, y + 0.017, zf0, zf1 - 0.005);
  // vidrio
  const closed = r() < 0.1, lit = !closed && r() < 0.35, v = Math.floor(r() * 8);
  b.add(new THREE.PlaneGeometry(WW - 0.02, WH - 0.02).translate(0, WH / 2, 0.012), lit ? litMat(v) : glassMat(v), M);
  // postigos
  if (r() > 0.1 || closed) {
    const sm = shutterMat(shutter);
    const ang = closed ? Math.PI - 0.03 : r() < 0.22 ? 0.9 + r() * 0.7 : 0.03 + r() * 0.05;   // desde la pared: 0 = abierto plano, π = cerrado
    for (const sd of [-1, 1]) {
      const a = closed ? ang : sd > 0 ? ang : (r() < 0.75 ? ang : 0.05);
      const H = M.clone().multiply(new THREE.Matrix4().makeTranslation(sd * (hw + TR), 0, closed ? 0.16 : 0.04))
        .multiply(new THREE.Matrix4().makeRotationY(sd > 0 ? -a : a));
      box(b, sm, H, sd > 0 ? 0 : -SW, sd > 0 ? SW : 0, -0.02, WH + 0.02, -0.035, 0);
      for (const y of [0.18, WH - 0.18]) box(b, lam("houseIron", () => ({ color: "#2a2624" })), H, sd > 0 ? -0.02 : -0.16, sd > 0 ? 0.16 : 0.02, y - 0.015, y + 0.015, 0, 0.008);
    }
  }
  // jardinera con malvones (algunas ventanas de arriba)
  if (upper && !closed && r() < 0.3) {
    const bw = sill();
    box(b, bw, M, -hw + 0.02, hw - 0.02, -0.08, 0.1, 0.15, 0.36);
    const p = new THREE.Vector3();
    for (let i = 0; i < 3; i++) {
      p.set(-hw * 0.6 + i * hw * 0.6, 0.06, 0.25).applyMatrix4(M);
      realBush(b, p.x, p.y, p.z, 0.28, p.x * 13.1 + p.z * 7.7 + i);
    }
    const fm = r() < 0.6 ? red() : pink();
    for (let i = 0; i < 14; i++) {
      const fx = (r() - 0.5) * (WW - 0.1), fy = 0.2 + r() * 0.16, fz = 0.17 + r() * 0.24;
      b.add(FLOWER, fm, M.clone().multiply(new THREE.Matrix4().makeTranslation(fx, fy, fz)));
    }
  }
};

/** puerta con arco: hueco de 1,1 m y 2,1 m de alto (sobre el escalón de 20 cm), marco de piedra que sale de la pared */
const doorShape = (w: number, h: number, k: number) => {
  const s = new THREE.Shape(), r0 = w / 2 + k;
  s.moveTo(-r0, 0); s.lineTo(r0, 0); s.lineTo(r0, h - w / 2); s.absarc(0, h - w / 2, r0, 0, Math.PI, false); s.lineTo(-r0, 0);
  return s;
};
const realDoor = (b: Batch, M: THREE.Matrix4, k: number) => {
  const DW = 1.1, DH = 2.1, y0 = 0.2;
  // marco: anillo de piedra (contorno de la puerta + 16 cm) con el hueco de la puerta
  const ring = doorShape(DW, DH - y0, 0.16);
  ring.holes.push(new THREE.Path(doorShape(DW, DH - y0, 0).getPoints(24).reverse()));
  b.add(new THREE.ExtrudeGeometry(ring, { depth: 0.14, bevelEnabled: false, curveSegments: 24 }).translate(0, y0, -0.02), trim(), M);
  // hueco oscuro detrás (por si se ve de costado) y la hoja de tablas, 8 cm adentro del marco
  const leaf = new THREE.ExtrudeGeometry(doorShape(DW, DH - y0, 0), { depth: 0.05, bevelEnabled: false, curveSegments: 24 }).translate(0, y0, 0.0);
  const mat = lam(`houseDoor${k % DOOR_WOOD.length}`, () => {
    const t = doorTex(k % DOOR_WOOD.length).clone();
    t.repeat.set(1 / DW, 1 / (DH - y0)); t.offset.set(0.5, 0); t.needsUpdate = true;
    return { map: t, color: "#ffffff" };
  });
  b.add(leaf, mat, M);
  // tirador de hierro
  b.add(new THREE.SphereGeometry(0.035, 10, 8).translate(0.38, y0 + 0.95, 0.07), lam("houseIron", () => ({ color: "#2a2624" })), M);
};

/** las aberturas 3D de una casa (mismas posiciones que houseDetail/facadeHD). m: matriz de la casa (frente = +z local) */
export const houseOpenings = (b: Batch, m: THREE.Matrix4, w: number, d: number, h: number, shutter: string, si: number, door: boolean) => {
  const hw = w / 2, hd = d / 2, floors = Math.max(1, Math.floor(h / 2.8));
  const r = rng(si * 7919 + Math.round(w * 131 + d * 17 + h * 7 + m.elements[12] * 3 + m.elements[14]));
  const wall = (len: number, isFront: boolean, at: (u: number) => [number, number], yaw: number) => {
    const n = Math.max(1, Math.floor(len / 2.2));
    for (let fl = 0; fl < floors; fl++) for (let i = 0; i < n; i++) {
      const [px, pz] = at((i + 0.5) / n);
      if (isFront && door && fl === 0 && i === Math.floor(n / 2)) {
        realDoor(b, m.clone().multiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(px, 0, pz)), si);
        continue;
      }
      realWindow(b, m.clone().multiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(px, fl * 2.8 + 0.9, pz)), shutter, r, fl > 0);
    }
  };
  // solo el frente (el que mira a la calle o a la plaza): los costados y el fondo casi nunca se ven y siguen dibujados
  // (con las 4 caras en 3D el render de la calle tardaba un 50% más)
  wall(w, true, (u) => [-hw + u * w, hd], 0);
};
