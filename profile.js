// Lanyard and skills bag physics
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

(function skillBag() {
  const wrap = $('#bagWrap'), bag = $('#bag'), label = $('#bagLabel');
  if (!bag) return;
  const els = $$('.sk', bag), list = $$('#skillList li');
  const IN = { x0: .155, x1: .86, y0: .3, y1: .905 };   // inside of the bag (below the zip)
  const PIVOT = { x: .5, y: .135 };                     // bag hangs from the pin
  let W = 0, H = 0, R = 40, tilt = 0, tiltT = 0, tiltV = 0;
  let bodies = [], drag = null, running = false, started = false, hoverName = '';
  const ptr = { x: 0, y: 0, vx: 0, vy: 0, inside: false, moved: 0 };

  function size() {
    W = bag.clientWidth; H = bag.clientHeight;
    R = Math.min(W * .125, ((IN.x1 - IN.x0) * W) / 5.4);
    els.forEach(el => { el.style.width = el.style.height = 2 * R + 'px'; });
  }
  function reset() {
    // start every icon INSIDE the bag (top rows), then let gravity drop them;
    // starting above the bag left icons hanging over the page while the loop was paused
    const minX = W * IN.x0 + R, maxX = W * IN.x1 - R, minY = H * IN.y0 + R, maxY = H * IN.y1 - R;
    bodies = els.map((el, i) => ({
      el, name: el.dataset.name, skill: el.dataset.skill,
      x: Math.max(minX, Math.min(maxX, W * (IN.x0 + .12 + (i % 3) * .26) + (Math.random() - .5) * 6)),
      y: Math.max(minY, Math.min(maxY, minY + Math.floor(i / 3) * R * 2.05)),
      vx: (Math.random() - .5) * 2, vy: 0, a: (Math.random() - .5) * 40, va: 0
    }));
    render();
  }
  // client point -> bag local coords (bag is rotated around the pin)
  function toLocal(cx, cy) {
    const r = wrap.getBoundingClientRect();
    const top = r.top + 8;                         // .bag-wrap padding-top
    const px = r.left + (r.width - W) / 2 + W * PIVOT.x, py = top + H * PIVOT.y;
    const t = -tilt * Math.PI / 180, dx = cx - px, dy = cy - py;
    return { x: dx * Math.cos(t) - dy * Math.sin(t) + W * PIVOT.x, y: dx * Math.sin(t) + dy * Math.cos(t) + H * PIVOT.y };
  }

  let tilt0 = 0;                                 // state before the last step, used to draw in between
  function step() {
    tilt0 = tilt; for (const b of bodies) { b.x0 = b.x; b.y0 = b.y; b.a0 = b.a; }
    // bag swing (spring toward pointer tilt)
    tiltV += (tiltT - tilt) * .035; tiltV *= .86; tilt += tiltV;
    const g = .5, rad = tilt * Math.PI / 180;
    const gx = Math.sin(rad) * g, gy = Math.cos(rad) * g;
    const minX = W * IN.x0 + R, maxX = W * IN.x1 - R, minY = H * IN.y0 + R, maxY = H * IN.y1 - R;

    for (const b of bodies) {
      if (drag && drag.b === b) {
        const tx = Math.max(minX, Math.min(maxX, ptr.x - drag.ox)), ty = Math.max(minY, Math.min(maxY, ptr.y - drag.oy));
        b.vx = (tx - b.x) * .45; b.vy = (ty - b.y) * .45;
      } else {
        b.vx = (b.vx + gx) * .992; b.vy = (b.vy + gy) * .992;
        // cursor brushes icons aside
        if (ptr.inside && !drag) {
          const dx = b.x - ptr.x, dy = b.y - ptr.y, d = Math.hypot(dx, dy);
          if (d < R + 10) { b.vx += ptr.vx * .3 + dx / d * .6; b.vy += ptr.vy * .3 + dy / d * .6; }
        }
      }
      b.x += b.vx; b.y += b.vy;
    }
    // icon vs icon, solved together with the bag walls so icons stack
    for (let k = 0; k < 8; k++) {
    for (const b of bodies) {
      if (b.x < minX) b.x = minX; else if (b.x > maxX) b.x = maxX;
      if (b.y < minY) b.y = minY; else if (b.y > maxY) b.y = maxY;
    }
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i], c = bodies[j];
      let dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
      if (d === 0) { dx = (Math.random() - .5) || .1; dy = -.5; d = Math.hypot(dx, dy); }
      if (d >= 2 * R) continue;
      const nx = dx / d, ny = dy / d, over = 2 * R - d;
      const wa = drag && drag.b === a ? 0 : 1, wc = drag && drag.b === c ? 0 : 1, ws = wa + wc || 1;
      a.x -= nx * over * wa / ws; a.y -= ny * over * wa / ws;
      c.x += nx * over * wc / ws; c.y += ny * over * wc / ws;
      const rv = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
      if (rv < 0 && k === 0) {
        const imp = -(1.18) * rv / ws;
        a.vx -= imp * nx * wa; a.vy -= imp * ny * wa; c.vx += imp * nx * wc; c.vy += imp * ny * wc;
        a.va -= rv * .6; c.va += rv * .6;
      }
    }
    }
    // walls of the bag (bounce)
    for (const b of bodies) {
      if (b.x <= minX + .5 && b.vx < 0) b.vx *= -.45;
      if (b.x >= maxX - .5 && b.vx > 0) b.vx *= -.45;
      if (b.y <= minY + .5 && b.vy < 0) b.vy *= -.4;
      if (b.y >= maxY - .5 && b.vy > 0) { b.vy = b.vy < 1.2 ? 0 : b.vy * -.35; b.vx *= .93; b.va += (b.vx / R * 57 - b.va) * .3; }
      // a little spin, but icons settle back upright so the logos stay readable
      b.va = Math.max(-12, Math.min(12, b.va)) * .9;
      b.a += b.va - b.a * .03;
      b.a = Math.max(-40, Math.min(40, b.a));
    }
  }
  function render(k = 1) {
    const mix = (a, b) => a === undefined ? b : a + (b - a) * k;
    bag.style.transform = `rotate(${mix(tilt0, tilt).toFixed(3)}deg)`;
    for (const b of bodies) b.el.style.transform = `translate3d(${(mix(b.x0, b.x) - R).toFixed(2)}px,${(mix(b.y0, b.y) - R).toFixed(2)}px,0) rotate(${mix(b.a0, b.a).toFixed(2)}deg)`;
  }
  let lastT = 0, acc = 0;
  function loop(t) {
    if (!running) return;
    acc += Math.min(50, t - (lastT || t)); lastT = t;
    while (acc >= 1000 / 60) { step(); acc -= 1000 / 60; }
    render(acc * 60 / 1000);
    requestAnimationFrame(loop);
  }

  function setLabel(name) {
    label.textContent = name || 'Tap the bag to shake it';
    label.classList.toggle('on', !!name);
    const sk = name ? bodies.find(b => b.name === name)?.skill : null;
    list.forEach(li => li.classList.toggle('on', li.dataset.skill === sk));
  }
  function shake() {
    wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake');
    tiltV += (Math.random() - .5) * 6;
    bodies.forEach(b => { b.vx += (Math.random() - .5) * 14; b.vy -= 7 + Math.random() * 7; b.va += (Math.random() - .5) * 30; });
  }

  // pointer
  addEventListener('pointermove', e => {
    if (!running) return;
    const p = toLocal(e.clientX, e.clientY);
    ptr.vx = p.x - ptr.x; ptr.vy = p.y - ptr.y; ptr.x = p.x; ptr.y = p.y;
    ptr.moved += Math.abs(ptr.vx) + Math.abs(ptr.vy);
    const r = wrap.getBoundingClientRect();
    ptr.inside = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
    tiltT = ptr.inside && !drag ? ((e.clientX - r.left) / r.width - .5) * -10 : 0;
  }, { passive: true });
  els.forEach(el => {
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      el.setPointerCapture(e.pointerId);
      const p = toLocal(e.clientX, e.clientY); ptr.x = p.x; ptr.y = p.y; ptr.moved = 0;
      const b = bodies.find(x => x.el === el);
      drag = { b, ox: p.x - b.x, oy: p.y - b.y };
      el.classList.add('drag'); setLabel(b.name);
    });
    const up = () => { if (drag && drag.b.el === el) { el.classList.remove('drag'); drag = null; } };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('pointerenter', () => { if (!drag) setLabel(el.dataset.name); });
    el.addEventListener('pointerleave', () => { if (!drag) setLabel(''); });
  });
  bag.addEventListener('click', e => { if (!e.target.closest('.sk')) shake(); });
  list.forEach(li => {
    li.addEventListener('click', () => {
      const b = bodies.find(x => x.skill === li.dataset.skill);
      if (b) { b.vy -= 14; b.vx += (Math.random() - .5) * 6; b.va += 25; setLabel(b.name); }
    });
  });

  size(); reset(); render();
  new ResizeObserver(() => { const w = W; size(); if (Math.abs(w - W) > 2) reset(); }).observe(bag);
  new IntersectionObserver(([en]) => {
    if (en.isIntersecting && !running) {
      running = true; lastT = 0;
      if (!started) { started = true; reset(); }   // icons drop into the bag
      requestAnimationFrame(loop);
    } else if (!en.isIntersecting) running = false;
  }, { threshold: .15 }).observe(wrap);
})();

