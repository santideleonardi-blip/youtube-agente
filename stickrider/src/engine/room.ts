// StickRider 23/12 (mejora diaria) — el cuarto de verdad, la pared que se ve en casi todas las tomas (solo look real).
// Antes: las cortinas eran dos tablas rojas lisas con una franja amarilla, el cuadro un dibujo infantil (cielo celeste,
// pasto verde y un sol amarillo) en un marco de listones, y la puerta una tabla pegada a la pared. Ahora:
//  - cortinas de terciopelo bordó que caen hasta el piso, con pliegues que se abren y se juntan, recogidas a un costado
//    con un cordón dorado y borla, colgadas de argollas en un barral de hierro con remates;
//  - un óleo de paisaje (cielo con nubes, montañas azuladas, lago, árboles, pinceladas y barniz envejecido) en un marco
//    dorado moldurado con biselado;
//  - puerta de 6 tableros con contramarco, picaporte de bronce, bisagras y zócalo en las paredes de los costados.
import * as THREE from "three";
import { Batch, lam, boxGeo, V } from "./build";
import { ctex } from "./paint";

const gold = () => lam("goldMetal", () => ({ color: "#d9a53a" }));
const ironM = () => lam("ironDark", () => ({ color: "#26232a" }));

// ---------------- cortinas ----------------
const velvet = () => lam("roomClothVelvet", () => ({ side: THREE.DoubleSide, color: "#ffffff", map: ctex("roomVelvetT", 512, 1024, (g, r) => {
  // terciopelo bordó con un damasco apenas marcado, trama fina, dobladillo y fleco dorado abajo
  const grd = g.createLinearGradient(0, 0, 0, 1024);
  grd.addColorStop(0, "#5e1820"); grd.addColorStop(1, "#6a1c24");
  g.fillStyle = grd; g.fillRect(0, 0, 512, 1024);
  g.globalAlpha = 0.16; g.fillStyle = "#8a2c34";
  for (let y = 40; y < 960; y += 128) for (let x = (y / 128) % 2 ? 64 : 0; x < 560; x += 128) {
    g.beginPath(); g.moveTo(x, y - 46); g.bezierCurveTo(x + 34, y - 20, x + 34, y + 20, x, y + 46); g.bezierCurveTo(x - 34, y + 20, x - 34, y - 20, x, y - 46); g.fill();
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? "rgba(0,0,0,.08)" : "rgba(255,200,200,.035)"; g.fillRect(r() * 512, r() * 1024, 1, 2 + r() * 5); }
  for (let x = 0; x < 512; x += 3) { g.fillStyle = `rgba(0,0,0,${0.02 + r() * 0.04})`; g.fillRect(x, 0, 1, 1024); }
  g.fillStyle = "rgba(0,0,0,.22)"; g.fillRect(0, 990, 512, 6);           // dobladillo
  g.fillStyle = "#b8893a"; g.fillRect(0, 1004, 512, 20);                  // fleco
  for (let x = 0; x < 512; x += 4) { g.fillStyle = r() < 0.5 ? "#8a6428" : "#d6aa52"; g.fillRect(x, 1006, 2, 18); }
}) }));

