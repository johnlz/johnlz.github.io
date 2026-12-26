(() => {
  const endpoint = 'https://johnlz-now.joaoluiznascimento268.workers.dev/now';
  const link = document.querySelector('.listening');
  if (!endpoint || !link) return;

  const title = link.querySelector('strong');
  const artists = link.querySelector('.artists');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const record = document.querySelector('.record');
  function syncMotion() {
    record.disabled = !motion.matches;
    const label = record.disabled ? 'Disco de vinil' : record.classList.contains('paused')
      ? 'Retomar animação do disco' : 'Pausar animação do disco';
    record.setAttribute('aria-label', label);
    record.title = label;
  }
  record.addEventListener('click', () => {
    record.classList.toggle('paused');
    syncMotion();
  });
  motion.addEventListener('change', syncMotion);
  syncMotion();
  let timer, request, retryAt = 0;

  const cover = record.querySelector('.cover');
  const timing = link.querySelector('.timing');
  const elapsed = timing.querySelector('.elapsed');
  const duration = timing.querySelector('.duration');
  const fill = timing.querySelector('i');
  let tick;
  const clock = ms => Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0');

  function syncClock(track) {
    clearTimeout(tick);
    const total = track.duration_ms;
    timing.hidden = !(Number.isFinite(total) && total > 0 && Number.isFinite(track.progress_ms));
    if (timing.hidden) return;
    const age = Math.max(0, (track.served_at - track.sampled_at) || 0);
    const start = performance.now() - track.progress_ms - age;
    duration.textContent = clock(total);
    function draw() {
      const position = Math.min(total, Math.max(0, performance.now() - start));
      elapsed.textContent = clock(position);
      fill.style.transform = 'scaleX(' + position / total + ')';
      if (position < total && !document.hidden && !link.hidden)
        tick = setTimeout(draw, 1000 - position % 1000 + 5);
    }
    draw();
  }

  cover.addEventListener('load', () => { cover.hidden = !cover.hasAttribute('src'); });
  cover.addEventListener('error', () => { cover.hidden = true; });

  let artworkRequest;
  let artworkKey = '';
  const isCover = url => /^https:\/\/(?:i\.scdn\.co|image-cdn-[a-z0-9-]+\.spotifycdn\.com)\/image\/[a-z0-9]+$/i.test(url);
  async function syncCover(track, href) {
    const direct = isCover(track.cover) ? track.cover : '';
    const key = track.id + direct;
    if (artworkKey === key) return;
    artworkKey = key;
    artworkRequest?.abort();
    cover.hidden = true;
    cover.removeAttribute('src');
    if (direct) {
      cover.src = direct;
      return;
    }
    const controller = artworkRequest = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7500);
    try {
      const response = await fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent(href), {
        credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal
      });
      if (!response.ok) return;
      const { thumbnail_url } = await response.json();
      if (artworkRequest === controller && artworkKey === key && isCover(thumbnail_url)) {
        cover.src = thumbnail_url;
      }
    } catch {
      if (artworkRequest === controller) artworkKey = '';
    } finally {
      clearTimeout(timeout);
    }
  }

  function render(track) {
    if (!track?.playing || !/^[a-zA-Z0-9]{22}$/.test(track.id) ||
        typeof track.title !== 'string' || !track.title.trim() ||
        typeof track.artists !== 'string' || !track.artists.trim()) {
      link.hidden = true;
      return;
    }
    const href = 'https://open.spotify.com/track/' + track.id;
    const changed = link.hidden || link.href !== href;
    syncCover(track, href);
    link.href = href;
    title.textContent = track.title;
    artists.textContent = track.artists;
    link.hidden = false;
    syncClock(track);
    if (changed && motion.matches && link.animate) {
      link.animate([
        { opacity: 0, transform: 'translateY(7px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ], { duration: 420, easing: 'cubic-bezier(.18,.72,.2,1)' });
    }
  }

  async function update() {
    clearTimeout(timer);
    request?.abort();
    request = null;
    if (document.hidden || !navigator.onLine) {
      clearTimeout(tick);
      if (!navigator.onLine) link.hidden = true;
      return;
    }
    if (retryAt > Date.now()) {
      timer = setTimeout(update, retryAt - Date.now());
      return;
    }
    const controller = request = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    let delay = 10000;
    try {
      const response = await fetch(endpoint, {
        signal: controller.signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer'
      });
      if (!response.ok) {
        delay = Math.min(86400, Math.max(30, Number(response.headers.get('Retry-After')) || 60)) * 1000;
        throw Error();
      }
      const track = await response.json();
      if (request !== controller) return;
      render(track);
    } catch {
      if (request === controller) link.hidden = true;
      delay = Math.max(30000, delay);
    } finally {
      clearTimeout(timeout);
      if (request === controller && !document.hidden && navigator.onLine) {
        retryAt = delay > 10000 ? Date.now() + delay : 0;
        timer = setTimeout(update, delay);
      }
    }
  }
  document.addEventListener('visibilitychange', update);
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  update();
})();
