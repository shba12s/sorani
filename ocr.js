// Reads text in photos on the phone itself, with PP-OCRv6 small (PaddlePaddle, Apache-2.0) in ONNX Runtime.
// In: {id, w, h, data} (RGBA pixels). Out: {id, paragraphs} with lines, words, confidence and boxes.
importScripts("config.js");
importScripts(self.ORT + "ort.wasm.min.js");
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = self.ORT;

async function get(url) {
  const box = await caches.open("ocr-v6").catch(() => null), hit = await box?.match(url);
  if (hit) return hit.arrayBuffer();
  const res = await fetch(url);
  if (!res.ok) throw new Error("ocr " + res.status);
  const buf = await res.arrayBuffer();
  await box?.put(url, new Response(buf.slice(0))).catch(() => {});
  return buf;
}
let det, rec, dict;
const ready = (async () => {
  const [d, r, t] = await Promise.all([get(self.OCR.det), get(self.OCR.rec), get("ocr-dict.txt")]);
  dict = ["", ...new TextDecoder().decode(t).split("\n"), " "];
  const opt = { executionProviders: ["wasm"] };
  det = await ort.InferenceSession.create(new Uint8Array(d), opt);
  rec = await ort.InferenceSession.create(new Uint8Array(r), opt);
  postMessage({ ready: true });
})();
ready.catch(e => postMessage({ failed: String(e?.message || e) }));

