import { Pen, bodyFront, SKINS, INK } from "../src/engine/toon";
const o: any = { jacket: "#8a2a3a", pants: "#2a2a35", boots: INK, skin: SKINS[0], hat: "crown", sash: "#f2c23a", buttons: "#f2c23a", moustache: "#6a4a2a", build: "stout", cape: "#b8202e" };
(window as any).draw = (i: number, n: number) => {
  const c = document.createElement("canvas"); c.width = 1200; c.height = 2000;
  const g = c.getContext("2d")!; g.scale(2, 2);
  const t = i / 30;
  const walking = i < n * 0.62;
  const fo: any = walking ? { mode: "stroll", phase: (t * 1.3) % 1, expr: "grin", seed: 3 }
    : { mode: "stand", expr: i < n * 0.8 ? "shock" : "shock", seed: 3, pose: i > n * 0.75 ? "point" : undefined, facing: i > n * 0.75 ? 1 : 0, blink: i % 70 === 40 ? 1 : 0, tilt: 1.5 * Math.sin(t * 2), headTilt: 3 * Math.sin(t * 1.3) };
  bodyFront(new Pen(g), o, fo);
  return c.toDataURL("image/png");
};
