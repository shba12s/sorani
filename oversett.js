// Experiment: Norwegian -> Sorani on the phone itself, with NLLB-200 600M (Meta, CC BY-NC 4.0). No server, no key.
import { pipeline, env } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";
env.allowLocalModels = false;
let translator;
onmessage = async ({ data }) => {
  try {
    if (data.load) {
      const files = {};
      translator = await pipeline("translation", "Xenova/nllb-200-distilled-600M", { device: "wasm", dtype: "q8",
        progress_callback: p => { if (p.status !== "progress" || !p.total) return; files[p.file] = p.loaded; postMessage({ type: "progress", mb: Object.values(files).reduce((a, b) => a + b, 0) / 1e6 }); } });
      postMessage({ type: "ready" });
    } else {
      const t = performance.now(), out = await translator(data.text, { src_lang: "nob_Latn", tgt_lang: "ckb_Arab", max_new_tokens: 200 });
      postMessage({ type: "text", text: out[0].translation_text, s: (performance.now() - t) / 1000 });
    }
  } catch (e) { postMessage({ type: "error", message: String(e?.message || e) }); }
};
