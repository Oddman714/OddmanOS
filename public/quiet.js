/* A room gets the whole screen while he only watches. After a quiet moment the tabs slide up and the message bar slides down, and a small button with whoever is working stays in reach.
   A tap on the chat brings everything back. So does anything that needs him: a question, the end of the work, a sheet, typing. Nothing here touches sending, dictation or calls. */
window.Quiet = (() => {
  let X = null, t = 0, from = 0, was = false, d = null, eat = 0;
  const busy = () => X.busy();
  // Read before every draw, so the menus are never away at a moment he needs them.
  function check(U) { const b = busy(); if (was && !b) { was = b; from = Date.now() + 6000; if (U.quiet) U.quiet = false; } was = b; if (U.quiet && !X.can()) { U.quiet = false; from = Date.now(); } plan(); }
  function plan() { clearTimeout(t); if (X.U.quiet || !X.can()) return; t = setTimeout(go, Math.max(120, from + (busy() ? 4000 : 8000) - Date.now())); }
  function go() { if (d || X.U.quiet || !X.can()) return plan(); if (Date.now() < from + (busy() ? 3900 : 7900)) return plan(); X.U.quiet = true; X.draw(); }
  function show() { from = Date.now(); if (!X.U.quiet) return plan(); X.U.quiet = false; X.tick(); X.draw(); }
  function init(x) {
    X = x; const os = document.querySelector('#os'), touch = () => { from = Math.max(from, Date.now()); if (!X.U.quiet) plan(); };
    os.addEventListener('pointerdown', (e) => { d = { x: e.clientX, y: e.clientY, t: e.timeStamp, live: !!e.target.closest('button,a,input,textarea,video,audio,[data-do],.emo') }; touch(); }, { capture: true, passive: true });
    os.addEventListener('pointerup', (e) => { const g = d; d = null; touch(); if (!g || !X.U.quiet || g.live || e.timeStamp - g.t > 420 || Math.hypot(e.clientX - g.x, e.clientY - g.y) > 9) return; eat = performance.now(); show(); }, true);
    os.addEventListener('pointercancel', () => { d = null; touch(); }, true);
    // The tap that brings the menus back does only that.
    os.addEventListener('click', (e) => { if (eat && performance.now() - eat < 450 && !e.target.closest('button,a')) { e.stopPropagation(); e.preventDefault(); } eat = 0; }, true);
    // A quick pull toward older messages means he is looking for something.
    let p = null; os.addEventListener('touchstart', (e) => { p = e.touches.length === 1 && e.target.closest('#feed') ? [e.touches[0].clientY, e.timeStamp] : null; }, { passive: true });
    os.addEventListener('touchend', (e) => { touch(); if (!p || !X.U.quiet) return; const y = e.changedTouches[0].clientY - p[0], v = y / Math.max(1, e.timeStamp - p[1]); if (y > 130 && v > 1.1) show(); }, { passive: true });
    for (const k of ['touchmove', 'wheel', 'keydown']) os.addEventListener(k, touch, { passive: true }); document.addEventListener('visibilitychange', () => { from = Date.now(); if (!document.hidden) plan(); });
  }
  return { init, check, show, now: () => { from = 0; go(); } };
})();