/** cortina recogida: side = -1 izquierda, +1 derecha (la recogida va hacia afuera). Pared en zWall, mira a +z. */
export const roomCurtain = (b: Batch, ox: number, zWall: number, side: number, k: number) => {
  const NU = 72, NV = 52, yTop = 3.52, yBot = 0.03, yT = 1.42;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const zc = zWall + 0.13;
  for (let j = 0; j <= NV; j++) {
    const v = j / NV, y = yTop - v * (yTop - yBot);
    let xi: number, xo: number;
    if (y >= yT) { const t = (yTop - y) / (yTop - yT); xi = 1.1 + (1.82 - 1.1) * Math.pow(t, 1.5); xo = 2.12 - 0.08 * t; }
    else { const t = (yT - y) / (yT - yBot); xi = 1.82 - 0.4 * Math.sin(t * Math.PI / 2); xo = 2.04 + 0.12 * Math.sin(t * Math.PI / 2); }
    const w = xo - xi, squeeze = Math.min(1, Math.max(0, 1 - w / 1.02));
    for (let i = 0; i <= NU; i++) {
      const u = i / NU, x = xi + u * w;
      // pliegues: más hondos donde la tela está más junta; arriba, fruncido regular de las argollas
      const amp = 0.022 + 0.07 * squeeze;
      const ph = u * Math.PI * 2 * 7 + k * 1.3 + Math.sin(v * 5 + u * 3) * 0.35;
      let z = zc + amp * Math.sin(ph) + 0.008 * Math.sin(u * 61 + v * 9);
      z += 0.07 * Math.exp(-Math.pow((y - yT) / 0.38, 2));                 // la tela se abomba en la recogida
      z += 0.05 * Math.pow(Math.max(0, (0.5 - y) / 0.5), 2);                // abajo se apoya y se abre un poco
      pos.push(ox + side * x, y, z);
      uv.push(u, 1 - v);
    }
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
    const a = j * (NU + 1) + i, c = a + NU + 1;
    if (side > 0) idx.push(a, c, a + 1, a + 1, c, c + 1); else idx.push(a, a + 1, c, a + 1, c + 1, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  b.add(geo, velvet());
  // cordón dorado alrededor de la recogida + borla colgando
  const xm = ox + side * 1.93, gd = gold();
  b.add(new THREE.TorusGeometry(1, 0.018, 6, 28).rotateX(Math.PI / 2).scale(0.13, 1, 0.1).translate(xm, yT + 0.02, zc + 0.06), gd);
  b.add(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 5).translate(xm - side * 0.02, yT - 0.07, zc + 0.16), gd);
  b.add(new THREE.SphereGeometry(0.035, 10, 8).translate(xm - side * 0.02, yT - 0.16, zc + 0.16), gd);
  b.add(new THREE.CylinderGeometry(0.03, 0.055, 0.17, 12, 1, true).translate(xm - side * 0.02, yT - 0.27, zc + 0.16), gd);
  // argollas en el barral (y = 3,6)
  for (let x = 1.12; x <= 2.12; x += 0.1) b.add(new THREE.TorusGeometry(0.05, 0.008, 5, 14).translate(ox + side * x, 3.6, zWall + 0.2), ironM());
};

/** barral de hierro con remates y ménsulas (de x0 a x1, a la altura y, en z) */
export const curtainRod = (b: Batch, ox: number, y: number, z: number, half: number) => {
  const ir = ironM();
  b.add(new THREE.CylinderGeometry(0.03, 0.03, half * 2, 10).rotateZ(Math.PI / 2).translate(ox, y, z), ir);
  for (const s of [-1, 1]) {
    b.add(new THREE.SphereGeometry(0.06, 12, 10).translate(ox + s * (half + 0.05), y, z), ir);
    b.add(new THREE.ConeGeometry(0.035, 0.1, 10).rotateZ(-s * Math.PI / 2).translate(ox + s * (half + 0.14), y, z), ir);
    b.add(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 6).rotateX(Math.PI / 2).translate(ox + s * (half - 0.18), y, z - 0.1), ir);
    b.add(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 10).rotateX(Math.PI / 2).translate(ox + s * (half - 0.18), y, z - 0.2), ir);
  }
};

