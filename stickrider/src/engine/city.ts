// StickRider 06/12 (mejora diaria): ciudad realista. Antes los edificios eran cajas de colores pastel con las ventanas
// dibujadas y el auto era una caja roja. Ahora:
//  - edificios con pared de ladrillo o revoque real (colores apagados de ciudad), zócalo, comercios en planta baja
//    (vidrieras que reflejan el cielo, cartel, toldo), ventanas de verdad en relieve (marco, alféizar, dintel y vidrio
//    que refleja el cielo), cornisa, banda entre pisos y pilastras en las esquinas;
//  - de noche se prenden algunas ventanas (luz cálida) — NIGHT_GLOW, lo maneja world.ts por toma;
//  - autos con forma de auto (carrocería redondeada de los años 50, parabrisas, ruedas con taza cromada, paragolpes,
//    faros y luces traseras), con pintura brillante; estacionados a lo largo del cordón y como prop "car".
import * as THREE from "three";
import { Batch, lam, boxGeo, V } from "./build";

/** materiales que se encienden solo de noche (ventanas con luz) */
export const NIGHT_GLOW: THREE.Material[] = [];
const glow = (m: THREE.Material) => { if (!NIGHT_GLOW.includes(m)) NIGHT_GLOW.push(m); return m; };

const WALLS = ["#d6c9b2", "#b8b0a3", "#c9a27c", "#9c6b55", "", "#cfc2a0", ""];   // "" = ladrillo a la vista
const SIGNS = ["#1f3a5a", "#7a1f24", "#2a4a32", "#3a2f28", "#a8762a"];
const AWN = [["#8a2a2a", "#efe6d2"], ["#20425e", "#efe6d2"], ["#2f5a3a", "#efe6d2"], ["#4a4a4a", "#e0d8c4"]];

const stripes = (key: string, a: string, c: string) => lam(key, () => {
  const cv = document.createElement("canvas"); cv.width = cv.height = 128;
  const g = cv.getContext("2d")!; for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c : a; g.fillRect(i * 16, 0, 16, 128); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return { map: t, side: THREE.DoubleSide };
});

/** un edificio de ciudad. Fachada en x = fx (mirando a la calle: side = -1 vereda izquierda, mira a +x; side = +1
 *  vereda derecha, mira a -x), centrado en z = cz, w de ancho, h de alto, 14 m de fondo. */
