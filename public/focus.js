/* The card wheel: one card stands open in the middle, its neighbors rest as slim pills above and below. Pull through them, tap one, or swipe the open one aside.
   `mid` keeps the open card in the middle of the space. `peek` keeps it on top with the next ones waiting underneath. */
window.Focus = (() => {
  const { abs, min, max, round, exp, sign } = Math, cl = (x, a = 0, b = 1) => min(b, max(a, x)), sm = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, on = {}, live = new WeakMap(), awake = new Set(); let calm = false, clock = 0, last = 0;
  class Wheel {
    constructor(el) {
      this.el = el; this.p = 0; this.v = 0; this.goal = 0; this.k = 0; this.hs = new Map(); el.addEventListener('pointerdown', (e) => this.down(e)); el.addEventListener('pointermove', (e) => this.move(e)); for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, (e) => this.up(e));
      el.addEventListener('click', (e) => { if (this.far > 8) { e.stopPropagation(); e.preventDefault(); return; } const c = e.target.closest('x-pk'); if (!c) return; const i = this.it.indexOf(c); if (i !== this.here()) { e.stopPropagation(); e.preventDefault(); this.to(i); } }, true);
      el.addEventListener('wheel', (e) => { e.preventDefault(); this.far = 0; const now = e.timeStamp; if (now - (this.wt || 0) < 190 || abs(e.deltaY) < 4) return; this.wt = now; this.to(this.here() + sign(e.deltaY)); }, { passive: false });
      el.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d || e.target.matches('input,textarea')) return; e.preventDefault(); this.to(this.here() + d); this.it[this.here()]?.focus({ preventScroll: true }); });
      new ResizeObserver(() => { this.W = 0; this.wake(); }).observe(el);
    }
    here() { return cl(round(this.goal ?? this.p), 0, this.n - 1); }
    read() {
      const el = this.el, it = this.it = [...el.querySelectorAll(':scope>x-pk')], keep = this.key; this.n = it.length; this.form = el.dataset.form || 'mid'; const want = el.dataset.at; let i = it.findIndex((x) => x.dataset.k === (want !== this.at ? want : keep)); if (i < 0) i = min(this.here(), this.n - 1); i = max(0, i);
      if (this.at === undefined || !this.shown0) { this.p = this.goal = i; this.shown0 = true; } else if (want !== this.at || (keep && it[i]?.dataset.k === keep && this.here() !== i)) { if (want !== this.at) this.goal = i; else { this.p += i - this.here(); this.goal = i; } } this.goal = cl(this.goal ?? 0, 0, max(0, this.n - 1)); this.at = want; this.key = it[this.here()]?.dataset.k; this.W = 0; this.wake();
    }
    measure() { const w = this.W = this.el.clientWidth; if (!w) return; this.ph = this.form === 'peek' ? (innerHeight < 700 ? 46 : 50) : 58; for (const x of this.it) { const b = x.querySelector('.pkB'); b.style.width = `${w}px`; this.hs.set(x, max(this.ph + (b.offsetHeight || 0), +x.dataset.h || 0)); } }
    enter() { this.k = calm ? 1 : 0; this.wake(); }
    to(i) { i = cl(i, 0, this.n - 1); if (i !== this.here()) on[this.el.dataset.focus]?.tick?.(); this.goal = i; this.wake(); }
    down(e) { this.far = 0; if (e.button || e.target.closest('input,textarea,a')) return; this.held = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, v: 0, vx: 0, sx: e.clientX, sy: e.clientY }; }
    move(e) {
      const h = this.held; if (!h || e.pointerId !== h.id) return; const dx = e.clientX - h.x, dy = e.clientY - h.y, dt = max(1, e.timeStamp - h.t); this.far = max(this.far, Math.hypot(e.clientX - h.sx, e.clientY - h.sy)); if (!h.way) { if (this.far < 7) return; h.way = abs(e.clientX - h.sx) > abs(e.clientY - h.sy) * 1.2 && this.it[this.here()]?.dataset.sw ? 'x' : 'y'; try { this.el.setPointerCapture(h.id); } catch { /* gone */ } }
      if (h.way === 'x') { this.dx = e.clientX - h.sx; h.vx = h.vx * .5 + dx / dt * .5; } else { const step = -dy / 118, out = (this.p <= 0 && step < 0) || (this.p >= this.n - 1 && step > 0); this.goal = null; this.p += step * (out ? .28 : 1); h.v = h.v * .5 + step / dt * 1000 * .5; this.mark(); } h.x = e.clientX; h.y = e.clientY; h.t = e.timeStamp; this.wake();
    }
    up(e) {
      const h = this.held; if (!h || e.pointerId !== h.id) return; this.held = null; if (h.way === 'x') { const c = this.it[this.here()], d = this.dx || 0, go = e.type === 'pointerup' && (abs(d) > 96 || (abs(h.vx) > .45 && sign(h.vx) === sign(d))); if (go) { this.fling(c, d > 0 ? 1 : -1); } else this.wake(); return; }
      if (h.way === 'y') { const v = e.timeStamp - h.t > 80 ? 0 : cl(h.v, -9, 9); this.v = v; this.goal = cl(round(this.p + v * .17), 0, this.n - 1); this.wake(); }
    }
    // The card leaves in the direction it was thrown, and the next one takes its place.
    fling(c, dir) { if (!c || c._gone) return; c._gone = true; const k = c.dataset.k, done = () => { this.dx = 0; on[this.el.dataset.focus]?.swipe?.(k, dir); }; if (calm) return done(); c.animate([{ translate: `${this.dx || 0}px 0`, rotate: `${(this.dx || 0) / 24}deg`, opacity: 1 }, { translate: `${dir * this.W * 1.25}px 24px`, rotate: `${dir * 16}deg`, opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.4,0,.9,.6)', fill: 'forwards' }); setTimeout(done, 210); }
    mark() { const k = this.it[cl(round(this.goal ?? this.p), 0, this.n - 1)]?.dataset.k; if (k && k !== this.key) { this.key = k; on[this.el.dataset.focus]?.tick?.(); on[this.el.dataset.focus]?.turn?.(k); } }
    wake() { awake.add(this); if (!clock) { last = 0; clock = requestAnimationFrame(tick); } }
    step(dt) {
      if (!this.W) this.measure(); if (!this.W || !this.n) return true; this.k = min(1, this.k + dt / .42); if (this.goal !== null && !this.held?.way) { const s = max(1, Math.ceil(dt / .006)), q = dt / s; if (calm) { this.p = this.goal; this.v = 0; } else for (let i = 0; i < s; i++) { this.v += ((this.goal - this.p) * 260 - this.v * 25) * q; this.p += this.v * q; } this.mark(); } if (!this.held && this.dx) { this.dx *= exp(-dt * 16); if (abs(this.dx) < .5) this.dx = 0; }
      const still = this.goal !== null && !this.held && abs(this.goal - this.p) < .0008 && abs(this.v) < .01 && !this.dx && this.k >= 1; if (still) { this.p = this.goal; this.v = 0; } this.paint(); return still;
    }
    paint() {
      const { W, p, ph, n } = this, peek = this.form === 'peek', gap = peek ? 9 : 11, H = [], S = [], E = 1 - (1 - this.k) ** 3; this.it.forEach((x, i) => { const s = sm(1 - abs(i - p)); S[i] = s; H[i] = ph + (this.hs.get(x) - ph) * s; });
      const top = [0]; for (let i = 1; i < n; i++) top[i] = top[i - 1] + H[i - 1] + gap; const i0 = cl(Math.floor(p), 0, n - 1), i1 = min(n - 1, i0 + 1), f = cl(p - i0), a = peek ? top[i0] * (1 - f) + top[i1] * f : (top[i0] + H[i0] / 2) * (1 - f) + (top[i1] + H[i1] / 2) * f, box = this.el.clientHeight, base = peek ? 0 : box / 2;
      this.it.forEach((x, i) => {
        const o = i - p, m = abs(o), s = S[i], z = x.style, w = W * (peek ? 1 - .075 * min(1, m) - .06 * cl(m - 1) : 1 - .15 * min(1, m) - .05 * cl(m - 1, 0, 2)), y = base + top[i] - a + (1 - E) * (18 + m * 14) * (o < 0 ? -1 : 1) + (p < 0 && peek ? -p * 26 : 0), op = peek ? (o < 0 ? cl(1 + o * 1.7) : cl(2.05 - m)) : cl(2.7 - m) * cl(min(y + H[i] + 6, box - y + 6) / 34);
        z.width = `${w.toFixed(1)}px`; z.height = `${H[i].toFixed(1)}px`; z.transform = `translate3d(${((W - w) / 2 + (s > .5 && this.dx ? this.dx : 0)).toFixed(1)}px,${y.toFixed(1)}px,0)${s > .5 && this.dx ? ` rotate(${(this.dx / 26).toFixed(2)}deg)` : ''}`; z.opacity = (op * E).toFixed(3); z.zIndex = 20 - round(m * 2); z.setProperty('--s', s.toFixed(3)); z.pointerEvents = op < .2 ? 'none' : ''; x.classList.toggle('open', s > .6); const b = x.lastElementChild; if (b.inert !== (s < .6)) b.inert = s < .6; if (x.dataset.sw) z.setProperty('--d', s > .5 ? cl((this.dx || 0) / 90, -1, 1).toFixed(2) : 0);
      });
      if (peek) { const h = n ? H[i0] * (1 - f) + H[i1] * f + (n > 1 ? (gap + ph) * cl(n - 1 - p) : 0) : 0; if (abs(h - (this.eh || 0)) > .4) { this.eh = h; this.el.style.height = `${h.toFixed(1)}px`; } }
    }
  }
  const tick = (ms) => { clock = 0; const dt = min(.034, last ? (ms - last) / 1000 : .016); last = ms; for (const w of awake) if (!w.el.isConnected || !w.shown || w.step(dt)) awake.delete(w); if (awake.size) clock = requestAnimationFrame(tick); };
  const scan = (root, o) => { calm = o.calm; for (const el of root.querySelectorAll('.pks')) { let w = live.get(el); if (!w) live.set(el, w = new Wheel(el)); const v = el.closest('.v'), h = el.closest('#sheet'), vis = (!v || v.classList.contains('on')) && (!h || h.classList.contains('on')), was = w.shown; w.shown = vis; if (!vis) continue; w.read(); if (!was) w.enter(); } };
  // A card: what rests in the pill, and what opens underneath it.
  const item = (k, { icon = '', title, meta = '', body = '', c = '', swipe = '', cls = '' }) => `<x-pk class="glass solid ${cls}" data-k="${k}" ${swipe ? 'data-sw="1"' : ''} tabindex="0" style="${c ? `--c:${c};` : ''}opacity:0"><div class="pkH"><span class="pkI">${icon}</span><span class="pkT cut">${title}</span><span class="pkM">${meta}</span></div><div class="pkB">${body}</div></x-pk>`;
  return { scan, on, item, box: (name, items, { at = '', form = 'mid', label = '', h = 0 } = {}) => `<div class="pks ${form}" data-focus="${name}" data-form="${form}" data-at="${at}" data-k="pk-${name}" role="listbox" aria-label="${label}"${h ? ` style="height:${h}px"` : ''}>${items.join('')}</div>`, of: (el) => live.get(el) };
})();