(function lanyard() {
  const layer = $('#lanyard'), cv = $('#strap'), ctx = cv.getContext('2d');
  const badge = $('#badge'), inner = $('#badgeInner'), stage = $('#stage'), section = $('#hero');
  const front = $('.front', badge), back = $('.back', badge);

  const BW = 280, BH = 400, CLIP = 30;       // badge size + clip height above card
  const L = CLIP + BH;                        // rigid length clip -> bottom
  const N = 10;                               // rope segments
  const G = 0.5, DAMP = 0.985, ITER = 24, MAXV = 70;

  let W = 0, H = 0, seg = 18, anchor = { x: 0, y: -30 };
  let pts = [], cb;                           // rope points (last = clip), card bottom
  let drag = null, mouse = { x: 0, y: 0 }, hover = false, hp = { x: .5, y: .5 };
  let yaw = 0, yawV = 0, flipped = false, tiltX = 0, tiltY = 0, lastC = null;
  let running = false, entered = false, lastT = 0, acc = 0, lastDown = 0, downPos = null;

  let snap = null, hand = { x: 0, y: 0 }, CW = 0, CH = 0;   // last physics state, eased pointer, strap canvas size
  const P = (x, y) => ({ x, y, px: x, py: y });

  function measure() {
    const lr = layer.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    W = lr.width; H = lr.height;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    anchor.x = sr.left - lr.left + sr.width / 2;
    anchor.y = -30;
    const clipY = sr.top - lr.top + 40;
    seg = Math.max(8, (clipY - anchor.y) / N);
    // the canvas only covers the area the strap can reach, not the whole hero
    const reach = Math.ceil(N * seg * 1.15 + 40);
    CW = reach * 2; CH = reach;
    cv.width = CW * dpr; cv.height = CH * dpr;
    cv.style.width = CW + 'px'; cv.style.height = CH + 'px'; cv.style.left = (anchor.x - reach) + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, (reach - anchor.x) * dpr, 0);
  }
  function build() {
    pts = [];
    for (let i = 0; i <= N; i++) pts.push(P(anchor.x, anchor.y + i * seg));
    const c = pts[N];
    cb = P(c.x, c.y + L); snap = null;
  }

  function local(e) {
    const lr = layer.getBoundingClientRect();
    return { x: e.clientX - lr.left, y: e.clientY - lr.top };
  }
  function frame() {
    const c0 = pts[N];
    let dx = cb.x - c0.x, dy = cb.y - c0.y;
    const d = Math.hypot(dx, dy) || 1;
    return { c0, ux: dx / d, uy: dy / d };
  }

  function step() {
    const all = pts.concat(cb);
    snap = { p: all.map(p => ({ x: p.x, y: p.y })), yaw, tiltX, tiltY };
    hand.x += (mouse.x - hand.x) * .3; hand.y += (mouse.y - hand.y) * .3;
    for (let i = 1; i < all.length; i++) {
      const p = all[i];
      let vx = (p.x - p.px) * DAMP, vy = (p.y - p.py) * DAMP;
      const sp = Math.hypot(vx, vy);
      if (sp > MAXV) { vx *= MAXV / sp; vy *= MAXV / sp; }
      p.px = p.x; p.py = p.y;
      p.x += vx; p.y += vy + G;
    }

    // drag target, limited to how far the strap can reach
    let tgt = null;
    if (drag) {
      tgt = { x: hand.x, y: hand.y };
      const reach = N * seg * 1.06 + drag.t * L;
      const dx = tgt.x - anchor.x, dy = tgt.y - anchor.y, d = Math.hypot(dx, dy);
      if (d > reach) { tgt.x = anchor.x + dx / d * reach; tgt.y = anchor.y + dy / d * reach; }
    }

    for (let k = 0; k < ITER; k++) {
      pts[0].x = anchor.x; pts[0].y = anchor.y;
      // rope: tension only (strap can go slack)
      for (let i = 0; i < N; i++) {
        const a = pts[i], b = pts[i + 1];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        if (d <= seg) continue;
        const wa = i === 0 ? 0 : 1, wb = i + 1 === N ? .35 : 1;   // badge end is heavier
        const f = (d - seg) / d / (wa + wb);
        a.x += dx * f * wa; a.y += dy * f * wa;
        b.x -= dx * f * wb; b.y -= dy * f * wb;
      }
      // badge: rigid stick clip -> bottom
      {
        const a = pts[N], b = cb;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        const f = (d - L) / d / 2;
        a.x += dx * f; a.y += dy * f; b.x -= dx * f; b.y -= dy * f;
      }
      // pin the grabbed spot on the badge to the cursor
      if (tgt) {
        const { c0, ux, uy } = frame();
        const gx = c0.x + ux * drag.t * L + uy * drag.s;
        const gy = c0.y + uy * drag.t * L - ux * drag.s;
        const ddx = tgt.x - gx, ddy = tgt.y - gy;
        c0.x += ddx; c0.y += ddy; cb.x += ddx; cb.y += ddy;
      }
      // keep inside the section
      for (let i = 1; i < all.length; i++) {
        const p = all[i];
        if (p.x < 10) p.x = 10; else if (p.x > W - 10) p.x = W - 10;
        if (p.y > H - 10) { p.y = H - 10; p.px += (p.x - p.px) * .2; }
        if (p.y < 0) p.y = 0;
      }
    }
    turn();
  }

  // spin and tilt, advanced once per physics step so the speed is the same on every screen
  function turn() {
    const { c0, ux, uy } = frame();
    const cx = c0.x + ux * (CLIP + BH / 2), cy = c0.y + uy * (CLIP + BH / 2);

    // spin around the strap from sideways motion (that's the "3D" swing)
    const vx = lastC ? cx - lastC.x : 0;
    lastC = { x: cx, y: cy };
    const base = flipped ? 180 : 0;
    const target = base + 360 * Math.round((yaw - base) / 360);
    yawV += vx * .13 - (yaw - target) * .011;
    yawV *= .935;
    yaw += yawV;

    // hover tilt (local badge coords)
    if (!drag) {
      const rx = mouse.x - cx, ry = mouse.y - cy;
      const lx = (rx * uy - ry * ux) / BW + .5;
      const ly = (rx * ux + ry * uy) / BH + .5;
      hover = lx > -0.05 && lx < 1.05 && ly > -0.05 && ly < 1.05;
      if (hover) { hp.x = lx; hp.y = ly; }
    }
    const tx = hover && !drag ? (hp.y - .5) * -20 : 0;
    const ty = hover && !drag ? (hp.x - .5) * 24 : 0;
    tiltX += (tx - tiltX) * .08; tiltY += (ty - tiltY) * .08;
  }

  let lastShine = '';
  function render(k = 1) {
    const mix = (a, b) => a + (b - a) * k;
    const all = pts.concat(cb), q = snap ? all.map((p, i) => ({ x: mix(snap.p[i].x, p.x), y: mix(snap.p[i].y, p.y) })) : all;
    const c0 = q[N], end = q[N + 1], len = Math.hypot(end.x - c0.x, end.y - c0.y) || 1;
    const ux = (end.x - c0.x) / len, uy = (end.y - c0.y) / len, ang = Math.atan2(ux, uy);
    const cx = c0.x + ux * (CLIP + BH / 2), cy = c0.y + uy * (CLIP + BH / 2);
    const ry = snap ? mix(snap.yaw, yaw) + mix(snap.tiltY, tiltY) : yaw + tiltY, rx = snap ? mix(snap.tiltX, tiltX) : tiltX;

    badge.style.transform = `translate3d(${(cx - BW / 2).toFixed(2)}px,${(cy - BH / 2).toFixed(2)}px,0) rotate(${(-ang).toFixed(4)}rad)`;
    inner.style.transform = `perspective(1100px) rotateY(${ry.toFixed(3)}deg) rotateX(${rx.toFixed(3)}deg)`;

    // glossy highlight follows cursor / spin
    const so = hover || drag ? 1 : Math.min(1, Math.abs(yawV) / 6);
    const mx = (hover ? hp.x : .5 + Math.sin(yaw * Math.PI / 180) * .5) * 100;
    // repaint the shine only when it really changes
    const my = (hover ? hp.y : .3) * 100, key = so.toFixed(1) + '|' + Math.round(mx / 2) + '|' + Math.round(my / 2);
    if (key !== lastShine) {
      lastShine = key;
      [front, back].forEach(f => {
        f.style.setProperty('--so', so.toFixed(1));
        f.style.setProperty('--mx', mx.toFixed(0) + '%');
        f.style.setProperty('--my', my.toFixed(0) + '%');
      });
    }

    drawStrap(q);
  }

  const TXT = 'ZACK TAN ✦ DESIGNER ✦ ';
  function drawStrap(p) {
    const c0 = p[N];
    ctx.clearRect(anchor.x - CW / 2, 0, CW, CH);
    const path = () => {
      ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y);
      for (let i = 1; i < N; i++) {
        const mx = (p[i].x + p[i + 1].x) / 2, my = (p[i].y + p[i + 1].y) / 2;
        ctx.quadraticCurveTo(p[i].x, p[i].y, mx, my);
      }
      ctx.lineTo(p[N].x, p[N].y);
    };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.save(); ctx.translate(5, 8); path(); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 22; ctx.stroke(); ctx.restore();
    path(); ctx.strokeStyle = '#0b0c11'; ctx.lineWidth = 25; ctx.stroke();
    path(); ctx.strokeStyle = '#d4ff2e'; ctx.lineWidth = 21; ctx.stroke();

    // printed text along the strap
    const lens = [0];
    for (let i = 1; i <= N; i++) lens.push(lens[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y));
    const total = lens[N];
    ctx.fillStyle = '#0b0c11'; ctx.font = '800 11px Archivo, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let d = 34, ci = 0, si = 1;
    while (d < total - 26) {
      const ch = TXT[ci % TXT.length]; const w = ctx.measureText(ch).width + 1.2;
      while (si < N && lens[si] < d) si++;
      const a = p[si - 1], b = p[si], t = (d - lens[si - 1]) / ((lens[si] - lens[si - 1]) || 1);
      ctx.save();
      ctx.translate(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
      ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
      ctx.fillText(ch, 0, 0); ctx.restore();
      d += w; ci++;
    }
    // metal ring
    ctx.beginPath(); ctx.arc(c0.x, c0.y, 8, 0, Math.PI * 2);
    ctx.strokeStyle = '#0b0c11'; ctx.lineWidth = 7; ctx.stroke();
    ctx.strokeStyle = '#d9dbe2'; ctx.lineWidth = 4; ctx.stroke();
  }

  function loop(t) {
    if (!running) return;
    const dt = Math.min(50, t - (lastT || t)); lastT = t; acc += dt;
    while (acc >= 1000 / 60) { step(); acc -= 1000 / 60; }
    render(acc * 60 / 1000);
    requestAnimationFrame(loop);
  }

  /* input */
  badge.addEventListener('pointerdown', e => {
    e.preventDefault();
    badge.setPointerCapture(e.pointerId);
    mouse = local(e); hand = { ...mouse };
    const { c0, ux, uy } = frame();
    const rx = mouse.x - c0.x, ry = mouse.y - c0.y;
    drag = { t: Math.max(0, Math.min(1, (rx * ux + ry * uy) / L)), s: rx * uy - ry * ux };
    badge.classList.add('drag');
    // double click / double tap = flip
    const now = performance.now();
    if (now - lastDown < 320 && downPos && Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) < 20) {
      flipped = !flipped; yawV += flipped ? 9 : -9; lastDown = 0;
    } else lastDown = now;
    downPos = { x: e.clientX, y: e.clientY };
  });
  const release = () => { drag = null; badge.classList.remove('drag'); };
  badge.addEventListener('pointerup', release);
  badge.addEventListener('pointercancel', release);
  addEventListener('pointermove', e => { mouse = local(e); }, { passive: true });

  /* lifecycle */
  measure(); build(); render();
  new ResizeObserver(() => { measure(); build(); }).observe(layer);
  new IntersectionObserver(([en]) => {
    if (en.isIntersecting && !running) {
      running = true; lastT = 0;
      if (!entered) {               // swing in from the side the first time
        entered = true;
        pts.forEach((p, i) => { p.x += (i / N) * 90; p.px = p.x; });
        cb.x += 170; cb.px = cb.x;
      }
      requestAnimationFrame(loop);
    } else if (!en.isIntersecting) running = false;
  }, { threshold: 0 }).observe(section);
})();
