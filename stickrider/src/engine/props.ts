// StickRider 15/12 (sesión con Santi: "objetos y relación con el relato") — objetos que el relato nombra, de verdad.
// Antes los objetos de la toma eran primitivas (el cofre una caja con medio cilindro, el barril dos cilindros, la
// roca un dodecaedro), aunque el decorado ya tenía barriles y cajones de verdad. Ahora:
//  - cofre del tesoro: tablas, bandas y esquineros de hierro, tapa curva abierta, monedas de oro adentro y caídas.
//  - cañón (nuevo): caño de bronce torneado con molduras sobre cureña de madera con ruedas de rayos; balas apiladas.
//  - dinero (nuevo): bolsa de tela atada con monedas que se salen y una pila de monedas.
//  - mesa: tablero de tablas con canto, patas torneadas y travesaños; jarro y plato arriba.
// Todo apoyado en y = 0, centrado en (0, 0) (sets.propObject lo ubica).
import * as THREE from "three";
import { Batch, lam, boxGeo, V } from "./build";
import { rng } from "./paint";

const mats = new Map<string, THREE.Material>();
const std = (key: string, p: THREE.MeshStandardMaterialParameters) => {
  let m = mats.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial(p); mats.set(key, m); }
  return m;
};
const iron = () => std("propIron", { color: "#34302d", roughness: 0.5, metalness: 0.7 });
const bronze = () => std("propBronze", { color: "#8a6332", roughness: 0.38, metalness: 0.85 });
const gold = () => lam("goldMetal", () => ({ color: "#d9a53a" }));
const wood = (k = 0) => lam(`crateWood${k % 3}`, () => ({ color: ["#b08a5e", "#a27c54", "#c29a6a"][k % 3] }));
const darkWood = () => lam("chestWoodDark", () => ({ color: "#6e4a2c" }));

/** un torno: perfil [radio, y] alrededor del eje y */
const lathe = (prof: [number, number][], seg = 20) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg);

/** monedas: n discos de oro tirados alrededor de (x, z) en un radio, apilados un poco al centro */
const coins = (b: Batch, x: number, z: number, rad: number, n: number, y0: number, seed: number, heap = 0) => {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad, h = heap * (1 - d / rad);
    const g = new THREE.CylinderGeometry(0.045, 0.045, 0.012, 12)
      .rotateX((r() - 0.5) * (h > 0.01 ? 0.9 : 0.25)).rotateZ((r() - 0.5) * (h > 0.01 ? 0.9 : 0.25))
      .translate(x + Math.cos(a) * d, y0 + 0.006 + h * r(), z + Math.sin(a) * d);
    b.add(g, gold());
  }
};

export const treasureChest = (b: Batch) => {
  const L = 1.1, W = 0.66, H = 0.52, n = 4;
  // cajón de tablas horizontales
  for (let i = 0; i < n; i++) {
    const y0 = (i / n) * H + 0.006, y1 = ((i + 1) / n) * H - 0.006;
    b.add(boxGeo(V(-L / 2, y0, -W / 2), V(L / 2, y1, W / 2)), i % 2 ? wood(1) : darkWood());
  }
  b.add(boxGeo(V(-L / 2 + 0.04, H - 0.05, -W / 2 + 0.04), V(L / 2 - 0.04, H - 0.04, W / 2 - 0.04)), lam("chestInside", () => ({ color: "#2e1f14" })));
  // bandas de hierro verticales, esquineros y borde de arriba
  for (const x of [-L / 2 + 0.16, L / 2 - 0.16]) b.add(boxGeo(V(x - 0.035, -0.005, -W / 2 - 0.012), V(x + 0.035, H + 0.005, W / 2 + 0.012)), iron());
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(boxGeo(V(sx * L / 2 - (sx > 0 ? 0.07 : 0) - 0.006, 0, sz * W / 2 - (sz > 0 ? 0.07 : 0) - 0.006), V(sx * L / 2 + (sx > 0 ? 0 : 0.07) + 0.006, H, sz * W / 2 + (sz > 0 ? 0 : 0.07) + 0.006)), iron());
  b.add(boxGeo(V(-L / 2 - 0.01, H - 0.035, -W / 2 - 0.01), V(L / 2 + 0.01, H, W / 2 + 0.01)), iron());
  // cerradura de oro adelante (+z)
  b.add(boxGeo(V(-0.08, H - 0.2, W / 2), V(0.08, H - 0.04, W / 2 + 0.025)), gold());
  // tapa curva abierta hacia atrás (bisagra en el borde de atrás, -z), 110°
  const lid = new THREE.Group();
  const shell = new THREE.CylinderGeometry(W / 2, W / 2, L, 16, 1, true, 0, Math.PI).rotateZ(Math.PI / 2);   // mitad de arriba (eje a lo largo de x)
  const cap = (s: number) => new THREE.CircleGeometry(W / 2, 16, 0, Math.PI).rotateY(s > 0 ? Math.PI / 2 : -Math.PI / 2).translate(s * L / 2, 0, 0);
  const M = new THREE.Matrix4().makeTranslation(0, H, -W / 2).multiply(new THREE.Matrix4().makeRotationX(-1.9)).multiply(new THREE.Matrix4().makeTranslation(0, 0, W / 2));
  b.add(shell.clone().applyMatrix4(M), lam("chestLidWood", () => ({ color: "#6e4a2c", side: THREE.DoubleSide })));
  b.add(cap(1).applyMatrix4(M), darkWood()); b.add(cap(-1).applyMatrix4(M), darkWood());
  for (const x of [-L / 2 + 0.16, L / 2 - 0.16]) b.add(new THREE.CylinderGeometry(W / 2 + 0.012, W / 2 + 0.012, 0.07, 16, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).translate(x, 0, 0).applyMatrix4(M), iron());
  void lid;
  // oro adentro (montaña de monedas que asoma) y unas monedas caídas adelante
  b.add(new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(L / 2 - 0.06, 0.16, W / 2 - 0.06).translate(0, H - 0.06, 0), gold());
  coins(b, 0, 0, 0.42, 40, H + 0.02, 11, 0.08);
  coins(b, 0.15, W / 2 + 0.3, 0.32, 14, 0, 12);
  b.add(new THREE.SphereGeometry(0.03, 10, 8).translate(-0.25, H + 0.1, 0.05), lam("gemRed", () => ({ color: "#b0182a" })));
};

