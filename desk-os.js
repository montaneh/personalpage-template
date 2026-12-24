import { brand, brandPair } from './profile.js';
import { manuscriptFiles as files } from './page-map.js';
import { indexIcon } from './plates.js?v=studio1';
import { synthMarkup, mountSynth } from './desk-synth.js?v=lite2';

const paths = {
  screen:'M2 3h20v14H2zM8 21h8m-4-4v4',
  ripple:'M12 2c-2 3-4 5-4 7a4 4 0 0 0 8 0c0-2-2-4-4-7ZM6 12c-7 1-6 9 6 9s13-8 6-9M7 15q5 4 10 0',
  album:'M3 5h7l2 3h9v12H3zM3 10h18',
  book:'M3 4q5-1 9 2 4-3 9-2v15q-5-1-9 2-4-3-9-2zM12 6v15',
  document:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h6',
  synth:'M5.2 11a7 7 0 1 1 1.3 5.3M4.8 12C-8 26 34 4 19.3 8M11 2v4m-2-2h4',
  shell:'M3 5l7 7-7 7m9 0h9',
  exit:'M13 4H3v16h10m-4-8h12m-5-5 5 5-5 5',
  minimize:'M5 18h14', expand:'M4 4h16v16H4z', close:'M5 5l14 14M19 5 5 19',
  restore:'M8 8h12v12H8zM4 16V4h12',
  enter:'M20 5v10H4m6-6-6 6 6 6', lamp:'M8 14h8l4-5-5-5-5 4zM5 21h14M16 5h4v16',
  plus:'M4 12h16M12 4v16', minus:'M4 12h16',
  reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
};
export const glyph = key => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><path d="${paths[key]}"/></svg>`;

const apps = {
  studio: ['synth',brand('instrument'),...brandPair('instrument')],
  manuscript: ['document','Manuscript.md','Manuscript','书稿'],
  log: ['shell','Explore.txt','Explore','探索'],
  projects: ['album','Explore / Projects','Projects','项目'],
  chapter: ['book',brand('workspaceName'),...brandPair('workspaceName')],
};

export function fileViewer(items, manuscript, { zh, localized, escape, projectLinks, entryLabel, lite, empty }) {
  const prefix = lite ? 'lite' : 'os';
  if (!items.length) return `<div class="${prefix}-article" tabindex="0"><p class="empty">${escape(empty)}</p></div>`;
  const buttons = [], pages = [];
  for (const item of items) {
    const id = escape(item.id);
    const text = field => escape(localized(item,field));
    const label = manuscript ? files[item.id][+zh] : text('title').split(' · ')[0];
    const current = buttons.length === 0;
    const links = projectLinks(item);
    buttons.push(`<button type="button" data-file="${id}" aria-pressed="${current}">${label}</button>`);
    pages.push(`<section data-document="${id}" ${current ? '' : 'hidden'}>
      <div class="${prefix}-byline"><span>${escape(entryLabel(item))}</span><time>${escape(item.date)}</time></div>
      <h2>${text('title')}</h2>
      ${links ? `<div class="${lite?'lite-links':'os-actions'}">${links}</div>` : ''}
      ${(text('body') || text('summary')).split(/\n\n+/).map(line=>`<p>${line}</p>`).join('')}
      <a href="#entry/${encodeURIComponent(item.id)}">${zh ? '查看原文' : 'Open entry'} ↗</a>
    </section>`);
  }
  return `<div class="${prefix}-browser"><nav>${buttons.join('')}</nav>
    <div class="${prefix}-article" tabindex="0">${pages.join('')}</div></div>`;
}

export function manuscriptPages(options) {
  const documents = Object.keys(files).map(id=>options.records.get(id)).filter(Boolean);
  return fileViewer(documents, true, options);
}

export function selectFile(button) {
  const viewer = button.closest('.os-browser,.lite-browser');
  for (const file of viewer.querySelectorAll('[data-file]')) file.setAttribute('aria-pressed', String(file === button));
  for (const page of viewer.querySelectorAll('[data-document]')) page.hidden = page.dataset.document !== button.dataset.file;
  viewer.querySelector('.os-article,.lite-article').scrollTop = 0;
}

// The two editions share one notebook. The other views are built on first use.
const exploreViews = [
  ['now','Now','此刻','M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 7v5l4 2'],
  ['index','Topics','主题','M3 5h7l2 3h9v11H3zM4 11h16'],
  ['map','Map','关系图','M5 6l6 11 8-10M5 6l14 1M5 3a3 3 0 1 0 0 6 3 3 0 1 0 0-6M19 4a3 3 0 1 0 0 6 3 3 0 1 0 0-6M11 14a3 3 0 1 0 0 6 3 3 0 1 0 0-6'],
  ['context','Reading pack','阅读包','M5 3h10l4 4v14H5zM14 3v5h5M12 10v7m-3-3 3 3 3-3'],
];

function shortcut(attribute, key, label) {
  return `<button type="button" data-${attribute}="${key}" aria-pressed="false">
    <span class="os-picture" aria-hidden="true"></span><span class="os-caption">${label}</span></button>`;
}

function highlightDock(shell, app, view) {
  for (const button of shell.querySelectorAll('.os-dock button')) {
    const selected = app === 'log' ? button.dataset.exploreView === view : button.dataset.launch === app;
    button.setAttribute('aria-pressed', String(selected));
  }
}

// Keep the reading surface mounted. A tab change must not recreate the desk,
// close the OS window or interrupt the current map selection.
export function selectExplore(sheet, view, render, resetScroll = false) {
  const shell = sheet.closest('.os-shell');
  const controls = shell?.querySelector('.os-dock') || sheet.querySelector('.explore-tabs');
  const button = controls.querySelector(`[data-explore-view="${CSS.escape(view)}"]`);
  if (!button) return;
  sheet.dataset.view = view;
  if (shell) {
    const win = sheet.closest('.os-window');
    const label = button.textContent.trim();
    const path = view === 'now' ? paths.shell : exploreViews.find(([id]) => id === view)[3];
    win.querySelector('.os-handle > svg path').setAttribute('d', path);
    win.querySelector('.os-handle span').textContent = view === 'now' ? apps.log[1] : label;
    win.setAttribute('aria-label', label);
    if (!win.hidden) highlightDock(shell, 'log', view);
  } else {
    for (const tab of controls.querySelectorAll('button')) tab.setAttribute('aria-pressed', String(tab === button));
  }
  let panel = sheet.querySelector(`[data-explore-panel="${view}"]`);
  if (!panel) {
    panel = document.createElement('section');
    panel.dataset.explorePanel = view;
    panel.className = 'explore-section';
    panel.innerHTML = render(view);
    sheet.append(panel);
  }
  for (const child of sheet.querySelectorAll('[data-explore-panel]')) child.hidden = child !== panel;
  if (resetScroll) sheet.closest('.os-content,.chapter-reading').scrollTop = 0;
}

export function nowEntries(options, lite = false) {
  const tabs = lite ? exploreViews.map(([key, en, cn, path]) =>
    `<button type="button" data-explore-view="${key}" aria-pressed="${key==='now'}">
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg><span>${options.zh?cn:en}</span></button>`).join('') : '';
  return `<div class="explore-sheet" data-view="now">
    ${lite ? `<nav class="explore-tabs" data-page-interactive aria-label="${options.zh?'探索':'Explore'}">${tabs}</nav>` : ''}
    <div data-explore-panel="now">${currentWork(options, lite)}</div>
  </div>`;
}

function currentWork({logs, projects, escape, localized, zh, logLinks, playLink, nowText, empty}, lite = false) {
  const playStudio = `<button data-launch="studio">${glyph('synth')}${(zh?'试弹 ':'Play ')+brand('instrument',zh)}</button>`;
  const readBook = `<button data-launch="manuscript">${glyph('book')}${zh?'读书稿':'Read manuscript'}</button>`;
  const browse = `<button class="${lite?'lite':'os'}-cat" data-launch="projects" aria-label="${zh?'打开项目':'Open projects'}">
        <svg viewBox="0 0 72 54" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <path d="M15 29Q14 27 18 6L29 15Q36 13 43 15L55 6L56 28Q58 47 36 47T15 29Z"/>
          <path d="M24 27h4m13 0h4m-12 5q2 3 4 0M8 3v10m-5-5h10m52 27v8m-4-4h8"/>
          <path stroke="#ffc887" d="M16 27C-25 52 31 47 62 26Q77 15 56 20"/>
        </svg>
        ${zh?'项目':'Projects'}
      </button>`;
  const current = logs.find(item => item.id === 'now') || logs[0];
  if (!current) {
    return `<article>
      <header class="chapter-lead"><h2>${escape(nowText[+zh])}</h2><p>${escape(nowText[zh ? 3 : 2] || empty)}</p></header>
      <div class="${lite ? 'lite-actions' : 'os-actions'}">${playStudio}${projects.length ? browse : ''}</div>
    </article>`;
  }
  const entries = logs.map(entry => {
    const text = key => escape(localized(entry,key));
    const date = escape(entry.date);
    const time = date ? `<time datetime="${date}">${date}</time>` : '';
    const summary = text('summary');
    const body = text('body');
    const paragraphs = body && body !== summary ? body.split(/\n\s*\n/).filter(Boolean).map(line =>
      `<p>${line.replace(/^([^｜]+)｜/, '<strong>$1</strong> ')}</p>`).join('') : '';
    const playable = projects.filter(item => entry.related?.includes(item.id) && item.demo)
      .map(item => playLink(item, localized(item,'title').split(' · ')[0], lite ? glyph('ripple') : '')).join('');
    const actions = entry === current ? playable + playStudio + readBook + (lite ? browse : '') : playable;
    return `<article>
      <header${lite ? ' class="chapter-lead"' : ''}>
        ${lite && time ? `<p class="eyebrow">${time}</p>` : time}
        <h2>${text('title')}</h2>
        ${summary ? `<p>${summary}</p>` : ''}
      </header>
      ${actions ? `<div class="${lite ? 'lite-actions' : 'os-actions'}">${actions}</div>` : ''}
      ${lite && paragraphs ? `<div class="prose">${paragraphs}</div>` : paragraphs}
      ${logLinks(entry)}
    </article>`;
  }).join('');
  return lite ? entries : browse + entries;
}

export function desktopMarkup(options) {
  const {zh, projects} = options;
  const shortcuts = desktop => options.sections.map(({key,label})=>
    `<a href="#${key==='now'?'entry/now':key}" data-folder="${key}">${desktop?indexIcon(key):''}<span class="os-caption">${label}</span></a>`
  ).join('');
  const content = {
    studio:synthMarkup(zh),
    log:`<div class="os-log" tabindex="0">${nowEntries(options)}</div>`,
    manuscript:manuscriptPages(options),
    projects:fileViewer(projects, false, options),
  };
  const windows = [];
  const dock = exploreViews.map(([key,en,cn]) => shortcut('explore-view', key, zh ? cn : en));
  for (const [key,[icon,title,en,cn]] of Object.entries(apps)) {
    const reader = key === 'chapter';
    const label = zh ? cn : en;
    windows.push(`<section class="os-window${reader?' room-reader':''}" aria-label="${label}" data-app="${key}"
      hidden>
      <div class="os-handle">
        ${glyph(icon)}<span>${key==='projects' && zh?'探索 / 项目':key==='studio'||key==='chapter'?label:title}</span>
        <button data-win="minimize" aria-label="${zh?'最小化':'Minimize'}">${glyph('minimize')}</button>
        <button data-win="expand" aria-label="${zh?'最大化':'Maximize'}">${glyph('expand')}</button>
        <button data-win="close"${reader?' class="room-close"':''} aria-label="${zh?'关闭':'Close'}">${glyph('close')}</button>
      </div>
      <div class="os-content">${content[key] || ''}</div>
    </section>`);
    if (!reader && key !== 'log') dock.push(shortcut('launch', key, label));
  }
  return `<div class="os-shell" tabindex="-1" inert>
    <div class="os-top">
      <span><svg aria-hidden="true" viewBox="0 0 40 40" fill="currentColor"><path d="M20 0C22 15 23 18 39 20C23 22 22 24 20 40C18 24 17 22 1 20C17 18 18 15 20 0Z"/><ellipse cx="20" cy="20" rx="21" ry="7.5" fill="none" stroke="currentColor" stroke-width="1.5" transform="rotate(-31 20 20)"/></svg> ${brand('osTitle',zh)}</span>
      <strong class="os-location">${brand('workspaceName',zh)}</strong>
      <button type="button" data-desktop-home>${glyph('screen')} ${zh?'桌面':'Desktop'}</button>
      <nav class="os-sections" aria-label="${brand('workspaceName',zh)}">${shortcuts(false)}</nav>
      <time></time>
      <button data-lang>${zh?'EN':'中文'}</button>
      <button data-exit>${glyph('exit')} ${zh?'返回书桌':'Back to desk'}</button>
    </div>
    <svg class="os-wallpaper" aria-hidden="true" viewBox="0 0 760 520" fill="none" stroke="currentColor">
        <g transform="rotate(-23 380 260)">
          <ellipse cx="380" cy="260" rx="390" ry="88"/>
          <ellipse cx="380" cy="260" rx="396" ry="93" stroke-dasharray="2 7"/>
          <ellipse cx="380" cy="260" rx="375" ry="140" transform="rotate(34 380 260)"/>
          <circle cx="380" cy="260" r="178"/><circle cx="380" cy="260" r="157" stroke-dasharray="1 4"/>
          <circle cx="380" cy="260" r="99"/><circle cx="380" cy="260" r="15"/>
          <path d="M380 52v416M72 260h615" stroke-dasharray="4 9"/>
        </g>
      </svg>
    <nav class="os-desktop" aria-label="${brand('workspaceName',zh)}">${shortcuts(true)}</nav>
    <div class="os-space">
      ${windows.join('')}
    </div>
    <nav class="os-dock" aria-label="${zh?'探索中的应用':'Explore apps'}">${dock.join('')}</nav>
  </div>`;
}

export function mountDesktop(shell, { zh, signal, exit, stopRhythm, openExplore }) {
  const area = shell.querySelector('.os-space');
  const windows = [...area.querySelectorAll('.os-window')];
  const clock = shell.querySelector('.os-top time');
  const desktop = shell.querySelector('.os-desktop');
  const reader = area.querySelector('.room-reader');
  const log = area.querySelector('[data-app=log] .os-content');
  const sheet = log.querySelector('.explore-sheet');
  const synth = mountSynth(area,{zh, signal, activate:()=>launch('studio',true)});
  function updateTime() {
    if (!shell.inert && !document.hidden) clock.textContent = new Date().toTimeString().slice(0,8);
  }
  const timer = setInterval(updateTime,1000);
  signal.addEventListener('abort',()=>clearInterval(timer), {once:true});
  const active = () => area.querySelector('[data-front]')?.dataset.app || 'desktop';
  const compact = () => shell.clientWidth <= 820 || shell.clientHeight <= 562;
  function launch(key, focus = false, expand = false) {
    const target = windows.find(el=>el.dataset.app === key);
    if (key !== 'studio' && active() === 'studio') synth.stop();
    if (key !== 'chapter' && active() === 'chapter') stopRhythm();
    // A single desktop owns all nine modules. Only Explore has an app shelf.
    shell.toggleAttribute('data-desktop', key === 'desktop');
    shell.toggleAttribute('data-now', !!target && key !== 'chapter' &&
      !reader.querySelector('.chapter-reading'));
    for (const win of windows) {
      win.hidden = win !== target;
      win.toggleAttribute('data-front', win === target);
    }
    highlightDock(shell, key, sheet.dataset.view);
    if (!target) {
      if (focus) desktop.querySelector('[aria-current]')?.focus({preventScroll:true});
      return;
    }
    if (expand && !compact() && !target.hasAttribute('data-wide')) maximize(target);
    if (focus) target.querySelector('.os-content [tabindex], .os-content button')?.focus({preventScroll:true});
  }
  function openReading(view) {
    openExplore(sheet, view);
    launch('log', true);
  }
  function launchFromLog(key) {
    if (key === 'studio') synth.restore({tone:'harp'});
    launch(key, true, key === 'manuscript');
  }
  function maximize(win) {
    const large = win.toggleAttribute('data-wide');
    const button = win.querySelector('[data-win=expand]');
    button.setAttribute('aria-label', large ? (zh?'还原':'Restore') : (zh?'最大化':'Maximize'));
    button.innerHTML = glyph(large ? 'restore' : 'expand');
  }
  function resetBounds(win) {
    win.style.left = win.style.top = '';
    if (win.hasAttribute('data-wide')) maximize(win);
  }
  function close(win, reset) {
    if (win.dataset.app === 'studio') synth.stop();
    if (reset) {
      resetBounds(win);
      win.querySelector('[data-file]')?.click();
      if (win.dataset.app === 'log') log.scrollTop = 0;
    }
    if (win.dataset.app === 'log' && sheet.dataset.view !== 'now') return openReading('now');
    if (win === reader || win.dataset.app === 'log') return launch('desktop', true);
    // A manuscript can be opened from Write as well as Explore.
    launch(reader.querySelector('.chapter-reading') ? 'chapter' : 'log', true);
  }
  function goHome() {
    if (reader.querySelector('.chapter-reading')) location.hash='now/desktop';
    else launch('desktop', true);
  }
  shell.addEventListener('click', event=>{
    const button = event.target.closest('button');
    if (!button) return;
    const win = button.closest('.os-window');
    if (button.hasAttribute('data-exit')) return exit();
    if (button.hasAttribute('data-lang')) return document.getElementById('language').click();
    if (button.hasAttribute('data-desktop-home')) return goHome();
    if (button.dataset.exploreView) return openReading(button.dataset.exploreView);
    if (button.dataset.launch) return button.closest('.os-log')
      ? launchFromLog(button.dataset.launch) : launch(button.dataset.launch, true);
    if (button.dataset.win === 'close' && win === reader) return goHome();
    if (button.dataset.win === 'expand') return maximize(win);
    if (button.dataset.win) return close(win, button.dataset.win === 'close');
    if (button.dataset.file) selectFile(button);
  },{signal});
  area.addEventListener('focusin',event=>{
    const target = event.target.closest('[data-app]');
    if (target && !target.hasAttribute('data-front')) launch(target.dataset.app);
  },{signal});
  area.addEventListener('dblclick',event=>{
    if (!compact() && event.target.closest('.os-handle') && !event.target.closest('button')) maximize(event.target.closest('.os-window'));
  },{signal});

  // Keep the full title bar reachable even after rotating the device.
  let drag;
  function move(win, x, y) {
    const w = area.clientWidth, h = area.clientHeight;
    if (!w || !h) return;
    win.style.left = (100 * Math.max(0, Math.min(x, w-win.offsetWidth))/w) + '%';
    win.style.top = (100 * Math.max(0, Math.min(y, h-win.offsetHeight))/h) + '%';
  }
  const resize = new ResizeObserver(()=>{
    for (const win of windows) {
      if (win.style.left && win.offsetWidth && !win.hasAttribute('data-wide') && !compact())
        move(win, win.offsetLeft, win.offsetTop);
    }
  });
  resize.observe(area);
  signal.addEventListener('abort',()=>resize.disconnect(),{once:true});
  area.addEventListener('pointerdown',event=>{
    const win = event.target.closest('.os-window');
    if (!win || event.button || !event.isPrimary) return;
    if (!win.hasAttribute('data-front')) launch(win.dataset.app);
    const bar = event.target.closest('.os-handle');
    if (!bar || event.target.closest('button') || win.hasAttribute('data-wide') ||
        compact()) return;
    drag = {win, x:event.clientX-win.offsetLeft, y:event.clientY-win.offsetTop, id:event.pointerId};
    bar.setPointerCapture(event.pointerId);
  },{signal});
  area.addEventListener('pointermove',event=>{
    if (drag?.id === event.pointerId) move(drag.win, event.clientX - drag.x, event.clientY - drag.y);
  },{signal});
  area.addEventListener('lostpointercapture',()=>{drag=null;},{signal});
  // Keep document choices local to the history entry, never in the URL
  // or in a different visitor session. Audio never resumes automatically.
  function snapshot() {
    return {
      app:active(),
      instrument:synth.snapshot(),
      files:windows.map(win => win.querySelector('[aria-pressed=true][data-file]')?.dataset.file),
      logTop:log.scrollTop,
      wide:windows.filter(win => win.hasAttribute('data-wide')).map(win => win.dataset.app),
    };
  }
  // The disk and the Explore shortcut both use the same movable instrument window.
  function open(app, state = {}) {
    for (const link of shell.querySelectorAll('[data-folder]')) {
      if (link.dataset.folder === 'now' && app !== 'desktop') link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    // A fresh launch from the desk always shows the desktop around the instrument.
    // Restoring a session or resuming from the dock keeps the visitor's layout.
    if (app === 'studio' && !state.files) resetBounds(area.querySelector('[data-app=studio]'));
    if (state.fromLog) return launchFromLog(app);
    launch(app);
    synth.restore(state.instrument);
    if (!state.files) return;
    windows.forEach((win, i) => {
      if (state.wide?.includes(win.dataset.app) && !win.hasAttribute('data-wide')) maximize(win);
      const file = [...win.querySelectorAll('[data-file]')].find(el => el.dataset.file === state.files?.[i]);
      file?.click();
    });
    log.scrollTop = state.logTop || 0;
  }
  // A single routed window shares the OS dock, stacking and resizing behavior.
  function chapter(section, label) {
    const win = reader;
    for (const link of shell.querySelectorAll('[data-folder]')) {
      if (link.dataset.folder === (section || 'now')) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    if (!section) {
      win.hidden = true;
      win.removeAttribute('data-front');
      return;
    }
    const title = brand('workspaceName',zh)+' / ' + label;
    win.querySelector('.os-handle span').textContent = title;
    win.setAttribute('aria-label', title);
    launch('chapter', false, !win.hasAttribute('data-front'));
  }
  return { open, chapter, snapshot, updateTime, stop:synth.stop,
    studio:()=>launchFromLog('studio'), manuscript:()=>launch('manuscript',true,true) };
}
