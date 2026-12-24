const RIPPLE_LIFETIME = 1_350;
const CAT_LIFETIME = 2_150;
const MAX_RIPPLES = 24;
const MAX_CATS = 4;

// A small ink drawing stamped sparingly along the pointer's path.
const CAT_OUTLINE = 'M 7 22 C 5 18 7 14 9 13 L 9 5 Q 10 4 16 10 Q 20 8 24 10 L 30 5 Q 32 5 31 14 C 34 17 34 23 31 26 Q 25 32 15 29 Q 8 28 7 22 M 11 21 L 4 19 M 11 24 L 4 25 M 28 21 L 35 19 M 28 24 L 35 25 M 15 19 L 16 19 M 24 19 L 25 19 M 18 23 Q 20 25 22 23';

export function createCursorTrail() {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { alpha: true });
  if (!context) return { setEnabled() {} };

  canvas.setAttribute('aria-hidden', 'true');
  canvas.className = 'cursor-trail';
  Object.assign(canvas.style, {
    position: 'fixed', inset: '0', width: '100%', height: '100%',
    pointerEvents: 'none', zIndex: '90', visibility: 'hidden',
  });

  const cat = new Path2D(CAT_OUTLINE);
  const ripples = [];
  const cats = [];
  let width = 0;
  let height = 0;
  let enabled = false;
  let frame = 0;
  let lastPoint;
  let distanceSinceCat = 0;
  let lastCatAt = -Infinity;

  function resize() {
    if (!canvas.isConnected) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
  }

  function clear() {
    cancelAnimationFrame(frame);
    frame = 0;
    ripples.length = 0;
    cats.length = 0;
    lastPoint = undefined;
    distanceSinceCat = 0;
    lastCatAt = -Infinity;
    canvas.style.visibility = 'hidden';
  }

  function drawRipple(ripple, age) {
    const radius = 3 + 30 * age;
    const opacity = (1 - age) ** 2 * .47;
    const y = ripple.y + age * 2;
    context.beginPath();
    context.ellipse(ripple.x, y, radius, radius * .72, -.15, 0, Math.PI * 2);
    context.strokeStyle = `rgb(237 250 255 / ${opacity})`;
    context.lineWidth = 1.2;
    context.stroke();
    context.strokeStyle = `rgb(50 110 227 / ${opacity * .7})`;
    context.lineWidth = 1;
    context.beginPath();
    context.ellipse(ripple.x, y + 1, radius, radius * .72, -.15, 0, Math.PI * 2);
    context.stroke();
  }

  function drawCat(stamp, age) {
    const opacity = .56 * (1 - age) ** 1.55;
    context.save();
    context.translate(stamp.x - 15, stamp.y - 15 - age * 9);
    context.rotate(stamp.angle);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.lineWidth = 2.2;
    context.strokeStyle = `rgb(36 81 191 / ${opacity * .67})`;
    context.stroke(cat);
    context.lineWidth = 1.2;
    context.strokeStyle = `rgb(199 246 255 / ${opacity})`;
    context.stroke(cat);
    context.fillStyle = `rgb(111 224 248 / ${opacity})`;
    for (const dot of stamp.splashes) {
      context.beginPath();
      context.ellipse(dot.x + dot.xVelocity * age, dot.y + dot.yVelocity * age, dot.radius, dot.radius * .68, stamp.angle, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function render(time) {
    frame = 0;
    context.clearRect(0, 0, width, height);
    while (ripples.length && time - ripples[0].time >= RIPPLE_LIFETIME) ripples.shift();
    while (cats.length && time - cats[0].time >= CAT_LIFETIME) cats.shift();
    for (const ripple of ripples) drawRipple(ripple, Math.max(0, time - ripple.time) / RIPPLE_LIFETIME);
    for (const stamp of cats) drawCat(stamp, Math.max(0, time - stamp.time) / CAT_LIFETIME);
    if (ripples.length || cats.length) frame = requestAnimationFrame(render);
    else canvas.style.visibility = 'hidden';
  }

  function follow(event) {
    if (document.hidden || !event.isPrimary || event.pointerType !== 'mouse') return;
    const dialog = event.target instanceof Element && event.target.closest('dialog[open]');
    const host = dialog || document.body;
    if (canvas.parentElement !== host) {
      clear();
      host.append(canvas);
      resize();
    }

    const time = performance.now();
    const x = event.clientX;
    const y = event.clientY;
    const distance = lastPoint ? Math.hypot(x - lastPoint.x, y - lastPoint.y) : 0;
    if (lastPoint && (distance < 10 || time - lastPoint.time < 26)) return;
    lastPoint = { x, y, time };
    distanceSinceCat += distance;
    ripples.push(lastPoint);
    if (ripples.length > MAX_RIPPLES) ripples.shift();

    if (distanceSinceCat > 145 && time - lastCatAt > 430) {
      const splashes = Array.from({ length: 7 }, (_, index) => {
        const angle = index * Math.PI * 2 / 7 + Math.random() * .5;
        const distance = 21 + Math.random() * 9;
        return {
          x: 20 + Math.cos(angle) * distance, y: 18 + Math.sin(angle) * distance,
          xVelocity: Math.cos(angle) * 12, yVelocity: Math.sin(angle) * 12,
          radius: .8 + Math.random() * 2,
        };
      });
      cats.push({ x, y, time, angle: (Math.random() - .5) * .5, splashes });
      if (cats.length > MAX_CATS) cats.shift();
      distanceSinceCat = 0;
      lastCatAt = time;
    }

    canvas.style.visibility = 'visible';
    if (!frame) frame = requestAnimationFrame(render);
  }

  return {
    setEnabled(active) {
      if (enabled === active) return;
      enabled = active;
      if (enabled) {
        addEventListener('pointermove', follow, { passive: true });
        addEventListener('resize', resize);
        document.addEventListener('visibilitychange', clear);
      } else {
        removeEventListener('pointermove', follow);
        removeEventListener('resize', resize);
        document.removeEventListener('visibilitychange', clear);
        clear();
        canvas.remove();
      }
    },
  };
}