export const cannon = (b: Batch) => {
  // caño de bronce acostado a lo largo de z (boca hacia +z), con molduras, muñones y cascabel atrás
  const prof: [number, number][] = [[0, 0], [0.2, 0], [0.22, 0.05], [0.2, 0.12], [0.19, 0.5], [0.205, 0.54], [0.18, 0.6], [0.165, 1.3],
    [0.18, 1.34], [0.155, 1.4], [0.145, 2.0], [0.165, 2.05], [0.17, 2.12], [0.11, 2.14], [0.1, 1.9], [0, 1.9]];
  const tube = lathe(prof, 22).rotateX(Math.PI / 2).translate(0, 0.78, -0.95);
  b.add(tube, bronze());
  b.add(new THREE.SphereGeometry(0.08, 12, 10).translate(0, 0.78, -1.02), bronze());        // cascabel
  b.add(new THREE.CylinderGeometry(0.06, 0.06, 0.56, 12).rotateZ(Math.PI / 2).translate(0, 0.78, -0.15), bronze());   // muñones
  // cureña: dos costados de madera escalonados + eje y travesaño
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape();
    sh.moveTo(-1.2, 0.18); sh.lineTo(0.35, 0.18); sh.lineTo(0.35, 0.66); sh.lineTo(0.05, 0.72); sh.lineTo(-0.3, 0.72); sh.lineTo(-0.3, 0.6);
    sh.lineTo(-0.6, 0.6); sh.lineTo(-0.6, 0.48); sh.lineTo(-0.9, 0.48); sh.lineTo(-0.9, 0.38); sh.lineTo(-1.2, 0.32); sh.lineTo(-1.2, 0.18);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(s * 0.26 + (s > 0 ? 0.1 : 0), 0, 0);
    b.add(g, wood(2));
  }
  b.add(boxGeo(V(-0.26, 0.18, -1.15), V(0.26, 0.34, -0.95)), wood(1));
  for (const z of [0.2, -0.85]) {
    b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.95, 10).rotateZ(Math.PI / 2).translate(0, 0.27, z), iron());
    // ruedas de rayos (las de adelante más grandes)
    const R = z > 0 ? 0.27 : 0.24;
    for (const s of [-1, 1]) {
      const x = s * 0.44;
      b.add(new THREE.TorusGeometry(R - 0.03, 0.035, 8, 22).rotateY(Math.PI / 2).translate(x, R, z), wood(0));
      b.add(new THREE.TorusGeometry(R, 0.015, 6, 22).rotateY(Math.PI / 2).translate(x, R, z), iron());
      b.add(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12).rotateZ(Math.PI / 2).translate(x, R, z), wood(1));
      for (let k = 0; k < 8; k++) b.add(new THREE.CylinderGeometry(0.014, 0.014, R - 0.04, 5).translate(0, (R - 0.04) / 2, 0).rotateX((k / 8) * Math.PI * 2).translate(x, R, z), wood(0));
    }
  }
  // balas apiladas al costado
  const ball = new THREE.SphereGeometry(0.075, 12, 10);
  for (const [x, y, z] of [[0.75, 0.075, 0.3], [0.9, 0.075, 0.3], [0.825, 0.075, 0.43], [0.825, 0.19, 0.34]]) b.add(ball.clone().translate(x, y, z), iron());
};

