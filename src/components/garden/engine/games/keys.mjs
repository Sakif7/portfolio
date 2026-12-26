// Movement as numbers over time: a list of moments, and at each of them what is
// so then. Every number runs smoothly through the moments that name it, and
// never further than they say.

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** From 0 to 1 without a jolt. */
export const ease = (x) => {
  x = clamp(x, 0, 1);
  return x * x * x * (x * (6 * x - 15) + 10);
};

// how steep a line through these moments is at each of them
function slopes(t, v) {
  const n = t.length;
  const d = [];
  for (let i = 0; i < n - 1; i++) d.push((v[i + 1] - v[i]) / (t[i + 1] - t[i]));
  const m = v.map((_, i) =>
    i === 0 || i === n - 1 || d[i - 1] * d[i] <= 0
      ? 0
      : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]),
  );
  return m;
}

/** One number, or a list of them. keys: [[seconds, value], ...] */
export function line(keys) {
  const T = keys.map((k) => k[0]);
  const list = Array.isArray(keys[0][1]);
  const rows = list
    ? keys[0][1].map((_, c) => keys.map((k) => k[1][c]))
    : [keys.map((k) => k[1])];
  const M = rows.map((v) => slopes(T, v));
  const n = T.length;
  return (t) => {
    let i = 0;
    while (i < n - 2 && T[i + 1] < t) i++;
    const h = n > 1 ? T[i + 1] - T[i] : 1;
    const u = n > 1 ? clamp((t - T[i]) / h, 0, 1) : 0;
    const a = u * u * (3 - 2 * u);
    const out = rows.map((v, c) =>
      n === 1
        ? v[0]
        : v[i] * (1 - a) +
          v[i + 1] * a +
          h * M[c][i] * u * (1 - u) * (1 - u) +
          h * M[c][i + 1] * u * u * (u - 1),
    );
    return list ? out : out[0];
  };
}

/** Many numbers with names. keys: [[seconds, { name: value }], ...] */
export function track(keys) {
  const names = new Set(keys.flatMap(([, o]) => Object.keys(o)));
  const lines = {};
  for (const k of names)
    lines[k] = line(keys.filter(([, o]) => k in o).map(([t, o]) => [t, o[k]]));
  const sec = keys.at(-1)[0];
  const at = (t, out = {}) => {
    for (const k in lines) out[k] = lines[k](t);
    return out;
  };
  at.sec = sec;
  return at;
}
