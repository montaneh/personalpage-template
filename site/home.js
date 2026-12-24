import { brand } from './profile.js';
import { createSpace, createPortraitMotion } from './space.js?v=portrait6';
import { handlesPageInput } from './page-turn.js?v=mu1';
import { createPortrait } from './portrait.js?v=mu1';
import { createGalaxy } from './galaxy.js';
import { createCursorTrail } from './cursor-trail.js';

export function createHome({ t, saved, save, motion, languageButton, resetIndex }) {
  const home = document.querySelector('#home');
  const find = selector => home.querySelector(selector);
  const lang = find('#lang');
  const objects = find('#satellites');
  const book = document.querySelector('#book');
  const edge = document.querySelector('.topbar .edge');
  const workspaceButton = document.querySelector('.topbar [data-open-workspace]');
  const drawer = book.querySelector('#chapters');
  const zone = find('.book-zone');
  const skyPlane = find('.cosmos');
  const beam = find('.field-light');
  const trail = createCursorTrail();
  const orbs = Array.from(objects.children, (node, index) => ({
    node, phase: [2.8, 5.8, 4.6, 1.9][index], radius: [1.9, 1.25, 2.6, 2.15][index],
  }));
  let overSky = false;
  let overTrack = false;
  let opening = false;
  let paused = saved('visual-motion') === 'pause' || motion.matches;

  let portrait;
  const portraitMotion = createPortraitMotion(home);
  const space = document.documentElement.classList.contains('space');
  const scene = space && createSpace(home, t, toggleMotion);
  const orbit = space ? scene.orbit : createNowOrbit(home, hold);
  let sky = scene || null;
  function drift(time) {
    const phase = time * .21;
    beam.style.opacity = .18 + .8 * Math.pow(.5 + .5 * Math.sin(time * .56), 3);
    skyPlane.style.transform = `translate3d(${-1.4 * Math.sin(phase)}vw,${-1.15 * Math.cos(phase)}svh,0)`;
    // The interactive cover stays still while the artwork drifts.
    zone.style.setProperty('--drift-x', `${.21 * Math.sin(time * .32)}vw`);
    zone.style.setProperty('--drift-y', `${-.48 * Math.sin(time * .42)}svh`);
    if (objects.hidden) return;
    for (const orb of orbs) {
      const a = time * .34 + orb.phase;
      const x = orb.radius * Math.cos(a), y = -orb.radius * .55 * Math.sin(a);
      orb.node.style.translate = `${.985*x + .174*y}vw ${.985*y - .174*x}svh`;
    }
  }

  function loadCover() {
    // No portrait, cover illustrations or galaxy renderer on direct chapter links.
    for (const image of home.querySelectorAll('img[data-src]')) image.src = image.dataset.src;
    portrait = createPortrait(find('.portrait'), () => paused || motion.matches, t);
    sky ??= createGalaxy(find('#sky'), drift);
  }

  function hold() {
    const stopped = opening || !drawer.inert || orbit.active() || !!find('a:focus-visible,.portrait:focus-visible') || !!document.querySelector('dialog[open], .page-turn');
    orbit.sync(paused || overTrack || stopped);
    sky?.setPaused(overSky || stopped);
  }
  function point(event) {
    const inside = !!event.target.closest('.sky-window,.portrait,.orb,.book-zone,.orbit-line');
    const onTrack = !!event.target.closest('#open-book,.orbit-line,.portrait');
    if (inside !== overSky || onTrack !== overTrack) {
      overSky = inside;
      overTrack = onTrack;
      hold();
    }
  }
  function release() { overSky = overTrack = false; hold(); }
  home.addEventListener('pointermove', point, { passive: true });
  home.addEventListener('pointerdown', point, { passive: true });
  home.addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') release(); });
  home.addEventListener('pointercancel', release);
  home.addEventListener('pointerleave', release);
  home.addEventListener('focusin', hold);
  home.addEventListener('focusout', () => queueMicrotask(hold));
  window.addEventListener('blur', release);

  function refresh() {
    const root = document.documentElement;
    lang.lang = languageButton.lang;
    lang.textContent = languageButton.textContent;
    lang.setAttribute('aria-label', languageButton.getAttribute('aria-label'));
    const label = t(paused ? 'resumeHome' : 'pauseHome');
    root.dataset.motion = paused ? 'paused' : 'playing';
    if (!home.hidden && !portrait) loadCover();
    fitCoverText();
    if (home.hidden || paused) portrait?.reset();
    portraitMotion.setEnabled(!home.hidden && !paused && !motion.matches);
    sky?.setEnabled(!home.hidden && !paused);
    trail.setEnabled(!paused && (!space || home.hidden));
    if (space) scene.refresh(label);
    if (home.hidden) { overSky = overTrack = false; orbit.reset(); }
    else orbit.measure();
    document.querySelector('meta[name=theme-color]').content = home.hidden
      ? getComputedStyle(book).getPropertyValue('--paper').trim() : space ? '#060b13' : root.dataset.theme==='ink' ? '#161c32' : '#f6f9fd';
    hold();
  }
  // Measure the actual fonts, including wide CJK glyphs and long custom labels.
  function fitCoverText() {
    if (home.hidden) return;
    const name = find('#mission'), tag = find('.now-label');
    for (const el of [name,tag]) {
      el.style.removeProperty('font-size');
      el.style.removeProperty('--slip-width');
      if (el.textContent === brand(el === name ? 'name' : 'workspaceName', document.documentElement.lang.startsWith('zh'))) continue;
      if (!el.offsetWidth) continue;
      const max = el === name ? home.clientWidth * .83 : el.clientWidth * .9;
      const range = document.createRange();
      range.selectNodeContents(el);
      const width = range.getBoundingClientRect().width;
      if (width > max) {
        if (el === tag) tag.style.setProperty('--slip-width', (el.offsetWidth / parseFloat(getComputedStyle(el).fontSize)) * width/max+'em');
        el.style.fontSize = parseFloat(getComputedStyle(el).fontSize) * max / width + 'px';
      }
    }
  }
  addEventListener('resize', fitCoverText);
  document.fonts.ready.then(fitCoverText);
  lang.onclick = () => languageButton.click();
  motion.addEventListener('change', () => {
    paused = motion.matches || saved('visual-motion') === 'pause';
    refresh();
  });
  function toggleMotion() {
    paused = !paused;
    save('visual-motion', paused ? 'pause' : 'play');
    refresh();
  }

  let indexTrigger = edge;
  function reveal(event) {
    if (book.hidden || document.querySelector('dialog[open]')) return;
    if (drawer.inert) {
      indexTrigger = event?.currentTarget || edge;
      resetIndex();
      drawer.scrollTop = 0;
    }
    drawer.dataset.illustrated = "";
    drawer.inert = false;
    drawer.classList.add('visible');
    edge.setAttribute('aria-expanded', 'true');
    drawer.querySelector('[data-close]').focus({ preventScroll: true });
    hold();
  }
  function dismiss(focus = false) {
    drawer.inert = true;
    drawer.classList.remove('visible');
    edge.setAttribute('aria-expanded', 'false');
    workspaceButton.setAttribute('aria-expanded', 'false');
    if (focus) indexTrigger.focus({ preventScroll: true });
    hold();
  }
  edge.onclick = reveal;
  book.querySelector('[data-open-chapters]').onclick = reveal;
  drawer.onfocusout = event => {
    const next = event.relatedTarget;
    if (next && next !== workspaceButton && !drawer.contains(next)) dismiss();
  };
  drawer.onclick = event => {
    if (event.defaultPrevented) return;
    const link = event.target.closest('a');
    if (link || event.target.closest('[data-close]')) dismiss(!link || link.hash === location.hash);
  };
  document.addEventListener('pointerdown', event => {
    if (!drawer.inert && !event.target.closest('.drawer,.edge,[data-open-workspace]')) dismiss();
  });

  // Clone the actual cover so the landing image and the turning page always agree.
  async function openBook() {
    if (opening || home.hidden) return;
    portrait.reset();
    dismiss();
    if (paused || motion.matches) { location.hash = 'about'; return; }
    opening = true;
    hold();
    const bounds = zone.getBoundingClientRect();
    const gate = document.createElement('div');
    gate.className = 'gate';
    gate.setAttribute('aria-hidden', 'true');
    gate.innerHTML = '<div class="gate-inner"><div class="gate-back"></div><div class="gate-back"><i></i></div><div class="gate-front"><div class="cover"></div></div></div>';
    const [page, back, front] = gate.firstChild.children;
    const art = find('.cover img');
    const clone = art.cloneNode();
    if (space) gate.classList.add('space-gate');
    clone.style.translate = getComputedStyle(art).translate;
    front.firstChild.append(clone);
    page.textContent = t('feelBuilt');
    back.firstChild.textContent = t('buildFelt');
    document.body.append(gate);
    zone.style.visibility = 'hidden';
    const timing = { duration: 1090, easing: 'cubic-bezier(.5,0,.18,1)', fill: 'both' };
    const x = bounds.left - innerWidth / 2, y = bounds.top + bounds.height / 2 - gate.clientHeight / 2;
    const start = `translate(${x}px, ${y}px) rotate(${space ? -7 : 5}deg) scale(${bounds.width * 2 / innerWidth}, ${bounds.height / gate.clientHeight})`;
    try {
      gate.firstChild.animate([{transform:start}, {transform:'scale(.81,.78)', offset:.5}, {transform:'none'}], timing);
      page.animate([{opacity:0}, {opacity:1, offset:.4}, {opacity:1}], timing);
      back.firstChild.animate([{opacity:0}, {opacity:0, offset:.5}, {opacity:1}], timing);
      const hinge = [{transform:'rotateY(0deg)'}, {transform:'rotateY(-8deg)', offset:.21}, {transform:'rotateY(-180deg)'}];
      front.animate(hinge, timing);
      await back.animate(hinge, timing).finished;
      if (!home.hidden && !paused && !motion.matches) {
        await new Promise(resolve => setTimeout(resolve, 1250));
      }
      if (!home.hidden) location.hash = 'about';
      await gate.animate([{opacity:1}, {opacity:0}], {duration:260}).finished;
    } finally {
      gate.remove();
      zone.style.removeProperty('visibility');
      opening = false;
      release();
    }
  }
  find('.read-volume').onclick = openBook;
  find('.bookmarks a').onclick = event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openBook();
  };
  find('#open-book').onclick = event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openBook();
  };
  document.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]') ||
        handlesPageInput(event)) return;
    if (!book.hidden) {
      if (event.key === 'Escape' && !drawer.inert) {
        event.preventDefault();
        dismiss(true);
      }
      if (event.key.toLowerCase() === 'i' && !event.repeat) drawer.inert ? reveal() : dismiss(true);
      return;
    }
    if (event.key === 'Escape') orbit.escape();
    if (event.target.closest('.cat-orbit,.portrait,#portrait-switch,.bookmarks')) return;
    if (event.key === 'ArrowRight' || (event.key === 'Enter' && !event.target.closest('a,button'))) {
      event.preventDefault();
      openBook();
    }
  });
  home.addEventListener('wheel', event => {
    if (!event.ctrlKey && !event.target.closest('.cat-orbit,.portrait,#portrait-switch,.bookmarks') && Math.max(event.deltaX, event.deltaY) > 24) openBook();
  }, { passive:true });
  let swipe;
  home.addEventListener('touchstart', event => {
    swipe = event.touches.length === 1 && !event.target.closest('.cat-orbit,.portrait,#portrait-switch,.bookmarks') ? event.touches[0] : null;
  }, { passive:true });
  home.addEventListener('touchend', event => {
    if (!swipe) return;
    const end = event.changedTouches[0];
    const dx = swipe.clientX - end.clientX;
    if (dx > 60 && dx > 1.8 * Math.abs(swipe.clientY - end.clientY)) openBook();
    swipe = null;
  }, { passive:true });
  return { refresh, reveal, dismiss, hold };
}

