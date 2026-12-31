// The camera move and the lifting layers, as functions of the film's own time (0 to 100). Units are millimeters, z is up.
import { clamp } from './core.js';

/** When the camera rests on each layer. The last one shows all six. */
export const HOLD = [
  [12.5, 18],
  [31, 36],
  [48, 53],
  [62.5, 66.5],
  [72, 76],
  [81.5, 85.5],
  [91.5, 95.5],
];

// time, angle around, angle up, distance, what it looks at, picture shift (wide screens), picture shift (tall screens)
const KEYS = [
  [0, -150, 40, 262, [0, 0, 3], [-0.07, 0.03], [0, -0.1]],
  [5, -143, 37, 246, [0, 0, 3], [-0.07, 0.03], [0, -0.1]],
  [12.5, -129, 34, 122, [22, -1, 4], [-0.14, 0], [0, -0.16]], // shell, close on the button
  [18, -120, 31, 114, [23, -1, 4], [-0.14, 0], [0, -0.16]],
  [24, -125, 28, 222, [0, 0, 15], [-0.03, 0], [0, -0.12]], // pull back while the shell lifts off
  [31, -135, 33, 130, [-28, 0, 5], [0.18, 0.02], [0, -0.16]], // battery
  [36, -126, 30, 121, [-28, 0, 5], [0.18, 0.02], [0, -0.16]],
  [41, -116, 32, 192, [-6, 0, 12], [0, 0], [0, -0.12]], // travel along the bridge
  [48, -104, 42, 126, [27, 1, 3], [-0.145, -0.02], [0, -0.16]], // circuit
  [53, -94, 37, 117, [27, 0, 3], [-0.145, -0.02], [0, -0.16]],
  [57.5, -104, 24, 208, [0, 0, 18], [0, 0], [0, -0.12]],
  [62.5, -128, 27, 146, [-20, 0, 17], [0.17, 0.05], [0, -0.14]], // film
  [66.5, -121, 23, 138, [-19, 0, 17], [0.17, 0.05], [0, -0.14]],
  [72, -72, 33, 152, [18, 0, 8], [-0.135, 0.03], [0, -0.14]], // adhesive
  [76, -64, 30, 144, [19, 0, 8], [-0.135, 0.03], [0, -0.14]],
  [81.5, -62, -30, 214, [0, 0, 5], [0.05, -0.03], [0, -0.13]], // round and underneath: the electrodes
  [85.5, -70, -34, 205, [0, 0, 5], [0.05, -0.03], [0, -0.13]],
  [91.5, -104, 15, 288, [0, 0, 26], [0, 0], [0, -0.05]], // everything
  [95.5, -109, 16, 280, [0, 0, 26], [0, 0], [0, -0.05]],
  [100, -119, 33, 240, [0, 0, 3], [0, 0.02], [0, -0.08]],
];
const X = KEYS.map((k) => k[0]);
const tracks = (port) => {
  const rows = KEYS.map(([, az, el, d, to, wide, tall]) => [az, el, Math.log(port ? d * (el < 0 ? 1.42 : d >= 280 ? 1.02 : d > 180 ? 1.17 : 1.12) : d), ...to, ...(port ? tall : wide)]);
  return rows[0].map((_, c) => curve(X, rows.map((r) => r[c])));
};

/** A smooth curve through the points that never overshoots them (monotone cubic). */
function curve(x, y) {
  const n = x.length;
  const h = x.slice(1).map((v, i) => v - x[i]);
  const m = h.map((v, i) => (y[i + 1] - y[i]) / v);
  const d = Array(n).fill(0);
  for (let i = 1; i < n - 1; i++)
    if (m[i - 1] * m[i] > 0) {
      const a = 2 * h[i] + h[i - 1];
      const b = h[i] + 2 * h[i - 1];
      d[i] = (a + b) / (a / m[i - 1] + b / m[i]);
    }
  return (q) => {
    let i = 0;
    while (i < n - 2 && x[i + 1] <= q) i++;
    const s = (q - x[i]) / h[i];
    return y[i] * (1 + 2 * s) * (1 - s) ** 2 + h[i] * d[i] * s * (1 - s) ** 2 + y[i + 1] * s * s * (3 - 2 * s) + h[i] * d[i + 1] * s * s * (s - 1);
  };
}

