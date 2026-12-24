// Temporary, inert paper layers. The live chapter underneath owns all input.
function printedPage(render) {
  const page = document.createElement('div');
  page.className = 'turn-print';
  page.lang = document.documentElement.lang;
  const header = document.querySelector('body > .topbar');
  if (header) page.append(header.cloneNode(true));

  const main = document.createElement('main');
  main.append(document.getElementById('book').cloneNode(true));
  page.append(main);
  page.querySelectorAll('.drawer, .reader-river').forEach(el => el.remove());
  if (render) render(page.querySelector('.topbar'), main.firstElementChild);
  page.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
  page.querySelectorAll('img[loading]').forEach(img => img.loading = 'eager');
  return page;
}

function makeLeaf(direction, preview, river) {
  const layer = document.createElement('div');
  layer.className = 'page-turn';
  layer.dataset.direction = direction > 0 ? 'forward' : 'back';
  for (const key of ['chapter', 'theme']) {
    const value = document.documentElement.dataset[key];
    if (value !== undefined) layer.dataset[key] = value;
  }
  layer.inert = true;
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = `
    <div class="turn-under"></div>
    <div class="turn-face"></div>
    <div class="turn-fold"><div class="turn-back"></div></div>
    <div class="turn-light"></div>`;

  const [under, face, fold, light] = layer.children;
  const back = fold.firstElementChild;
  // During a drag, expose the neighbouring chapter without touching history.
  if (preview) under.append(printedPage(preview));
  const frontPrint = printedPage();
  face.append(frontPrint);
  back.append(frontPrint.cloneNode(true));

  const readers = document.querySelectorAll('#book .chapter-reading');
  document.body.append(layer);
  const w = layer.clientWidth, h = layer.clientHeight;
  for (const print of [face, back]) {
    print.querySelectorAll('.chapter-reading').forEach((el, index) => {
      el.scrollTop = readers[index].scrollTop;
    });
  }

  const source = face.querySelector('.book');
  const destination = under.querySelector('.book');
  let pan;
  if (destination) pan = river.attach(layer, source.dataset.section, destination.dataset.section);
  else river.onFace(source);

  function commit() {
    const live = document.getElementById('book');
    if (!pan && !live.hidden) {
      pan = river.attach(layer, source.dataset.section, live.dataset.section);
      under.replaceChildren(printedPage());
      const copy = under.querySelector('.chapter-reading');
      if (copy) copy.scrollTop = live.querySelector('.chapter-reading').scrollTop;
    }
    // Without a moving panorama the actual destination can show through.
    under.hidden = !pan;
  }

  function pose(progress) {
    pan?.(progress);
    // Move a single fold across the entire viewport. Reflect the back
    // along this moving line so both edges meet throughout the turn.
    const slope = Math.min(.62, .76 * w / h) * (1 - progress);
    const top = (w + slope * h) * (1 - progress);
    const x = direction > 0 ? top : w - top;
    const end = x - direction * slope * h;
    const fixed = direction > 0 ? '0' : '100%';
    const edge = `polygon(${fixed} 0, ${x}px 0, ${end}px 100%, ${fixed} 100%)`;
    // Expose only the incoming part of the text. Both sides otherwise share
    // a transparent backdrop and the two sets of controls would overlap.
    const far = direction > 0 ? '100%' : '0';
    under.style.clipPath = `polygon(${x}px 0, ${far} 0, ${far} 100%, ${end}px 100%)`;
    face.style.clipPath = edge;
    fold.style.clipPath = edge;

    // Reflection in n·p = n·(x,0), where n ∝ (direction, slope).
    const k = 2 / (1 + slope * slope);
    const a = 1 - k, b = -direction * slope * k;
    back.style.transform = `matrix(${a},${b},${b},${-a},${k * x},${-b * x})`;

    // The free edge rises first, casting a wider shadow at mid-turn.
    const lift = Math.sin(progress * Math.PI);
    const angle = direction * Math.atan(slope);
    light.style.transform = `translate3d(${(x + end) / 2}px,${h / 2}px,0) rotate(${angle}rad)
      scaleX(${direction * (.26 + .74 * lift)}) translate(-50%,-50%)`;
    light.style.opacity = Math.min(1, lift * 6);
  }
  return { layer, commit, pose };
}