export const moneyBags = (b: Batch) => {
  const cloth = lam("sackCloth", () => ({ color: "#a08a62" }));
  const r = rng(31);
  // bolsa: esfera deformada con base aplastada y cuello atado
  const g = new THREE.SphereGeometry(0.3, 24, 18), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = (y + 0.3) / 0.6, k = 1 + 0.08 * Math.sin(x * 23 + z * 17) * t;
    p.setXYZ(i, x * k * (1.05 - 0.35 * t * t), Math.max(-0.22, y) * 0.95, z * k * (1.05 - 0.35 * t * t));
  }
  g.computeVertexNormals(); b.add(g.translate(0, 0.22, 0), cloth);
  b.add(lathe([[0.07, 0], [0.09, 0.05], [0.06, 0.1], [0.11, 0.2], [0.04, 0.2]], 14).translate(0, 0.46, 0), cloth);
  b.add(new THREE.TorusGeometry(0.075, 0.015, 6, 16).rotateX(Math.PI / 2).translate(0, 0.5, 0), lam("ropeTie", () => ({ color: "#7a6040" })));
  // segunda bolsa chica caída, abierta, con monedas que se salen
  const g2 = new THREE.SphereGeometry(0.18, 18, 12).scale(1.2, 0.7, 1).rotateZ(1.2).translate(0.5, 0.13, 0.18);
  b.add(g2, cloth);
  coins(b, 0.72, 0.28, 0.28, 30, 0, 41, 0.03);
  // pila de monedas
  for (let i = 0; i < 9; i++) b.add(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 12).translate(-0.42 + (r() - 0.5) * 0.006, 0.006 + i * 0.013, 0.22), gold());
  for (let i = 0; i < 6; i++) b.add(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 12).translate(-0.3, 0.006 + i * 0.013, 0.32), gold());
};

export const realTable = (b: Batch) => {
  const L = 2.2, W = 1.0, H = 0.82;
  for (let i = 0; i < 5; i++) {   // tablero de 5 tablas a lo largo
    const z0 = -W / 2 + (i * W) / 5 + 0.004, z1 = -W / 2 + ((i + 1) * W) / 5 - 0.004;
    b.add(boxGeo(V(-L / 2, H - 0.05, z0), V(L / 2, H, z1)), wood(i));
  }
  b.add(boxGeo(V(-L / 2 + 0.08, H - 0.16, -W / 2 + 0.08), V(L / 2 - 0.08, H - 0.05, W / 2 - 0.08)), darkWood());   // faldón
  const leg = lathe([[0.05, 0], [0.06, 0.04], [0.04, 0.1], [0.045, 0.3], [0.065, 0.36], [0.04, 0.42], [0.04, 0.62], [0.055, 0.66], [0.05, H - 0.16], [0, H - 0.16]], 12);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(leg.clone().translate(sx * (L / 2 - 0.15), 0, sz * (W / 2 - 0.15)), darkWood());
  b.add(boxGeo(V(-L / 2 + 0.15, 0.14, -0.025), V(L / 2 - 0.15, 0.2, 0.025)), darkWood());
  for (const sx of [-1, 1]) b.add(boxGeo(V(sx * (L / 2 - 0.15) - 0.025, 0.14, -W / 2 + 0.15), V(sx * (L / 2 - 0.15) + 0.025, 0.2, W / 2 - 0.15)), darkWood());
  // jarro de barro y plato de peltre
  b.add(lathe([[0, 0], [0.07, 0], [0.085, 0.06], [0.08, 0.15], [0.065, 0.2], [0.07, 0.23], [0.065, 0.23], [0.06, 0.2], [0, 0.2]], 16).translate(0.5, H, 0.1), lam("clayJug", () => ({ color: "#9c5a36" })));
  b.add(lathe([[0, 0], [0.12, 0], [0.16, 0.02], [0.15, 0.022], [0, 0.01]], 20).translate(-0.3, H, 0.05), std("pewter", { color: "#8a8c8e", roughness: 0.4, metalness: 0.8 }));
};
