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
document.querySelectorAll('.project').forEach(card => {
  card.addEventListener('pointermove', e => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--x', `${e.clientX - r.left}px`);
    card.style.setProperty('--y', `${e.clientY - r.top}px`);
  });
});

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
