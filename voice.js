// Runs the Vekol voice (RevgeAI/vekol-tts-ckb-edge, CC BY-NC 4.0) on the phone itself.
// The text to be read never leaves the phone. Port of vekol_edge/runtime.py.
importScripts("config.js", "g2p.js");
importScripts(self.ORT + "ort.wasm.min.js"); // needs the address from config.js
ort.env.wasm.numThreads = 1; // GitHub Pages does not allow shared memory
ort.env.wasm.wasmPaths = self.ORT;

async function get(name, onBytes) {
  const url = self.VOICE + name;
  const box = await caches.open("vekol-v4").catch(() => null), hit = await box?.match(url);
  if (hit) return hit.arrayBuffer();
  const res = await fetch(url);
  if (!res.ok) throw new Error(name + " " + res.status);
  const reader = res.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); n += value.length; onBytes?.(n, +res.headers.get("Content-Length") || 0); }
  const blob = new Blob(parts);
  await box?.put(url, new Response(blob)).catch(() => {}); // a full disk only means it downloads again
  return blob.arrayBuffer();
}
function npy(buf) { // float32, C order
  const v = new DataView(buf), long = v.getUint8(6) > 1, len = long ? v.getUint32(8, true) : v.getUint16(8, true), at = (long ? 12 : 10) + len;
  const head = new TextDecoder().decode(new Uint8Array(buf, long ? 12 : 10, len));
  if (!head.includes("<f4") || head.includes("'fortran_order': True")) throw new Error("npy");
  return { data: new Float32Array(buf.slice(at)), dim: +head.match(/(\d+),?\s*\)/)[1] };
}
let vocab, soft, style, session;
const ready = (async () => {
  const [cfg, voice, model] = await Promise.all([get("vekol-edge-v4.json"), get("vekol-edge-v4-voice.npy"),
    get("vekol-edge-v4.onnx", (n, all) => postMessage({ type: "progress", part: Math.min(.99, n / (all || 9e7)) }))]);
  const c = JSON.parse(new TextDecoder().decode(cfg));
  vocab = c.vocab; soft = !!c.head_frames; style = npy(voice);
  session = await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ["wasm"], enableCpuMemArena: false, enableMemPattern: false });
  postMessage({ type: "ready" });
})();
ready.catch(e => postMessage({ type: "failed", message: String(e?.message || e) }));

function chunks(ipa, max = 220) {
  const out = [];
  for (const s of ipa.split(/(?<=[.?!…])\s+/)) {
    if (s.length <= max) { out.push(s); continue; }
    let buf = "";
    for (const c of s.split(/(?<=[,;:])\s+/)) { if (buf && buf.length + c.length > max) { out.push(buf.trim()); buf = ""; } buf += " " + c; }
    if (buf.trim()) out.push(buf.trim());
  }
  // The model takes 508 symbols; a sentence without commas is split at spaces instead of being cut off.
  return out.flatMap(s => s.length <= 480 ? [s] : s.match(/.{1,480}(?:\s|$)/gu) || [s]);
}
async function speak(text) {
  const SR = 24000, all = [];
  for (const chunk of chunks(g2p(text))) {
    const ids = [...chunk].filter(c => c in vocab).map(c => vocab[c]).slice(0, 508);
    if (!ids.length) continue;
    const rows = style.data.length / style.dim, row = Math.min(ids.length - 1, rows - 1), seq = [0, ...ids, 0];
    const out = await session.run({
      input_ids: new ort.Tensor("int64", BigInt64Array.from(seq, BigInt), [1, seq.length]),
      style: new ort.Tensor("float32", style.data.slice(row * style.dim, (row + 1) * style.dim), [1, style.dim]),
      speed: new ort.Tensor("float32", Float32Array.of(1), [1]) });
    const wav = Float32Array.from(out[session.outputNames[0]].data), n = wav.length;
    if (soft) {
      const a = Math.min(960, n), b = Math.min(4800, n);
      for (let i = 0; i < a; i++) wav[i] *= (i / (a - 1 || 1)) ** 2;
      for (let i = 0; i < b; i++) wav[n - b + i] *= 1 - i / (b - 1 || 1);
    }
    if (all.length) all.push(new Float32Array(SR * .12));
    all.push(wav);
  }
  const len = all.reduce((s, x) => s + x.length, 0), dv = new DataView(new ArrayBuffer(44 + len * 2));
  const str = (o, s) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); dv.setUint32(4, 36 + len * 2, true); str(8, "WAVEfmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, SR, true); dv.setUint32(28, SR * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); str(36, "data"); dv.setUint32(40, len * 2, true);
  let o = 44; for (const x of all) for (const v of x) { dv.setInt16(o, Math.max(-1, Math.min(1, v)) * 32767, true); o += 2; }
  return dv.buffer;
}
let line = Promise.resolve();
onmessage = ({ data: { id, text } }) => { line = line.then(async () => {
  try { await ready; const wav = await speak(text); postMessage({ type: "wav", id, wav }, [wav]); }
  catch (e) { postMessage({ type: "wav", id, error: String(e?.message || e) }); }
}); };