// ---------------- cuadro al óleo ----------------
const oilLandscape = () => ctex("roomOilLandscapeT", 640, 512, (g, r) => {
  const W = 640, H = 512;
  const stroke = (x: number, y: number, len: number, wd: number, col: string, ang = 0) => {
    g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, len, wd, 0, 0, 7); g.fill(); g.restore();
  };
  // cielo de tarde, cálido abajo
  const sky = g.createLinearGradient(0, 0, 0, H * 0.6);
  sky.addColorStop(0, "#5f7f9e"); sky.addColorStop(0.55, "#a9b8b8"); sky.addColorStop(1, "#e2c995");
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  // nubes con pinceladas
  for (let c = 0; c < 7; c++) {
    const cx = r() * W, cy = 40 + r() * 170, n = 26 + r() * 30;
    for (let i = 0; i < n; i++) stroke(cx + (r() - 0.5) * 150, cy + (r() - 0.5) * 34, 14 + r() * 26, 5 + r() * 7, r() < 0.6 ? "rgba(240,232,215,.55)" : "rgba(150,150,165,.4)", (r() - 0.5) * 0.4);
  }
  // montañas lejanas azuladas
  const ridge = (base: number, amp: number, col: string, seed: number) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) g.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(x * 0.011 + seed)) * (0.6 + 0.4 * Math.sin(x * 0.031 + seed * 2)) - r() * 4);
    g.lineTo(W, H); g.fill();
  };
  ridge(300, 110, "#7d8ea3", 1); ridge(318, 60, "#6c7c86", 4);
  for (let i = 0; i < 160; i++) stroke(r() * W, 250 + r() * 60, 10 + r() * 16, 2 + r() * 3, "rgba(230,230,240,.18)", (r() - 0.5) * 0.6);
  // lago
  const lake = g.createLinearGradient(0, 330, 0, 380);
  lake.addColorStop(0, "#c8c4a4"); lake.addColorStop(1, "#6f8a94");
  g.fillStyle = lake; g.beginPath(); g.ellipse(360, 352, 260, 24, 0, 0, 7); g.fill();
  for (let i = 0; i < 60; i++) stroke(140 + r() * 440, 338 + r() * 30, 8 + r() * 20, 1.2, "rgba(255,245,210,.35)");
  // campo y colinas cercanas
  g.fillStyle = "#56603a"; g.beginPath(); g.moveTo(0, 360);
  for (let x = 0; x <= W; x += 10) g.lineTo(x, 360 + 18 * Math.sin(x * 0.012) + (x < 200 ? 0 : 10));
  g.lineTo(W, H); g.lineTo(0, H); g.fill();
  for (let i = 0; i < 1400; i++) {
    const y = 360 + r() * 152;
    stroke(r() * W, y, 4 + r() * 10, 1.5 + r() * 2.5, ["#4a5530", "#6b7240", "#7f7a45", "#3c4526", "#8c8450"][Math.floor(r() * 5)], (r() - 0.5) * 0.8);
  }
  // camino
  g.fillStyle = "rgba(170,145,100,.8)"; g.beginPath(); g.moveTo(250, H); g.quadraticCurveTo(300, 430, 420, 372); g.lineTo(430, 374); g.quadraticCurveTo(330, 440, 330, H); g.fill();
  // árboles: grupo a la izquierda, uno grande a la derecha
  const tree = (x: number, y: number, s: number) => {
    g.fillStyle = "#3a2c20"; g.fillRect(x - 3 * s, y - 40 * s, 6 * s, 40 * s);
    for (let i = 0; i < 90; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 34 * s;
      stroke(x + Math.cos(a) * d * 1.1, y - 66 * s + Math.sin(a) * d * 0.9, 6 * s + r() * 6 * s, 4 * s + r() * 4 * s,
        ["#2f3a22", "#3f4c2a", "#56613a", "#24301c", "#6a6d3e"][Math.floor(r() * 5)], r() * 3);
    }
  };
  tree(70, 400, 1.6); tree(130, 380, 1.1); tree(30, 380, 1.0); tree(560, 420, 2.0); tree(480, 372, 0.6);
  // casita lejana
  g.fillStyle = "#d8c8a8"; g.fillRect(212, 344, 18, 12); g.fillStyle = "#8a4a32"; g.beginPath(); g.moveTo(209, 345); g.lineTo(221, 336); g.lineTo(233, 345); g.fill();
  // barniz envejecido (amarillento, más oscuro en los bordes) y craquelado
  g.fillStyle = "rgba(160,120,40,.14)"; g.fillRect(0, 0, W, H);
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(40,25,10,.45)");
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(30,20,10,.12)"; g.lineWidth = 0.7;
  for (let i = 0; i < 260; i++) { let x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 4; s++) { x += (r() - 0.5) * 18; y += (r() - 0.5) * 18; g.lineTo(x, y); } g.stroke(); }
});