const soft = (a, b, t) => {
  const s = clamp((t - a) / (b - a));
  return s ** 3 * (s * (6 * s - 15) + 10);
};
// shell, battery, board, film, adhesive, electrodes: from, to, height
const LIFT = [
  [[18.5, 27, 54], [53.5, 60, 100], [66.5, 72, 124], [84.5, 91, 50]],
  [[37, 44, 41], [53.5, 60, 88], [66.5, 72, 112], [84.5, 91, 38]],
  [[53.5, 61, 74], [66.5, 72, 98], [84.5, 91, 27]],
  [[56, 62.5, 17.5], [66.5, 72, 90], [84.5, 91, 18.5]],
  [[66, 72, 9], [84.5, 91, 10]],
  [[84.5, 91, 1.5]],
];
export const lifts = (t) =>
  LIFT.map((moves, i) => {
    let z = 0;
    for (const [a, b, q] of moves) z += (q - z) * soft(a, b, t);
    const late = (5 - i) * 0.35;
    return z * (1 - soft(95 + late, 98.2 + late, t));
  });

/** The point each label's line starts from, on its layer: while that layer is shown, and while all six are. */
export const PART = {
  land: [[25.6, -1.4, 5.2], [-29, 0, 5], [31.2, 6.6, 3.4], [14, 1, 0.65], [33, -13, 0.4], [30, 0, 0]],
  port: [[25.6, -1.4, 5.2], [-29, 0, 5], [31.2, 6.6, 3.4], [-30, -9, 0.65], [24, -12.5, 0.4], [30, 0, 0]],
};
export const EDGE = [[43, 0, 3], [-39, -3, 3], [41.3, 0, 1.2], [-43, 0, 0.5], [44.5, 0, 0.3], [-35, -1, 0.1]];

const LENS = 70 / 18; // 70 mm on a 36 mm sensor

/** The camera for a moment, in a window of W by H pixels. */
export function camera(port) {
  const tr = tracks(port);
  return (t, W, H) => {
    const [az, el, ld, x, y, z, shx, shy] = tr.map((c) => c(t));
    const [a, e, d] = [(az * Math.PI) / 180, (el * Math.PI) / 180, Math.exp(ld)];
    // the picture is composed 1.6 : 1 on wide screens and 2 : 3, from just under the header, on tall ones
    const m = port ? Math.min(1.5 * W, 1.12 * H) : Math.max(W, 1.6 * H);
    const drop = port ? 1 - (120 + m) / H : 0;
    return {
      eye: [x + d * Math.cos(e) * Math.cos(a), y + d * Math.cos(e) * Math.sin(a), z + d * Math.sin(e)],
      to: [x, y, z],
      sx: (LENS * m) / W,
      sy: (LENS * m) / H,
      ox: (-2 * shx * m) / W,
      oy: (-2 * shy * m) / H + drop,
      focus: d,
    };
  };
}

/** Where a point lands on screen, in pixels. */
export function spot(v, p, W, H) {
  const f = v.to.map((q, i) => (q - v.eye[i]) / v.focus);
  const h = Math.hypot(f[0], f[1]);
  const r = [f[1] / h, -f[0] / h, 0];
  const u = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const d = p.map((q, i) => q - v.eye[i]);
  const dot = (a) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2];
  const z = dot(f);
  return [(((dot(r) * v.sx) / z + v.ox + 1) / 2) * W, ((1 - (dot(u) * v.sy) / z - v.oy) / 2) * H];
}
