// Light / dark switch. Follows the system until the visitor picks one.
(() => {
  const root = document.documentElement;
  const button = document.querySelector('.theme');
  const system = matchMedia('(prefers-color-scheme: dark)');
  const saved = () => { try { return localStorage.getItem('theme'); } catch { return null; } };

  function apply(theme) {
    root.dataset.theme = theme;
    button.setAttribute('aria-checked', theme === 'dark');
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#090b10' : '#f2f2f7';
  }
  apply(root.dataset.theme);
  button.addEventListener('click', () => {
    const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', theme); } catch {}
    apply(theme);
  });
  system.addEventListener('change', e => { if (!saved()) apply(e.matches ? 'dark' : 'light'); });
})();

// Pointer light on the project cards
document.addEventListener('pointermove', e => {
  const card = e.target.closest?.('.project');
  if (!card) return;
  const r = card.getBoundingClientRect();
  card.style.setProperty('--x', `${e.clientX - r.left}px`);
  card.style.setProperty('--y', `${e.clientY - r.top}px`);
});

// Projects / About as one page: the thumb glides across and the views slide sideways.
// Both addresses stay real pages, so links, search engines and no-JS visitors still work.
(() => {
  const tabs = document.querySelector('.tabs');
  const thumb = tabs.querySelector('.thumb');
  const links = [...tabs.querySelectorAll('a')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const pathOf = url => new URL(url, location.href).pathname.replace(/index\.html$/, '');
  const paths = links.map(a => pathOf(a.href));
  const linkFor = path => links[paths.indexOf(path)];
  const META = ['link[rel="canonical"]', 'meta[name="description"]'];

  let current = pathOf(location.href);
  if (!linkFor(current)) return;

  const view = doc => ({
    main: doc.querySelector('main'),
    title: doc.title,
    meta: META.map(q => doc.querySelector(q)?.outerHTML),
    scroll: 0,
  });
  const views = { [current]: Promise.resolve(view(document)) };
  const load = path => views[path] ??= fetch(path)
    .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(html => {
      const v = view(new DOMParser().parseFromString(html, 'text/html'));
      if (!v.main) throw new Error('no content');
      // fetch the images ahead of time so nothing pops in during the slide
      v.main.querySelectorAll('img:not([loading="lazy"])').forEach(i => { new Image().src = i.getAttribute('src'); });
      return v;
    })
    .catch(err => { delete views[path]; throw err; });

  // --- thumb
  const place = a => ({ left: a.offsetLeft + 3, width: a.offsetWidth - 6 });
  const px = p => ({ left: `${p.left}px`, width: `${p.width}px` });
  const rest = () => Object.assign(thumb.style, px(place(linkFor(current))));
  rest();
  tabs.classList.add('ready');
  new ResizeObserver(rest).observe(tabs);

  function glide(to) {
    const box = tabs.getBoundingClientRect(), t = thumb.getBoundingClientRect();
    const a = { left: t.left - box.left, width: t.width }, b = place(to);
    thumb.getAnimations().forEach(x => x.cancel());
    Object.assign(thumb.style, px(b));
    if (calm.matches) return;
    // stretches like a drop while it travels, then settles with a small overshoot
    const left = Math.min(a.left, b.left), right = Math.max(a.left + a.width, b.left + b.width);
    const past = b.left > a.left ? 2 : -2;
    thumb.animate([
      { ...px(a), transform: 'scaleY(1)', easing: 'cubic-bezier(.4, 0, .7, 1)' },
      { ...px({ left: left + (right - left) * .08, width: (right - left) * .84 }), transform: 'scaleY(.9)', offset: .38, easing: 'cubic-bezier(.2, .7, .3, 1)' },
      { ...px({ left: b.left + past, width: b.width }), transform: 'scaleY(1.03)', offset: .76, easing: 'ease-in-out' },
      { ...px(b), transform: 'scaleY(1)' },
    ], { duration: 460 });
  }

  // --- views
  let finish = () => {};
  let turn = 0;

  async function go(path, { push = true, restore = false } = {}) {
    if (path === current) { scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); return; }
    const mine = ++turn;
    let from, to;
    try { [from, to] = await Promise.all([load(current), load(path)]); }
    catch { location.href = path; return; }
    if (mine !== turn) return;
    finish();

    const forward = paths.indexOf(path) > paths.indexOf(current);
    const old = from.main, next = to.main;
    from.scroll = scrollY;
    const rect = old.getBoundingClientRect();
    const target = restore ? to.scroll : 0;

    glide(linkFor(path));
    links.forEach(a => a.removeAttribute('aria-current'));
    linkFor(path).setAttribute('aria-current', 'page');
    current = path;
    if (push) { history.scrollRestoration = 'manual'; history.pushState(null, '', path); }
    document.title = to.title;
    META.forEach((q, i) => { if (to.meta[i]) document.querySelector(q).outerHTML = to.meta[i]; });

    old.after(next);
    // lift the old view out of the page, exactly where it was on screen
    Object.assign(old.style, { position: 'absolute', margin: 0, left: `${rect.left}px`, width: `${rect.width}px`, top: `${rect.top + target}px` });
    old.inert = true;
    scrollTo({ top: target, behavior: 'instant' });

    const done = () => { finish = () => {}; old.remove(); old.removeAttribute('style'); old.inert = false; };
    if (calm.matches) { done(); return; }
    const side = forward ? 1 : -1;
    const timing = { duration: 480, easing: 'cubic-bezier(.32, .72, 0, 1)' };
    const moves = [
      old.animate([{ transform: 'none' }, { transform: `translateX(${-100 * side}vw)` }], { ...timing, fill: 'forwards' }),
      next.animate([{ transform: `translateX(${100 * side}vw)` }, { transform: 'none' }], timing),
    ];
    finish = () => { moves.forEach(m => { m.onfinish = null; m.cancel(); }); done(); };
    moves[0].onfinish = () => finish();
  }

  document.addEventListener('click', e => {
    const a = e.target.closest?.('a');
    if (!a || a.target || a.hasAttribute('download') || a.origin !== location.origin) return;
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const path = pathOf(a.href);
    if (!linkFor(path)) return;
    e.preventDefault();
    go(path);
  });
  addEventListener('popstate', () => { const path = pathOf(location.href); if (path !== current) go(path, { push: false, restore: true }); });

  // have the other view ready before it is asked for
  (window.requestIdleCallback ?? (f => setTimeout(f, 300)))(() => paths.forEach(p => load(p).catch(() => {})));
})();