export const cityBuilding = (b: Batch, fx: number, cz: number, w: number, h: number, k: number, side: number) => {
  const mtx = new THREE.Matrix4().makeRotationY(side < 0 ? Math.PI / 2 : -Math.PI / 2).setPosition(fx, 0, cz);
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => b.add(g, m, mtx);
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: THREE.Material) => add(boxGeo(V(x0, y0, z0), V(x1, y1, z1)), m);
  const hs = (n: number) => { const s = Math.sin((k + 1) * 91.7 + n * 37.3) * 43758.5; return s - Math.floor(s); };
  const wc = WALLS[k % WALLS.length];
  const wall = wc ? lam(`cityWall${k % WALLS.length}`, () => ({ color: wc })) : lam("cityBrick", () => ({ color: "#b06a50" }));
  const trim = lam("cityTrim", () => ({ color: wc && k % 2 ? "#ece6da" : "#e4ddcf" }));
  const base = lam("cityBase", () => ({ color: "#6a645c" }));
  const frame = lam("cityFrame", () => ({ color: "#2c2d30" }));
  const glass = lam("cityGlass", () => ({ color: "#26303a" }));
  const shopGlass = lam("shopGlass", () => ({ color: "#3a4650" }));
  const lit = glow(lam("lampWin", () => ({ color: "#3a3028", emissive: new THREE.Color("#ffc070") })));
  // cuerpo
  box(-w / 2, 0, -14, w / 2, h, 0, wall);
  // pilastras en las esquinas y cornisa
  for (const s of [-1, 1]) box(s * w / 2 - (s > 0 ? 0.45 : 0), 0, 0, s * w / 2 + (s < 0 ? 0.45 : 0), h, 0.12, trim);
  box(-w / 2 - 0.1, h - 0.55, -0.1, w / 2 + 0.1, h - 0.25, 0.4, trim);
  box(-w / 2 - 0.05, h - 0.25, -0.1, w / 2 + 0.05, h + 0.35, 0.22, trim);
  box(-w / 2, 4.15, 0, w / 2, 4.4, 0.16, trim);                                        // banda sobre la planta baja
  // planta baja: zócalo, vidrieras, cartel y a veces toldo
  box(-w / 2, 0, 0, w / 2, 0.45, 0.1, base);
  const nb = Math.max(2, Math.round(w / 4.2)), bw = w / nb;
  const sign = lam(`shopSign${k % SIGNS.length}`, () => ({ color: SIGNS[k % SIGNS.length] }));
  box(-w / 2 + 0.5, 3.25, 0, w / 2 - 0.5, 3.95, 0.14, sign);
  for (let i = 0; i < nb; i++) {
    const cx = -w / 2 + bw * (i + 0.5), x0 = cx - bw / 2 + 0.45, x1 = cx + bw / 2 - 0.45;
    const door = i === Math.floor(nb / 2) && k % 2 === 0;
    add(new THREE.PlaneGeometry(x1 - x0, door ? 2.55 : 2.45).translate(cx, door ? 1.3 : 1.78, 0.03), door ? frame : shopGlass);
    box(x0 - 0.08, door ? 0 : 0.5, 0, x0, 3.1, 0.1, frame); box(x1, door ? 0 : 0.5, 0, x1 + 0.08, 3.1, 0.1, frame);
    box(x0, 3.0, 0, x1, 3.1, 0.1, frame);
    if (!door) box(x0, 0.45, 0, x1, 0.56, 0.12, frame);
    if (!door && (i + k) % 3 === 1) box(cx - 0.03, 0.56, 0.03, cx + 0.03, 3.0, 0.08, frame);
  }
  if (k % 3 !== 2) {
    const [a, c] = AWN[k % AWN.length];
    add(new THREE.PlaneGeometry(w - 1.2, 1.6).rotateX(-Math.PI / 2 + 0.42).translate(0, 3.02, 0.74), stripes(`cityAwn${k % AWN.length}`, a, c));
  }
  // pisos de arriba: ventanas en relieve
  const nw = Math.max(2, Math.round(w / 3.1)), cw = w / nw, ww = Math.min(1.35, cw * 0.48), wh = 1.75;
  for (let y = 4.4 + 0.95; y + wh < h - 0.9; y += 3.2) {
    for (let i = 0; i < nw; i++) {
      const cx = -w / 2 + cw * (i + 0.5), x0 = cx - ww / 2, x1 = cx + ww / 2, y1 = y + wh;
      const on = hs(i * 13 + y) < 0.22;
      add(new THREE.PlaneGeometry(ww, wh).translate(cx, y + wh / 2, 0.015), on ? lit : glass);
      box(x0 - 0.1, y, 0, x0, y1, 0.09, trim); box(x1, y, 0, x1 + 0.1, y1, 0.09, trim);       // marco
      box(x0 - 0.1, y1, 0, x1 + 0.1, y1 + 0.12, 0.09, trim);
      box(x0 - 0.04, y + wh * 0.62, 0.015, x1 + 0.04, y + wh * 0.62 + 0.05, 0.05, trim);         // travesaño
      box(cx - 0.025, y, 0.015, cx + 0.025, y + wh * 0.62, 0.05, trim);
      box(x0 - 0.2, y - 0.1, 0, x1 + 0.2, y, 0.2, trim);                                      // alféizar
      box(x0 - 0.22, y1 + 0.12, 0, x1 + 0.22, y1 + 0.34, 0.16, trim);                          // dintel
    }
  }
};

