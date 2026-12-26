(() => {
  const root = document.documentElement;
  const desktop = matchMedia('(any-pointer: fine) and (forced-colors: none)');
  const rail = document.createElement('div');
  const thumb = rail.appendChild(document.createElement('div'));
  rail.className = 'scroll-track';
  rail.setAttribute('aria-hidden', 'true');
  let range, travel, offset;

  function sync() {
    if (!rail.isConnected) return;
    const height = root.clientHeight;
    range = root.scrollHeight - height;
    rail.hidden = range <= 0;
    const size = Math.max(44, height * height / root.scrollHeight);
    travel = Math.max(0, height - size);
    thumb.style.height = size + 'px';
    thumb.style.transform = 'translateY(' + travel * Math.min(1, Math.max(0, scrollY / (range || 1))) + 'px)';
  }
  function seek(event) {
    if (!rail.hasPointerCapture(event.pointerId) || !travel) return;
    scrollTo({top: (event.clientY - offset) * range / travel, behavior: 'instant'});
  }
  rail.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    rail.setPointerCapture(event.pointerId);
    const rect = thumb.getBoundingClientRect();
    offset = event.target === thumb ? event.clientY - rect.top : rect.height / 2;
    seek(event);
  });
  rail.addEventListener('pointermove', seek);
  const observer = new ResizeObserver(sync);
  function setup() {
    observer.disconnect();
    rail.remove();
    root.classList.remove('custom-scroll');
    if (!desktop.matches) return;
    root.classList.add('custom-scroll');
    if (root.clientWidth !== innerWidth) {
      root.classList.remove('custom-scroll');
      return;
    }
    document.body.append(rail);
    observer.observe(document.body);
    observer.observe(root);
    sync();
  }
  desktop.addEventListener('change', setup);
  window.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  setup();
})();
