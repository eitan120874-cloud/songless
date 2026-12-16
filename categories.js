/* categories.js
 * הגרסה הקודמת של הקובץ (קטגוריות זמרים) נחתכה בהדבקה באמצע ב-6KB וגרמה לשגיאת תחביר.
 * את תפקידה ממלא כיום songless-singers.js.
 * כדי לחבר את מצב "שירים לפי שנה" בלי לשכתב את index.html, הקובץ הזה טוען את songless-era.js.
 * אפשר להסיר בעתיד: להוסיף ל-index.html תג script עם src="songless-era.js" ולמחוק את הקובץ הזה.
 */
(function(){
  if(window.__eraLoading||document.querySelector('script[src*="songless-era.js"]'))return;
  window.__eraLoading=1;
  const s=document.createElement("script");
  s.src="songless-era.js";
  s.onerror=function(){console.warn("songless-era.js לא נטען")};
  document.body.appendChild(s);
})();
