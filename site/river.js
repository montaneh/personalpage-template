// A single canvas travels with the reader. Each chapter looks through a
// different window onto the same continuous water and star field.
export function createRiver(book, order, motion) {
  const canvas = document.createElement('canvas');
  canvas.className = 'reader-river';
  canvas.setAttribute('aria-hidden', 'true');
  book.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const root = document.documentElement;
  const portrait = matchMedia('(max-width:760px), (max-aspect-ratio:4/5)');
  const index = key => Math.max(0, order.indexOf(key)) * .38;
  const { sin, cos, PI } = Math;
  let width, height, time = 0, last, frame, offset;
  // Soft stamps give the stars a diffuse glow with no drawn contours.
  function glow(color) {
    const stamp = document.createElement('canvas');
    stamp.width = stamp.height = 96;
    const brush = stamp.getContext('2d');
    const gradient = brush.createRadialGradient(48,48,0,48,48,48);
    for (const [r, alpha] of [[0,1],[.25,.7],[.55,.22],[1,0]]) {
      gradient.addColorStop(r, `rgba(${color},${alpha})`);
    }
    brush.fillStyle = gradient;
    brush.fillRect(0,0,96,96);
    return stamp;
  }
  const mist = glow(getComputedStyle(root).getPropertyValue('--sky-blue'));
  const ice = glow('161,202,219');
  const halo = glow('255,255,255');
  const random = Math.random;
  const scatter = () => random() + random() + random() - 1.5;
  // Diffuse stardust drifts with the banks. Brighter groups travel through
  // those bends faster, sharing a path and velocity with their neighbours.
  const dust = Array.from({length: 6000}, () => ({
    start: random(), speed: .014 + random() * .032,
    depth: scatter() * (.14 + random() * .22),
    phase: random() * 2 * PI,
    radius: .32 + random() ** 4 * 1.08,
  }));
  const clusters = Array.from({length: 24}, (_, i) => ({
    lane: i % 3 - 1,
    start: (i + random()) / 24,
    phase: random() * 2 * PI,
    grains: Array.from({length: 160}, (_, j) => ({
      along: scatter(), across: scatter(), phase: random() * 2 * PI,
      radius: j % 16 === 0 ? 1.65 + .7 * random() : .4 + random() ** 3 * 1.05,
    })),
  }));

  // Only the broad pools of colour need blending here. Keep the points
  // themselves sharp on the full-resolution canvas.
  const water = document.createElement('canvas');
  const wash = water.getContext('2d');
  function draw() {
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    const origin = offset ?? index(book.dataset.section);
    const h = height * (portrait.matches ? .43 : 1);
    const t = time;
    const scale = portrait.matches ? .79 : 1;
    const flow = t * Math.min(1.5, Math.max(.8, 1100 / width));
    function center(u) {
      return .55 + .145 * sin(5.3*u - .17*t + .9) + .045 * sin(9*u - .31*t);
    }
    function point(x, y, radius, opacity) {
      const r = radius * scale;
      ctx.globalAlpha = opacity;
      if (r < .68) {
        ctx.fillRect(x-r,y-r,2*r,2*r);
        return;
      }
      if (radius > 1.18) ctx.drawImage(halo,x-r*4,y-r*4,r*8,r*8);
      ctx.beginPath();
      ctx.arc(x,y,r,0,2*PI);
      ctx.fill();
    }

    wash.clearRect(0, 0, width, height);
    const size = Math.min(width*.6, h*.83);
    const step = size / width / 14;
    const first = Math.floor((origin - .4) / step);
    for (let j = first; j*step < origin + 1.4; j++) {
      const u = j*step;
      const x = (u-origin)*width;
      const y = h*(center(u) + .052*sin(41*u - t) + .033*cos(83*u - 2*t));
      const d = size*(.84 + .17*sin(15*u - .62*t));
      const density = .162 + .052*cos(28*u - 1.48*t);
      const tint = .32 + .16*cos(12*u - .62*t + 1.5);
      wash.globalAlpha = density * (1 - tint*.65);
      wash.drawImage(mist,x-d/2,y-d/2,d,d);
      wash.globalAlpha = density * tint * 1.45;
      wash.drawImage(ice,x-d*.46,y-d*.62,d*.92,d*.82);
    }
    ctx.drawImage(water,0,0,width,height);

    const count = Math.min(dust.length, Math.round(width*3.1));
    for (let i = 0; i < count; i++) {
      const { start, speed, depth, radius, phase } = dust[i];
      const pos = start + flow*speed - origin;
      const x = pos - Math.floor(pos);
      const u = x + origin;
      const spread = .84 + .24*sin(14*u - .57*t);
      const eddy = .03*sin(16*u - .84*t + phase);
      const y = h*(center(u) + depth*spread + eddy);
      ctx.fillStyle = i % 8 ? '#fffef9' : '#54739855';
      point(x*width, y, radius, .65 + .25*sin(phase + t*1.4));
    }

    // The central current overtakes the edges. Each group fans out on
    // a bend and gathers again, with no connecting strokes or trails.
    ctx.fillStyle = '#fffef9';
    const groupSize = Math.min(160, Math.round(width * (portrait.matches ? .098 : .077)));
    for (const group of clusters) {
      const { lane, start, phase, grains } = group;
      const speed = lane === 0 ? .094 : .065 + lane*.008;
      const head = start + speed*flow + .009*sin(t + phase) - origin;
      const length = .074 + .021*sin(.83*t + phase);
      for (let i = 0; i < groupSize; i++) {
        const grain = grains[i];
        const pos = head + length*grain.along;
        const x = pos - Math.floor(pos);
        const u = x + origin;
        const bend = .066*sin(11*u - .54*t + lane*2.1) + .026*cos(22*u - .91*t - lane);
        const spread = .064 + .024*cos(18*u - .83*t + lane);
        const y = center(u) + .057*lane + bend + spread*grain.across + .006*sin(t + grain.phase);
        const glint = .75 + .25*sin(grain.phase + 2*t);
        point(x*width, y*h, grain.radius, glint);
      }
    }
    ctx.globalAlpha = 1;
  }

  // An opaque desk covers the sky. Resume it for the shared page-turn
  // layer, but don't keep painting thousands of invisible stars behind WebGL.
  const behindDesk = () => canvas.parentNode === book && (root.hasAttribute('data-workspace') || book.querySelector('.desk[data-viewing=computer]'));
  function tick(now) {
    if (behindDesk()) return;
    if (now - last >= 15) {
      time += Math.min(80, now - last)/1000;
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (book.hidden || document.hidden || behindDesk()) return;
    width = book.clientWidth;
    height = book.clientHeight;
    water.width = Math.ceil(width / 4);
    water.height = Math.ceil(height / 4);
    wash.setTransform(water.width / width, 0, 0, water.height / height, 0, 0);
    const ratio = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
    last = performance.now();
    if (!motion.matches && root.dataset.motion !== 'paused') frame = requestAnimationFrame(tick);
  }
  new MutationObserver(sync).observe(root, {attributes:true, attributeFilter:['data-motion','data-chapter','data-workspace']});
  new MutationObserver(sync).observe(book, {subtree:true,attributes:true,attributeFilter:['data-viewing']});
  window.addEventListener('resize', sync);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);

  return {
    onFace(source) { source.prepend(canvas); },
    attach(layer, from, to) {
      const sky = document.createElement('div');
      sky.className = 'turn-sky';
      sky.dataset.section = from;
      sky.append(canvas);
      layer.prepend(sky);
      if (from === 'now') sync();
      const start = index(from);
      const distance = index(to) - start;
      return progress => {
        offset = start + distance * progress;
      };
    },
    restore() {
      if (canvas.parentNode === book) return;
      offset = undefined;
      book.prepend(canvas);
      if (!book.hidden) draw();
    }
  };
}