/** auto de los años 50: largo en z (frente +z), 4,7 m x 1,8 m, apoyado en y = 0 */
export const car = (b: Batch, x: number, z: number, yaw: number, color: string, ckey: string) => {
  const mtx = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z);
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => b.add(g, m, mtx);
  const paint = lam("carPaint" + ckey, () => ({ color }));
  const chrome = lam("chrome", () => ({ color: "#d8dadc" }));
  const tyre = lam("tyre", () => ({ color: "#1e1f22" }));
  const glass = lam("carGlass", () => ({ color: "#1c232b" }));
  const W = 1.62;
  // silueta de costado (s = largo, y = alto), con los pasaruedas
  const sh = new THREE.Shape();
  sh.moveTo(-2.3, 0.34); sh.lineTo(-1.88, 0.34); sh.absarc(-1.45, 0.36, 0.43, Math.PI, 0, true);
  sh.lineTo(1.02, 0.34); sh.absarc(1.45, 0.36, 0.43, Math.PI, 0, true);
  sh.lineTo(2.3, 0.34); sh.lineTo(2.36, 0.58); sh.lineTo(2.28, 0.8); sh.lineTo(1.3, 0.9); sh.lineTo(0.72, 0.96);
  sh.lineTo(0.28, 1.4); sh.lineTo(-0.88, 1.43); sh.lineTo(-1.45, 0.99); sh.lineTo(-2.22, 0.92); sh.lineTo(-2.38, 0.64); sh.closePath();
  const ext = (s: THREE.Shape, d: number, bev: boolean) => new THREE.ExtrudeGeometry(s, {
    depth: d, bevelEnabled: bev, bevelSize: 0.06, bevelThickness: 0.08, bevelSegments: 3, curveSegments: 10, steps: 1,
  }).translate(0, 0, -d / 2).rotateY(-Math.PI / 2);
  add(ext(sh, W, true), paint);
  // ventanas laterales (atraviesan la carrocería y asoman 1 cm de cada lado)
  const win = new THREE.Shape();
  win.moveTo(0.6, 1.0); win.lineTo(0.24, 1.36); win.lineTo(-0.82, 1.38); win.lineTo(-1.28, 1.0); win.closePath();
  add(ext(win, W + 0.18, false), glass);
  // parabrisas y luneta: cuadriláteros sobre las caras inclinadas de la cabina
  const pane = (s0: number, y0: number, s1: number, y1: number) => {
    const dz = s1 - s0, dy = y1 - y0, L = Math.hypot(dz, dy);
    let nz = dy / L, ny = -dz / L;                                   // normal de la cara inclinada, hacia afuera
    if ((s0 + s1) / 2 * nz + ((y0 + y1) / 2 - 1.0) * ny < (-0.3) * nz) { nz = -nz; ny = -ny; }
    const o = 0.085, hw = W / 2 - 0.02;
    const P = (t: number, xx: number) => new THREE.Vector3(xx, y0 + dy * t + ny * o, s0 + dz * t + nz * o);
    const v = [P(0.1, -hw), P(0.1, hw), P(0.9, hw), P(0.9, -hw)];
    const tri = (q: THREE.Vector3[]) => {
      const n = new THREE.Vector3().subVectors(q[1], q[0]).cross(new THREE.Vector3().subVectors(q[2], q[0]));
      return n.dot(new THREE.Vector3(0, ny, nz)) < 0 ? [q[0], q[2], q[1]] : q;
    };
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([...tri([v[0], v[1], v[2]]), ...tri([v[0], v[2], v[3]])].flatMap((p) => [p.x, p.y, p.z]), 3));
    g.computeVertexNormals();
    add(g, glass);
  };
  pane(0.72, 0.96, 0.28, 1.4);
  pane(-1.45, 0.99, -0.88, 1.43);
  // ruedas con taza cromada
  for (const sx of [-1, 1]) for (const sz of [-1.45, 1.45]) {
    add(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 18).rotateZ(Math.PI / 2).translate(sx * (W / 2 - 0.08), 0.36, sz), tyre);
    add(new THREE.CylinderGeometry(0.19, 0.21, 0.04, 16).rotateZ(Math.PI / 2).translate(sx * (W / 2 + 0.06), 0.36, sz), chrome);
  }
  // paragolpes, parrilla, faros y luces traseras
  for (const s of [-1, 1]) add(boxGeo(V(-0.95, 0.36, s * 2.4 - 0.08), V(0.95, 0.5, s * 2.4 + 0.08)), chrome);
  add(boxGeo(V(-0.55, 0.52, 2.33), V(0.55, 0.72, 2.4)), lam("carGrille", () => ({ color: "#2a2b2e" })));
  for (const sx of [-0.66, 0.66]) {
    add(new THREE.CylinderGeometry(0.11, 0.12, 0.06, 14).rotateX(Math.PI / 2).translate(sx, 0.68, 2.34), lam("lampHead", () => ({ color: "#fff6dc", emissive: new THREE.Color("#4a4430") })));
    add(boxGeo(V(sx - 0.1, 0.64, -2.42), V(sx + 0.1, 0.78, -2.34)), lam("lampTail", () => ({ color: "#b01818", emissive: new THREE.Color("#300404") })));
  }
};

export const CAR_COLORS = ["#24496e", "#e6dfcc", "#7a2324", "#3b5a40", "#c9b073", "#222428", "#8ea4b4", "#a8442c"];