// Smooth shrink (area average) or enlarge (bilinear) of the whole picture, as a BGR tensor in -1..1.
function tensor(img, W, H) {
  const out = new Float32Array(3 * W * H), { w, h, data } = img, fx = w / W, fy = h / H, n = W * H;
  const sx = Math.max(1, Math.round(fx)), sy = Math.max(1, Math.round(fy));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0;
    for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) {
      const X = Math.min(w - 1, (x + (i + .5) / sx) * fx | 0), Y = Math.min(h - 1, (y + (j + .5) / sy) * fy | 0), p = (Y * w + X) * 4;
      r += data[p]; g += data[p + 1]; b += data[p + 2];
    }
    const k = sx * sy * 127.5, o = y * W + x;
    out[o] = b / k - 1; out[n + o] = g / k - 1; out[2 * n + o] = r / k - 1;
  }
  return new ort.Tensor("float32", out, [1, 3, H, W]);
}
function hull(p) {
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = q => { const s = []; for (const c of q) { while (s.length > 1) { const [a, b] = s.slice(-2); if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) <= 0) s.pop(); else break; } s.push(c); } s.pop(); return s; };
  return [...half(p), ...half([...p].reverse())];
}
// Smallest rotated rectangle around the points: centre, long side, short side and the angle of the long side.
function rect(points) {
  const h = hull(points); let best = null;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length], t = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(t), s = Math.sin(t);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, y] of h) { const u = x * c + y * s, v = y * c - x * s; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area) { const u = (u0 + u1) / 2, v = (v0 + v1) / 2; best = { area, cx: u * c - v * s, cy: u * s + v * c, l: u1 - u0, s: v1 - v0, t }; }
  }
  if (!best) return null;
  if (best.l < best.s) { [best.l, best.s] = [best.s, best.l]; best.t += Math.PI / 2; }
  best.t = Math.atan(Math.tan(best.t)); // -90..90 degrees
  return best;
}
async function find(img) {
  const k = Math.min(1, 1440 / Math.max(img.w, img.h)), up = Math.max(k, Math.min(2, 640 / Math.min(img.w, img.h)) * (k < 1 ? 0 : 1)) || k;
  const W = Math.max(32, Math.round(img.w * up / 32) * 32), H = Math.max(32, Math.round(img.h * up / 32) * 32);
  const res = await det.run({ [det.inputNames[0]]: tensor(img, W, H) }), map = res[det.outputNames[0]].data;
  const seen = new Uint8Array(W * H), boxes = [], stack = [];
  for (let i = 0; i < W * H; i++) {
    if (seen[i] || map[i] < .3) continue;
    let sum = 0, n = 0; const edge = []; stack.push(i); seen[i] = 1;
    while (stack.length) {
      const p = stack.pop(), x = p % W, y = p / W | 0; sum += map[p]; n++; let inside = 0;
      for (const [q, ok] of [[p - 1, x > 0], [p + 1, x < W - 1], [p - W, y > 0], [p + W, y < H - 1]]) if (ok && map[q] >= .3) { inside++; if (!seen[q]) { seen[q] = 1; stack.push(q); } }
      if (inside < 4) edge.push([x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]);
    }
    if (n < 12 || sum / n < .5) continue;
    const r = rect(edge); if (!r || r.s < 3) continue;
    const d = r.l * r.s * 1.6 / (2 * (r.l + r.s)), fx = img.w / W, fy = img.h / H, f = (fx + fy) / 2;
    boxes.push({ cx: r.cx * fx, cy: r.cy * fy, l: (r.l + 2 * d) * f, s: (r.s + 2 * d) * f, t: r.t });
  }
  return boxes;
}
async function read(img, b, flip) {
  const H = 48, W = Math.min(3200, Math.max(16, Math.round(H * b.l / b.s))), n = W * H, out = new Float32Array(3 * n), { w, h, data } = img;
  const t = b.t + (flip ? Math.PI : 0), c = Math.cos(t), s = Math.sin(t), step = b.s / H, m = Math.max(1, Math.min(4, Math.round(step)));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = [0, 0, 0];
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      const u = ((x + (i + .5) / m) / W - .5) * b.l, q = ((y + (j + .5) / m) / H - .5) * b.s;
      const X = Math.max(0, Math.min(w - 1.001, b.cx + u * c - q * s - .5)), Y = Math.max(0, Math.min(h - 1.001, b.cy + u * s + q * c - .5));
      const x0 = X | 0, y0 = Y | 0, a = X - x0, e = Y - y0, p = (y0 * w + x0) * 4, r = x0 + 1 < w ? 4 : 0, d = y0 + 1 < h ? w * 4 : 0;
      for (let z = 0; z < 3; z++) v[z] += (data[p + z] * (1 - a) + data[p + r + z] * a) * (1 - e) + (data[p + d + z] * (1 - a) + data[p + d + r + z] * a) * e;
    }
    const k = m * m * 127.5, o = y * W + x; out[o] = v[2] / k - 1; out[n + o] = v[1] / k - 1; out[2 * n + o] = v[0] / k - 1;
  }
  const res = (await rec.run({ [rec.inputNames[0]]: new ort.Tensor("float32", out, [1, 3, H, W]) }))[rec.outputNames[0]];
  const [, T, C] = res.dims, a = res.data, chars = []; let last = 0, sum = 0;
  for (let i = 0; i < T; i++) {
    let g = 0, p = -1; for (let j = 0, o = i * C; j < C; j++) if (a[o + j] > p) { p = a[o + j]; g = j; }
    if (g && g !== last) { chars.push([dict[g] ?? "", (i + .5) / T]); sum += p; }
    last = g;
  }
  return { chars, conf: chars.length ? sum / chars.length : 0 };
}
async function ocr(img) {
  const boxes = await find(img); if (!boxes.length) return [];
  // The page's own direction: the angle of the longest lines, in doubled angles so that -90 and 90 agree.
  let X = 0, Y = 0; for (const b of boxes) { X += Math.cos(2 * b.t) * b.l * (b.l / b.s); Y += Math.sin(2 * b.t) * b.l * (b.l / b.s); }
  const page = Math.atan2(Y, X) / 2;
  for (const b of boxes) {
    let d = Math.atan(Math.tan(b.t - page));
    if (Math.abs(d) > Math.PI / 4) { [b.l, b.s] = [b.s, b.l]; b.t += Math.PI / 2; d = Math.atan(Math.tan(b.t - page)); } // a short word, taller than wide
    b.t = page + d;
  }
  // Upside down? Try the longest lines both ways.
  let up = 0, down = 0;
  for (const b of [...boxes].sort((a, b) => b.l / b.s - a.l / a.s).slice(0, 3)) { up += (b.r = await read(img, b, false)).conf; down += (b.f = await read(img, b, true)).conf; }
  const flip = down > up + .05, dir = page + (flip ? Math.PI : 0), c = Math.cos(dir), s = Math.sin(dir), lines = [];
  for (const b of boxes) {
    const { chars, conf } = (flip ? b.f : b.r) || await read(img, b, flip), text = chars.map(x => x[0]).join("");
    if (!text.trim() || conf < .5) continue;
    const t = b.t + (flip ? Math.PI : 0), ct = Math.cos(t), st = Math.sin(t), words = [];
    const box = (f0, f1) => { const p = []; for (const f of [f0, f1]) for (const g of [-.5, .5]) p.push([b.cx + (f - .5) * b.l * ct - g * b.s * st, b.cy + (f - .5) * b.l * st + g * b.s * ct]);
      return { x0: Math.min(...p.map(q => q[0])), y0: Math.min(...p.map(q => q[1])), x1: Math.max(...p.map(q => q[0])), y1: Math.max(...p.map(q => q[1])) }; };
    let cur = null;
    for (const [ch, at] of chars) { if (/\s/.test(ch)) { cur = null; continue; } if (!cur) words.push(cur = { text: "", a: at, z: at }); cur.text += ch; cur.z = at; }
    for (const w of words) { const pad = .5 / T0(chars); w.bbox = box(Math.max(0, w.a - pad), Math.min(1, w.z + pad)); w.confidence = conf * 100; delete w.a; delete w.z; }
    lines.push({ words, bbox: box(0, 1), u: b.cx * c + b.cy * s - b.l / 2, u1: b.cx * c + b.cy * s + b.l / 2, v: b.cy * c - b.cx * s, h: b.s });
  }
  // Reading order: rows from top to bottom, each from left to right.
  lines.sort((a, b) => a.v - b.v);
  const rows = [];
  for (const l of lines) { const r = rows[rows.length - 1]; if (r && l.v - r.v < Math.min(l.h, r.h) * .5) r.list.push(l); else rows.push({ v: l.v, h: l.h, list: [l] }); }
  const paragraphs = []; let prev = null;
  for (const r of rows) {
    r.list.sort((a, b) => a.u - b.u);
    const h = Math.max(...r.list.map(l => l.h));
    if (!prev || r.v - prev.v > 1.25 * (h + prev.h) / 2 * 1.35 || h / prev.h > 1.45 || prev.h / h > 1.45) paragraphs.push({ lines: [] });
    // One visual row is one line, so "Forfallsdato:   15.02.2027" stays together. x0 and x1 follow the text direction.
    paragraphs[paragraphs.length - 1].lines.push({ words: r.list.flatMap(l => l.words), bbox: { x0: r.list[0].u, x1: Math.max(...r.list.map(l => l.u1)) } });
    prev = { v: r.v, h };
  }
  return paragraphs;
}
const T0 = chars => Math.max(4, chars.length);
onmessage = async ({ data }) => {
  try { await ready; postMessage({ id: data.id, paragraphs: await ocr(data) }); }
  catch (e) { postMessage({ id: data.id, error: String(e?.message || e) }); }
};