// Real edge refraction on the nav bar. Only Chromium can use an SVG filter as a
// backdrop-filter; Safari and Firefox keep the frosted glass from the stylesheet.
(() => {
  const nav = document.querySelector('.nav');
  const chromium = navigator.userAgentData?.brands?.some(b => b.brand === 'Chromium');
  if (!nav || !chromium || matchMedia('(prefers-reduced-transparency: reduce)').matches) return;

  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0';
  document.body.append(svg);

  function build() {
    const w = nav.offsetWidth, h = nav.offsetHeight, radius = h / 2, bezel = 20;
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const ctx = canvas.getContext('2d');
    const map = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const cx = Math.min(Math.max(x + .5, radius), w - radius);
        const dx = x + .5 - cx, dy = y + .5 - radius;
        const dist = Math.hypot(dx, dy) || 1;
        const depth = Math.min(Math.max((radius - dist) / bezel, 0), 1);
        const bend = (1 - depth) ** 2;
        const i = (y * w + x) * 4;
        map.data[i] = 128 - (dx / dist) * bend * 127;
        map.data[i + 1] = 128 - (dy / dist) * bend * 127;
        map.data[i + 2] = 128;
        map.data[i + 3] = 255;
      }
    }
    ctx.putImageData(map, 0, 0);
    svg.innerHTML = `<filter id="lens" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="soft"/>
      <feImage href="${canvas.toDataURL()}" x="0" y="0" width="${w}" height="${h}" result="map"/>
      <feDisplacementMap in="soft" in2="map" scale="56" xChannelSelector="R" yChannelSelector="G"/>
    </filter>`;
    nav.classList.add('lens');
  }
  build();
  let timer;
  addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(build, 150); });
})();
