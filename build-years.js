// בונה את years.json: שנת יציאה לכל שיר ב-songs.json, לפי נתוני iTunes (בקשה אחת לכל 150 שירים).
// רץ ב-GitHub Actions (ראה .github/workflows/years.yml) או במחשב: node build-years.js
// קורא את songs.json ואת רשימת הזמרים מ-index.html. שנים שכבר ידועות נשמרות, ורק שירים חדשים נשאלים.
// משתני סביבה אופציונליים: GAP_MS, RETRY_MS, ITUNES_BASE.
const fs = require("fs"), vm = require("vm");
const BASE = process.env.ITUNES_BASE || "https://itunes.apple.com";
const GAP = +process.env.GAP_MS || 3200, RETRY = +process.env.RETRY_MS || 30000;
const sl = ms => new Promise(r => setTimeout(r, ms));

const src = fs.readFileSync("index.html", "utf8");
const m = src.match(/const AR=(\[[\s\S]*?\]);\s*\nconst GEN=/);
const AR = m ? vm.runInNewContext("(" + m[1] + ")") : [];
const engKeys = new Set(AR.filter(a => a[3] && a[3].includes("eng")).map(a => a[1]));

let songs;
try { songs = JSON.parse(fs.readFileSync("songs.json", "utf8")); } catch (e) { console.error("לא הצלחתי לקרוא את songs.json:", e.message); process.exit(1); }
const root = songs && songs.a && typeof songs.a === "object" && !Array.isArray(songs.a) ? songs.a : songs;

const ids = new Map(); // מזהה שיר -> האם הזמר באנגלית
for (const k of Object.keys(root)) {
  const L = root[k];
  if (!Array.isArray(L)) continue;
  for (const x of L) {
    const id = Array.isArray(x) ? x[0] : x && x.id;
    if (id && !ids.has(id)) ids.set(id, engKeys.has(k));
  }
}
console.log("שירים ב-songs.json:", ids.size);

let prev = {};
try { prev = JSON.parse(fs.readFileSync("years.json", "utf8")).y || {}; } catch (e) {}
const years = { ...prev };

let last = 0;
async function get(url) {
  for (let k = 0; k < 5; k++) {
    const wait = Math.max(0, last + GAP - Date.now());
    if (wait) await sl(wait);
    last = Date.now();
    try {
      const r = await fetch(url);
      if (r.ok) return await r.json();
      console.log("  HTTP", r.status, "- ניסיון חוזר", k + 1);
      await sl(r.status === 403 || r.status === 429 ? RETRY : RETRY / 6);
    } catch (e) {
      console.log("  שגיאת רשת:", e.message);
      await sl(RETRY / 6);
    }
  }
  return null;
}

async function pass(list, country) {
  let got = 0;
  for (let i = 0; i < list.length; i += 150) {
    const chunk = list.slice(i, i + 150);
    const j = await get(`${BASE}/lookup?id=${chunk.join(",")}&country=${country}`);
    if (!j) continue;
    for (const x of j.results || []) {
      if (x.trackId && x.releaseDate) {
        const y = +String(x.releaseDate).slice(0, 4);
        if (y > 1900) { years[x.trackId] = y; got++; }
      }
    }
    console.log(`  ${country}: ${Math.min(i + 150, list.length)}/${list.length}`);
  }
  return got;
}

(async () => {
  const todo = [...ids.keys()].filter(id => !years[id]);
  console.log("צריך למלא שנה ל-", todo.length, "שירים");
  const il = todo.filter(id => !ids.get(id)), us = todo.filter(id => ids.get(id));
  await pass(il, "IL");
  await pass(us, "US");
  // שירים שלא נמצאו בחנות הראשונה: ניסיון שני בחנות השנייה
  const miss = todo.filter(id => !years[id]);
  if (miss.length) {
    console.log("ניסיון שני ל-", miss.length, "שירים");
    await pass(miss.filter(id => !ids.get(id)), "US");
    await pass(miss.filter(id => ids.get(id)), "IL");
  }
  const known = [...ids.keys()].filter(id => years[id]).length;
  const out = {};
  for (const id of ids.keys()) if (years[id]) out[id] = years[id];   // רק שירים שקיימים כרגע ב-songs.json
  fs.writeFileSync("years.json", JSON.stringify({ v: 1, t: Date.now(), y: out }));
  console.log(`סיום: שנה ידועה ל-${known} מתוך ${ids.size} שירים`);
  if (!known) process.exit(1);
})();