/** óleo en marco dorado colgado en la pared del fondo (cara en z = zWall, mira a +z) */
export const oilPainting = (b: Batch, x0: number, x1: number, y0: number, y1: number, zWall: number) => {
  const fw = 0.13, d = 0.07, gd = lam("roomFrameGold", () => ({ color: "#b8913f" })), dk = lam("roomFrameGoldDark", () => ({ color: "#6e5426" }));
  // marco: listones con inglete en 3 escalones (canto exterior, medialuna dorada, filete interior), perfil biselado
  const ring = (a0: number, a1: number, b0: number, b1: number, w: number, dz: number, dep: number, bev: number, mt: THREE.Material) => {
    const piece = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number) => {
      const s = new THREE.Shape(); s.moveTo(ax, ay); s.lineTo(bx, by); s.lineTo(cx, cy); s.lineTo(dx, dy); s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: dep, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.75, bevelSegments: 3 });
      g.translate(0, 0, zWall + dz); b.add(g, mt);
    };
    const i0 = a0 + w, i1 = a1 - w, j0 = b0 + w, j1 = b1 - w;
    piece(a0, b0, a1, b0, i1, j0, i0, j0); piece(a1, b0, a1, b1, i1, j1, i1, j0);
    piece(a1, b1, a0, b1, i0, j1, i1, j1); piece(a0, b1, a0, b0, i0, j0, i0, j1);
  };
  ring(x0, x1, y0, y1, 0.04, 0.01, 0.03, 0.012, dk);                       // canto exterior, oscuro
  ring(x0 + 0.03, x1 - 0.03, y0 + 0.03, y1 - 0.03, 0.07, 0.03, d - 0.04, 0.03, gd);   // medialuna dorada
  ring(x0 + fw - 0.03, x1 - fw + 0.03, y0 + fw - 0.03, y1 - fw + 0.03, 0.03, 0.02, 0.03, 0.01, gd);   // filete interior
  const i0 = x0 + fw, i1 = x1 - fw, j0 = y0 + fw, j1 = y1 - fw;
  // filete interior oscuro y la tela pintada
  const liner = lam("roomPaintingLiner", () => ({ color: "#3a2a1a" }));
  b.add(boxGeo(V(i0 - 0.02, j0 - 0.02, zWall + 0.01), V(i1 + 0.02, j1 + 0.02, zWall + 0.045)), liner);
  const canvas = lam("roomOilPainting", () => ({ map: oilLandscape(), color: "#ffffff" }));
  const pl = new THREE.PlaneGeometry(i1 - i0 - 0.03, j1 - j0 - 0.03).translate((i0 + i1) / 2, (j0 + j1) / 2, zWall + 0.05);
  b.add(pl, canvas);
};

// ---------------- puerta ----------------
/** puerta de 6 tableros en la pared derecha (cara de la pared en x = xWall, mira a -x), centrada en zc */
export const roomDoor = (b: Batch, xWall: number, zc: number) => {
  const W = 1.0, H = 2.2, wd = lam("roomDoorWood", () => ({ color: "#6e4428" })), tr = lam("roomDoorTrim", () => ({ color: "#e8dcc4" }));
  const z0 = zc - W / 2, z1 = zc + W / 2, xf = xWall - 0.004;             // hoja apenas delante de la pared; el contramarco sobresale más
  // hoja: bastidor (montantes y travesaños) y 6 tableros con relieve
  b.add(boxGeo(V(xf - 0.012, 0, z0), V(xf, H, z1)), wd);
  const st = 0.13, rails = [0, 0.95, 1.6, H];
  for (const zz of [z0, z1 - st, zc - 0.045]) b.add(boxGeo(V(xf - 0.032, 0, zz), V(xf - 0.012, H, zz + (zz === zc - 0.045 ? 0.09 : st))), wd);
  for (const yy of rails) b.add(boxGeo(V(xf - 0.032, Math.max(0, yy - 0.07), z0), V(xf - 0.012, Math.min(H, yy + 0.07), z1)), wd);
  for (let i = 0; i < 3; i++) for (const [za, zb] of [[z0 + st, zc - 0.045], [zc + 0.045, z1 - st]]) {
    const ya = rails[i] + 0.07, yb = rails[i + 1] - 0.07;
    const g = new THREE.BoxGeometry(0.03, yb - ya - 0.06, zb - za - 0.06, 1, 1, 1);
    b.add(g.translate(xf - 0.02, (ya + yb) / 2, (za + zb) / 2), wd);
  }
  // contramarco (moldura clara alrededor del vano) y umbral
  const cw = 0.1;
  b.add(boxGeo(V(xWall - 0.05, 0, z0 - cw), V(xWall, H + cw, z0)), tr);
  b.add(boxGeo(V(xWall - 0.05, 0, z1), V(xWall, H + cw, z1 + cw)), tr);
  b.add(boxGeo(V(xWall - 0.055, H, z0 - cw - 0.02), V(xWall, H + cw + 0.03, z1 + cw + 0.02)), tr);
  b.add(boxGeo(V(xWall - 0.06, 0, z0), V(xWall, 0.02, z1)), wd);
  // picaporte de bronce con roseta, bocallave y bisagras
  const br = lam("bellBronze", () => ({ color: "#b0823a" }));
  const hz = z0 + 0.09;
  b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 14).rotateZ(Math.PI / 2).translate(xf - 0.05, 1.02, hz), br);
  b.add(new THREE.CylinderGeometry(0.01, 0.01, 0.06, 8).rotateZ(Math.PI / 2).translate(xf - 0.08, 1.02, hz), br);
  b.add(new THREE.SphereGeometry(0.03, 12, 10).translate(xf - 0.11, 1.02, hz), br);
  b.add(boxGeo(V(xf - 0.052, 0.86, hz - 0.012), V(xf - 0.045, 0.94, hz + 0.012)), br);
  for (const yy of [0.25, 1.95]) b.add(new THREE.CylinderGeometry(0.012, 0.012, 0.11, 8).translate(xf - 0.05, yy, z1 - 0.01), br);
};

