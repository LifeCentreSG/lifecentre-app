// A stack of event cards: the front one at the bottom, the rest receding behind it. Pull down, scroll or use the arrow keys to move on.
const PEEK = [0, 58, 50, 40, 30, 20, 12];
const DEPTH = PEEK.length - 1;
const at = (d) => { let y = 0; for (let i = 1; i <= DEPTH; i++) y += PEEK[i] * Math.max(0, Math.min(1, d - i + 1)); return y; };

// Cards are links: the front one opens, one behind comes to the front.
export function createStack(stage) {
  let cards = []; let p = 0; let goal = 0; let v = 0; let raf = 0; let last = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n) => Math.max(0, Math.min(cards.length - 1, n));

  function paint() {
    const h = stage.clientHeight;
    const ch = cards[0]?.offsetHeight ?? 0;
    const room = Math.max(40, h - ch - 4); // short phones: the nearest cards keep their space, the far ones tuck in behind
    cards.forEach((c, i) => {
      const d = i - p;
      const gone = d < 0;
      const y = gone ? -d * (ch + 90) : -Math.min(at(d), room);
      const s = gone ? 1 - d * 0.06 : 1 - Math.min(d, DEPTH + 1) * 0.058;
      c.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
      c.style.opacity = gone ? Math.max(0, 1 + d * 1.1) : Math.max(0, Math.min(1, DEPTH + 0.6 - d));
      c.style.zIndex = 500 - i;
      c.style.visibility = d < -1 || d > DEPTH + 1 ? 'hidden' : 'visible';
      const front = i === Math.round(goal);
      c.toggleAttribute('data-front', front);
      c.tabIndex = front ? 0 : -1;
    });
  }
  function step(now) {
    const dt = Math.min(0.032, (now - last) / 1000 || 0.016); last = now;
    v += ((goal - p) * 130 - v * 19) * dt; p += v * dt; // a soft spring
    if (Math.abs(goal - p) < 0.001 && Math.abs(v) < 0.01) { p = goal; v = 0; raf = 0; paint(); return; }
    paint(); raf = requestAnimationFrame(step);
  }
  const run = () => { if (still.matches) { p = goal; paint(); return; } if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const go = (n) => { goal = clamp(Math.round(n)); run(); };

  let drag = null; let wasDrag = false;
  stage.addEventListener('pointerdown', (e) => { if (e.button) return; stop(); wasDrag = false; drag = { y: e.clientY, p, from: p, t: e.timeStamp, ly: e.clientY, vy: 0 }; });
  const move = (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.y;
    if (Math.abs(dy) > 6) wasDrag = true;
    if (!wasDrag) return;
    drag.vy = (e.clientY - drag.ly) / Math.max(1, e.timeStamp - drag.t); drag.ly = e.clientY; drag.t = e.timeStamp;
    const raw = drag.p + dy / 190;
    p = raw < 0 ? raw * 0.3 : raw > cards.length - 1 ? cards.length - 1 + (raw - cards.length + 1) * 0.2 : raw;
    goal = clamp(p); paint();
  };
  const up = () => { if (!drag) return; const vy = Math.max(-1.2, Math.min(1.2, drag.vy)); const from = drag.from; drag = null; if (!wasDrag) { run(); return; } v = vy * 4; let to = p + vy * 0.6; if (Math.abs(vy) > 0.25 && Math.round(to) === Math.round(from)) to = Math.round(from) + Math.sign(vy); go(Math.max(Math.round(from) - 2, Math.min(Math.round(from) + 2, to))); };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  let wheel = 0; let wheelTimer = 0;
  stage.addEventListener('wheel', (e) => { e.preventDefault(); stop(); wheel += e.deltaY; p = Math.max(-0.15, Math.min(cards.length - 0.85, p + e.deltaY / 420)); goal = clamp(p); paint(); clearTimeout(wheelTimer); wheelTimer = setTimeout(() => { go(Math.abs(wheel) > 30 ? p + Math.sign(wheel) * 0.25 : p); wheel = 0; }, 90); }, { passive: false });
  stage.addEventListener('keydown', (e) => { const n = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!n) return; e.preventDefault(); go(goal + n); cards[goal]?.focus({ preventScroll: true }); });
  stage.addEventListener('click', (e) => { const i = cards.indexOf(e.target.closest('.es-card')); if (i < 0) return; if (wasDrag) { e.preventDefault(); return; } if (i !== Math.round(goal)) { e.preventDefault(); go(i); } });
  stage.addEventListener('dragstart', (e) => e.preventDefault());
  const ro = new ResizeObserver(paint); ro.observe(stage);

  return {
    // enter: the cards come forward from the back
    set(next, { enter = true } = {}) { stop(); stage.replaceChildren(...next); cards = next; goal = enter ? 0 : clamp(goal); v = 0; p = enter && !still.matches ? -DEPTH : goal; paint(); run(); },
    destroy() { stop(); ro.disconnect(); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); },
  };
}
