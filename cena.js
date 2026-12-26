(() => {
  const figure = document.querySelector('.instrument');
  const stage = figure.querySelector('.field');
  const canvas = stage.querySelector('canvas');
  const poster = stage.querySelector('img');
  const controls = figure.querySelector('.field-controls');
  const form = figure.querySelector('.form-toggle');
  const replay = figure.querySelector('.replay');
  const impact = figure.querySelector('.impact');
  const shapeButtons = [...figure.querySelectorAll('[data-shape]')];
  const caption = figure.querySelector('.instrument-title');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, depth: true });
  if (!gl) return;

  const vertexSource = [
    'precision highp float;',
    'attribute vec3 uv;',
    'uniform float aspect, scale, opening, entrance;',
    'uniform vec2 shape, hoverPoint;',
    'uniform vec4 flow;',
    'uniform vec4 pulse;',
    'uniform mediump float particle, scatter;',
    'uniform vec3 turn;',
    'varying mediump vec3 normal, world;',
    'varying mediump vec2 textureUV;',
    'varying mediump float reveal, energy;',
    '',
    'vec3 blade(vec3 q) {',
    '  float t = q.x, a = q.y, index = q.z;',
    '  float delay = 0.57 * index / 25.0;',
    '  float assemble = smoothstep(delay, delay+0.42, 1.0-entrance);',
    '  float ring = index*6.2831853/25.0;',
    '  float angle = ring + (0.94+0.55*opening)*t - 0.51*t*t + (1.0-assemble)*0.68;',
    '  float r = 0.148 + (0.95+opening*0.20)*t;',
    '  float z = (0.33+opening*0.09)*sin(2.0*ring+t*2.7)*t + 0.16*sin(t*3.14159);',
    '  float tip = pow(max(0.004,sin(3.14159265*t)),0.42);',
    '  float width = (0.036+0.106*t+0.018*opening)*tip;',
    '  float depth = (0.014+0.052*t)*tip;',
    '  vec3 side = vec3(-sin(angle),cos(angle),0.0);',
    '  float fold = 0.45+1.18*t+0.42*cos(2.0*ring);',
    '  float tangent = cos(a)*width*cos(fold)-sin(a)*depth*sin(fold);',
    '  float height = cos(a)*width*sin(fold)+sin(a)*depth*cos(fold);',
    '  vec3 p = vec3(r*cos(angle),r*sin(angle),z) + side*tangent + vec3(0.0,0.0,height);',
    '  float offset = index/24.0 - 0.5;',
    '  float coil = ring + t*2.48;',
    '  float coilRadius = 0.58 + sin(t*3.14159)*0.15 + opening*0.15;',
    '  vec3 helix = vec3(coilRadius*cos(coil), offset*1.46 + (t-0.5)*0.65, coilRadius*sin(coil));',
    '  helix += vec3(cos(coil)*height,tangent,sin(coil)*height);',
    '  float waveX = (t-0.5)*2.02;',
    '  float waveY = offset*(1.39+opening*0.40);',
    '  float waveZ = 0.31*cos(waveX*3.6+waveY*2.9)+0.13*sin(waveY*7.5-waveX*2.0);',
    '  vec3 ribbon = vec3(waveX,waveY+tangent*0.29,waveZ+height*0.68);',
    '  p = p*(1.0-shape.x-shape.y) + helix*shape.x + ribbon*shape.y;',
    '  p *= 0.58+0.42*assemble;',
    '  p.z -= (1.0-assemble)*0.38;',
    '  return p;',
    '}',
    '',
    'vec3 rotate(vec3 p) {',
    '  vec3 c = cos(turn), s = sin(turn);',
    '  p.yz = mat2(c.x,s.x,-s.x,c.x)*p.yz;',
    '  p.xz = mat2(c.y,-s.y,s.y,c.y)*p.xz;',
    '  p.xy = mat2(c.z,s.z,-s.z,c.z)*p.xy;',
    '  return p;',
    '}',
    '',
    'void main() {',
    '  vec3 p = blade(uv);',
    '  float delta = uv.x < 0.996 ? 0.003 : -0.003;',
    '  vec3 n = normalize(cross((blade(uv+vec3(delta,0.0,0.0))-p)*sign(delta),',
    '                          blade(uv+vec3(0.0,0.015,0.0))-p));',
    '  p = rotate(p);',
    '  normal = rotate(n);',
    '  world = p;',
    '  textureUV = uv.xy;',
    '  float delay = 0.57 * uv.z / 25.0;',
    '  reveal = min(1.0, smoothstep(delay,delay+0.42,1.0-entrance)*1.28);',
    '  vec2 screen = p.xy*vec2(scale/aspect,scale)/(1.0-0.18*p.z);',
    '  vec2 ratio = vec2(aspect,1.0);',
    '  float dist = length((screen-pulse.xy)*ratio);',
    '  float front = dist - pulse.z*1.8;',
    '  float fade = (1.0-pulse.z)*pulse.w;',
    '  energy = exp(-front*front*23.0)*fade;',
    '  vec2 drift = screen - hoverPoint;',
    '  float force = flow.z * exp(-dot(drift*ratio,drift*ratio)*13.0);',
    '  p.xy += force*(drift*0.51 + flow.xy*0.15);',
    '  p.z += force*(0.13+0.09*sin(uv.z*0.77+uv.x*5.0+flow.w));',
    '  p.xy += scatter*vec2(sin(uv.z*4.7),cos(uv.z*3.8))*0.24;',
    '  energy += force*0.42;',
    '  p.z += energy*0.19*sin(front*20.0);',
    '  if(particle>0.0) {',
    '    p.xy += normalize(p.xy+0.001)*(0.18+pulse.z*0.43)*pulse.w;',
    '    p.z += 0.28 + pulse.z*0.15;',
    '    energy = fade*(0.20+0.8*fract(uv.z*0.618+uv.x*12.7));',
    '  }',
    '  gl_PointSize = particle*(2.1+4.0*energy);',
    '  gl_Position = vec4(p.x*scale/aspect, p.y*scale, -0.33*p.z, 1.0-0.18*p.z);',
    '}'
  ].join('\n');

  const fragmentSource = [
    'precision mediump float;',
    'uniform vec2 light;',
    'uniform mediump float particle, scatter;',
    'varying mediump vec3 normal, world;',
    'varying mediump vec2 textureUV;',
    'varying mediump float reveal, energy;',
    '',
    'void main() {',
    '  if(particle>0.0) {',
    '    float dotSize = length(gl_PointCoord-0.5);',
    '    if(dotSize>0.49 || energy<0.015) discard;',
    '    float alpha = (1.0-smoothstep(0.12,0.49,dotSize))*energy;',
    '    gl_FragColor = vec4(vec3(1.0,0.77,0.49),alpha);',
    '    return;',
    '  }',
    '  if(textureUV.x>reveal+0.008) discard;',
    '  if(scatter>0.0) {',
    '    vec2 cell = floor(gl_FragCoord.xy/3.0);',
    '    float seed = fract(52.982 * fract(dot(cell, vec2(0.06711,0.005837))));',
    '    if(seed<scatter) discard;',
    '  }',
    '  vec3 n = normalize(normal);',
    '  vec3 eye = normalize(vec3(0.0,0.0,4.8)-world);',
    '  if(dot(n,eye)<0.0) n = -n;',
    '  vec3 key = normalize(vec3(-0.58+light.x*0.76,0.68+light.y*0.7,1.0));',
    '  float keyLight = max(0.0,dot(n,key));',
    '  float under = max(0.0,dot(n,normalize(vec3(0.9,-0.8,0.65))));',
    '  float facing = max(0.0,dot(n,eye));',
    '  float edge = pow(1.0-facing,2.5);',
    '  float highlight = pow(max(0.0,dot(n,normalize(key+eye))),14.0);',
    '  float trim = smoothstep(0.77,0.97,textureUV.x);',
    '  float seam = smoothstep(0.26,0.66,cos(textureUV.y+0.92));',
    '  float ceramics = max(trim*0.92,seam*0.72);',
    '  vec3 matte = mix(vec3(0.94,0.87,0.72),vec3(0.99,0.41,0.21),ceramics);',
    '  vec3 shadows = mix(vec3(0.27,0.32,0.53),vec3(0.59,0.29,0.31),ceramics);',
    '  float lit = smoothstep(-0.14,0.93,keyLight);',
    '  vec3 rgb = mix(shadows,matte,0.17+lit*0.83);',
    '  vec3 bent = refract(-eye,n,0.73);',
    '  float sheen = pow(max(0.0,dot(bent,normalize(vec3(light,-1.0)))),8.0);',
    '  rgb += energy*sheen*vec3(0.07,0.17,0.32);',
    '  rgb += vec3(0.1,0.12,0.22)*under*edge + vec3(1.0,0.9,0.72)*highlight*0.145;',
    '  rgb += sin(textureUV.x*144.0)*0.007 + energy*vec3(0.30,0.15,0.06);',
    '  gl_FragColor = vec4(clamp(rgb,0.0,1.0),1.0);',
    '}'
  ].join('\n');

  function createRenderer() {
    const shaders = [];
    const program = gl.createProgram();
    function attach(type, source) {
      const shader = gl.createShader(type);
      shaders.push(shader);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader));
      }
      gl.attachShader(program, shader);
    }

    try {
      attach(gl.VERTEX_SHADER, vertexSource);
      attach(gl.FRAGMENT_SHADER, fragmentSource);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    } catch {
      gl.deleteProgram(program);
      return null;
    } finally {
      for (const shader of shaders) gl.deleteShader(shader);
    }

    gl.useProgram(program);
    const blades = 25;
    const length = 35;
    const around = 14;
    const stride = around + 1;
    const perBlade = (length + 1) * stride;
    const coords = new Float32Array(blades * perBlade * 3);
    const indices = new Uint16Array(blades * length * around * 6);
    let pos = 0;
    for (let blade = 0; blade < blades; blade++) {
      for (let i = 0; i <= length; i++) {
        for (let j = 0; j <= around; j++) {
          const point = blade * perBlade + i * stride + j;
          coords[point * 3] = i / length;
          coords[point * 3 + 1] = j / around * 2 * Math.PI;
          coords[point * 3 + 2] = blade;
          if (i === length || j === around) continue;
          indices.set([point, point + stride, point + 1, point + 1, point + stride, point + stride + 1], pos);
          pos += 6;
        }
      }
    }
    const mesh = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
    gl.bufferData(gl.ARRAY_BUFFER, coords, gl.STATIC_DRAW);
    const points = gl.createBuffer();
    const particleCount = blades * 10;
    const samples = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      samples.set([.34 + ((i * .618033) % 1) * .64, i * 2.39996 % (2 * Math.PI), i % blades], i * 3);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, points);
    gl.bufferData(gl.ARRAY_BUFFER, samples, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
    const channel = gl.getAttribLocation(program, 'uv');
    gl.enableVertexAttribArray(channel);
    gl.vertexAttribPointer(channel, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    const uniforms = {};
    for (const name of ['aspect', 'scale', 'turn', 'opening', 'entrance', 'light', 'shape', 'hoverPoint', 'pulse', 'particle', 'flow', 'scatter']) {
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    return { uniforms, count: indices.length, channel, mesh, points, particleCount };
  }

  let renderer = createRenderer();
  if (!renderer) return;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const aim = { x: 0, y: 0, light: 0 };
  const pose = { x: 0, y: 0, light: 0 };
  const hero = figure.closest('.hero');
  const card = figure.closest('.title-card');
  let preset = 0;
  let opening = 0;
  let mode = 0;
  let impulseX = 0, impulseY = 0, lastGesture = 0;
  let breath = reduced.matches ? 0 : 4;
  let drift = 0;
  let particles = true;
  document.addEventListener('portfolio:particles', event => { particles = event.detail; });
  let shell = 0, wave = 0;
  let zoom = 1, goalZoom = 1;
  let pulseTime = 1, pulseX = 0, pulseY = 0;
  let width = 1, height = 1;
  let yaw = 0, pitch = 0, speedX = 0, speedY = 0;
  let entry = reduced.matches ? 0 : 1;
  const replayAnimations = new Set();
  let frame = 0, previous = 0;
  let active = true;
  let drag = null;
  let scrollBias = 0;
  let scrollTarget = 0;

  function draw() {
    if (!renderer || gl.isContextLost()) return;
    const { uniforms: u, count, channel, mesh, points, particleCount } = renderer;
    const aspect = width / height;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(u.aspect, aspect);
    gl.uniform1f(u.scale, Math.min(0.76, aspect * 0.75) * (1 - opening * 0.035) * zoom * (1 + drift * .028));
    gl.uniform3f(u.turn, .34 + pitch - pose.y * .44 + scrollBias * .54,
      -.42 + yaw + pose.x * .64 - entry * .57,
      -.28 + pose.x * .13 + scrollBias * .38 + entry * .54 + drift * .074);
    gl.uniform1f(u.opening, opening);
    gl.uniform1f(u.entrance, entry);
    gl.uniform2f(u.light, pose.x * pose.light, pose.y * pose.light);
    gl.uniform2f(u.shape, shell, wave);
    gl.uniform2f(u.hoverPoint, pose.x, pose.y);
    gl.uniform4f(u.flow, impulseX, impulseY, pose.light, drift * 3);
    gl.uniform1f(u.scatter, particles ? clamp((scrollBias - .27) * 2.55, 0, 1) : 0);
    gl.uniform4f(u.pulse, pulseX, pulseY, pulseTime, pulseTime < 1 ? 1 : 0);
    gl.uniform1f(u.particle, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
    gl.vertexAttribPointer(channel, 3, gl.FLOAT, false, 0, 0);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    if (particles && pulseTime < 1) {
      gl.uniform1f(u.particle, 1);
      gl.bindBuffer(gl.ARRAY_BUFFER, points);
      gl.vertexAttribPointer(channel, 3, gl.FLOAT, false, 0, 0);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, particleCount);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  }

  let quality = 1;
  let slowFrames = 0;
  function resize() {
    const bounds = stage.getBoundingClientRect();
    width = Math.max(1, bounds.width);
    height = Math.max(1, bounds.height);
    const dpr = quality * Math.min(devicePixelRatio || 1, 1.65, Math.sqrt(1150000 / (width * height)));
    const w = Math.round(width * dpr), h = Math.round(height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    draw();
  }

  function tick(now) {
    frame = 0;
    const elapsed = previous ? now - previous : 16;
    const seconds = Math.min(elapsed / 1000, .042);
    slowFrames = elapsed > 32 ? slowFrames + 1 : Math.max(0,slowFrames - 1);
    if (slowFrames >= 10 && quality === 1) {
      quality = .78;
      resize();
    }
    previous = now;
    const ease = 1-Math.exp(-seconds * 8.7);
    const relax = (value, goal) => Math.abs(value-goal) < .0015 ? goal : value+(goal-value)*ease;
    breath = Math.max(0, breath - seconds);
    drift = Math.sin(breath * Math.PI) * Math.min(1, breath * 1.5);
    impulseX = relax(impulseX, 0);
    impulseY = relax(impulseY, 0);
    pose.x = relax(pose.x, aim.x);
    pose.y = relax(pose.y, aim.y);
    pose.light = relax(pose.light, aim.light);
    opening = relax(opening, preset);
    shell = relax(shell, Number(mode === 1));
    wave = relax(wave, Number(mode === 2));
    zoom = relax(zoom, goalZoom);
    pulseTime = Math.min(1, pulseTime + seconds / .94);
    scrollBias = relax(scrollBias,scrollTarget);
    if (!drag) {
      yaw = (yaw+speedX*seconds) % (Math.PI*2);
      pitch = clamp(pitch+speedY*seconds,-1.25,1.25);
      speedX *= Math.exp(-seconds*5.4);
      speedY *= Math.exp(-seconds*6.8);
      if (Math.abs(speedX) < .009) speedX = 0;
      if (Math.abs(speedY) < .009) speedY = 0;
    }
    entry = Math.max(0, entry - seconds / 1.36);
    card.style.setProperty('--stage-light', Math.max(pose.light, (1 - pulseTime) * .88));
    figure.style.setProperty('--glow-x', pose.x * 38 + 'px');
    figure.style.setProperty('--glow-y', (-pose.y * 32 - scrollBias * 46) + 'px');
    card.style.setProperty('--title-drift', (pose.x * 5 + scrollBias * 16) + 'px');
    stage.style.setProperty('--spin', (pose.x * 13 + scrollBias * 39 - entry * 64 + wave * 24 - shell * 32) + 'deg');
    stage.style.setProperty('--scene-x', pose.x * 16 + 'px');
    stage.style.setProperty('--scene-y', -pose.y * 13 + 'px');
    draw();
    if (pose.x !== aim.x || pose.y !== aim.y || pose.light !== aim.light ||
        breath || impulseX || impulseY || entry || speedX || speedY || pulseTime < 1 || opening !== preset || scrollBias !== scrollTarget ||
        shell !== Number(mode === 1) || wave !== Number(mode === 2) || zoom !== goalZoom) {
      schedule();
    } else {
      previous = slowFrames = 0;
      if (quality !== 1) {
        quality = 1;
        resize();
      }
    }
  }

  function schedule() {
    if (active && renderer && !reduced.matches && !frame && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
  }

  function resetAim() {
    Object.assign(aim, {x:0,y:0,light:0});
    schedule();
  }

  function repeatEntrance() {
    if (reduced.matches || !renderer) return;
    yaw = pitch = speedX = speedY = 0;
    entry = 1;
    breath = 4;
    goalZoom = 1;
    pulseTime = 1;
    resetAim();
    if ('animate' in Element.prototype) {
      for (const [index, line] of [...hero.querySelectorAll('.title-line > span')].entries()) {
        for (const animation of line.getAnimations()) animation.cancel();
        const animation = line.animate([
          {transform:'translateY(65%)', opacity:0, clipPath:'inset(-25% -20% 99%)'},
          {transform:'none', opacity:1, clipPath:'inset(-40% -20%)'}
        ], {
          duration: 700, delay: 55 + index * 130, fill: 'backwards', easing: 'cubic-bezier(.18,.72,.2,1)'
        });
        replayAnimations.add(animation);
        animation.onfinish = animation.oncancel = () => replayAnimations.delete(animation);
      }
    }
    schedule();
  }

  function toggleForm() {
    preset = preset ? 0 : 1;
    form.setAttribute('aria-pressed', String(Boolean(preset)));
    if (reduced.matches) {
      opening = preset;
      draw();
    } else {
      schedule();
    }
  }

  function selectShape(index) {
    if (mode === index) return;
    mode = index;
    for (const [number, button] of shapeButtons.entries()) {
      button.setAttribute('aria-pressed', String(number === mode));
    }
    if (reduced.matches) {
      shell = Number(mode === 1);
      wave = Number(mode === 2);
      draw();
    } else {
      schedule();
    }
  }

  function sendPulse(x = 0, y = 0) {
    if (reduced.matches || !renderer) return;
    pulseX = x;
    pulseY = y;
    pulseTime = 0;
    schedule();
  }

  stage.addEventListener('keydown', (event) => {
    const action = event.key;
    if (!renderer || event.altKey || event.ctrlKey || event.metaKey) return;
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-',' ','Home'].includes(action)) return;
    event.preventDefault();
    if (action === ' ' && !event.repeat) sendPulse();
    if (action === 'ArrowLeft' || action === 'ArrowRight') yaw += action === 'ArrowLeft' ? -.19 : .19;
    if (action === 'ArrowUp' || action === 'ArrowDown') pitch = clamp(pitch + (action === 'ArrowUp' ? -.15 : .15), -1.25, 1.25);
    if (action === '+' || action === '=') goalZoom = clamp(goalZoom + .065, .75, 1.2);
    if (action === '-') goalZoom = clamp(goalZoom - .065, .75, 1.2);
    if (action === 'Home') {
      yaw = pitch = 0;
      goalZoom = 1;
    }
    if (reduced.matches) {
      zoom = goalZoom;
      draw();
    } else {
      schedule();
    }
  });

  function track(event) {
    const rect = stage.getBoundingClientRect();
    const oldX = aim.x, oldY = aim.y;
    aim.x = clamp((event.clientX-rect.left)/rect.width*2-1,-1,1);
    aim.y = clamp(1-(event.clientY-rect.top)/rect.height*2,-1,1);
    const dt = event.timeStamp - lastGesture;
    if (dt > 0 && dt < 100 && aim.light) {
      const gain = 150 / Math.max(8, dt);
      impulseX = clamp(impulseX * .52 + (aim.x - oldX) * gain, -1, 1);
      impulseY = clamp(impulseY * .52 + (aim.y - oldY) * gain, -1, 1);
    }
    lastGesture = event.timeStamp;
    aim.light = 1;
    schedule();
  }

  hero.addEventListener('pointermove', (event) => {
    if (reduced.matches || !renderer || drag || !fine.matches || event.pointerType === 'touch') return;
    track(event);
  }, {passive:true});
  hero.addEventListener('pointerleave', () => {
    if (!drag) resetAim();
  });

  stage.addEventListener('pointerdown', (event) => {
    if (reduced.matches || !renderer || !event.isPrimary || event.button !== 0) return;
    drag = { id:event.pointerId, x:event.clientX, y:event.clientY, time:event.timeStamp, distance:0 };
    stage.setPointerCapture(event.pointerId);
    stage.dataset.drag = '';
    speedX = 0;
    speedY = 0;
    track(event);
  });
  stage.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    const dx = (event.clientX-drag.x)/width;
    const dy = (event.clientY-drag.y)/height;
    const dt = Math.max((event.timeStamp-drag.time)/1000,.016);
    yaw = (yaw + dx*4.5) % (Math.PI*2);
    pitch = clamp(pitch+dy*3.5,-1.25,1.25);
    speedX = clamp(dx/dt*3.15,-5,5);
    speedY = clamp(dy/dt*2.45,-4,4);
    drag.distance += Math.hypot(dx, dy);
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.time = event.timeStamp;
    track(event);
  }, {passive:true});
  function release(event) {
    if (drag?.id !== event.pointerId) return;
    if (event.type !== 'pointerup' || event.timeStamp-drag.time > 90) {
      speedX = 0;
      speedY = 0;
    }
    if (event.type === 'pointerup' && drag.distance < .027) sendPulse(aim.x, aim.y);
    drag = null;
    delete stage.dataset.drag;
    if (event.pointerType === 'touch' || event.type === 'pointercancel') resetAim();
    schedule();
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(type, release);
  for (const [index, button] of shapeButtons.entries()) button.addEventListener('click', () => selectShape(index));
  impact.addEventListener('click', () => sendPulse());
  form.addEventListener('click', toggleForm);
  replay.addEventListener('click', repeatEntrance);
  document.addEventListener('portfolio:reset', () => {
    selectShape(0);
    if (preset) toggleForm();
    yaw = pitch = speedX = speedY = 0;
    zoom = goalZoom = 1;
    resetAim();
    draw();
  });
  fine.addEventListener('change', () => {
    resetAim();
    setAvailability(Boolean(renderer));
  });

  function updateScroll() {
    if (!active || reduced.matches) return;
    const bounds = stage.getBoundingClientRect();
    scrollTarget = clamp((100 - bounds.top) / Math.max(bounds.height, 1), 0, 1);
    schedule();
  }
  function setAvailability(ready, minimize = reduced.matches) {
    canvas.hidden = !ready;
    poster.hidden = ready;
    controls.hidden = !ready;
    replay.hidden = !ready || minimize;
    impact.hidden = !ready || minimize;
    stage.tabIndex = ready ? 0 : -1;
    stage.setAttribute('aria-describedby', ready && !minimize ? 'scene-guide' : 'scene-guide-static');
    caption.textContent = !ready || minimize ? 'Escultura 3D' : fine.matches ? 'Arraste para girar · Clique para pulsar' : 'Arraste para girar · Toque para pulsar';
    stage.toggleAttribute('data-ready', ready && !minimize);
    if (!ready) delete stage.dataset.drag;
  }
  document.addEventListener('portfolio:motionchange', ({ detail: minimize }) => {
    setAvailability(Boolean(renderer), minimize);
    if (minimize) {
      stop();
      quality = 1;
      slowFrames = 0;
      drag = null;
      delete stage.dataset.drag;
      yaw = pitch = speedX = speedY = entry = scrollBias = scrollTarget = 0;
      pulseTime = zoom = goalZoom = 1;
      breath = drift = impulseX = impulseY = 0;
      shell = Number(mode === 1);
      wave = Number(mode === 2);
      for (const animation of replayAnimations) animation.cancel();
      Object.assign(aim, {x:0,y:0,light:0});
      Object.assign(pose, aim);
      card.style.removeProperty('--stage-light');
      card.style.removeProperty('--title-drift');
      figure.style.removeProperty('--glow-x');
      figure.style.removeProperty('--glow-y');
      stage.style.removeProperty('--spin');
      stage.style.removeProperty('--scene-x');
      stage.style.removeProperty('--scene-y');
      opening = preset;
      resize();
    } else updateScroll();
  });
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    stop();
    renderer = null;
    drag = null;
    setAvailability(false);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    renderer = createRenderer();
    setAvailability(Boolean(renderer));
    if (renderer) resize();
    schedule();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else schedule();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([item]) => {
      active = item.isIntersecting;
      if (active) {
        updateScroll();
        schedule();
      } else {
        resetAim();
        stop();
      }
    }).observe(stage);
  }

  setAvailability(true);
  resize();
  schedule();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
  window.addEventListener('resize', resize, {passive:true});
  window.addEventListener('resize', updateScroll, {passive:true});
  window.addEventListener('scroll', updateScroll, {passive:true});
})();
