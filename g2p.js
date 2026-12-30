// Sorani text -> phonemes for the Vekol voice.
// JavaScript port of vekol_edge/g2p.py and ckb-g2p 3.0.0 (Razwan M. Haji, MIT). See LISENSER.md.
(function (root) {
  const MAP = { "وو":"uː","ئا":"ʔä","لا":"laː","ا":"ä","ە":"a","ۆ":"o̞","ێ":"ɛ","ی":"j","و":"w","ئ":"ʔ","ء":"ʔ","ؤ":"ʊʔ","ى":"aː","ي":"j",
    "ب":"b","پ":"p","ت":"t","د":"d","ج":"d̪͡ʒ̟","چ":"t̪͡ʃ̟","ح":"ħ","خ":"x","ر":"ɾ","ڕ":"r","ز":"z","ژ":"ʒ","س":"s","ش":"ʃ","ع":"ʕ","غ":"ɣ","ف":"f","ڤ":"v",
    "ق":"q","ک":"k","ك":"k","گ":"g","ل":"l","ڵ":"ɫ","م":"m","ن":"n","ه":"h","ھ":"h","ۊ":"ẅ","ث":"θ","ذ":"ð","ص":"sˤ","ض":"dˤ","ط":"tˤ","ظ":"ðˤ" };
  const SON = {};
  const level = (n, list) => list.split(" ").forEach(p => SON[p] = n);
  level(7, "ä a o̞ ɛ uː iː u ɪ aː ʊʔ ʔä ẅ"); level(6, "w j"); level(5, "l ɫ r ɾ"); level(4, "m n");
  level(3, "f v s z ʃ ʒ x ɣ h ħ ʕ θ ð sˤ ðˤ"); level(2, "t͡ʃ d͡ʒ t̪͡ʃ̟ d̪͡ʒ̟"); level(1, "p b t d k g q ʔ tˤ dˤ");
  const OUT = { "ä":"ɑ","aː":"ɑ","ʔä":"ʔɑ","laː":"lɑ","a":"æ","ɛ":"e","o̞":"o","uː":"uː","u":"ʊ","iː":"iː","ɪ":"ɪ","ʊʔ":"ʊʔ","ẅ":"y","w":"w","j":"j","l":"l","ɫ":"ʎ","r":"r","ɾ":"ɾ",
    "m":"m","n":"n","f":"f","v":"v","s":"s","z":"z","ʃ":"ʃ","ʒ":"ʒ","x":"x","ɣ":"ɣ","h":"h","ħ":"χ","ʕ":"ʁ","θ":"s","ð":"z","sˤ":"s","ðˤ":"z","t͡ʃ":"ʧ","t̪͡ʃ̟":"ʧ","d͡ʒ":"ʤ","d̪͡ʒ̟":"ʤ",
    "p":"p","b":"b","t":"t","d":"d","k":"k","g":"ɡ","q":"q","ʔ":"ʔ","tˤ":"t","dˤ":"d" };
  const EXC = { "کوکی":"k u k iː", "کویکی":"k ɪ w iː k iː", "کویز":"k ɪ w iː z", "کیندەر":"k iː n d a ɾ" };
  const PUNCT = { "،":",",",":",","؛":";",";":";",":":":",".":".","!":"!","؟":"?","?":"?","…":"…","—":",","–":"," };
  const WORD = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFEFF\u200C]+/g;
  const H_FINAL = new Set(["شاه","پادشاه","گوناه","ئاگاه","ڕاه","کوه","ماه","نوێژگاه"]);
  const son = p => SON[p] || 0, vowel = p => son(p) === 7;
  function heh(w) {
    w = w.replace(/ه\u200C/g, "ە").replace(/\u200C/g, "");
    return w.length > 1 && w.endsWith("ه") && !H_FINAL.has(w) ? w.slice(0, -1) + "ە" : w;
  }
  function tokenize(w) {
    const out = [];
    for (let i = 0; i < w.length;) {
      const two = w.slice(i, i + 2);
      if (two.length === 2 && MAP[two]) { out.push(MAP[two]); i += 2; } else { out.push(MAP[w[i]] || w[i]); i++; }
    }
    return out;
  }
  function candidates(tokens) {
    let all = [[]];
    for (const t of tokens) {
      const opts = t === "w" ? ["w", "u"] : t === "j" ? ["j", "iː"] : [t];
      all = all.flatMap(c => opts.map(o => [...c, o]));
      if (all.length > 4096) all.length = 4096;
    }
    return all;
  }
  function penalty(c) {
    const s = c.map(son), n = s.length, v = s.filter(x => x === 7).length;
    let p = (v ? 0 : 1000) - v * 10;
    for (let i = 0; i < n - 1; i++) if (s[i] === 7 && s[i + 1] === 7) p += 50;
    for (let i = 1; i < n - 1; i++) if (s[i] >= s[i - 1] && s[i] >= s[i + 1] && s[i] === 6) p += 20;
    if (n > 1) { if (s[n - 1] === 6) p += s[n - 2] === 7 ? -5 : 20; else if (s[n - 1] === 7) p -= 5; }
    return p;
  }
  function epenthesize(src) {
    const p = [...src];
    if (p.length >= 2 && !vowel(p[0]) && !vowel(p[1]) && son(p[1]) < 6) p.splice(1, 0, "ɪ");
    for (let i = 0; i < p.length - 2; i++)
      if (!vowel(p[i]) && !vowel(p[i + 1]) && !vowel(p[i + 2]) && son(p[i]) <= son(p[i + 1])) { p.splice(i + 1, 0, "ɪ"); i++; }
    if (p.length >= 2) {
      const a = p[p.length - 2], b = p[p.length - 1];
      if (!vowel(a) && !vowel(b) && (son(b) > son(a) || (son(b) === son(a) && son(b) < 5))) p.splice(p.length - 1, 0, "ɪ");
    }
    return p;
  }
  function word(w) {
    w = heh(w);
    if (!w) return "";
    let toks;
    if (Object.hasOwn(EXC, w)) toks = EXC[w].split(" ");
    else {
      if ("اەۆێ".includes(w[0])) w = "ئ" + w;
      let best = [], score = Infinity;
      for (const c of candidates(tokenize(w))) { const q = penalty(c); if (q < score) { score = q; best = c; } }
      toks = epenthesize(best);
    }
    return toks.map(t => OUT[t] || "").join("");
  }
  root.g2p = function (text) {
    text = text.normalize("NFC").replace(/[\u200D\u200B\u200E\u200F\uFEFF\u0640]/g, "");
    if (text.includes("ه") && !text.includes("ە")) text = text.replace(WORD, w => w[0] + w.slice(1).replace(/ه(?![اێۆ])/g, "ە"));
    text = text.replace(WORD, heh).replace(/(\S)\s+(و)(?=\s|$)/g, "$1$2");
    const parts = [];
    for (const chunk of text.split(/([.,!?;:،؛؟…—–]+)/)) {
      const c = chunk.trim();
      if (!c) continue;
      if (/^[.,!?;:،؛؟…—–]+$/.test(c)) {
        if (parts[parts.length - 1] === " ") parts.pop();
        parts.push(PUNCT[c[c.length - 1]] || ",", " ");
        continue;
      }
      for (const w of chunk.match(WORD) || []) { const ph = word(w); if (ph) parts.push(ph, " "); }
    }
    return parts.join("").trim().replace(/\s+/g, " ");
  };
})(globalThis);
