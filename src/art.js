import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
let renderer, scene, camera, stack, frame;
export function mount(host) {
  cancelAnimationFrame(frame);
  if (!host) return;
  if (!renderer) {
    const canvas = document.createElement("canvas");
    if (!canvas.getContext("webgl2", { alpha: true, antialias: true })) return;
    renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
    const scale = matchMedia("(max-width: 740px)").matches ? 0.55 : 1;
    renderer.setSize(680 * scale, 590 * scale, false);
    scene = new T.Scene();
    camera = new T.OrthographicCamera(-3.4, 3.4, 2.95, -2.95, 0.1, 60);
    camera.position.set(5, 5, 10);
    camera.lookAt(0, 0, 0);
    scene.add(new T.HemisphereLight(0xfffaff, 0xacb9ff, 1.9));
    for (const [x, y, z, c, i] of [
      [4, 8, 5, 0xfff5e8, 2.45],
      [-5, 4, -4, 0x95dfff, 3],
    ]) {
      const light = new T.DirectionalLight(c, i);
      light.position.set(x, y, z);
      scene.add(light);
    }
    stack = new T.Group();
    scene.add(stack);
    function mesh(g, material, x, y, z, p = stack) {
      let m = new T.Mesh(
        g,
        new T.MeshStandardMaterial({ color: material, roughness: 0.48 }),
      );
      m.position.set(x, y, z);
      p.add(m);
      return m;
    }
    const box = (a, b, c, r, ...rest) =>
      mesh(new RoundedBoxGeometry(a, b, c, 4, r), ...rest);
    const ball = (r, ...rest) => mesh(new T.SphereGeometry(r, 24, 16), ...rest);
    const gold = 0xffab19;
    [0x28229e, 0xff623e, 0x428aff].forEach((color, i) => {
      const g = new T.Group();
      stack.add(g);
      g.position.y = -1.64 + i * 0.68;
      g.rotation.y = [-0.18, 0.14, -0.08][i];
      box(3.5, 0.51, 2.38, 0.08, 0xffebd1, 0.02, 0, 0, g);
      for (const y of [-0.28, 0.28])
        box(3.74, 0.13, 2.56, 0.065, color, 0, y, 0, g);
      for (let y = -0.17; y < 0.2; y += 0.08)
        box(3.39, 0.009, 0.01, 0.004, 0xe0c6a8, 0.04, y, 1.19, g);
      box(0.29, 0.65, 2.54, 0.13, color, -1.73, 0, 0, g);
      box(
        0.33,
        0.03,
        0.63,
        0.015,
        i === 2 ? gold : 0x362b98,
        0.95,
        0.02,
        1.45,
        g,
      ).rotation.x = 0.32;
    });
    const cap = new T.Group();
    stack.add(cap);
    cap.position.set(0, 0.82, 0);
    cap.rotation.set(-0.15, -0.32, -0.12);
    mesh(new T.CylinderGeometry(1.14, 1, 0.86, 64), 0x161354, 0, 0, 0, cap);
    box(3.23, 0.17, 3.23, 0.08, 0x242068, 0, 0.46, 0, cap);
    ball(0.14, gold, 0, 0.57, 0, cap);
    mesh(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(
          [
            [0, 0.59, 0],
            [0.8, 0.59, 0.26],
            [1.59, 0.56, 0.59],
            [1.7, 0.4, 0.6],
            [1.71, -0.32, 0.62],
          ].map((v) => new T.Vector3(...v)),
        ),
        30,
        0.043,
        10,
        false,
      ),
      gold,
      0,
      0,
      0,
      cap,
    );
    ball(0.11, gold, 1.71, -0.34, 0.62, cap);
    mesh(
      new T.CylinderGeometry(0.07, 0.17, 0.57, 20),
      gold,
      1.71,
      -0.69,
      0.62,
      cap,
    );
    for (const [x, y, z, r, c] of [
      [-2.47, 0.55, 0, 0.16, gold],
      [2.29, 1.64, 0, 0.13, 0x41eddc],
      [2.55, -0.57, 0, 0.17, 0xff7852],
      [-1.72, 2.05, 0, 0.09, 0xffeeee],
    ]) {
      ball(r, c, x, y, z);
    }
  }
  host.replaceChildren(renderer.domElement);
  let tilt = 0,
    prev = 0;
  host.parentElement.onpointermove = (e) =>
    (tilt = (e.clientX / innerWidth - 0.5) * 0.4);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function tick(t) {
    if (!host.isConnected) return;
    if (!reduced) frame = requestAnimationFrame(tick);
    if (t && t - prev < 33) return;
    if (host.getBoundingClientRect().bottom < 0) return;
    prev = t;
    stack.rotation.y = 0.04 + 0.13 * Math.sin(t / 1800) + tilt;
    stack.position.y = 0.09 * Math.sin(t / 650);
    renderer.render(scene, camera);
  }
  tick(0);
}