// Keep the brief click feedback in the same two inks as the paper slip.
function releaseSpecks(host, from, to) {
  const spray = document.createElement('canvas');
  const ctx = spray.getContext('2d');
  if (!ctx) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const radius = Math.ceil(to.a + 112);
  const side = radius * 2;
  spray.width = spray.height = Math.round(side * ratio);
  spray.setAttribute('aria-hidden', 'true');
  spray.className = 'ink-specks';
  spray.style.width = side + 'px';
  spray.style.left = (to.cx - to.box.left - radius) + 'px';
  spray.style.top = (to.cy - to.box.top - radius) + 'px';
  host.append(spray);
  ctx.scale(ratio, ratio);
  ctx.translate(radius, radius);
  const startX = from.left + from.width / 2 - to.cx;
  const startY = from.top + from.height / 2 - to.cy;
  const direction = Math.atan2(to.cy - to.box.top - to.box.height / 2, to.cx - to.box.left - to.box.width / 2);
  const dust = Array.from({ length: 18 }, (_, i) => {
    const angle = direction + (Math.random() - .5) * 2.88;
    const x = Math.cos(angle), y = Math.sin(angle);
    const distance = 7 + Math.random() ** 2 * 42;
    return {
      x: startX + x * from.width / 2, y: startY + y * from.height / 2,
      endX: x * (to.a + distance), endY: y * (to.b + distance),
      delay: Math.random() * .18, size: i % 5 ? .7 + Math.random() * 1.2 : 4 + Math.random() * 2,
      tint: i % 2 ? '#29241f' : '#eac580',
    };
  });
  const start = performance.now();
  function render(now) {
    const elapsed = (now - start) / 740;
    if (elapsed >= 1 || !spray.isConnected || document.documentElement.dataset.motion !== 'playing') {
      spray.remove();
      return;
    }
    ctx.clearRect(-radius, -radius, side, side);
    for (const dot of dust) {
      const t = (elapsed - dot.delay) / (1 - dot.delay);
      if (t <= 0) continue;
      const u = 1 - (1 - t) ** 4;
      const x = dot.x + (dot.endX - dot.x) * u;
      const y = dot.y + (dot.endY - dot.y) * u - 15 * t;
      ctx.globalAlpha = Math.min(1, 9 * t) * (1 - t ** 1.7);
      const r = dot.size * (1 - .54 * t);
      ctx.fillStyle = dot.tint;
      ctx.beginPath();
      if (dot.size > 3) {
        ctx.moveTo(x, y - r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.quadraticCurveTo(x, y, x, y + r);
        ctx.quadraticCurveTo(x, y, x - r, y);
        ctx.quadraticCurveTo(x, y, x, y - r);
      } else ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fill();
    }
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
}

// Set the join on the rear arc. Recycle complete phrases as they go by,
// so even a small screen can show the whole story at a readable size.
function createOrbitType(track) {
  const svg = track.querySelector('svg');
  const foreground = document.querySelector('.orbit-front svg');
  const guide = svg.querySelector('path');
  const flow = svg.querySelector('textPath');
  const frontFlow = foreground.querySelector('textPath');
  const span = () => document.createElementNS(svg.namespaceURI, 'tspan');
  let source, geometry, parts, length, circumference, anchor, speed;
  let first = -1, progress = 0;

  function layout(rx, ry, portrait) {
    const copy = track.getAttribute('aria-label');
    if (!copy || !rx || !ry) return;
    const size = parseFloat(getComputedStyle(flow).fontSize);
    const key = [rx, ry, portrait, size].join('/');
    if (geometry === key && source === copy && length) return;
    geometry = key;
    if (source !== copy) progress = 0;
    source = copy;

    // When the portrait sits lower on a narrow desktop, move the join
    // from behind the hair to the upper left corner of the cover.
    const compact = !portrait && rx < 2 * ry;
    const angle = portrait ? -1.04 : compact ? -2.5 : -1.15;
    const x = rx * Math.cos(angle), y = ry * Math.sin(angle);
    const arc = `A ${rx} ${ry} 0 0 1`;
    for (const layer of [svg, foreground]) {
      layer.setAttribute('viewBox', `${-rx} ${-ry} ${2*rx} ${2*ry}`);
      layer.querySelector('path').setAttribute('d', `M ${x} ${y} ${arc} ${-x} ${-y} ${arc} ${x} ${y} Z`);
    }
    circumference = guide.getTotalLength();
    const chinese = track.matches(':lang(zh)');
    speed = size * (chinese ? 1.7 : 2.35) / 1000;
    // Keep the opening phrase between the cover and the cat.
    anchor = (compact ? 1.04 : .79) * circumference;
    if (portrait) anchor -= Math.max(0, 1150 - circumference) * .07;

    const phrases = copy.trim().replace(/\s*\n+\s*/g,' ✦ ');
    const loop = /[✦✧]$/.test(phrases) ? phrases : phrases + ' ✦';
    const nodes = loop.match(/[^✦✧]*[✦✧]/g).map(phrase => {
      const line = span(), star = span();
      star.classList.add('spark');
      star.textContent = phrase.slice(-1);
      line.append(phrase.trimStart().slice(0, -1), star, ' ');
      return line;
    });
    flow.replaceChildren(...nodes);
    parts = nodes.map(node => ({ node, width: node.getComputedTextLength() }));
    length = parts.reduce((sum, part) => sum + part.width, 0);
    first = -1;
    advance(0);
  }

  function advance(elapsed) {
    if (!length) return;
    progress = (progress + elapsed * speed / length) % 1;
    let offset = (progress * length + length - anchor % length) % length;
    let i = 0;
    while (i < parts.length - 1 && offset >= parts[i].width) offset -= parts[i++].width;
    if (first !== i) {
      first = i;
      const visible = [];
      let remaining = circumference + parts[i].width;
      while (remaining > 0) {
        const { node, width } = parts[i++ % parts.length];
        visible.push(node.cloneNode(true));
        remaining -= width;
      }
      flow.replaceChildren(...visible);
      frontFlow.replaceChildren(...visible.map(node => node.cloneNode(true)));
    }
    flow.setAttribute('startOffset', -offset);
    frontFlow.setAttribute('startOffset', -offset);
  }
  return { layout, advance, invalidate() { geometry = null; } };
}

// The illustration stays upright while type flows along the same tilted ellipse.
function createNowOrbit(home, hold) {
  const track = home.querySelector('.orbit-line');
  const lettering = createOrbitType(track);
  const companion = home.querySelector('.cat-orbit');
  const cat = companion.querySelector('#now-cat');
  const detail = companion.querySelector('#now-detail');
  const label = companion.querySelector('.now-label');
  let rx, ry, tilt, start, width, height, labelWidth, labelHeight, roomAbove, bookOnLeft;
  let radians = 0, last = 0, frame = 0;
  let hovering = false;

  // Keep the rectangular note clear of the cat and prioritize the book title and face.
  function placeDetail() {
    const box = cat.getBoundingClientRect();
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    const a = detail.offsetWidth / 2, b = detail.offsetHeight / 2;
    const protect = [];
    function avoid(selector, u, v, halfWidth, halfHeight, weight) {
      const r = home.querySelector(selector).getBoundingClientRect();
      protect.push([r.x + r.width * u, r.y + r.height * v, r.width * halfWidth, r.height * halfHeight, weight]);
    }
    avoid('.masthead', .5, .5, .5, .5, 115);
    avoid('#top', .5, .5, .5, .5, 125);
    avoid('.portrait', .51, .32, .17, .1, 100);
    avoid('.cover', .49, .13, .4, .1, 100);
    avoid('.cover', .5, .5, .45, .45, 1);
    avoid('.portrait', .5, .55, .4, .48, 1);
    const inset = 12;
    const reachX = a + box.width / 2 + 3, reachY = b + box.height / 2 + 3;
    const sign = x > width * .62 ? -1 : 1;
    let best;
    // Try a wider gap if the immediate area is crowded.
    for (let i = 0; i < 48; i++) {
      if (i === 24 && best?.cost < 1) break;
      const reach = i < 24 ? 1 : 1.32;
      const angle = Math.PI * i / 12;
      const cx = Math.max(a + inset, Math.min(width - a - inset, x + reach * reachX * Math.cos(angle)));
      const cy = Math.max(b + inset, Math.min(height - b - inset, y + reach * reachY * Math.sin(angle)));
      const dx = (cx - x) / reachX, dy = (cy - y) / reachY;
      if (Math.hypot(Math.max(0, Math.abs(cx - x) - a), Math.max(0, Math.abs(cy - y) - b)) < box.width / 2) continue;
      let cost = .09 * (1 - dx * sign) + .04 * dy + (reach - 1) * 3;
      for (const [px, py, sx, sy, weight] of protect) {
        const u = Math.max(0, Math.abs(cx - px) - sx) / a;
        const v = Math.max(0, Math.abs(cy - py) - sy) / b;
        cost += weight * Math.max(0, 1.05 - Math.max(u, v));
      }
      if (!best || cost < best.cost) best = { cx, cy, cost };
    }
    // Very small windows may not have a full diameter free on any side.
    const { cx, cy } = best || { cx: width / 2, cy: height / 2 };
    detail.style.left = (cx - box.left - a) + 'px';
    detail.style.top = (cy - box.top - b) + 'px';
    detail.style.transformOrigin = (a + (x - cx) * .61) + 'px ' + (b + (y - cy) * .61) + 'px';
    return { box, cx, cy, a, b };
  }

  function position() {
    const angle = start - radians;
    const x = rx * Math.cos(angle);
    const y = ry * Math.sin(angle);
    const dx = x * Math.cos(tilt) - y * Math.sin(tilt);
    const dy = x * Math.sin(tilt) + y * Math.cos(tilt);
    companion.style.translate = dx + 'px ' + dy + 'px';
    if (detail.hidden) {
      const portrait = width / height <= .9;
      let side = dx > width * .12 ? 'left' : 'right';
      if (portrait && dx < -width * .3 && dy > -height * .07) side = 'above';
      if (portrait && dx > width * .27 && dy < height * .09) {
        if (dy > -height * .16) side = 'below';
        else if (dy + roomAbove > labelHeight + 10) side = 'above';
      }
      if (companion.dataset.side !== side) companion.dataset.side = side;
      if (side === 'above' || side === 'below') {
        const limit = Math.max(0, (width - labelWidth) / 2 - 8);
        companion.style.setProperty('--shift', (Math.min(limit, Math.max(-limit, dx)) - dx) + 'px');
      }
      // Offset the label as the cat crosses the book cover.
      companion.classList.toggle('lower-arc', !portrait && dy > 0);
      companion.classList.toggle('over-cover', !portrait && (bookOnLeft ? -dx : dx) > width * .18 && dy < 0);
      companion.classList.toggle('upper-arc', portrait && dy + roomAbove < labelHeight / 2 + 4);
    }
  }

  function measure() {
    if (home.hidden) return;
    if (detail.hidden) {
      labelWidth = label.offsetWidth;
      labelHeight = label.offsetHeight;
    }
    width = home.clientWidth;
    height = home.clientHeight;
    rx = track.offsetWidth / 2;
    ry = track.offsetHeight / 2;
    lettering.layout(rx, ry, width / height <= .9);
    roomAbove = companion.offsetTop - companion.offsetHeight / 2 - home.querySelector('.masthead').getBoundingClientRect().bottom;
    tilt = parseFloat(getComputedStyle(track).getPropertyValue('--line-slope')) * Math.PI / 180;
    start = Number(getComputedStyle(companion).getPropertyValue('--launch'));
    bookOnLeft = home.querySelector('.book-zone').offsetLeft < width/2;
    position();
    if (!detail.hidden) placeDetail();
  }
  const observer = new ResizeObserver(measure);
  for (const node of [track, home, companion, detail]) observer.observe(node);
  measure();
  window.addEventListener('resize', measure);
  // Each script can finish loading separately and change the phrase widths.
  document.fonts.addEventListener('loadingdone', () => {
    lettering.invalidate();
    measure();
  });

  function tick(time) {
    const period = width < 700 ? 73000 : 105000;
    const elapsed = Math.max(0, Math.min(100, time - last));
    radians = (radians + elapsed * 2 * Math.PI / period) % (Math.PI * 2);
    lettering.advance(elapsed);
    last = time;
    position();
    frame = requestAnimationFrame(tick);
  }
  function sync(stopped) {
    if (stopped || home.hidden || document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function setOpen(open) {
    const expanded = !detail.hidden;
    if (open === expanded) return;
    companion.querySelector('.ink-specks')?.remove();
    const from = open && document.documentElement.dataset.motion === 'playing' && label.getBoundingClientRect();
    cat.setAttribute('aria-expanded', String(open));
    detail.hidden = !open;
    if (open) {
      const to = placeDetail();
      if (from) releaseSpecks(companion, from, to);
    } else measure();
    hold();
  }
  function leave() { hovering = false; hold(); }
  companion.addEventListener('pointerenter', () => {
    hovering = true;
    hold();
  });
  companion.addEventListener('pointerleave', leave);
  companion.addEventListener('pointercancel', leave);
  cat.onclick = () => setOpen(detail.hidden);
  home.addEventListener('pointerdown', event => {
    if (!companion.contains(event.target)) setOpen(false);
  });
  companion.addEventListener('focusout', event => {
    if (event.relatedTarget && !companion.contains(event.relatedTarget)) setOpen(false);
  });
  window.addEventListener('blur', leave);
  document.addEventListener('visibilitychange', hold);
  return {
    sync, measure,
    active: () => hovering || !detail.hidden || cat.matches(':focus-visible'),
    close() { setOpen(false); },
    escape() {
      if (detail.hidden) return;
      if (document.activeElement === detail) cat.focus({ preventScroll: true });
      setOpen(false);
    },
    reset() { hovering = false; setOpen(false); },
  };
}
