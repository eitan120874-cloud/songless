/* Songless – מצב "שירים לפי שנה"
 * בוחרים תקופה (1980-1990, 1990-2000, 2000-2010, 2010-2020, 2020-2026 או כולל הכל) ומנחשים רק שירים שיצאו בה.
 * 1980-1990 = השנים 1980 עד 1989, וכן הלאה. "כולל הכל" כולל גם שירים בלי שנה ידועה.
 * מקור השירים: songs.json (BUILT) או מה ש-iTunes החזיר. מקור השנים: years.json (נבנה אוטומטית ב-GitHub Actions),
 * ובנוסף שנים שנאספות מתשובות iTunes, ומילוי ברקע של שנים חסרות. התקדמות נשמרת במכשיר.
 * הקובץ נטען אחרי הסקריפט הראשי. אין שינוי בניקוד, בדרגות או ב-Firebase.
 */
(function(){try{
  if(typeof U==="undefined"||typeof AR==="undefined"||typeof show!=="function"||typeof newRound!=="function")return;
  const ERAS=[{k:"e80",t:"1980-1990",a:1980,b:1989},{k:"e90",t:"1990-2000",a:1990,b:1999},{k:"e00",t:"2000-2010",a:2000,b:2009},{k:"e10",t:"2010-2020",a:2010,b:2019},{k:"e20",t:"2020-2026",a:2020,b:2026},{k:"all",t:"כולל הכל",a:0,b:9999,all:true}];
  const sl=ms=>new Promise(r=>setTimeout(r,ms));
  let curE=null,eraDone=false,seenE=new Set(),poolEra=false,DONE={};
  const ENG=new Set(AR.filter(a=>isEng(a)).map(a=>a[0]));

  // ----- שנות יציאה -----
  const YF={},YEAR=jget("sl_yr",{}),YT=jget("sl_yt",{});
  let yDirty=false;
  const tkey=(t,a)=>norm(clean(String(t)))+"|"+norm(String(a||""));
  // השנה המוקדמת ביותר שנמצאה לשיר (כך אוסף מאוחר לא דוחף שיר ישן לתקופה מאוחרת)
  const yr=x=>{const v=[x.y,YF[x.id],YEAR[x.id],YT[tkey(x.n,x.a)]].filter(Boolean);return v.length?Math.min(...v):0};
  setInterval(()=>{if(yDirty){yDirty=false;jset("sl_yr",YEAR);jset("sl_yt",YT)}},4000);
  const _f=window.fetch.bind(window);
  window.fetch=async function(u,o){
    const r=await _f(u,o);
    try{
      if(/itunes\.apple\.com\/(search|lookup)/.test(String(u))){
        const j=await r.clone().json();
        (j.results||[]).forEach(x=>{
          if(x.trackId&&x.releaseDate){
            const y=+String(x.releaseDate).slice(0,4);
            if(y>1900){
              if(YEAR[x.trackId]!==y){YEAR[x.trackId]=y;yDirty=true}
              const k=tkey(x.trackName,x.artistName);
              if(!YT[k]||y<YT[k]){YT[k]=y;yDirty=true}
            }
          }
        });
      }
    }catch(e){}
    return r;
  };
  const ready=(async()=>{
    try{
      const r=await _f("years.json?h="+Math.floor(Date.now()/3600000));
      if(r.ok){const j=await r.json();Object.assign(YF,j.y||{});try{rebuildPool()}catch(e){}}
    }catch(e){}
  })();

  // ----- נתונים של תקופה -----
  const EK=()=>"sl_era_"+mkKey(U.name);
  const saveE=()=>jset(EK(),DONE);
  const songsFor=a=>{
    const B=(typeof BUILT!=="undefined"&&BUILT[a[1]])||null;
    return (B&&B.length&&B)||(cache[a[1]]&&cache[a[1]].s)||[];
  };
  const inEra=(x,e)=>e.all||(yr(x)>=e.a&&yr(x)<=e.b);
  const allSongs=()=>{const out=[];for(const a of AR){if(inSel(a))for(const x of songsFor(a))out.push(x)}return out};
  function stat(e){
    const L=allSongs().filter(x=>inEra(x,e)),d=new Set(DONE[e.k]||[]);
    return{L,t:L.length,n:L.filter(x=>d.has(x.id)).length};
  }

  // ----- מילוי שנים חסרות ברקע: בקשה אחת לכל 150 שירים -----
  let bf=false;const triedId=new Set();
  async function backfill(){
    if(bf)return;bf=true;
    try{
      await ready;
      while(!$("sEra").hidden||(mode==="era"&&!$("sGame").hidden)){
        const miss=allSongs().filter(x=>!yr(x)&&!triedId.has(x.id));
        if(!miss.length)break;
        const eng=ENG.has(miss[0].a),b=miss.filter(x=>ENG.has(x.a)===eng).slice(0,150);
        b.forEach(x=>triedId.add(x.id));
        try{await window.fetch(`https://itunes.apple.com/lookup?id=${b.map(x=>x.id).join(",")}&country=${eng?"US":"IL"}`)}catch(e){await sl(8000)}
        await sl(3200);
        if(!$("sEra").hidden)renderEra();
      }
    }finally{bf=false;if(!$("sEra").hidden)renderEra()}
  }

  // ----- מסך ועיצוב -----
  const css=document.createElement("style");
  css.textContent=".cbar{height:6px;background:var(--bd);border-radius:3px;margin-top:6px;overflow:hidden}.cbar i{display:block;height:100%;background:var(--ok);border-radius:3px;transition:width .4s}";
  document.head.appendChild(css);
  const btn=document.createElement("button");
  btn.className="b big";btn.id="bEra";btn.textContent="📅 שירים לפי שנה";
  const after=$("bSing")||$("bLv");
  if(after)after.after(btn);else $("sHome").appendChild(btn);
  const sec=document.createElement("section");
  sec.id="sEra";sec.hidden=true;
  sec.innerHTML='<button class="b" id="eraBack" style="width:100%;margin-bottom:10px">↩ תפריט</button><p class="sm" style="margin:0 0 6px">סגנונות:</p><div class="gen" id="genE"></div><p class="sm" style="margin:0 0 10px">בחר תקופה ונחש רק שירים שיצאו בה. שירים שניחשת נשמרים ולא יחזרו.</p><div id="eras"></div><p class="sm" id="eraStat" style="margin-top:8px"></p><p class="sm" style="font-size:11px">1980-1990 כוללת את השנים 1980 עד 1989, וכן הלאה. השנה לפי נתוני iTunes, ולפעמים היא שנת אוסף ולא השנה המקורית.</p>';
  $("vApp").appendChild(sec);
  SCR.push("sEra");
  const gback=$("sGame").querySelector(".back");

  function renderEra(){
    $("eras").innerHTML=ERAS.map((e,i)=>{
      const s=stat(e),pct=s.t?Math.round(100*s.n/s.t):0;
      return `<div class="lv" data-i="${i}"><div style="flex:1"><b>${e.t}</b><div class="cbar"><i style="width:${pct}%"></i></div></div><div class="sm" style="white-space:nowrap">${s.t?s.n+"/"+s.t+(s.n>=s.t?" ✅":""):"—"}</div></div>`;
    }).join("");
    [...$("eras").children].forEach(d=>d.onclick=()=>startEra(+d.dataset.i));
    const all=allSongs(),known=all.filter(yr).length;
    $("eraStat").textContent=all.length?`במאגר ${all.length} שירים, ולכ-${Math.round(100*known/all.length)}% מהם ידועה שנת יציאה.${bf?" משלים שנים ברקע...":""}`:"טוען שירים...";
  }
  function renderGenE(){
    const el=$("genE");
    el.innerHTML=GEN.map(g=>`<button class="${SEL.has(g[0])?"on":""}" data-g="${g[0]}">${g[1]}</button>`).join("");
    [...el.children].forEach(b=>b.onclick=()=>{const g=b.dataset.g;if(SEL.has(g)){if(SEL.size>1)SEL.delete(g)}else SEL.add(g);jset("sl_gen",[...SEL]);renderGen();rebuildPool();prefetch()});
  }
  function openEra(){DONE=jget(EK(),{});renderEra();show("sEra");backfill()}
  function startEra(i){curE=ERAS[i];mode="era";inLevel=false;seenE=new Set();$("genFW").hidden=true;show("sGame");newRound()}

  // ----- חיבורים למנוע הקיים (עוטפים, לא מחליפים) -----
  const _setGH=setGH;
  setGH=function(){
    if(mode==="era"&&curE){const s=stat(curE);$("gh").textContent=`${curE.t} · נוחשו ${s.n} מתוך ${s.t}`;if(gback)gback.textContent="↩ תקופות";return}
    if(gback&&gback.textContent==="↩ תקופות")gback.textContent="↩ תפריט";
    return _setGH.apply(this,arguments);
  };
  const _rg=renderGen;
  renderGen=function(){const r=_rg.apply(this,arguments);try{renderGenE()}catch(e){}return r};
  const _rp=rebuildPool;
  rebuildPool=function(){
    const r=_rp.apply(this,arguments);
    try{
      if(mode==="era"&&curE){pool=stat(curE).L.map(x=>x.n+" - "+x.a);poolEra=true}
      if(U&&!$("sEra").hidden){renderEra();backfill()}
    }catch(e){}
    return r;
  };

  function showEraEnd(s){
    eraDone=true;
    $("inp").hidden=true;$("again").hidden=false;$("play").disabled=true;$("len").textContent="";
    $("next").textContent="חזרה לתקופות";
    $("result").innerHTML=`<div class="res">🏆 סיימת את כל השירים של ${curE.t}!<br><span style="font-size:15px;color:var(--mu)">נוחשו ${s.n} מתוך ${s.t}</span></div><button class="b" id="rstE" style="width:100%;margin-bottom:8px">🔄 אפס את התקופה והתחל מחדש</button>`;
    $("rstE").onclick=()=>{if(confirm("לאפס את ההתקדמות ב-"+curE.t+"?")){delete DONE[curE.k];saveE();newRound()}};
    setGH();
  }

  const _newRound=newRound;
  newRound=async function(){
    if(mode!=="era"||!curE){
      if(poolEra){poolEra=false;try{rebuildPool()}catch(e){}}
      return _newRound.apply(this,arguments);
    }
    stop();over=false;stage=0;gu=[];cur=null;eraDone=false;const id=++lid;
    $("result").innerHTML="";$("inp").hidden=false;$("again").hidden=true;$("q").value="";$("play").disabled=true;
    $("next").textContent="שיר הבא ▶";
    $("len").textContent="טוען שיר...";setGH();bars();render();
    try{
      await ready;
      if(id!==lid)return;
      const s=stat(curE);
      if(!s.t){
        $("len").textContent="עוד אין שירים מהתקופה הזאת במאגר. השנים נטענות ברקע, נסה שוב בעוד רגע.";
        backfill();return;
      }
      const dn=new Set(DONE[curE.k]||[]),rem=s.L.filter(x=>!dn.has(x.id));
      if(!rem.length){showEraEnd(s);return}
      pool=s.L.map(x=>x.n+" - "+x.a);poolEra=true;
      let c=rem.filter(x=>!seenE.has(x.id));
      if(!c.length){seenE=new Set();c=rem}
      const x=c[Math.floor(Math.random()*c.length)];seenE.add(x.id);cur=x;
      await new Promise((res,rej)=>{A.oncanplaythrough=res;A.onerror=rej;A.src=x.u;A.load();setTimeout(res,6000)});
      if(id!==lid)return;
      $("play").disabled=false;setGH();bars();
    }catch(e){$("len").textContent="לא הצלחתי לטעון שיר. בדוק חיבור ונסה שוב."}
  };

  const _finish=finish;
  finish=function(win){
    if(mode!=="era"||!curE)return _finish.apply(this,arguments);
    if(win&&cur){const d=DONE[curE.k]=DONE[curE.k]||[];if(!d.includes(cur.id)){d.push(cur.id);saveE()}}
    const r=_finish.apply(this,arguments);
    const s=stat(curE),res=$("result"),y=cur?yr(cur):0;
    res.innerHTML=res.innerHTML.replace(/\+\d+ נקודות/,"נוסף להתקדמות ✅");
    let extra=(y?`<p class="sm" style="font-size:14px">🗓 שנת יציאה: ${y}</p>`:"")+`<p class="sm" style="font-size:14px">${curE.t}: נוחשו ${s.n} מתוך ${s.t}</p>`;
    if(s.t&&s.n>=s.t){eraDone=true;extra+=`<div class="res">🏆 סיימת את כל השירים של ${curE.t}!</div>`;$("next").textContent="חזרה לתקופות"}
    res.insertAdjacentHTML("beforeend",extra);
    setGH();
    return r;
  };

  // ----- כפתורים (עוטפים את מה שכבר מחובר) -----
  btn.onclick=openEra;
  $("eraBack").onclick=()=>{renderHome();show("sHome")};
  const nb=$("next"),onNext=nb.onclick;
  nb.onclick=function(e){if(mode==="era"&&eraDone){openEra();return}return onNext&&onNext.call(this,e)};
  const bd=$("bad"),onBad=bd.onclick;
  bd.onclick=function(e){if(mode==="era"&&curE){if(!over)newRound();return}return onBad&&onBad.call(this,e)};
  if(gback){
    const onBk=gback.onclick;
    gback.onclick=function(e){if(mode==="era"&&!$("sGame").hidden){lid++;stop();openEra();return}return onBk&&onBk.call(this,e)};
  }
  renderGenE();
}catch(e){console.error("songless-era.js:",e)}})();
