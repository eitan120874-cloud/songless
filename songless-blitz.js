/* Songless – מצב "מרוץ הלהיטים" ⚡
 * בוחרים ז'אנר (כללי / מזרחית / ים תיכוני / אנגלית / ישראלי כללי) וזמן (30/60/90/120 שניות),
 * ומזהים כמה שיותר שירים לפני שהשעון נגמר. כל שיר עובד כרגיל: קטע של 0.5 שניות,
 * דילוג או ניחוש שגוי פותחים קטע ארוך יותר (1.5/3/8/15), ניקוד 100/75/50/30/15.
 * השעון נעצר בזמן טעינת שיר ובזמן הצגת התשובה, כדי שהרשת לא תגנוב זמן.
 * שיאים נשמרים ב-U.blitz (לפי ז'אנר+זמן) דרך saveUser הקיים, ולא נספרים בטבלת המובילים.
 * בהמשך אפשר להוסיף כאן גם מרוץ לפי זמר.
 */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const app = $("vApp");
  if (!app || typeof AR === "undefined" || typeof show !== "function") return;

  const NAME = "מרוץ הלהיטים";
  const CATS = [["all", "🌍 כללי", "כל הז'אנרים"], ...GEN.map(g => [g[0], { miz: "🎤", med: "🌊", eng: "🇬🇧", heb: "🇮🇱" }[g[0]] + " " + g[1], ""])];
  const TIMES = [30, 60, 90, 120];
  const ex = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const user = () => (typeof U !== "undefined" && U) || null;
  const catName = c => (CATS.find(x => x[0] === c) || CATS[0])[1].replace(/^\S+\s/, "");
  const raceKey = (c, sg, s) => (sg ? "singer_" + sg[1].replace(/[.$#\[\]\/\s]/g, "_") : c) + "_" + s;
  const raceLabel = (c, sg) => sg ? "🎤 " + sg[0] : catName(c);

  let cat = "all", secs = 60, singer = null;   // singer = זמר נבחר (איבר מ-AR) או null למרוץ לפי ז'אנר
  let B = null;            // מצב המרוץ הפעיל
  let tick = 0, autoT = 0;

  // ===== עיצוב =====
  const css = document.createElement("style");
  css.textContent = `
.bz-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:14px}
.bz-it{padding:16px 8px;background:var(--cd);color:var(--tx);border:2px solid var(--bd);border-radius:16px;cursor:pointer;font-size:16px;font-weight:600;transition:transform .15s,border-color .15s}
.bz-it small{display:block;font-size:12px;color:var(--mu);font-weight:400;margin-top:2px}
.bz-it:hover{transform:translateY(-2px)}
.bz-it.on{border-color:transparent;background:var(--grad);color:#fff}
.bz-it.on small{color:rgba(255,255,255,.85)}
.bz-times{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px}
.bz-t{padding:14px 4px;background:var(--cd);color:var(--tx);border:2px solid var(--bd);border-radius:14px;cursor:pointer;font-size:16px;font-weight:700}
.bz-t small{display:block;font-size:11px;color:var(--mu);font-weight:400}
.bz-t.on{border-color:transparent;background:var(--grad);color:#fff}
.bz-t.on small{color:rgba(255,255,255,.85)}
#bzClock{margin-bottom:10px}
#bzClock .bz-bar{height:14px;border-radius:99px;background:var(--bd);overflow:hidden}
#bzClock .bz-fill{height:100%;border-radius:99px;background:var(--grad);transition:width .1s linear}
#bzClock.low .bz-fill{background:var(--bad)}
#bzClock .bz-num{text-align:center;font-size:26px;font-weight:800;margin-bottom:4px}
#bzClock.low .bz-num{color:var(--bad);animation:bzpulse .5s infinite alternate}
@keyframes bzpulse{from{transform:scale(1)}to{transform:scale(1.12)}}
`;
  document.head.appendChild(css);

  // ===== מסך בחירה + מסך סיכום =====
  const menu = document.createElement("section");
  menu.id = "sBlitz"; menu.hidden = true;
  menu.innerHTML = `<button class="b" id="bzBack" style="width:100%;margin-bottom:10px">↩ תפריט</button>
<div class="card" style="text-align:center">
<div style="font-size:44px">⚡</div>
<div style="font-size:24px;font-weight:800">${NAME}</div>
<p class="sm" style="font-size:14px;margin:6px 0 0">כמה שירים תזהה לפני שהשעון נגמר?<br>כל שיר מתחיל בחצי שנייה, דילוג פותח קטע ארוך יותר.</p>
</div>
<p class="sm" style="margin:0 0 6px;text-align:start;font-weight:700;color:var(--tx)">1. בחר ז'אנר</p>
<div class="bz-grid" id="bzCats"></div>
<p class="sm" style="margin:0 0 6px;text-align:start;font-weight:700;color:var(--tx)">או מרוץ על זמר מסוים 🎤</p>
<select id="bzSinger"></select>
<p class="sm" style="margin:0 0 6px;text-align:start;font-weight:700;color:var(--tx)">2. בחר זמן</p>
<div class="bz-times" id="bzTimes"></div>
<button class="b p big" id="bzGo" style="text-align:center">⚡ התחל מרוץ</button>
<p class="sm" id="bzBest"></p>`;
  const sum = document.createElement("section");
  sum.id = "sBlitzSum"; sum.hidden = true;
  app.append(menu, sum);
  SCR.push("sBlitz", "sBlitzSum");

  // שעון במסך המשחק
  const clock = document.createElement("div");
  clock.id = "bzClock"; clock.hidden = true;
  clock.innerHTML = `<div class="bz-num" id="bzNum"></div><div class="bz-bar"><div class="bz-fill" id="bzFill"></div></div>`;
  const gameCard = document.querySelector("#sGame .card");
  gameCard.parentNode.insertBefore(clock, gameCard);

  // כפתור במסך הבית
  const btn = document.createElement("button");
  btn.className = "b big"; btn.id = "bBlitz"; btn.textContent = "⚡ " + NAME;
  btn.onclick = () => { renderMenu(); show("sBlitz"); };
  const after = $("bFree"); if (after) after.after(btn); else $("sHome").appendChild(btn);

  $("bzBack").onclick = () => { renderHome(); show("sHome"); };
  $("bzGo").onclick = start;
  $("bzSinger").innerHTML = '<option value="">🎲 לפי הז\'אנר שלמעלה</option>' +
    [...AR].sort((x, y) => x[0].localeCompare(y[0], "he"))
      .map(a => `<option value="${AR.indexOf(a)}">🎤 ${ex(a[0])}</option>`).join("");
  $("bzSinger").onchange = e => { singer = e.target.value === "" ? null : AR[+e.target.value]; renderMenu(); };

  const bestOf = (c, sg, s) => { const u = user(); return (u && u.blitz && u.blitz[raceKey(c, sg, s)]) || null; };

  function renderMenu() {
    $("bzCats").innerHTML = CATS.map(c =>
      `<button class="bz-it ${cat === c[0] ? "on" : ""}" data-c="${c[0]}">${c[1]}${c[2] ? `<small>${c[2]}</small>` : ""}</button>`).join("");
    [...$("bzCats").children].forEach(b => b.onclick = () => { cat = b.dataset.c; singer = null; renderMenu(); });
    $("bzCats").style.opacity = singer ? ".45" : "1";
    $("bzSinger").value = singer ? String(AR.indexOf(singer)) : "";
    $("bzTimes").innerHTML = TIMES.map(s =>
      `<button class="bz-t ${secs === s ? "on" : ""}" data-s="${s}">${s}<small>שניות</small></button>`).join("");
    [...$("bzTimes").children].forEach(b => b.onclick = () => { secs = +b.dataset.s; renderMenu(); });
    const best = bestOf(cat, singer, secs), lbl = raceLabel(cat, singer);
    $("bzBest").textContent = best
      ? `🏆 השיא שלך ב${lbl} · ${secs} שניות: ${best.c} שירים · ${best.pts} נקודות`
      : `עוד אין שיא ב${lbl} · ${secs} שניות. קדימה, תקבע אחד!`;
  }

  // ===== מנוע המרוץ =====
  const artists = () => B && B.singer ? [B.singer] : cat === "all" ? AR : AR.filter(a => a[3].includes(cat));

  function buildPool() {
    pool = [];
    for (const a of artists()) {
      const L = BUILT[a[1]] || (cache[a[1]] && cache[a[1]].s);
      if (L) for (const s of L) pool.push(s.n + " - " + s.a);
    }
    $("pool").textContent = pool.length ? `מאגר: ${pool.length} שירים` : "";
  }

  function start() {
    B = { cat, singer, secs, left: secs * 1000, last: 0, playing: false, done: 0, ok: 0, pts: 0, streak: 0, bestStreak: 0, seen: new Set(), ended: false };
    mode = "blitz"; inLevel = false;
    $("genFW").hidden = true;
    clock.hidden = false;
    buildPool();
    show("sGame");
    drawClock();
    clearInterval(tick);
    tick = setInterval(onTick, 100);
    round();
  }

  function onTick() {
    if (!B || B.ended) return;
    const now = Date.now();
    if (B.playing && B.last) B.left -= now - B.last;
    B.last = now;
    if (B.left <= 0) { B.left = 0; drawClock(); expire(); return; }
    drawClock();
  }

  function drawClock() {
    if (!B) return;
    const s = Math.ceil(B.left / 1000);
    $("bzNum").textContent = "⏱ " + s;
    $("bzFill").style.width = Math.max(0, B.left / (B.secs * 1000) * 100) + "%";
    clock.classList.toggle("low", B.left <= 10000);
  }

  async function round() {
    if (!B || B.ended) return;
    B.playing = false;
    stop(); over = false; stage = 0; gu = []; cur = null; const id = ++lid;
    $("result").innerHTML = ""; $("inp").hidden = false; $("again").hidden = true;
    $("q").value = ""; $("sug").style.display = "none"; $("play").disabled = true;
    $("len").textContent = "טוען שיר..."; setGH(); bars(); render();
    for (let t = 0; t < 14; t++) {
      try {
        const l = (await songsOf(wp(artists()))).filter(x => !B.seen.has(x.id) && x.r < (B.singer ? 40 : 15));
        if (id !== lid || !B || B.ended) return;
        if (!l.length) continue;
        const x = l[Math.floor(Math.random() * l.length)];
        B.seen.add(x.id); cur = x;
        await new Promise((res, rej) => { A.oncanplaythrough = res; A.onerror = rej; A.src = x.u; A.load(); setTimeout(res, 6000); });
        if (id !== lid || !B || B.ended) return;
        $("play").disabled = false; bars();
        B.playing = true; B.last = Date.now();
        play();               // במרוץ השיר מתחיל לבד, בלי לחכות ללחיצה
        return;
      } catch (e) { cur = null; }
    }
    $("len").textContent = "לא הצלחתי לטעון שיר. בדוק חיבור ונסה שוב.";
  }

  function expire() {
    if (!B || B.ended) return;
    const lastSong = cur && !over ? cur : null;
    summary(lastSong);
  }

  function leave() {
    clearInterval(tick); clearTimeout(autoT);
    clock.hidden = true;
    B = null; mode = "free"; lid++; stop();
    rebuildPool();
  }

  function summary(lastSong) {
    const b = B; if (!b) return;
    b.ended = true; b.playing = false;
    clearInterval(tick); clearTimeout(autoT);
    stop();
    let record = false;
    const u = user(), k = raceKey(b.cat, b.singer, b.secs);
    if (u && b.done) {
      u.blitz = u.blitz || {};
      const p = u.blitz[k];
      record = !p || b.ok > p.c || (b.ok === p.c && b.pts > p.pts);
      if (record) u.blitz[k] = { c: b.ok, pts: b.pts };
      try { saveUser(); } catch (e) {}
    }
    const acc = b.done ? Math.round(b.ok / b.done * 100) : 0;
    const title = b.ok >= 10 ? "🏆 אלוף המרוץ!" : b.ok >= 6 ? "🎉 מרוץ מעולה!" : b.ok >= 3 ? "💪 לא רע!" : "😔 המרוץ נגמר";
    leave();
    sum.innerHTML = `<div class="card" style="text-align:center">
<div style="font-size:44px">⚡</div>
<div class="res">${title}</div>
<div style="font-size:40px;font-weight:800">${b.ok} <span style="font-size:18px;color:var(--mu)">שירים</span></div>
<p class="sm" style="font-size:15px">${raceLabel(b.cat, b.singer)} · ${b.secs} שניות · ${b.pts} נקודות<br>
ניסית ${b.done} שירים · דיוק ${acc}% · רצף הכי טוב: ${b.bestStreak} 🔥${record && b.done ? "<br>🏅 שיא חדש!" : ""}</p>
${lastSong ? `<p class="sm" style="font-size:14px">השיר האחרון היה: <b style="color:var(--tx)">${ex(lastSong.n)}</b> · ${ex(lastSong.a)}</p>` : ""}
</div>
<div class="row"><button class="b p" id="bzAgain">⚡ מרוץ נוסף</button></div>
<div class="row" style="margin-top:8px"><button class="b" id="bzChange">שנה ז'אנר / זמן</button><button class="b" id="bzMenu">לתפריט</button></div>`;
    $("bzAgain").onclick = () => { cat = b.cat; singer = b.singer; secs = b.secs; start(); };
    $("bzChange").onclick = () => { renderMenu(); show("sBlitz"); };
    $("bzMenu").onclick = () => { renderHome(); show("sHome"); };
    show("sBlitzSum");
  }

  // ===== חיבור למנוע הקיים =====
  const oFinish = window.finish;
  window.finish = function (win) {
    const r = oFinish.apply(this, arguments);
    if (B && !B.ended) {
      B.playing = false;
      B.done++;
      if (win) { B.ok++; B.pts += PT[stage]; B.streak++; B.bestStreak = Math.max(B.bestStreak, B.streak); }
      else B.streak = 0;
      $("next").textContent = B.left > 0 ? "שיר הבא ▶" : "לסיכום ▶";
      setGH(); drawClock();
      clearTimeout(autoT);
      autoT = setTimeout(() => { if (B && !B.ended) B.left > 0 ? round() : summary(null); }, 1100);
    }
    return r;
  };

  const oSet = window.setGH;
  window.setGH = function () {
    if (B) { $("gh").textContent = `⚡ ${raceLabel(B.cat, B.singer)} · ${B.ok}/${B.done} שירים · ${B.pts} נק׳${B.streak >= 2 ? " · 🔥" + B.streak : ""}`; return; }
    return oSet.apply(this, arguments);
  };

  const oRB = window.rebuildPool;
  window.rebuildPool = function () {
    if (B) { buildPool(); return; }
    return oRB.apply(this, arguments);
  };

  const nb = $("next"), onNext = nb.onclick;
  nb.onclick = function (e) {
    if (B) { clearTimeout(autoT); if (!B.ended) B.left > 0 ? round() : summary(null); return; }
    return onNext.call(this, e);
  };

  const bad = $("bad"), onBad = bad.onclick;
  bad.onclick = function (e) {
    if (B) { if (!over && !B.ended) round(); return; }
    return onBad.call(this, e);
  };

  const bk = document.querySelector("#sGame .back"), onBk = bk.onclick;
  bk.onclick = function (e) {
    if (B) {
      if (B.done > 0 && !confirm("לצאת מהמרוץ? התוצאה לא תישמר.")) return;
      leave(); renderMenu(); show("sBlitz"); return;
    }
    return onBk.call(this, e);
  };
})();
