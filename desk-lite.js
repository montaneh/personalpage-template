import { brand } from './profile.js';
import {fileViewer, manuscriptPages, selectFile} from './desk-os.js?v=lite2';
import {synthMarkup, mountSynth} from './desk-synth.js?v=lite2';
import {mountWall} from './desk-wall.js';
import {plateArt} from './plates.js?v=studio1';

// Small ink drawings for the tools that can also run without WebGL.
const drawings = {
  notes: `<path d="m9 10 24-5 5 28-24 5Zm4 0 5 27m0-22 11-2m-10 7 11-2m-10 7 7-1"/>
    <path d="m8 16 6-1m-5 7 6-1m-5 7 6-1m-5 7 6-1"/>`,
  sea: `<ellipse cx="22" cy="29" rx="18" ry="8"/><ellipse cx="22" cy="29" rx="11" ry="4"/>
    <path d="M22 4c-1 6-6 9-6 14a6 6 0 0 0 12 0c0-5-5-8-6-14Zm-3 14q0 2 2 3M31 8h7m-3.5-3.5v7"/>`,
  wall: `<path d="M5 9h11m12 0h11v27H5ZM9 17l11-2 2 12-11 2Zm17 3 9 2-2 10-9-2Z"/>
    <circle cx="22" cy="8" r="4"/><path d="M22 12v6m-9 2 4-1m-3 5 3-1"/>`,
};

function tools(zh, live) {
  const icon = key => `<svg viewBox="0 0 44 44" aria-hidden="true" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" fill="none">${drawings[key]}</svg>`;
  const links = [
    ['notes','Field Notes','研究手记'],
    ...(live ? [['sea',brand('broadcastName')+' ↗',brand('broadcastName',true)+' ↗']] : []),
    ['wall','Guest wall','留言墙'],
  ];
  return `<nav class="lite-tools" aria-label="${zh?'书桌':'Desk'}">${links.map(([key,en,cn])=>{
    const label = `${icon(key)}<span>${zh?cn:en}</span>`;
    return key==='sea'
      ? `<a href="${live}" target="_blank" rel="noopener noreferrer">${label}</a>`
      : `<button type="button" data-lite-action="${key}" aria-haspopup="dialog">${label}</button>`;
  }).join('')}</nav>`;
}

export function liteMarkup(zh, live, entries) {
  const title = zh ? '探索' : 'Explore';
  return `<div class="desk-lite chapter">
    ${plateArt('now',title,null,zh)}
    <div class="chapter-reading" tabindex="0" role="region" aria-labelledby="chapter-title">
      <div class="reading-inner">${entries}${tools(zh,live)}</div>
    </div>
  </div>`;
}

// The same tools can sit below the Explore shortcuts or in their own chapter.
// The article and the reader stay mounted while a tool is open.
export function mountLite(container, options, saved) {
  const {zh, projects} = options;
  const reader = container.querySelector('.chapter-reading');
  const controller = new AbortController();
  const {signal} = controller;
  const triggers = {
    studio: reader.querySelector('[data-launch=studio],[data-open-studio]'),
    manuscript: reader.querySelector('[data-launch=manuscript],[data-writing=manuscript]'),
    projects: reader.querySelector('[data-launch=projects]'),
  };
  const titles = {studio:brand('instrument',zh), manuscript:zh?'书稿':'Manuscript', projects:zh?'项目':'Projects'};
  for (const button of Object.values(triggers)) button?.setAttribute('aria-expanded','false');
  let active, wall;
  function removePanel() {
    if (!active) return;
    active.controller.abort();
    active.panel.remove();
    active.button.setAttribute('aria-expanded','false');
    active.button.removeAttribute('aria-controls');
    active = null;
  }
  function collapse() {
    const {button, top} = active;
    removePanel();
    reader.scrollTop = top;
    button.focus({preventScroll:true});
  }
  function show(key, state, toggle = true) {
    if (active?.key === key && toggle) return collapse();
    const button = triggers[key] || (key === 'manuscript' && reader.querySelector('[data-writing=notes]'));
    if (!button) return;
    const top = state?.top ?? active?.top ?? reader.scrollTop;
    removePanel();
    options.stopRhythm();
    const row = button.closest('.lite-actions,.writing-tools,.sound-tools,.item-actions');
    const panel = document.createElement('section');
    panel.id = 'lite-panel';
    panel.className = 'lite-panel';
    panel.dataset.litePanel = key;
    panel.dataset.pageInteractive = '';
    panel.setAttribute('aria-label', titles[key]);
    const body = key === 'studio' ? synthMarkup(zh)
      : key === 'manuscript' ? manuscriptPages(options) : fileViewer(projects,false,options);
    panel.innerHTML = `<header><span>${titles[key]}</span>
      <button type="button" data-lite-close aria-label="${zh?'收起':'Collapse'} ${titles[key]}">×</button></header>
      ${body}`;
    row.after(panel);
    button.setAttribute('aria-expanded','true');
    button.setAttribute('aria-controls',panel.id);
    active = {key, panel, button, top, controller:new AbortController()};
    if (key === 'studio') {
      active.synth = mountSynth(panel,{zh, signal:active.controller.signal});
      active.synth.restore(state?.instrument);
    } else if (state?.file) {
      const selected = panel.querySelector(`[data-file="${CSS.escape(state.file)}"]`);
      if (selected) selectFile(selected);
    }
    // Reveal the tool without losing the shortcut row, even on a short phone screen.
    const bounds = reader.getBoundingClientRect();
    let above = row.getBoundingClientRect().top - bounds.top - 8;
    if (key === 'studio') above = Math.max(above, panel.getBoundingClientRect().bottom - bounds.bottom + 4);
    if (above < 0 || panel.getBoundingClientRect().bottom > bounds.bottom - 22) reader.scrollTop += above;
    button.focus({preventScroll:true});
  }
  function openWall() {
    active?.synth?.stop();
    wall ??= mountWall(container.querySelector('.desk-wall-host'), {zh,signal});
    wall.open();
  }
  reader.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.exploreView && button.dataset.exploreView !== 'now') removePanel();
    if (button.dataset.launch) show(button.dataset.launch);
    if (button.hasAttribute('data-lite-close')) collapse();
    if (button.dataset.file) selectFile(button);
    if (button.dataset.liteAction === 'wall') openWall();
  }, {signal});
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !active || event.defaultPrevented || document.querySelector('dialog[open]') ||
        !document.getElementById('chapters').inert) return;
    event.preventDefault();
    collapse();
  }, {signal, capture:true});
  if (saved?.inline) show(saved.inline,saved);
  if (saved?.wall) openWall();
  return {
    lite:true, zh,
    studio:()=>show('studio'),
    manuscript:fromNotes=>show('manuscript',null,!fromNotes),
    pause:()=>active?.synth?.stop(),
    state:()=>active && {
      inline:active.key, top:active.top,
      file:active.panel.querySelector('[data-file][aria-pressed=true]')?.dataset.file,
      instrument:active.synth?.snapshot(),
    },
    destroy() { controller.abort(); removePanel(); },
  };
}
