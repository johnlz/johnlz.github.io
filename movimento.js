(() => {
  const root = document.documentElement;
  const key = 'joaol-portfolio-theme';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const system = matchMedia('(prefers-color-scheme: dark)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const toggle = document.querySelector('.theme-toggle');
  const progress = document.querySelector('.read-progress');
  const reactive = document.querySelectorAll('[data-reactive]');
  const contact = document.querySelector('.contact-panel');
  const header = document.querySelector('.site-header');
  const links = [...header.querySelectorAll('nav a')];
  const sections = links.map(link => document.querySelector(link.hash));
  let transition;
  let requestedTheme;
  let scrollFrame = 0;
  const activeReveals = new Set();
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function theme() {
    return root.dataset.theme || (system.matches ? 'dark' : 'light');
  }

  function refreshThemeButton() {
    const dark = theme() === 'dark';
    toggle.setAttribute('aria-pressed', String(dark));
    toggle.querySelector('.theme-label').textContent = dark ? 'Escuro' : 'Claro';
  }

  toggle.addEventListener('click', () => setTheme((requestedTheme || theme()) === 'dark' ? 'light' : 'dark'));
  document.addEventListener('portfolio:theme', event => setTheme(event.detail));
  function setTheme(value) {
    requestedTheme = value;
    const next = requestedTheme;
    function apply() {
      if (requestedTheme !== next) return;
      root.dataset.theme = next;
      try { localStorage.setItem(key, next); } catch {}
      requestedTheme = undefined;
      refreshThemeButton();
    }
    if (reduced.matches || typeof document.startViewTransition !== 'function' ||
        !CSS.supports('selector(::view-transition-new(root))')) {
      apply();
      return;
    }
    transition?.skipTransition();
    root.dataset.themeSweep = '';
    const current = document.startViewTransition(apply);
    transition = current;
    current.ready.catch(() => {});
    current.finished.catch(() => {}).finally(() => {
      if (transition !== current) return;
      delete root.dataset.themeSweep;
      transition = undefined;
    });
  }
  refreshThemeButton();
  toggle.hidden = false;
  system.addEventListener('change', refreshThemeButton);

  function renderScroll() {
    scrollFrame = 0;
    const y = scrollY;
    const page = Math.max(1, root.scrollHeight - innerHeight);
    const rect = contact.getBoundingClientRect();
    const marker = header.offsetHeight + innerHeight * .28;
    let current = -1;
    for (const [index, section] of sections.entries()) {
      if (section.getBoundingClientRect().top <= marker) current = index;
    }
    if (y >= page - 2) {
      const hashIndex = links.findIndex(link => link.hash === location.hash);
      current = hashIndex >= 0 && sections[hashIndex].getBoundingClientRect().top >= header.offsetHeight - 2
        ? hashIndex : links.length - 1;
    }
    for (const [index, link] of links.entries()) {
      if (index === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    if (reduced.matches) return;
    progress.style.setProperty('--progress-value', clamp(y / page, 0, 1));
    if (rect.bottom > 0 && rect.top < innerHeight) {
      const depth = clamp((innerHeight - rect.top) / (innerHeight + rect.height), 0, 1);
      contact.style.setProperty('--end-y', (10 - depth * 19) + 'deg');
      contact.style.setProperty('--end-x', (depth * 9 - 5) + 'deg');
    }
  }

  function readScroll() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(renderScroll);
  }

  progress.hidden = reduced.matches;
  if ('ResizeObserver' in window) {
    const sizeObserver = new ResizeObserver(() => {
      root.style.setProperty('--bar-height', header.offsetHeight + 'px');
      readScroll();
    });
    sizeObserver.observe(header);
    sizeObserver.observe(document.body);
  }
  window.addEventListener('hashchange', readScroll);
  window.addEventListener('scroll', readScroll, {passive:true});
  window.addEventListener('resize', readScroll, {passive:true});
  readScroll();

  if ('IntersectionObserver' in window && 'animate' in Element.prototype) {
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        if (reduced.matches || target.contains(document.activeElement)) continue;
        const layers = target.matches('.practice-row')
          ? [target.querySelector('.card-art'), target.querySelector('h3'), target.querySelector('.practice-info')]
          : target.matches('.section-head') ? [...target.children] : [target];
        for (const [index, layer] of layers.entries()) {
          if (!layer || layer.contains(document.activeElement)) continue;
          const axis = target.matches('.practice-row') ? 'x' : 'y';
          const from = axis === 'x' ? '-16px 0' : '0 22px';
          const animation = layer.animate(
            [{ opacity:.64, translate:from },{ opacity:1, translate:'0' }],
            { delay:index * 58, duration:620, easing:'cubic-bezier(.18,.68,.23,1)' }
          );
          activeReveals.add(animation);
          animation.onfinish = animation.oncancel = () => activeReveals.delete(animation);
        }
      }
    }, {threshold:.16});
    for (const item of document.querySelectorAll('[data-reveal]')) {
      if (item.getBoundingClientRect().top >= innerHeight) observer.observe(item);
    }
  }

  function canReact(event) {
    return !reduced.matches && fine.matches && event.pointerType !== 'touch';
  }

  const decoders = new Map();
  function decode(code) {
    if (reduced.matches || decoders.has(code)) return;
    const original = code.textContent;
    const symbols = '01{}<>/[]';
    const face = document.createElement('span');
    face.setAttribute('aria-hidden','true');
    const label = document.createElement('span');
    label.className = 'sr-only';
    label.textContent = original;
    code.replaceChildren(label,face);
    let step = 0;
    function finish() {
      clearInterval(decoders.get(code));
      decoders.delete(code);
      code.textContent = original;
    }
    function update() {
      if (reduced.matches || step >= 8) return finish();
      face.textContent = Array.from(original, (char,index) =>
        index < step*original.length/8 ? char : symbols[(index*5+step*7)%symbols.length]
      ).join('');
      step++;
    }
    decoders.set(code,setInterval(update,46));
    update();
  }
  for (const code of document.querySelectorAll('.practice-info code')) {
    const row = code.closest('article');
    row.addEventListener('pointerenter',event => {
      if (canReact(event)) decode(code);
    });
    row.addEventListener('focusin',() => decode(code));
  }

  function resetPanel(panel) {
    delete panel.dataset.lit;
    panel.style.removeProperty('--gx');
    panel.style.removeProperty('--gy');
  }
  for (const panel of reactive) {
    panel.addEventListener('pointermove', (event) => {
      if (!canReact(event)) return;
      const rect = panel.getBoundingClientRect();
      const x = (event.clientX-rect.left)/rect.width;
      const y = (event.clientY-rect.top)/rect.height;
      panel.style.setProperty('--rx', x*100 + '%');
      panel.style.setProperty('--ry', y*100 + '%');
      panel.style.setProperty('--gx', (x-.5)*27 + 'px');
      panel.style.setProperty('--gy', (y-.5)*21 + 'px');
      panel.dataset.lit = '';
    }, {passive:true});
    panel.addEventListener('pointerleave', () => resetPanel(panel));
    panel.addEventListener('pointercancel', () => resetPanel(panel));
  }

  function resetPointerEffects() {
    for (const panel of reactive) resetPanel(panel);
  }

  fine.addEventListener('change', resetPointerEffects);
  reduced.addEventListener('change', (event) => {
    document.dispatchEvent(new CustomEvent('portfolio:motionchange', { detail: event.matches }));
    progress.hidden = event.matches;
    if (event.matches) {
      transition?.skipTransition();
      for (const animation of activeReveals) animation.cancel();
      cancelAnimationFrame(scrollFrame);
      scrollFrame = 0;
      contact.style.removeProperty('--end-y');
      contact.style.removeProperty('--end-x');
      resetPointerEffects();
    } else {
      readScroll();
    }
  });
})();
