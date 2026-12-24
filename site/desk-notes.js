import { brand, siteConfig } from './profile.js';
import { noteExcerpts } from './page-map.js';
// Notebook leaves are excerpts of the same published records as the reader.
const sketches = {orbit,breathing,balance,ripples,signals,keys};
const leaves = Object.entries(noteExcerpts).map(([id, count],i) => [id, sketches[siteConfig.sketches[i]] ?? orbit, count]);

function series(count, draw) {
  return Array.from({ length: count }, (_, i) => draw(i)).join('');
}

function orbit() {
  return `<g transform="translate(170 73) rotate(-14)">
    <path stroke-dasharray="4 4" d="M-163 0H163M0 -69V69" />
    <circle r="49"/><circle r="46" stroke-dasharray="2 3"/>
    <ellipse rx="135" ry="31"/><ellipse rx="135" ry="30" transform="rotate(1)" opacity=".4"/>
    <ellipse rx="107" ry="26" transform="rotate(33)"/>
    <ellipse rx="88" ry="18" transform="rotate(-22)"/>
    <circle cx="-132" cy="-6" r="6" fill="currentColor"/>
    <circle cx="83" cy="-23" r="4" fill="#aa4e2c"/><circle r="6" fill="#aa4e2c"/>
    <path d="M-9 0H9M0 -9V9M-79 -36L-76 -47L-74 -36L-64 -34L-74 -32L-77 -21L-79 -31L-89 -34Z"/>
    <path stroke="#a63d24" d="M32 4Q39 33 79 44L127 44M117 40L127 44L120 49"/>
  </g>`;
}

function breathing() {
  return `<path stroke-dasharray="3 4" d="M14 73H326 M65 13V123M178 8V126M290 17V133"/>
    ${series(5, i => {
      const points = series(155, j => {
        const rise = Math.sin(j / 8.9 - 1.28 + i * .12);
        const y = 73 - rise * (23 + Math.sin(j / 45) * 23 + i * 3);
        return `${16 + j * 2},${y.toFixed(1)} `;
      });
      return `<polyline opacity="${i === 2 ? 1 : .44}" points="${points}"/>`;
    })}
    <g stroke="#a34128"><circle cx="62" cy="33" r="10"/><circle cx="179" cy="22" r="12"/>
    <path d="M71 30 Q99 15 124 16M117 12L126 16L120 22"/></g>`;
}

function balance() {
  return `<path d="M13 128Q174 125 324 129M49 131L289 131"/>
    <g stroke-dasharray="4 4"><path d="M144 7V139M67 46H283M228 38V133"/>
    <circle cx="145" cy="68" r="61"/></g>
    <path stroke-width="1.6" d="M144 35C130 41 137 56 143 67L140 82L96 99L53 122L30 127H57L107 108L156 91L217 97L225 122L223 128H251L234 121L233 94Q234 85 223 83L160 76L161 53L228 46L247 42L163 38L161 34
      M138 43L57 43L35 47L59 50L136 53M150 54Q154 68 148 77M163 85L215 89"/>
    <path d="M141 36L142 29Q132 9 149 7Q163 4 166 19L171 25L166 26Q164 37 154 31L153 36M139 12Q122 11 123 24Q132 32 139 21M143 17Q155 17 162 11"/>
    <g stroke="#984723"><circle cx="151" cy="80" r="6"/><circle cx="225" cy="90" r="5"/>
    <path d="M150 79L224 89L228 120M262 43Q278 68 257 95L267 90M257 95L258 85"/></g>`;
}

function ripples() {
  return `<g transform="translate(170 71) rotate(-8)">
    ${series(9, i => `<ellipse rx="${11+i*i*2}" ry="${5+i*i*.81}" transform="rotate(${i*.5})" />`)}
    <path stroke="#a34128" d="M-90 35Q-49 16 0 1L81 -23L126 -23M122 -27L128 -23L119 -19"/>
    <circle r="3" fill="#a34128"/><circle cx="81" cy="-23" r="4"/>
    <path d="M-133 -25H-119M-126 -32V-18M108 18H119M113 13V23"/>
  </g>`;
}

function signals() {
  return `<path stroke="#ae5534" stroke-dasharray="4 4" d="M114 6V140 M235 6V140"/>
    ${series(4, i => {
      const points = series(304, j => {
        const u = j + i * 37;
        const amp = 4 + 8 * Math.cos((j + i * 6) / 32) ** 8;
        const y = 26 + 31 * i + amp * (Math.sin(.4*u) + .42 * Math.sin(1.37*u) + .54 * Math.cos(.23*u));
        return `${18 + j},${y.toFixed(1)} `;
      });
      return `<polyline points="${points}"/>`;
    })}
    <ellipse stroke="#a94824" transform="rotate(-8 213 55)" cx="213" cy="55" rx="24" ry="16"/>`;
}

