// Turns OCR output into sentences, and turns every number into Sorani words BEFORE translation.
// Only a marker such as [1] is sent to the translator, so numbers never leave the phone.
// check() puts the words back and adds any that the translation lost.
(function (root) {
  const ONES = ["سفر","یەک","دوو","سێ","چوار","پێنج","شەش","حەوت","هەشت","نۆ","دە","یازدە","دوازدە","سێزدە","چواردە","پازدە","شازدە","حەڤدە","هەژدە","نۆزدە"];
  const TENS = ["","","بیست","سی","چل","پەنجا","شەست","حەفتا","هەشتا","نەوەد"];
  function num(n) {
    n = Number(n);
    if (n < 20) return ONES[n];
    if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? " و " + ONES[n % 10] : "");
    if (n < 1000) return (n >= 200 ? ONES[Math.floor(n / 100)] + " " : "") + "سەد" + (n % 100 ? " و " + num(n % 100) : "");
    if (n < 1e6) return (n >= 2000 ? num(Math.floor(n / 1000)) + " " : "") + "هەزار" + (n % 1000 ? " و " + num(n % 1000) : "");
    return num(Math.floor(n / 1e6)) + " ملیۆن" + (n % 1e6 ? " و " + num(n % 1e6) : "");
  }
  // Digit by digit, with a short pause after every second digit.
  const digits = s => { const d = [...s.replace(/\D/g, "")].map(c => ONES[+c]), out = []; for (let i = 0; i < d.length; i += 2) out.push(d.slice(i, i + 2).join(" ")); return out.join("، "); };
  const clean = s => s.replace(/[\s.\u00A0]/g, "");
  function whole(s) { const c = clean(s); return c.length > 9 || (c.length > 1 && c[0] === "0") ? digits(c) : num(c); }
  function amount(s) { // "1 250,50" or "2.5"
    const m = s.match(/^(.*\d)[,.](\d{1,2})$/);
    if (!m) return whole(s);
    return whole(m[1]) + " پۆینت " + (m[2][0] === "0" ? digits(m[2]) : num(m[2]));
  }
  const MONTH = { januar:1, jan:1, februar:2, feb:2, mars:3, mar:3, april:4, apr:4, mai:5, juni:6, jun:6, juli:7, jul:7, august:8, aug:8, september:9, sept:9, sep:9, oktober:10, okt:10, november:11, nov:11, desember:12, des:12 };
  function date(d, m, y) {
    d = +d; m = +m;
    if (d < 1 || d > 31 || m < 1 || m > 12) return null;
    if (y && String(y).length === 2) y = "20" + y;
    return num(d) + "ی مانگی " + num(m) + (y ? "ی ساڵی " + num(y) : "");
  }
  function clock(h, m) { return +h > 24 || +(m || 0) > 59 ? null : num(h) + (+m ? " و " + num(m) + " خولەک" : ""); }
  const N = "\\d{1,3}(?:[ \\u00A0.]\\d{3})+(?!\\d)|\\d+", DEC = `(?:${N})(?:[,.]\\d{1,2}(?!\\d))?`;
  const UNIT = { mg:"میلیگرام", milligram:"میلیگرام", "µg":"مایکرۆگرام", "μg":"مایکرۆگرام", mikrogram:"مایکرۆگرام", mcg:"مایکرۆگرام", g:"گرام", gram:"گرام", kg:"کیلۆگرام", ml:"میلیلیتر", dl:"دێسیلیتر", l:"لیتر", liter:"لیتر", cm:"سانتیمەتر", mm:"میلیمەتر", km:"کیلۆمەتر", m:"مەتر" };
  const B = "(?<![\\d\\p{L}])", E = "(?![\\d\\p{L}])", rx = s => new RegExp(s, "giu");
  const HM = "(\\d{1,2})(?:[.:](\\d{2}))?", DASH = "\\s*(?:-|–|til)\\s*";
  const span = (a, b) => a && b ? a + " تا " + b : null;
  const kr = (a, ore) => a + " کرۆن" + (ore && +ore ? " و " + num(ore) + " ئۆرە" : "");
  const ORD = n => { const w = num(n); return w + (/[ێۆەیا]$/.test(w) ? "یەم" : "ەم"); };
  const RULES = [
    ["🌐", rx("[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+"), () => "ناونیشانی ئیمەیل"],
    ["🌐", rx("(?:https?://|www\\.)\\S+|\\b[\\w-]+(?:\\.[\\w-]+)*\\.(?:no|com|org|net)\\b(?!@)(?:/\\S*)?"), () => "ناونیشانی ئینتەرنێت"],
    ["📅", rx(`${B}(\\d{1,2})[./](\\d{1,2})[./](\\d{4}|\\d{2})${E}`), m => date(m[1], m[2], m[3])],
    ["📅", rx(`${B}(\\d{4})-(\\d{2})-(\\d{2})${E}`), m => date(m[3], m[2], m[1])],
    ["📅", rx(`${B}(\\d{1,2})\\.?\\s*(${Object.keys(MONTH).sort((a, b) => b.length - a.length).join("|")})\\b\\.?(?:\\s+(\\d{4})${E})?`), m => date(m[1], MONTH[m[2].toLowerCase()], m[3])],
    ["⏳", rx(`\\b(?:kl\\.?|klokken|klokka)\\s*${HM}${DASH}${HM}${E}`), m => { const s = span(clock(m[1], m[2]), clock(m[3], m[4])); return s && "کاتژمێر " + s; }],
    ["⏳", rx(`\\b(?:kl\\.?|klokken|klokka)\\s*${HM}${E}`), m => { const s = clock(m[1], m[2]); return s && "کاتژمێر " + s; }],
    ["⏳", rx(`${B}(\\d{1,2})[.:](\\d{2})${DASH}(\\d{1,2})[.:](\\d{2})${E}`), m => { const s = span(clock(m[1], m[2]), clock(m[3], m[4])); return s && "کاتژمێر " + s; }],
    ["⏳", rx(`${B}(\\d{1,2}):(\\d{2})${E}`), m => { const s = clock(m[1], m[2]); return s && "کاتژمێر " + s; }],
    ["", rx(`${B}\\d{4}[. ]\\d{2}[. ]\\d{5}${E}|${B}\\d{6} \\d{5}${E}`), m => digits(m[0])],
    ["📞", rx(`(?:\\+47\\s?|${B})(?:\\d{2} \\d{2} \\d{2} \\d{2}|\\d{3} \\d{2} \\d{3})${E}`), m => digits(m[0].replace(/^\+47/, ""))],
    ["💰", rx(`\\b(?:kr\\.?|nok)\\s*(${N})(?:[,.](\\d{2})(?!\\d)|,-)?`), m => kr(whole(m[1]), m[2])],
    ["💰", rx(`${B}(${N})(?:[,.](\\d{2})(?!\\d))?(?:,-)?\\s*(?:kr\\b\\.?|kroner\\b|nok\\b)`), m => kr(whole(m[1]), m[2])],
    ["💰", rx(`${B}(${N}),-`), m => kr(whole(m[1]))],
    ["", rx(`${B}(${DEC})\\s*(?:%|prosent\\b)`), m => "لەسەدا " + amount(m[1])],
    ["💊", rx(`${B}(${DEC})\\s*(${Object.keys(UNIT).sort((a, b) => b.length - a.length).join("|")})${E}`), m => amount(m[1]) + " " + UNIT[m[2].toLowerCase()]],
    ["📅", rx(`${B}(\\d{1,2})\\.(\\d{1,2})\\.(?!\\d)`), m => date(m[1], m[2])],
    ["", rx("(\\d+)?\\s*([½¼¾])"), m => (m[1] ? num(m[1]) + " و " : "") + { "½": "نیو", "¼": "چارەک", "¾": "سێ چارەک" }[m[2]]],
    ["", rx(`${B}(${DEC})\\s*[-–]\\s*(${DEC})${E}`), m => amount(m[1]) + " تا " + amount(m[2])],
    ["", new RegExp("(?<![\\d.,])(\\d{1,2})\\.(?=\\s+[a-zæøå])", "gu"), m => ORD(m[1])],
    ["", rx("\\d{5,}"), m => digits(m[0])],
    ["", rx(DEC), m => amount(m[0])],
  ];
  const TOPIC = [["💊", /medisin|tablett|resept|dose|dosering|kapsel|mikstur|paracet/i], ["🏥", /sykehus|lege|poliklinikk|tannlege|helsestasjon|pasient/i], ["⚠️", /viktig|advarsel|\bobs\b|frist|må ikke|fare/i],
    ["💰", /betal|faktura|beløp|regning|konto\b|gebyr/i], ["📞", /telefon|\btlf|ring oss/i], ["📍", /adresse|\w+(?:veien|gata|gate|vei)\b|oppmøte/i], ["✉️", /^(?:hei|kjære|hilsen|med vennlig)/i]];

  function prep(text) {
    const keep = []; let emoji = "";
    text = text.replace(/[\[\]]/g, " ");
    // Wordings that the translator gets wrong, replaced by ones with the same meaning that it gets right.
    text = text.replace(/\bfør timen\b/gi, "før avtalen").replace(/\bikke kan komme\b/gi, "ikke kan møte opp")
      .replace(/\binnen (?=\d{1,2}(?:\.?\s*(?:jan|feb|mar|apr|mai|jun|jul|aug|sep|okt|nov|des)|[./]\d))/gi, "senest ");
    // "hver 6. time" means every six hours; say it that way so a dose interval cannot be misheard.
    text = text.replace(/\bhver (\d{1,2})\.\s*(time|dag|uke|måned)\b/gi, (_, n, u) => `hver ${n} ${({ time: "timer", dag: "dager", uke: "uker", "måned": "måneder" })[u.toLowerCase()]}`);
    for (const [e, re, fn] of RULES)
      text = text.replace(re, (...a) => {
        const groups = a.slice(0, a.findIndex(x => typeof x === "number")), out = fn(groups);
        if (!out) return groups[0];
        keep.push(out); if (e && (!emoji || e === "💊")) emoji = e;
        return " \uE000" + String.fromCharCode(0xE100 + keep.length - 1) + "\uE001 ";
      });
    const topic = TOPIC.find(t => t[1].test(text));
    if (emoji === "💊" && !(topic && topic[0] === "💊") && !/میلیگرام|مایکرۆگرام|میلیلیتر/.test(keep.join())) emoji = "";
    // Number the markers in reading order, so that a dose and a count cannot trade places.
    const order = [];
    const plain = text.replace(/\uE000([\uE100-\uF8FF])\uE001/g, (_, c) => `[${order.push(keep[c.charCodeAt(0) - 0xE100])}]`).replace(/\s+/g, " ").replace(/\] (?=[.,;:!?)])/g, "]").trim();
    return { text: plain, keep: order, emoji: emoji || (topic ? topic[0] : "📄") };
  }

  const LATIN = [["sch","ش"],["skj","ش"],["sj","ش"],["sh","ش"],["ch","چ"],["th","ت"],["ck","ک"],["ph","ف"],["aa","ۆ"]];
  const LET = { a:"ا",b:"ب",c:"ک",d:"د",e:"ێ",f:"ف",g:"گ",h:"ه",i:"ی",j:"ی",k:"ک",l:"ل",m:"م",n:"ن",o:"ۆ",p:"پ",q:"ک",r:"ر",s:"س",t:"ت",u:"و",v:"ڤ",w:"ڤ",x:"کس",y:"ی",z:"ز","æ":"ێ","ø":"ۆ","å":"ۆ","é":"ێ" };
  const latin = w => { w = w.toLowerCase(); for (const [a, b] of LATIN) w = w.split(a).join(b); return [...w].map(c => LET[c] ?? (/[a-z\u00C0-\u024F]/.test(c) ? "" : c)).join(""); };
  // Final text for the voice. Any number the translation lost is added at the end, never dropped.
  const western = s => s.replace(/[٠-٩]/g, c => c.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, c => c.charCodeAt(0) - 0x6F0);
  function check(text, keep) {
    const used = new Set();
    let t = western(text.replace(/<[^>]*>/g, "").replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&"))
      .replace(/[\[［]\s*(\d+)\s*[\]］]/g, (_, n) => { const k = keep[n - 1]; if (!k) return " "; used.add(+n); return ` ${k} `; });
    const lost = keep.filter((_, i) => !used.has(i + 1));
    t = t.replace(/\d+/g, d => " " + (d.length > 4 ? digits(d) : whole(d)) + " ").replace(/[A-Za-z\u00C0-\u024F]+/g, latin).replace(/\s+/g, " ").replace(/ (?=[.،؛:؟!])/g, "").trim();
    return lost.length ? t.replace(/[.\s]+$/, "") + "، ژمارە: " + lost.join("، ") + "." : t;
  }

  // Groups OCR words into sentences with the area each one covers.
  const ABBR = /^(?:dr|nr|hr|fr|st|tlf|kl|ca|evt|mrk|vedr|ang|pst|adr|jf|prof|avd|inkl|ekskl|maks|min|pr|f\.eks|bl\.a|osv|o\.l|d\.d)\.$/i;
  function sentences(paragraphs, W, H) {
    const out = [];
    for (const p of paragraphs) {
      const lines = p.lines.map(l => ({ ...l, words: l.words.filter(w => w.text.trim()) })).filter(l => l.words.length);
      const right = Math.max(0, ...lines.map(l => l.bbox.x1)), left = Math.min(Infinity, ...lines.map(l => l.bbox.x0));
      const list = lines.length > 1 && lines.every(l => /^[\p{Lu}\d]/u.test(l.words[0].text)); // signs, labels and forms: every line stands alone
      let cur = [];
      const flush = () => {
        const ws = cur; cur = [];
        const text = ws.map(w => w.text).join(" ").replace(/([a-zæøå])[-­] (?=[a-zæøå])/g, "$1").replace(/ä/g, "å").replace(/ö/g, "ø").replace(/Ö/g, "Ø");
        if (!/[\p{L}\d]/u.test(text)) return;
        const conf = ws.reduce((s, w) => s + w.confidence, 0) / (ws.length || 1);
        if (conf < 60 || (conf < 80 && text.replace(/[^\p{L}\d]/gu, "").length < 4)) return;
        const b = f => ws.map(w => w.bbox[f]);
        out.push({ text, unsure: ws.some(w => w.confidence < (/\d/.test(w.text) ? 92 : 88)),
          b: [Math.min(...b("x0")) / W * 100, Math.min(...b("y0")) / H * 100, Math.max(...b("x1")) / W * 100, Math.max(...b("y1")) / H * 100] });
      };
      lines.forEach((l, i) => {
        l.words.forEach((w, j) => {
          cur.push(w);
          const next = l.words[j + 1] || lines[i + 1]?.words[0], cap = next && /^[\p{Lu}«"]/u.test(next.text);
          if (cap && /[.!?:]$/.test(w.text) && !ABBR.test(w.text) && !(/^\d+\.$/.test(w.text) && (cur.length === 1 || /^(?:jan|feb|mar|apr|mai|jun|jul|aug|sep|okt|nov|des)/i.test(next.text))) && !(w.text.endsWith(":") && l.words[j + 1])) flush();
          else if (cur.length >= 45 || (cur.length >= 28 && /[,;]$/.test(w.text))) flush(); // the translator takes 500 bytes
        });
        const next = lines[i + 1]?.words[0];
        if (next && /^[\p{Lu}\d]/u.test(next.text) && (list || l.bbox.x1 - left < (right - left) * .7)) flush();
      });
      flush();
    }
    return out;
  }
  Object.assign(root, { prep, check, sentences, soraniNumber: num });
})(globalThis);
