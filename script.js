// Viewer: tap any poster or video to see it large. Arrow keys / buttons move within the same section.
const dlg = document.querySelector('#viewer'), stage = dlg.querySelector('.stage'), cap = dlg.querySelector('.name');
const items = [...document.querySelectorAll('.item')];
let list = [], at = 0;

function show(i) {
  at = (i + list.length) % list.length;
  const it = list[at], src = it.dataset.full;
  const isVideo = src.endsWith('.mp4');
  const el = document.createElement(isVideo ? 'video' : 'img');
  if (isVideo) Object.assign(el, { controls: true, autoplay: true, loop: true, playsInline: true, poster: it.querySelector('video').poster });
  else el.alt = it.querySelector('img').alt;
  el.src = src;
  stage.replaceChildren(el);
  cap.textContent = it.querySelector('.cap').firstChild.textContent.trim();
}
items.forEach(it => {
  it.addEventListener('click', () => {
    const v = it.querySelector('video'); if (v) v.pause();
    list = items.filter(x => x.closest('section') === it.closest('section'));
    show(list.indexOf(it));
    dlg.showModal(); document.body.classList.add('lock');
  });
  // silent preview while the mouse is over a video
  const v = it.querySelector('video');
  if (v && matchMedia('(hover:hover)').matches) {
    it.addEventListener('mouseenter', () => { v.play().then(() => it.classList.add('on')).catch(() => {}); });
    it.addEventListener('mouseleave', () => { v.pause(); it.classList.remove('on'); });
  }
});
dlg.querySelector('.x').onclick = () => dlg.close();
dlg.querySelector('.prev').onclick = () => show(at - 1);
dlg.querySelector('.next').onclick = () => show(at + 1);
stage.addEventListener('click', e => { if (e.target === stage) dlg.close(); });
dlg.addEventListener('keydown', e => {
  if (e.target.tagName === 'VIDEO') return;       // arrows seek inside a focused video
  if (e.key === 'ArrowLeft') show(at - 1);
  if (e.key === 'ArrowRight') show(at + 1);
});
dlg.addEventListener('close', () => { stage.replaceChildren(); document.body.classList.remove('lock'); });
document.querySelector('#yr').textContent = new Date().getFullYear();

// Full-screen menu, same behaviour as the ZENKI site
(() => {
  const q = s => document.querySelector(s), fm = q('#fmenu'), burger = q('#burger'), rows = [...document.querySelectorAll('.fm-list a')];
  const links = [...document.querySelectorAll('.menu a')];
  const hints = { posters: 'Cars, gaming & events', videos: 'Promos, reels & animation', earlier: 'Where I started', webapp: 'Websites & calculator', about: 'Meet the designer', contact: "Let's collaborate" };
  const id = a => a.getAttribute('href').slice(1);
  let here = 'posters';
  const select = a => { rows.forEach(x => x.classList.toggle('sel', x === a)); q('#fmHint').textContent = hints[id(a)]; };
  const open = () => {
    fm.classList.add('open'); fm.setAttribute('aria-hidden', 'false'); burger.setAttribute('aria-expanded', 'true'); document.body.classList.add('locked');
    const cur = rows.find(a => id(a) === here) || rows[0];
    select(cur); setTimeout(() => cur.focus({ preventScroll: true }), 300);
  };
  const close = () => { fm.classList.remove('open'); fm.setAttribute('aria-hidden', 'true'); burger.setAttribute('aria-expanded', 'false'); document.body.classList.remove('locked'); };
  burger.addEventListener('click', open);
  q('#fmClose').addEventListener('click', () => { close(); burger.focus(); });
  rows.forEach(a => {
    a.addEventListener('mouseenter', () => { select(a); a.focus({ preventScroll: true }); });
    a.addEventListener('focus', () => select(a));
    a.addEventListener('click', close);
  });
  addEventListener('keydown', e => {
    if (!fm.classList.contains('open')) return;
    if (e.key === 'Escape') { close(); burger.focus(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const i = rows.findIndex(a => a.classList.contains('sel'));
      const n = rows[(i + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length];
      select(n); n.focus({ preventScroll: true });
    }
  });
  // highlight the section being read
  const spy = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    here = e.target.id; links.forEach(l => l.classList.toggle('active', id(l) === here));
  }), { rootMargin: '-45% 0px -50% 0px' });
  ['hero', ...rows.map(id)].forEach(x => spy.observe(q('#' + x)));
})();

// Cut-out lettering: every letter of the name, every word of a heading, is its own scrap
(() => {
  const R = [-4, 3, -2, 5, -3, 2], Y = ['0em', '-.05em', '.04em', '-.02em'];
  const CP = ['polygon(4% 6%,100% 0,95% 94%,0 100%)', 'polygon(0 0,95% 7%,100% 100%,5% 92%)', 'polygon(6% 0,100% 9%,94% 100%,0 90%)'];
  const INK = ['#0b0c11', '#fff'], PAPER = ['#ecebe3', '#0b0c11'], LIME = ['#d4ff2e', '#0b0c11'];
  const scraps = (el, parts, looks) => {
    parts.forEach((t, i) => {
      const s = document.createElement('span'); s.className = 'w'; s.textContent = t;
      const [b, c] = looks[i % looks.length];
      s.style.cssText = `--i:${i};--r:${R[i % 6]}deg;--y:${Y[i % 4]};--cp:${CP[i % 3]};--b:${b};--c:${c}`;
      el.append(s, el.matches('h2') ? ' ' : '');
    });
    el.classList.add('cut');
  };
  const [l1, l2] = document.querySelectorAll('.ln');
  scraps(l1, [...l1.dataset.letters], [INK, PAPER, INK, INK]);
  scraps(l2, [...l2.dataset.letters], [PAPER, INK, PAPER]);
  document.querySelectorAll('h2').forEach(h => {
    const words = h.textContent.trim().split(/\s+/); h.textContent = '';
    scraps(h, words, h.closest('#videos') ? [INK, LIME] : h.closest('.contact') ? [INK, PAPER] : [PAPER, LIME]);
  });
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }));
  document.querySelectorAll('.cut').forEach(el => io.observe(el));
})();