function keys() {
  return `<g transform="translate(38 46)">
    <path d="M0 0H263V82H0Z M0 3H263"/>
    ${series(10, i => `<path d="M${24+i*24} 0v82"/>`)}
    ${[1,2,4,5,6,8,9].map(i => `<path d="M${24*i-6} 0h12v46h-12Z" fill="currentColor"/>`).join('')}
    <g fill="#a34128"><circle cx="12" cy="65" r="4"/><circle cx="60" cy="65" r="4"/><circle cx="108" cy="65" r="4"/><circle cx="180" cy="65" r="4"/></g>
    <path stroke="#a34128" d="M12 -3Q36 -42 60 -3Q86 -41 108 -3Q144 -46 180 -3M172 -6L180 -3L179 -12"/>
  </g>`;
}

export function mountNotes(container, { zh, records, localized, escape, signal, close, openComputer, fromWrite = false, lite = false }) {
  const label = (en, cn) => zh ? cn : en;
  const title = label('Field Notes', '研究手记');
  const backLabel = lite ? label('Back', '返回') : fromWrite ? label('Write', '写作') : label('Desk', '书桌');
  const computerLabel = fromWrite ? label('Manuscript', '书稿') : label('Computer', '电脑');
  const toolIcon = lite ? '<path d="M2 3h11l6 6v10H2ZM13 3v6h6M6 9h4m-4 4h9"/>'
    : '<rect x="1" y="1" width="20" height="14" rx="2"/><path d="M11 15v4M5 19h12"/>';
  const two = number => String(number).padStart(2, '0');
  const pages = leaves.flatMap(([id, sketch, count]) => {
    const entry = records.get(id);
    if (!entry) return [];
    const body = localized(entry, 'body') || localized(entry, 'summary');
    const paragraphs = body.split(/\n\s*\n/).slice(0, count);
    return [`<header><span>${escape(brand('name',zh))} &nbsp; / &nbsp; ${title}</span><time>${escape(entry.date)}</time></header>
      <div class="dn-text">
        <h2>${escape(localized(entry, 'title'))}</h2>
        ${paragraphs.map(line => `<p>${escape(line)}</p>`).join('')}
        <svg class="dn-sketch" viewBox="0 0 340 146" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${sketch()}</svg>
      </div>`];
  });
  if (!pages.length) pages.push(`<h2>${label('Notes unavailable', '手记暂不可用')}</h2>`);
  const arrow = '<svg aria-hidden="true" viewBox="0 0 32 18" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M2 9h28m-8 -7l8 7-8 7"/></svg>';
  container.innerHTML = `<section class="dn-reader" role="dialog" aria-modal="true" aria-label="${title}">
    <div class="dn-cover"><div class="dn-spread"></div></div>
    <div class="dn-tools">
      <button data-leaf="close">${arrow}<span>${backLabel}</span></button>
      <button data-leaf="prev" aria-label="${label('Previous page','上一页')}">${arrow}</button>
      <span class="dn-count" aria-live="polite"></span>
      <button data-leaf="next" aria-label="${label('Next page','下一页')}">${arrow}</button>
      <button data-leaf="os"><span>${computerLabel}</span><svg aria-hidden="true" viewBox="0 0 22 20" fill="none" stroke="currentColor" stroke-width="1.4">${toolIcon}</svg></button>
    </div>
  </section>`;
  const spread = container.querySelector('.dn-spread');
  const count = container.querySelector('.dn-count');
  const [back, prev, next, computer] = container.querySelectorAll('button');
  const small = matchMedia('(max-width:760px), (max-aspect-ratio:7/8), (max-height:560px)');
  const options = { signal };
  let index = 0;
  let size, turn, drag;
  const canAnimate = () => document.documentElement.dataset.motion !== 'paused' &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches;

  function page(i, side) {
    const number = i < pages.length ? `<footer>${two(i + 1)}</footer>` : '';
    return `<article class="dn-leaf ${side}">${pages[i] || ''}${number}</article>`;
  }

  function render() {
    turn?.animation?.cancel();
    turn = drag = null;
    if (spread.contains(document.activeElement)) back.focus({ preventScroll:true });
    size = small.matches ? 1 : 2;
    index -= index % size;
    const end = Math.min(index + size, pages.length);
    spread.innerHTML = size === 1 ? page(index, 'dn-single') : page(index, 'dn-left') + page(index+1, 'dn-right');
    const focused = document.activeElement;
    prev.disabled = index === 0;
    next.disabled = end >= pages.length;
    if (focused === prev && prev.disabled) next.focus({ preventScroll:true });
    if (focused === next && next.disabled) prev.focus({ preventScroll:true });
    count.textContent = two(index + 1) + (end > index + 1 ? '–' + two(end) : '') + ' / ' + two(pages.length);
  }

  // The front and back are separate leaves. Their shared hinge follows the drag.
  function begin(dir) {
    const target = index + size * dir;
    if (target < 0 || target >= pages.length || turn) return;
    turn = { target, dir, progress:0 };
    if (!canAnimate()) return;
    const forward = dir > 0;
    const old = size === 1 || !forward ? spread.firstElementChild : spread.lastElementChild;
    const newSide = size === 1 ? 'dn-single' : forward ? 'dn-right' : 'dn-left';
    const sheet = document.createElement('div');
    sheet.className = 'dn-flip ' + (forward ? 'dn-forward' : 'dn-backward');
    old.insertAdjacentHTML('beforebegin', page(target + (size === 2 && forward ? 1 : 0), newSide));
    sheet.append(old);
    if (size === 2) sheet.insertAdjacentHTML('beforeend', page(target + (forward ? 0 : 1), forward ? 'dn-left' : 'dn-right'));
    spread.append(sheet);
    turn.sheet = sheet;
  }

  function angle(t) {
    return `rotateY(${-turn.dir * t * (size === 2 ? 180 : 95)}deg)`;
  }

  function finish(commit) {
    if (!turn) return;
    const active = turn;
    function done() {
      if (turn !== active) return;
      if (commit) index = turn.target;
      render();
    }
    const { sheet, progress } = turn;
    if (!sheet || !canAnimate()) return done();
    const end = commit ? 1 : 0;
    turn.animation = sheet.animate([{ transform:angle(progress) }, { transform:angle(end) }], {
      duration: Math.max(110, 450 * Math.abs(end - progress)), easing:'cubic-bezier(.25,.7,.25,1)', fill:'forwards',
    });
    turn.animation.onfinish = done;
  }

  function move(dir) {
    if (turn) return;
    begin(dir);
    finish(true);
  }

  back.addEventListener('click', () => close(), options);
  computer.addEventListener('click', () => openComputer('manuscript'), options);
  prev.addEventListener('click', () => move(-1), options);
  next.addEventListener('click', () => move(1), options);
  small.addEventListener('change', render, options);
  container.addEventListener('click', e => { if (e.target === container) close(); }, options);
  document.addEventListener('keydown', e => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') move(-1);
    else if (e.key === 'ArrowRight') move(1);
    else if (e.key === 'Tab') {
      for (const node of spread.querySelectorAll('.dn-text')) {
        node.tabIndex = node.scrollHeight > node.clientHeight ? 0 : -1;
      }
      const first = spread.querySelector('.dn-text[tabindex="0"]') || back;
      if (!container.contains(e.target)) back.focus();
      else if (e.shiftKey && e.target === first) computer.focus();
      else if (!e.shiftKey && e.target === computer) first.focus();
      else return;
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }, {signal, capture:true});

  spread.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || turn) return;
    drag = { id:e.pointerId, x:e.clientX, y:e.clientY, start:e.timeStamp };
  }, options);
  spread.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const dx = drag.x - e.clientX;
    if (!turn) {
      if (Math.abs(dx) < 9) return;
      if (Math.abs(dx) < Math.abs(e.clientY - drag.y)) { drag = null; return; }
      begin(Math.sign(dx));
      if (!turn) return;
      spread.setPointerCapture(e.pointerId);
    }
    turn.progress = Math.max(0, Math.min(1, turn.dir * dx / spread.clientWidth));
    if (turn.sheet) turn.sheet.style.transform = angle(turn.progress);
  }, options);
  function release(e) {
    if (e.type === 'lostpointercapture' && e.target !== spread) return;
    if (drag?.id !== e.pointerId) return;
    const flick = e.timeStamp - drag.start < 230 && turn?.dir * (drag.x - e.clientX) > 30;
    drag = null;
    if (turn) finish(e.type === 'pointerup' && (turn.progress > .14 || flick));
  }
  for (const name of ['pointerup','pointercancel','lostpointercapture']) spread.addEventListener(name, release, options);
  window.addEventListener('blur', () => { if (drag) render(); }, options);
  signal.addEventListener('abort', () => {
    turn?.animation?.cancel();
    container.replaceChildren();
  }, { once:true });
  render();
  back.focus({ preventScroll:true });
}
