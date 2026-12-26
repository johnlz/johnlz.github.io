(() => {
  const map = document.querySelector('.map');
  const field = map.querySelector('.map-field');
  const canvas = field.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const label = map.querySelector('.map-caption strong');
  const areas = [...document.querySelectorAll('.practice-row')];
  const buttons = [...document.querySelectorAll('[data-map]')];
  const view = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const tau = Math.PI * 2;
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const count = 16;

  const layouts = Array.from({ length: 4 }, (_, mode) => Array.from({ length: count }, (_, index) => {
    const angle = index / count * tau;
    const color = index % 4;
    if (mode === 0) {
      if (index < 3) return [-.25, index * .34 - .49, 0, .72, .07, .49, -.16, index + 1];
      if (index < 9) return [ .68, -.54 + Math.floor((index - 3) / 2) * .31, ((index - 3) % 2 - .5) * .48, .15, .075, .17, -.16, color];
      return [ .03 + (index - 9) * .2 - .68, -.65, -.68, .062, .055, .1, 0, color];
    }
    if (mode === 1) {
      if (index === 0) return [0, .13, 0, .29, .29, .29, .21, 3];
      const ring = .77 + (index % 2) * .27;
      return [Math.cos(angle) * ring, -.23 + .3 * Math.sin(angle * 3), Math.sin(angle) * ring, .115, .105, .115, -angle, color];
    }
    if (mode === 2) {
      return [1.04 * Math.sin(angle), .25 * Math.cos(angle), .78 * Math.sin(2 * angle),
        .13, .085, .115, Math.cos(angle * 2) * .6, color];
    }
    const col = index % 4;
    const row = Math.floor(index / 4);
    const block = (1 + (row + col * 2) % 4) * .11;
    return [(col - 1.5) * .49, -.77 + block, (row - 1.5) * .49, .205, block, .205, 0, (row + col + 1) % 4];
  }));
  const palette = [
    [251, 163, 105],
    [253, 235, 193],
    [140, 166, 250],
    [232, 105, 80]
  ];
  const faces = [
    [[0,1,3,2], [0,0,-1]], [[4,6,7,5], [0,0,1]],
    [[0,4,5,1], [0,-1,0]], [[2,3,7,6], [0,1,0]],
    [[0,2,6,4], [-1,0,0]], [[1,5,7,3], [1,0,0]]
  ];

  let state = layouts[0].map(entry => [...entry.slice(0,7), ...palette[entry[7]]]);
  let source = state.map(entry => [...entry]);
  let goal = state;
  let selected = 0;
  let phase = 1;
  let width = 1, height = 1;
  let frame = 0, previous = 0;
  let pointerX = 0, pointerY = 0, rotationX = 0, rotationY = 0;
  let scrollAngle = 0;
  let orbitYaw = 0, orbitPitch = 0, drag = null;
  let active = false;
  let minimize = view.matches;

  function draw() {
    ctx.clearRect(0, 0, width, height);
    const phaseYaw = -.59 + orbitYaw + rotationX * .61 + scrollAngle * .45;
    const phasePitch = .48 + orbitPitch + rotationY * .24 + scrollAngle * .16;
    const cy = Math.cos(phaseYaw), sy = Math.sin(phaseYaw);
    const cp = Math.cos(phasePitch), sp = Math.sin(phasePitch);
    const zoom = Math.min(width * .35, height * .39);
    const projected = [];
    const centers = [];

    function rotate(x, y, z) {
      const ax = x * cy - z * sy;
      const az = x * sy + z * cy;
      return [ax, y * cp - az * sp, y * sp + az * cp];
    }

    function project(x, y, z) {
      const [ax, ay, az] = rotate(x,y,z);
      const scale = zoom / Math.max(.6, 1 - az * .22);
      return [width / 2 + ax * scale, height * .51 - ay * scale, az];
    }

    function trace(points) {
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (const [x,y] of points.slice(1)) ctx.lineTo(x,y);
    }

    ctx.lineWidth = 1;
    ctx.strokeStyle = '#ccd9ff23';
    for (let i = -4; i <= 4; i++) {
      const x = i * .32;
      trace([project(x,-.82,-1.28),project(x,-.82,1.28)]);
      ctx.stroke();
      trace([project(-1.28,-.82,x),project(1.28,-.82,x)]);
      ctx.stroke();
    }

    for (const item of state) {
      const [x,y,z,dx,dy,dz,angle,r,g,b] = item;
      const c = Math.cos(angle), s = Math.sin(angle);
      const vertices = [];
      centers.push(project(x,y,z));
      for (let v = 0; v < 8; v++) {
        const vx = (v & 1) ? dx : -dx;
        const vy = (v & 2) ? dy : -dy;
        const vz = (v & 4) ? dz : -dz;
        vertices.push(project(x + vx*c - vz*s,y + vy,z + vx*s + vz*c));
      }

      for (const [indices, normal] of faces) {
        const [nx,ny,nz] = normal;
        const [lightX,lightY,lightZ] = rotate(nx*c-nz*s,ny,nx*s+nz*c);
        if (lightZ < -.05) continue;
        const points = indices.map(v => vertices[v]);
        const depth = points.reduce((total, point) => total + point[2],0) / 4;
        const diffuse = clamp(.58 + (-lightX*.42+lightY*.54+lightZ*.28)*.47,.42,1.17);
        const fill = [r,g,b].map(value => Math.min(255, Math.round(value * diffuse)));
        projected.push({points, depth, fill});
      }
    }

    ctx.strokeStyle = '#ffe1ad80';
    ctx.lineWidth = 1;
    if (selected === 1 || selected === 2) {
      for (let i = 0; i < centers.length; i++) {
        const next = selected === 1 ? 0 : (i + 1) % centers.length;
        if (i === next) continue;
        trace([centers[i],centers[next]]);
        ctx.stroke();
      }
    }

    projected.sort((first, second) => first.depth - second.depth);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#faeaff5c';
    ctx.lineWidth = .7;
    for (const { points, fill } of projected) {
      trace(points);
      ctx.closePath();
      ctx.fillStyle = 'rgb(' + fill.join(',') + ')';
      ctx.fill();
      ctx.stroke();
    }
  }

  function resize() {
    const bounds = field.getBoundingClientRect();
    width = Math.max(1,bounds.width);
    height = Math.max(1,bounds.height);
    const ratio = Math.min(devicePixelRatio || 1, 1.65);
    const pixelWidth = Math.round(width * ratio), pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    ctx.setTransform(canvas.width / width,0,0,canvas.height / height,0,0);
    draw();
  }

  function schedule() {
    if (!frame && active && !minimize && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    const step = previous ? Math.min(45, now - previous) : 16;
    previous = now;
    const smooth = 1 - Math.exp(-step / 125);
    const approach = (from, to) => Math.abs(to - from) < .001 ? to : from + (to - from) * smooth;
    const top = field.getBoundingClientRect().top;
    const scrollTarget = clamp((innerHeight * .5 - top - height * .5) / Math.max(innerHeight * .65, 1), -.8, .8);
    scrollAngle = approach(scrollAngle, scrollTarget);
    rotationX = approach(rotationX,pointerX);
    rotationY = approach(rotationY,pointerY);
    if (phase < 1) {
      phase = Math.min(1, phase + step / 720);
      const eased = 1 - (1 - phase) ** 3;
      const lift = Math.sin(phase * Math.PI) * .18;
      state = source.map((start, i) => start.map((value, key) => value + (goal[i][key] - value) * eased +
        (key === 1 ? lift * (i % 2 ? .7 : 1.15) : 0)));
    }
    draw();
    if (rotationX !== pointerX || rotationY !== pointerY || phase < 1 || scrollAngle !== scrollTarget) schedule();
    else previous = 0;
  }

  let pinned = 0;
  let previewTimer;
  function select(index, preview = false) {
    clearTimeout(previewTimer);
    if (!preview) pinned = index;
    if (index !== selected) {
      selected = index;
      source = state.map(entry => [...entry]);
      goal = layouts[index].map(entry => [...entry.slice(0,7), ...palette[entry[7]]]);
      phase = minimize || !active ? 1 : 0;
      label.textContent = areas[index].querySelector('h3').textContent;
      if (phase === 1) {
        state = goal;
        draw();
      } else schedule();
    }
    if (preview) return;
    for (const button of buttons) button.setAttribute('aria-pressed', String(Number(button.dataset.map) === index));
    for (const [i, area] of areas.entries()) area.toggleAttribute('data-selected', i === index);
  }

  function endPreview() {
    clearTimeout(previewTimer);
    if (selected !== pinned) select(pinned);
  }
  for (const [index, area] of areas.entries()) {
    area.addEventListener('pointerenter', event => {
      if (minimize || !fine.matches || event.pointerType === 'touch' || !active) return;
      clearTimeout(previewTimer);
      previewTimer = setTimeout(() => select(index, true), 120);
    });
    area.addEventListener('pointerleave', () => {
      clearTimeout(previewTimer);
      previewTimer = setTimeout(endPreview, 155);
    });
  }
  window.addEventListener('blur', endPreview);

  function updateCamera() {
    if (minimize) draw();
    else schedule();
  }
  field.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey ||
        !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Home') orbitYaw = orbitPitch = 0;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      orbitYaw += event.key === 'ArrowLeft' ? -.17 : .17;
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      orbitPitch = clamp(orbitPitch + (event.key === 'ArrowUp' ? -.12 : .12), -.46, .67);
    }
    updateCamera();
  });
  field.addEventListener('pointerdown', event => {
    if (minimize || !event.isPrimary || event.button !== 0) return;
    drag = { id:event.pointerId, x:event.clientX, y:event.clientY };
    field.setPointerCapture(event.pointerId);
    field.dataset.drag = '';
  });
  field.addEventListener('pointermove', event => {
    if (drag?.id === event.pointerId) {
      orbitYaw = (orbitYaw + (event.clientX - drag.x) / width * 4.2) % tau;
      orbitPitch = clamp(orbitPitch + (event.clientY - drag.y) / height * 2.4, -.46, .67);
      drag.x = event.clientX;
      drag.y = event.clientY;
      schedule();
      return;
    }
    if (minimize || !fine.matches || event.pointerType === 'touch') return;
    const bounds = field.getBoundingClientRect();
    pointerX = clamp((event.clientX - bounds.left) / width * 2 - 1, -1, 1);
    pointerY = clamp((event.clientY - bounds.top) / height * 2 - 1, -1, 1);
    schedule();
  }, {passive:true});
  function resetPointer() {
    pointerX = pointerY = 0;
    schedule();
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    field.addEventListener(type, event => {
      if (drag?.id !== event.pointerId) return;
      drag = null;
      delete field.dataset.drag;
      if (event.pointerType === 'touch' || event.type !== 'pointerup') resetPointer();
    });
  }
  field.addEventListener('pointerleave', () => {
    if (!drag) resetPointer();
  });
  fine.addEventListener('change', resetPointer);
  for (const button of buttons) {
    button.hidden = false;
    button.addEventListener('click', () => select(Number(button.dataset.map)));
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
  }
  document.addEventListener('portfolio:motionchange', ({detail}) => {
    minimize = detail;
    if (minimize) {
      endPreview();
      stop();
      phase = 1;
      state = goal;
      rotationX = rotationY = pointerX = pointerY = scrollAngle = 0;
      drag = null;
      delete field.dataset.drag;
      draw();
    } else schedule();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else schedule();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      active = entry.isIntersecting;
      if (active) {
        if (minimize) draw();
        else schedule();
      } else stop();
    }).observe(field);
  } else active = true;
  document.addEventListener('portfolio:reset', () => {
    orbitYaw = orbitPitch = 0;
    resetPointer();
    select(0);
    updateCamera();
  });
  field.tabIndex = 0;
  map.hidden = false;
  map.closest('.practice-layout').dataset.mapReady = '';
  select(0);
  resize();
  schedule();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(field);
  window.addEventListener('resize', resize, {passive:true});
  window.addEventListener('scroll', schedule, {passive:true});
})();