/** zócalo de madera al pie de una pared lateral (cara en x = xWall, del lado -s) */
export const baseboard = (b: Batch, xWall: number, s: number, za: number, zb: number) => {
  const tr = lam("roomDoorTrim", () => ({ color: "#e8dcc4" }));
  b.add(boxGeo(V(Math.min(xWall, xWall - s * 0.025), 0, za), V(Math.max(xWall, xWall - s * 0.025), 0.14, zb)), tr);
  b.add(boxGeo(V(Math.min(xWall, xWall - s * 0.035), 0.12, za), V(Math.max(xWall, xWall - s * 0.035), 0.15, zb)), tr);
};

// ---------------- 28/12: aparador, florero, candelero, lámpara de pie y boiserie ----------------
// Antes: el aparador bajo la ventana era una caja de madera con una tabla encima (la veta estirada), el florero un
// cilindro azul liso, el candelero un disco amarillo, la lámpara de pie un cono de papel sobre un palo negro y el
// zócalo de la pared del fondo una tabla lisa de 1 m. Ahora todo es mueble de verdad (solo look real).
const lathe = (pts: [number, number][], seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

const delftT = () => ctex("roomDelftT", 512, 256, (g, r) => {
  // loza de Delft: fondo blanco azulado, guardas y flores azul cobalto pintadas a pincel
  g.fillStyle = "#e9eef2"; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(90,110,140,${r() * 0.05})`; g.fillRect(r() * 512, r() * 256, 2, 2); }
  const blue = (a: number) => `rgba(28,58,132,${a})`;
  g.fillStyle = blue(0.9); g.fillRect(0, 18, 512, 6); g.fillRect(0, 232, 512, 6);
  g.fillStyle = blue(0.6); g.fillRect(0, 30, 512, 2); g.fillRect(0, 224, 512, 2);
  for (let x = 0; x < 512; x += 32) { g.beginPath(); g.arc(x + 16, 44, 7, 0, Math.PI); g.strokeStyle = blue(0.8); g.lineWidth = 2.5; g.stroke(); }
  for (let k = 0; k < 4; k++) {
    const cx = 64 + k * 128, cy = 140;
    g.strokeStyle = blue(0.75); g.lineWidth = 3; g.beginPath(); g.moveTo(cx, 215); g.bezierCurveTo(cx - 10, 180, cx + 12, 160, cx, 120); g.stroke();
    for (const s of [-1, 1]) { g.fillStyle = blue(0.55); g.beginPath(); g.ellipse(cx + s * 16, 175, 18, 6, s * 0.6, 0, 7); g.fill(); }
    g.fillStyle = blue(0.85);
    for (let p = 0; p < 5; p++) { const a = -Math.PI / 2 + (p - 2) * 0.45; g.beginPath(); g.ellipse(cx + Math.cos(a) * 12, 108 + Math.sin(a) * 12, 11, 5, a, 0, 7); g.fill(); }
    g.fillStyle = blue(0.4); g.beginPath(); g.arc(cx, 112, 6, 0, 7); g.fill();
    for (let d = 0; d < 6; d++) { g.fillStyle = blue(0.5); g.beginPath(); g.arc(cx + 64 + (r() - 0.5) * 30, 90 + r() * 110, 2 + r() * 3, 0, 7); g.fill(); }
  }
});

/** aparador de nogal bajo la ventana: patas torneadas, 2 cajones, 2 puertas con tableros, tapa con canto moldurado */
export const roomSideboard = (b: Batch, ox: number, zWall: number) => {
  const wd = lam("roomCabinetWood", () => ({ color: "#7a4a2c" })), dk = lam("roomCabinetWoodDark", () => ({ color: "#4a2c1a" }));
  const br = lam("bellBronze", () => ({ color: "#b0823a" }));
  const x0 = ox - 1.0, x1 = ox + 1.0, zb = zWall + 0.02, zf = zWall + 0.5, yL = 0.13, yT = 0.84;
  // patas torneadas (bollo + cuello)
  for (const x of [x0 + 0.06, x1 - 0.06]) for (const z of [zb + 0.06, zf - 0.04]) {
    b.add(lathe([[0, 0], [0.028, 0], [0.04, 0.03], [0.045, 0.06], [0.03, 0.09], [0.026, 0.11], [0.04, yL], [0, yL]], 16).translate(x, 0, z), dk);
  }
  // cuerpo, costados y zócalo
  b.add(boxGeo(V(x0 + 0.02, yL, zb), V(x1 - 0.02, yT - 0.02, zf - 0.03)), wd);
  b.add(boxGeo(V(x0 + 0.01, yL, zf - 0.03), V(x1 - 0.01, yL + 0.06, zf + 0.005)), dk);           // faldón de abajo
  // tapa con canto en dos escalones (vuela 4 cm)
  b.add(boxGeo(V(x0 - 0.02, yT - 0.03, zb - 0.01), V(x1 + 0.02, yT - 0.01, zf + 0.025)), dk);
  b.add(new THREE.BoxGeometry(x1 - x0 + 0.08, 0.035, zf - zb + 0.06, 1, 1, 1).translate(ox, yT + 0.0075, (zb + zf) / 2 + 0.02), wd);
  b.add(new THREE.CylinderGeometry(0.0175, 0.0175, x1 - x0 + 0.08, 10, 1).rotateZ(Math.PI / 2).translate(ox, yT + 0.0075, zf + 0.05), wd);
  // frente: montantes y travesaños (bastidor)
  const zF = zf - 0.03, fr = (ax: number, ay: number, bx: number, by: number) => b.add(boxGeo(V(ax, ay, zF), V(bx, by, zF + 0.025)), wd);
  fr(x0, yL + 0.06, x0 + 0.06, yT - 0.03); fr(x1 - 0.06, yL + 0.06, x1, yT - 0.03); fr(ox - 0.03, yL + 0.06, ox + 0.03, yT - 0.03);
  fr(x0, yT - 0.06, x1, yT - 0.03); fr(x0, 0.58, x1, 0.62);
  const zP = zF + 0.025;
  for (const [a, c] of [[x0 + 0.06, ox - 0.03], [ox + 0.03, x1 - 0.06]]) {
    // cajón: frente con bisel y tirador de bronce
    const ya = 0.625, yb = yT - 0.065, xm = (a + c) / 2;
    b.add(boxGeo(V(a + 0.006, ya + 0.005, zP - 0.02), V(c - 0.006, yb - 0.005, zP + 0.004)), dk);
    b.add(new THREE.BoxGeometry(c - a - 0.05, yb - ya - 0.04, 0.012, 1, 1, 1).translate(xm, (ya + yb) / 2, zP + 0.008), wd);
    b.add(new THREE.CylinderGeometry(0.006, 0.006, 0.13, 8).rotateZ(Math.PI / 2).translate(xm, (ya + yb) / 2, zP + 0.04), br);
    for (const s of [-1, 1]) {
      b.add(new THREE.CylinderGeometry(0.004, 0.004, 0.03, 6).rotateX(Math.PI / 2).translate(xm + s * 0.06, (ya + yb) / 2, zP + 0.025), br);
      b.add(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 12).rotateX(Math.PI / 2).translate(xm + s * 0.06, (ya + yb) / 2, zP + 0.013), br);
    }
    // puerta: marco hundido + tablero en relieve (bisel en 2 pasos) + bocallave y perilla
    const y0 = yL + 0.07, y1 = 0.575;
    b.add(boxGeo(V(a + 0.004, y0, zP - 0.02), V(c - 0.004, y1, zP + 0.004)), wd);
    const pw = c - a - 0.13, ph = y1 - y0 - 0.12, pc = (y0 + y1) / 2;
    b.add(new THREE.BoxGeometry(pw + 0.03, ph + 0.03, 0.008, 1, 1, 1).translate(xm, pc, zP + 0.004), dk);
    b.add(new THREE.BoxGeometry(pw, ph, 0.018, 1, 1, 1).translate(xm, pc, zP + 0.009), wd);
    b.add(new THREE.BoxGeometry(pw - 0.07, ph - 0.07, 0.008, 1, 1, 1).translate(xm, pc, zP + 0.022), wd);
    const kx = a < ox ? c - 0.05 : a + 0.05;
    b.add(new THREE.SphereGeometry(0.016, 12, 8).scale(1, 1, 0.8).translate(kx, pc + 0.03, zP + 0.02), br);
    b.add(boxGeo(V(kx - 0.012, pc - 0.04, zP + 0.004), V(kx + 0.012, pc - 0.005, zP + 0.008)), br);
    b.add(boxGeo(V(kx - 0.003, pc - 0.033, zP + 0.008), V(kx + 0.003, pc - 0.015, zP + 0.0095)), dk);
  }
};

/** florero de loza de Delft (azul y blanco, esmaltado) apoyado en (x, y, z) */
export const roomVase = (b: Batch, x: number, y: number, z: number) => {
  const m = lam("roomCeramicDelft", () => ({ color: "#ffffff", map: delftT() }));
  const g = lathe([[0, 0], [0.07, 0], [0.075, 0.01], [0.11, 0.06], [0.13, 0.13], [0.12, 0.2], [0.08, 0.26], [0.062, 0.29], [0.07, 0.31], [0.085, 0.325], [0.078, 0.33], [0.06, 0.32], [0.05, 0.3]], 32);
  b.add(g.scale(1.15, 1.15, 1.15).translate(x, y, z), m);
  b.add(new THREE.CircleGeometry(0.06, 16).rotateX(-Math.PI / 2).translate(x, y + 0.345, z), lam("roomVaseDark", () => ({ color: "#1a1612" })));
};

/** candelero de bronce torneado con vela de cera (chorreaduras); la llama la pone sets.ts */
export const roomCandlestick = (b: Batch, x: number, y: number, z: number) => {
  const br = lam("bellBronze", () => ({ color: "#b0823a" }));
  b.add(lathe([[0, 0], [0.1, 0], [0.105, 0.008], [0.09, 0.02], [0.03, 0.035], [0.022, 0.05], [0.035, 0.065], [0.018, 0.08], [0.016, 0.15], [0.03, 0.165], [0.016, 0.175],
    [0.016, 0.2], [0.05, 0.205], [0.052, 0.215], [0.03, 0.218], [0.022, 0.235], [0, 0.235]], 28).translate(x, y, z), br);
  const wax = lam("candleWax", () => ({ color: "#efe6cf" }));
  b.add(lathe([[0, 0], [0.024, 0], [0.023, 0.2], [0.02, 0.212], [0.008, 0.216], [0, 0.216]], 18).translate(x, y + 0.2, z), wax);
  for (const [a, l] of [[0.4, 0.07], [2.3, 0.11], [4.1, 0.05]] as const)                       // chorreaduras
    b.add(new THREE.CapsuleGeometry(0.006, l, 3, 6).translate(x + Math.cos(a) * 0.023, y + 0.4 - l / 2, z + Math.sin(a) * 0.023), wax);
  b.add(new THREE.CylinderGeometry(0.0018, 0.0018, 0.025, 4).translate(x, y + 0.425, z), lam("candleWick", () => ({ color: "#1a1410" })));
};

const shadeT = () => ctex("roomShadeT", 512, 256, (g, r) => {
  // tela de lino plisada: rayas finas de luz y sombra + trama + ribete de pasamanería arriba y abajo
  g.fillStyle = "#efe2c2"; g.fillRect(0, 0, 512, 256);
  for (let x = 0; x < 512; x += 8) { const gr = g.createLinearGradient(x, 0, x + 8, 0); gr.addColorStop(0, "rgba(120,90,50,.16)"); gr.addColorStop(0.5, "rgba(255,250,235,.1)"); gr.addColorStop(1, "rgba(120,90,50,.16)"); g.fillStyle = gr; g.fillRect(x, 0, 8, 256); }
  for (let i = 0; i < 6000; i++) { g.fillStyle = r() < 0.5 ? "rgba(90,70,40,.05)" : "rgba(255,255,255,.05)"; g.fillRect(r() * 512, r() * 256, 1 + r() * 3, 1); }
  for (const y of [0, 238]) { g.fillStyle = "#9a6a3a"; g.fillRect(0, y, 512, 18); for (let x = 0; x < 512; x += 6) { g.fillStyle = "#c8945a"; g.fillRect(x, y + 3, 3, 12); } }
});

/** lámpara de pie: base torneada de bronce, caña con anillos y pantalla de lino plisada (enciende de noche: glow) */
export const roomFloorLamp = (b: Batch, x: number, z: number, glow: (m: THREE.Material) => THREE.Material) => {
  const br = lam("bellBronze", () => ({ color: "#b0823a" })), dk = lam("ironDark", () => ({ color: "#26232a" }));
  b.add(lathe([[0, 0], [0.2, 0], [0.205, 0.012], [0.19, 0.03], [0.12, 0.05], [0.09, 0.07], [0.1, 0.085], [0.05, 0.11], [0.03, 0.14], [0, 0.14]], 32).translate(x, 0, z), br);
  b.add(new THREE.CylinderGeometry(0.016, 0.018, 1.45, 12).translate(x, 0.14 + 0.725, z), br);
  for (const y of [0.55, 1.0, 1.42]) b.add(lathe([[0.016, -0.025], [0.03, -0.012], [0.032, 0], [0.03, 0.012], [0.016, 0.025]], 16).translate(x, y, z), br);
  // portalámpara y foco, varillas del aro
  b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.07, 12).translate(x, 1.64, z), dk);
  b.add(new THREE.SphereGeometry(0.06, 14, 10).scale(1, 1.25, 1).translate(x, 1.73, z), glow(lam("lampBulb", () => ({ color: "#fff0c0", emissive: "#ffc070" }))));
  for (let k = 0; k < 3; k++) { const a = k * 2.094; b.add(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 4).rotateZ(Math.PI / 2).rotateY(-a).translate(x + Math.cos(a) * 0.15, 1.85, z + Math.sin(a) * 0.15), br); }
  // pantalla tronco de cono, plisada (el borde ondula con los pliegues)
  const N = 96, M = 6, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= M; j++) {
    const v = j / M, y = 1.6 + v * 0.44, R = 0.34 + (0.19 - 0.34) * v + 0.02 * Math.sin(v * Math.PI);
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, rr = R * (1 + 0.025 * Math.abs(Math.sin(a * 24)));
      pos.push(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr); uv.push(i / N * 4, v);
    }
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, c = a + N + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  sg.setIndex(idx); sg.computeVertexNormals();
  const tex = shadeT(); if (tex) { tex.wrapS = THREE.RepeatWrapping; }
  b.add(sg, glow(lam("lampShadeLinen", () => ({ color: "#ffffff", map: tex ?? undefined, emissive: "#ffb050", emissiveMap: tex ?? undefined, side: THREE.DoubleSide }))));
  b.add(new THREE.TorusGeometry(0.19, 0.006, 5, 40).rotateX(Math.PI / 2).translate(x, 2.04, z), br);
  b.add(new THREE.TorusGeometry(0.34, 0.006, 5, 48).rotateX(Math.PI / 2).translate(x, 1.6, z), br);
  b.add(lathe([[0, 0], [0.02, 0], [0.012, 0.04], [0, 0.05]], 10).translate(x, 2.04, z), br);   // remate
};

/** boiserie: zócalo de madera de la pared del fondo con tableros en relieve y moldura (cara en zWall, mira a +z) */
export const roomWainscot = (b: Batch, ox: number, zWall: number, skip: [number, number][]) => {
  const wd = lam("roomWainscotWood", () => ({ color: "#8a5a36" })), dk = lam("roomWainscotWoodDark", () => ({ color: "#5a3a22" }));
  const H = 1.05;
  b.add(boxGeo(V(ox - 6, 0, zWall), V(ox + 6, H, zWall + 0.03)), dk);                         // fondo
  b.add(boxGeo(V(ox - 6, 0, zWall + 0.03), V(ox + 6, 0.16, zWall + 0.06)), wd);                 // zócalo
  b.add(boxGeo(V(ox - 6, H - 0.1, zWall + 0.03), V(ox + 6, H, zWall + 0.055)), wd);             // travesaño de arriba
  b.add(boxGeo(V(ox - 6, H, zWall), V(ox + 6, H + 0.035, zWall + 0.08)), wd);                    // moldura/repisa
  b.add(new THREE.CylinderGeometry(0.014, 0.014, 12, 8).rotateZ(Math.PI / 2).translate(ox, H - 0.005, zWall + 0.07), wd);
  const PW = 0.8;
  for (let x = -6; x < 6 - 1e-3; x += PW) {
    b.add(boxGeo(V(ox + x, 0.16, zWall + 0.03), V(ox + x + 0.09, H - 0.1, zWall + 0.055)), wd);   // montante
    const a = x + 0.09, c = Math.min(6, x + PW), m = (a + c) / 2;
    if (skip.some(([s0, s1]) => m > s0 && m < s1)) { b.add(boxGeo(V(ox + a, 0.16, zWall + 0.03), V(ox + c, H - 0.1, zWall + 0.045)), wd); continue; }
    const pw = c - a - 0.06, ph = H - 0.26 - 0.06, pc = 0.16 + (H - 0.26) / 2;
    b.add(new THREE.BoxGeometry(pw, ph, 0.012, 1, 1, 1).translate(ox + m, pc, zWall + 0.036), wd);
    b.add(new THREE.BoxGeometry(pw - 0.08, ph - 0.08, 0.01, 1, 1, 1).translate(ox + m, pc, zWall + 0.047), wd);
  }
};