export function createPageTurn(river) {
  let leaf;
  let position = 0;
  let frame;
  let resolve;

  function cancel() {
    cancelAnimationFrame(frame);
    river.restore();
    leaf?.layer.remove();
    leaf = null;
    resolve?.();
    resolve = null;
  }

  function seek(progress) {
    position = Math.max(0, Math.min(1, progress));
    leaf?.pose(position);
  }

  function start(direction, preview) {
    cancel();
    leaf = makeLeaf(direction < 0 ? -1 : 1, preview, river);
    seek(0);
  }

  function finish(commit = true) {
    if (!leaf) return Promise.resolve();
    cancelAnimationFrame(frame);
    resolve?.();
    const end = commit ? 1 : 0;
    const distance = end - position;
    if (Math.abs(distance) < .001) {
      cancel();
      return Promise.resolve();
    }

    // Only expose the new live page after navigation has committed.
    if (commit) leaf.commit();
    const from = position;
    const duration = Math.max(135, (commit ? 780 : 420) * Math.abs(distance));
    const started = performance.now();
    return new Promise(done => {
      resolve = done;
      function step(now) {
        const t = Math.max(0, Math.min(1, (now - started) / duration));
        const eased = from > 0 ? 1 - (1 - t) ** 2 : t * t * (3 - 2 * t);
        seek(from + distance * eased);
        if (t < 1) frame = requestAnimationFrame(step);
        else cancel();
      }
      frame = requestAnimationFrame(step);
    });
  }
  return { start, seek, finish, cancel, active: () => Boolean(leaf) };
}

// Custom chapter controls own their gestures and shortcuts, including
// events inside a shadow root. Static text links still allow keyboard paging.
const localControls = [
  '[data-page-interactive]', 'input', 'select', 'textarea', '[contenteditable]',
  '[role="slider"]', '[role="spinbutton"]', '[role="tablist"]', '[role="listbox"]',
  '[role="grid"]', '[role="application"]', 'audio', 'video', 'iframe', '[draggable="true"]',
].join(',');

export function handlesPageInput(event) {
  if (event.defaultPrevented) return true;
  for (const node of event.composedPath()) {
    if (node.matches?.(localControls)) return true;
    // Reading in an OS window keeps the book's shortcuts outside embedded controls.
    if (node.matches?.('.room-reader .chapter-reading')) return false;
  }
  return false;
}

export function bindPageGestures(book, { canTurn, begin, seek, commit, abort }) {
  const controls = '.drawer,a,button,label,summary,[role="button"],[role="link"]';
  let drag;
  let blockClick = false;

  function stop(event) {
    if (!drag || (event?.pointerId != null && event.pointerId !== drag.id)) return;
    const { id, dir, x, start, width } = drag;
    drag = null;
    if (!dir) return;
    if (book.hasPointerCapture(id)) book.releasePointerCapture(id);

    blockClick = true;
    if (event?.type !== 'pointerup') return abort();
    const travel = (x - event.clientX) * dir;
    const flick = travel > 34 && event.timeStamp - start < 230;
    if (travel >= Math.min(140, width * .2) || flick) commit(dir);
    else abort();
  }

  function down(event) {
    blockClick = false;
    // A second finger takes precedence, so pinch zoom remains native.
    if (drag) stop();
    const target = event.target;
    if (!event.isPrimary || event.button !== 0 || !book.contains(target) ||
        handlesPageInput(event) || !canTurn()) return;
    // A tap still follows the link. Only a horizontal drag captures the pointer.
    const touchLink = event.pointerType === 'touch' && target.closest('.chapter-reading a[href]');
    if (target.closest(controls) && !touchLink) return;

    if (event.pointerType === 'mouse') {
      const plate = target.closest('.chapter-plate');
      if (!plate && (target.closest('.chapter-reading, h1, h2, h3, p, span, li') ||
          (!target.children.length && target.textContent.trim()))) return;
      event.preventDefault();
    } else if (!window.getSelection()?.isCollapsed) return;

    drag = { id: event.pointerId, x: event.clientX, y: event.clientY,
      start: event.timeStamp, width: book.clientWidth };
  }

  function move(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = drag.x - event.clientX;
    if (!drag.dir) {
      const dy = Math.abs(drag.y - event.clientY);
      if (Math.max(Math.abs(dx), dy) < 9) return;
      const dir = Math.sign(dx);
      // Lock intent only after the first clear horizontal movement.
      if (Math.abs(dx) <= dy * 1.25 || !canTurn() || !begin(dir)) {
        drag = null;
        return;
      }
      drag.dir = dir;
      book.setPointerCapture(event.pointerId);
    }
    if (event.cancelable) event.preventDefault();
    seek(Math.max(0, Math.min(.9, dx * drag.dir / drag.width)));
  }

  const events = new AbortController();
  const options = { signal: events.signal, capture: true };
  window.addEventListener('pointerdown', down, options);
  window.addEventListener('pointermove', move, options);
  window.addEventListener('pointerup', stop, options);
  window.addEventListener('pointercancel', stop, options);
  window.addEventListener('blur', stop, { signal: events.signal });
  book.addEventListener('lostpointercapture', event => {
    if (event.target === book) stop(event);
  }, options);
  book.addEventListener('click', event => {
    if (!blockClick || !event.detail) return;
    blockClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, options);
  return () => { events.abort(); stop(); };
}
