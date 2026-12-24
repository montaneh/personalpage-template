import { applyIdentity } from './bootstrap.js';
import { assets, brand, ids, prefix, siteConfig, siteTitle, storageKey } from './profile.js';
import { order, primarySection, sectionsFor, projectKinds, projectKindsFor, inColumn,
  recentProject, inProjectFolder, linkedIds, coverText } from './page-map.js';
import {isLife,lifeChapter,lifeLabels} from './life.js';
import { projectCredits, projectSettings } from './project-credits.js';
import { origin as serviceOrigin, serviceURL, publishedEdition } from './public-data.js';
import { deskMarkup, mountDesk, previewDesk, overview, openWriting } from './desk.js?v=level1';
import { selectExplore } from './desk-os.js?v=lite2';
import { mountLite } from './desk-lite.js?v=lite2';
import { createRiver } from './river.js?v=mu1';
import { plateArt, indexIcon } from './plates.js?v=studio1';
import { createPageTurn, bindPageGestures, handlesPageInput } from './page-turn.js?v=mu1';
import { createHome } from './home.js?v=mu1';
import { copy } from './strings.js?v=level1';
import { downloadFile, mountRhythm, stopRhythm } from './rhythm.js?v=qa1';

const root = document.documentElement;
const cleanCreateURL = Boolean(serviceOrigin);
const home = document.querySelector('#home');
const book = document.querySelector('#book');
const chapter = document.querySelector('#chapter');
const drawer = book.querySelector('#chapters');
const searchResults = drawer.querySelector('#search-results');
const primaryNav = drawer.querySelector('#primary-nav');
const workspaceButton = document.querySelector('.topbar [data-open-workspace]');
const workspaceBack = drawer.querySelector('.workspace-back');
const search = document.querySelector('#query');
const daylight = home.querySelector('#top .daylight');
const description = document.querySelector('meta[name=description]');
const languageButton = document.querySelector('#language');
const aliases = { work: 'create', works: 'create', writing: 'write', ...siteConfig.routes, reading: 'bookshelf', world: 'practice' };
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let content = [];
let settings = {};
let deskSession;
let records = new Map();
let loaded = false;
let loadError = false;
let page = 'home';
let daylightMode = 'auto', lightTimer;
let activeNode;
let shelfFilter = '', shelfQuery = '';
let projectFilter = '';
const header = document.querySelector('.topbar');
const curl = createPageTurn(createRiver(book, order, motion));
const formatNumber = number => String(number).padStart(2, '0');

function saved(key) {
  try { return localStorage.getItem(storageKey(key)); } catch { return null; }
}

function save(key, value) {
  try { localStorage.setItem(storageKey(key), value); } catch { /* Preferences persist for this visit. */ }
}

// The root always opens the cover. The saved mode controls where its links lead.
// Keep the printed chapter numbers and deep links identical in both editions.
const roomObjects = {
  now: ['Desk · Computer', '书桌 · 复古电脑'],
  create: ['Gallery · Project files', '展廊 · 项目档案盒'],
  write: ['Gallery · Journal and pen', '展廊 · 笔记本与钢笔'],
  research: ['Library · Moon chart', '阅读角 · 月相图'],
  practice: ['Gallery · Yoga mat', '展廊 · 瑜伽垫'],
  bookshelf: ['Library · Bookcase', '阅读角 · 书柜'],
  art: ['Gallery · Paintbrushes', '展廊 · 画笔'],
  music: ['Sound Lab · Headphones', '声音实验室 · 耳机'],
  life: ['Library · By the window', '阅读角 · 窗前'],
};
const roomKeys = order.filter(key => roomObjects[key]);
const roomChapters = new Set(roomKeys);
const chapterNumber = key => formatNumber(order.indexOf(key) + 1);
const roomRange = chapterNumber(roomKeys[0]) + '–' + chapterNumber(roomKeys.at(-1));
function canRenderRoom(){
  try {
    const gl=document.createElement('canvas').getContext('webgl2');
    if(!gl)return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch { return false; }
}
// A comparison link can open either edition without overwriting the visitor's preference.
const requestedView = new URLSearchParams(location.search).get('view');
const initialView = ['lite','3d'].includes(requestedView) ? requestedView : saved('view');
let available=canRenderRoom();
let spatial=available && initialView!=='lite';
const inRoom=key=>spatial && !loadError && roomChapters.has(groupOf(key));
const currentReader=()=>chapter.querySelector('.room-reader .chapter-reading') || chapter.querySelector('.chapter-reading');
function refreshMode() {
  root.dataset.mode=spatial?'3d':'lite';
  root.toggleAttribute('data-workspace',inRoom(page));
  renderIndex();
  document.querySelector('.view-modes').setAttribute('aria-label',zh?'浏览模式':'View mode');
  document.querySelectorAll('button[data-mode]').forEach(button=>{
    const is3D=button.dataset.mode==='3d';
    const label=is3D?(zh?'进入 3D ':'Enter 3D ') + brand('workspaceName',zh):(zh?'Lite · 分章阅读':'Lite · Read by chapter');
    button.disabled=is3D && !available;
    button.setAttribute('aria-pressed',String(is3D===spatial));
    button.title=button.disabled?(zh?'浏览器未能加载 3D，已开启 Lite':'3D unavailable · Using Lite'):label;
    button.setAttribute('aria-label',button.title);
  });
}
function liteFallback() {
  available=false;
  spatial=false;
  renderRoute({focus:true});
}
document.addEventListener('click',event=>{
  const button=event.target.closest('button[data-mode]');
  if(!button || button.disabled)return;
  const enabled=button.dataset.mode==='3d';
  if(enabled===spatial && (!enabled||inRoom(page)))return;
  spatial=enabled;
  save('view',enabled?'3d':'lite');
  if (requestedView) {
    const url = new URL(location.href);
    url.searchParams.delete('view');
    history.replaceState(history.state, '', url);
  }
  if(enabled && !roomChapters.has(groupOf(page))) {
    location.hash='now';
  } else renderRoute({focus:true});
});
const pageLanguage = new URLSearchParams(location.search).get('lang');
let zh = ['zh','en'].includes(pageLanguage) ? pageLanguage === 'zh' : saved('language') === 'zh';
const landing = createHome({
  t: key => ['buildFelt', 'feelBuilt'].includes(key) ? coverLabel(key) : t(key), saved, save, motion, languageButton,
  resetIndex() { showDirectory(false); },
});
function t(key) { return copy[key]?.[zh ? 1 : 0] || key; }

function renderIndex() {
  const edition = root.dataset.mode + '-' + root.lang;
  if (primaryNav.dataset.edition === edition) return;
  primaryNav.dataset.edition = edition;
  const row = key => {
    const nested = roomChapters.has(key);
    const info = spatial && nested ? `<small>${roomObjects[key][zh ? 1 : 0]}</small>` : '';
    const href = spatial && key === 'now' ? '#entry/now' : '#' + key;
    return `<a class="row" href="${href}" ${nested ? `data-workspace-key="${key}"` : ''}>
      ${indexIcon(key)}<span><strong>${t(key)}</strong>${info}</span><span class="num">${chapterNumber(key)}</span>
    </a>`;
  };
  const group = `<a class="row" href="#workspace" data-open-workspace aria-controls="workspace-index">
    <span class="thing workspace-pc"></span><strong>${t('workspace')}</strong>
    <span class="num">${roomRange}</span>
    <svg viewBox="0 0 8 14" width="8" height="14" aria-hidden="true"><path d="m1 1 6 6-6 6" stroke="currentColor" stroke-width="1.4" fill="none"/></svg>
  </a>`;
  primaryNav.innerHTML = order.map(key => key === roomKeys[0] ? group : roomChapters.has(key) ? '' : row(key)).join('') +
    `<section id="workspace-index" aria-labelledby="workspace-heading">
      <h2 id="workspace-heading">${t('workspace')}</h2>
      ${roomKeys.map(row).join('')}
      ${spatial ? `<a class="workspace-overview" href="#now/room">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M12 2 2.5 7.5v10L12 23l9.5-5.5v-10L12 2Zm0 21V13L2.5 7.5M12 13l9.5-5.5"/></svg>
        ${t('workspaceOverview')}<span aria-hidden="true">↗</span>
      </a>` : ''}
    </section>`;
  showDirectory(false);
}

function showDirectory(workspace) {
  search.value = '';
  updateSearch();
  drawer.toggleAttribute('data-workspace-list', workspace);
  drawer.setAttribute('aria-labelledby', workspace ? 'workspace-heading' : 'drawer-title');
  workspaceButton.setAttribute('aria-expanded', String(workspace));
  drawer.scrollTop = 0;
}

function openWorkspace(event) {
  if (drawer.inert) landing.reveal(event);
  showDirectory(true);
  workspaceBack.focus({ preventScroll:true });
}
workspaceButton.addEventListener('click', event => {
  if (workspaceButton.getAttribute('aria-expanded') === 'true') landing.dismiss(true);
  else openWorkspace(event);
});
drawer.addEventListener('click', event => {
  if (!event.target.closest('[data-open-workspace]') || (spatial && !inRoom(page)) ||
      event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  event.preventDefault();
  openWorkspace();
}, true);
function backToIndex() {
  showDirectory(false);
  primaryNav.querySelector('[data-open-workspace]').focus({ preventScroll:true });
}
workspaceBack.addEventListener('click', backToIndex);
drawer.addEventListener('keydown', event => {
  if (event.key === 'Escape' && drawer.hasAttribute('data-workspace-list')) {
    event.preventDefault();
    backToIndex();
  }
});

// A single edition keeps its own title and credit in both interfaces.
// Notes and reading status follow the normal translation rules.
function readingEntry(item) {
  if (item.type !== 'reading') return item;
  let title = item.title?.trim() || '', titleEn = item.titleEn?.trim() || '';
  let author = item.author?.trim() || '', authorEn = item.authorEn?.trim() || '';
  // Early reading notes used “《书名》 · 作者” plus a matching English line.
  // Bare middle dots can be part of the actual title.
  const legacy = !author && title.match(/^《(.+)》\s+·\s+(.+)$/);
  if (legacy) {
    [, title, author] = legacy;
    const other = !authorEn && titleEn.match(/^(.+) · (.+)$/);
    if (other) [, titleEn, authorEn] = other;
  }
  if (!titleEn) {
    author ||= authorEn;
    authorEn = '';
  }
  return {...item, title, titleEn, author, authorEn};
}

function localized(item, key) { return (zh ? item?.[key] || item?.[key + 'En'] : item?.[key + 'En'] || item?.[key]) || ''; }
function titleLanguage(value) {
  if (/\p{Script=Han}/u.test(value)) return 'zh-CN';
  return /\p{Script=Latin}/u.test(value) ? 'en' : root.lang;
}
function textLanguage(item, key) {
  if (item?.type === 'reading' && key === 'title') return titleLanguage(localized(item,key));
  if (!zh && !item?.[key + 'En'] && item?.[key]) return 'zh-CN';
  if (zh && !item?.[key] && item?.[key + 'En']) return 'en';
  return root.lang;
}

function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function externalURL(value, allowHTTP = false) {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || (allowHTTP && url.protocol === 'http:')) && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

function publicLink(value) {
  if (typeof value === 'string' && /^assets\/uploads\/[\da-f-]+\.(png|jpe?g|webp|pdf|mp3|mp4)$/i.test(value)) return serviceURL(value);
  return externalURL(value, true);
}

function entryPath(id) { return id === 'now' && !spatial ? '#now' : '#entry/' + encodeURIComponent(id); }
const itemGroup = item => primarySection(item, records);
function ordered(items) { return [...items].sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))); }
const itemSections = item => sectionsFor(item, records);
function collect(key) {
  return ordered(content.filter(item => item.type !== 'chapter' && itemSections(item).includes(key)));
}
// The project shortcuts in About and Explore list projects, without the reading column.
function projectShortcuts() {
  return ordered(content.filter(recentProject));
}
function mail(subject) {
  const address = typeof settings.email === 'string' ? settings.email.trim() : '';
  if (!/^[^\s@?&#<>]+@[^\s@?&#<>.]+(?:\.[^\s@?&#<>.]+)+$/.test(address)) return '';
  const recipient = encodeURIComponent(address).replace('%40','@').replaceAll('%2B','+');
  return 'mailto:' + recipient + (subject ? '?subject=' + encodeURIComponent(subject) : '');
}
function journalDate(date) {
  if (!/^\d{4}(-\d{2}(-\d{2})?)?$/.test(date || '')) return '';
  return `<time datetime="${date}">${date}</time>`;
}

function applyLanguage() {
  applyIdentity(zh);
  root.lang = zh ? 'zh-CN' : 'en';
  languageButton.lang = zh ? 'en' : 'zh-CN';
  languageButton.textContent = zh ? 'EN' : '中文';
  languageButton.setAttribute('aria-label', zh ? 'Switch to English' : '切换到中文');
  document.querySelectorAll('[data-i18n]').forEach(node => { node.textContent = t(node.dataset.i18n); });
  document.querySelectorAll('[data-i18n-label]').forEach(node => node.setAttribute('aria-label', t(node.dataset.i18nLabel)));
  document.querySelectorAll('[data-i18n-alt]').forEach(node => { node.alt = t(node.dataset.i18nAlt); });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(node => { node.placeholder = t(node.dataset.i18nPlaceholder); });
  for (const button of daylight.children) button.title = t(button.dataset.i18nLabel);
}

// Schedule the next local boundary, including after a tab wakes up.
function syncDaylight() {
  clearTimeout(lightTimer);
  const now = new Date(), hour = now.getHours();
  const local = hour >= 18 || hour < 6 ? 'night' : 'day';
  const period = daylightMode === 'auto' ? local : daylightMode;
  if (daylightMode === 'auto') {
    const boundary = new Date(now);
    boundary.setHours(hour < 6 ? 6 : hour < 18 ? 18 : 30, 0, 0, 0);
    lightTimer = setTimeout(syncDaylight, boundary - now);
  }
  for (const button of daylight.children) {
    button.setAttribute('aria-pressed', String(button.dataset.daylight === daylightMode));
  }
  if (root.dataset.period === period) return;
  const initial = !root.dataset.period;
  root.dataset.period = period;
  // Retain an existing light palette, but never let an old ink setting override Day.
  const palette = saved('theme');
  root.dataset.theme = period === 'night' ? 'ink'
    : ['air', 'orchid', 'tidal'].includes(palette) ? palette : 'cosmic';
  if (!initial) {
    landing.refresh();
    document.dispatchEvent(new Event('daylightchange'));
  }
}

function coverLabel(key) { return coverText(settings.cover, key, zh); }

function updateWorkspaceSlip() {
  const name = home.querySelector('#mission');
  name.textContent = coverLabel('masthead');
  name.lang = zh && /[\u3400-\u9fff]/.test(name.textContent) ? 'zh-CN' : 'en';
  home.querySelector('.orbit-line').setAttribute('aria-label', coverLabel('orbitText'));
  home.querySelector('.now-label').textContent = coverLabel('catLabel');
  home.querySelectorAll('[data-i18n="openBook"]').forEach(el => { el.textContent = coverLabel('openBook'); });
  home.querySelector('#open-book').setAttribute('aria-label', coverLabel('openBook'));
  const link = home.querySelector('#now-detail');
  const hint = coverLabel(spatial ? 'workspaceLink' : 'nowLink');
  const title = spatial ? coverLabel('catLabel') : t('now');
  link.href = spatial ? '#workspace' : '#now';
  link.querySelector('.slip-title').textContent = title;
  link.querySelector('#hero-now').textContent = hint;
  home.querySelector('#now-cat').setAttribute('aria-label', coverLabel('catLabel') + ' · ' + (spatial ? hint : title));
}

function heading(key, title, description = '', lang = root.lang, deckLang = root.lang) {
  return `<div class="chapter-lead"><p class="eyebrow">${escape(key)}</p><h1 id="chapter-title" lang="${lang}" tabindex="-1" ${description ? 'aria-describedby="chapter-deck"' : ''}>${escape(title)}</h1>${description ? `<p id="chapter-deck" lang="${deckLang}">${escape(description)}</p>` : ''}</div>`;
}

// Public settings travel with the published entries. Missing fields fall back
// to the navigation labels, so a new site needs no bundled copy.
function chapterText(key) {
  if (key === 'life') return [...copy.life, ...lifeLabels];
  const fields = settings.chapters?.[key];
  const value = i => Array.isArray(fields) && typeof fields[i] === 'string' ? fields[i].trim() : '';
  // Cached editions can still have both chapters and the pre-rename heading.
  if (key === 'archive' && settings.chapters?.changelog) return [...copy.archive, value(2), value(3)];
  return [value(0) || copy[key][0], value(1) || copy[key][1], value(2), value(3)];
}

function chapterLead(key) {
  const [enTitle, zhTitle, enDeck, zhDeck] = chapterText(key);
  const number = formatNumber(order.indexOf(key) + 1);
  return heading(zh ? `第 ${number} 章` : `Chapter ${number}`, zh ? zhTitle : enTitle, zh ? zhDeck : enDeck);
}

function prose(value, lang = root.lang) {
  if (!value) return '';
  return `<div class="prose" lang="${lang}">${value.split(/\n\s*\n/).map(block => `<p>${escape(block).replaceAll('\n', '<br>')}</p>`).join('')}</div>`;
}

function cta(href, label, subtle = false) {
  if (!href) return '';
  return `<a class="button${subtle ? ' subtle' : ''}" href="${escape(href)}">${escape(label)}</a>`;
}

function playLink(item, label = zh ? '在线演奏' : 'Play online', icon = '') {
  const url = publicLink(item.demo);
  return url ? `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${icon}${escape(label)} ↗</a>` : '';
}

function studioLink() {
  return `<a href="#now/${ids.instrument}" data-open-studio>${zh ? '演奏 ' + escape(brand('instrument',zh)) : 'Play ' + escape(brand('instrument',zh))}</a>`;
}

function projectLinks(item) {
  if (Array.isArray(item.links) && item.links.length) {
    return item.links.map(link => {
      const url = externalURL(localized(link,'url'));
      const label = localized(link,'label');
      return url && label ? `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(label)} ↗</a>` : '';
    }).join('');
  }
  if (item.id === ids.instrument) return studioLink();
  if (item.projectKind === 'podcast' && publicLink(item.source)) {
    return `<a href="${escape(publicLink(item.source))}" target="_blank" rel="noopener noreferrer">${zh ? '收听播客' : 'Listen to podcast'} ↗</a>`;
  }
  const play = item.type === 'book' ? playLink(item, zh ? '打开互动书' : 'Read interactive book') : playLink(item);
  if (!play) return '';
  const source = publicLink(item.source);
  const name = source.startsWith('https://github.com/') ? 'GitHub' : t('source');
  return play + (source ? `<a href="${escape(source)}" target="_blank" rel="noopener noreferrer">${escape(name)} ↗</a>` : '');
}

function card(item, titleTag) {
  const cover = publicLink(item.cover);
  const title = localized(item, 'title');
  const summary = localized(item, 'summary');
  const label = item.alsoVenture ? projectKindsFor(item).map(t).join(' · ') : entryLabel(item);
  const meta = [label, item.date].filter(Boolean).join(' · ');
  return `<a class="story-card" href="${entryPath(item.id)}">
    ${cover ? `<img src="${escape(cover)}" alt="" loading="lazy">` : ''}
    ${meta ? `<span class="card-meta">${escape(meta)}</span>` : ''}
    <${titleTag} lang="${textLanguage(item, 'title')}">${escape(title)}</${titleTag}>
    ${summary ? `<p lang="${textLanguage(item, 'summary')}">${escape(summary)}</p>` : ''}
  </a>`;
}

function cardGrid(list, titleTag = 'h2') {
  if (!list.length) return `<p class="empty">${t(loadError ? 'loadFailed' : 'empty')}</p>`;
  return `<div class="card-grid">${list.map(item => card(item, titleTag)).join('')}</div>`;
}

function featureLinks(groups) {
  return `<nav class="feature-links">${groups.map(key =>
    `<a href="#${key}">${indexIcon(key)}${t(key)}</a>`).join('')}</nav>`;
}

const aboutPortrait = assets.portraitAbout || assets.portraitFilm || assets.portraitOriginal || assets.portraitBlue;
const lifePortrait = assets.portraitLife || aboutPortrait;
function auxiliaryPortrait(name) {
  const image = name === 'about' ? aboutPortrait : lifePortrait;
  if (!image) return '';
  return `<figure class="portrait-card"><img src="${escape(image)}" width="760" height="1014" alt="${escape(t(name === 'about' ? 'portraitAbout' : 'portraitLife'))}" loading="lazy"></figure>`;
}

const stickerLabels = {
  shades: ['Switch photo filter','切换照片滤镜'],
  siamese: ['Follow the Siamese kitten’s paw prints','看看暹罗猫的脚印'],
  cat: ['Pet the kitten','摸摸小猫'],
  music: ['Play record','播放唱片'],
  yoga: ['Take a yoga breath','跟着瑜伽节奏呼吸'],
  camera: ['Explore art','浏览艺术作品'],
  flower: ['Explore '+brand('practiceName'),'了解 '+brand('practiceName',true)+' 身体感知练习'],
  bci: ['Explore brain–computer music','探索脑机音乐创作'],
  book: ['Visit my bookshelf','去我的书架'],
  pc: ['Make a beat','创作一段节奏'],
  photo: ['Switch portrait','切换照片'],
};

// Reserve the original cut-out before a below-the-fold image is decoded.
// Absolutely positioned stickers need a real hit area for focus and scrolling.
const stickerSizes = {
  photo:[760,1014], bci:[785,887], book:[419,380], camera:[420,330],
  cat:[302,411], flower:[346,418], music:[375,375], pc:[405,401],
  shades:[405,186], siamese:[500,500], yoga:[850,887],
};
function sticker(name) {
  const [width,height] = stickerSizes[name];
  const url = {
    camera:'#art', book:'#bookshelf', pc:'#practice',
    flower:records.has(ids.practice) ? '#entry/'+ids.practice : '#practice',
    bci:records.has(ids.research) ? '#entry/'+ids.research : '#research',
  }[name];
  const tag = url ? 'a' : 'button';
  const action = url ? `href="${url}"` : 'type="button"';
  const label = stickerLabels[name][zh ? 1 : 0];
  const image = name === 'photo' ? aboutPortrait : `assets/journal-${name}.webp?v=portrait2`;
  if (!image) return '';
  if (name === 'photo' && image === lifePortrait) {
    return `<span class="cut-photo"><img src="${escape(image)}" width="${width}" height="${height}" alt="${escape(t('portraitAbout'))}"></span>`;
  }
  return `<${tag} ${action} data-sticker="${name}" class="cut-${name}" title="${label}" aria-label="${label}">
    <img src="${escape(image)}" width="${width}" height="${height}" alt="" draggable="false" loading="lazy" decoding="async">
    ${name === 'siamese' ? '<i aria-hidden="true"></i>'.repeat(6) : '<span role="status"></span>'}
  </${tag}>`;
}

let player;
let activeSticker;
let cueTimer;
function stopSticker() {
  clearTimeout(cueTimer);
  if (player) player.close();
  player = null;
  if (!activeSticker) return;
  if (activeSticker.dataset.sticker === 'music') {
    activeSticker.title = stickerLabels.music[zh ? 1 : 0];
    activeSticker.setAttribute('aria-label', activeSticker.title);
  }
  activeSticker.classList.remove('playing','paused');
  activeSticker.querySelector('span').textContent = '';
  activeSticker = null;
}

function recordFeedback(paused) {
  activeSticker.classList.toggle('paused', paused);
  activeSticker.title = paused ? (zh ? '继续播放唱片' : 'Resume record') : (zh ? '暂停唱片' : 'Pause record');
  activeSticker.setAttribute('aria-label', activeSticker.title);
  activeSticker.querySelector('span').textContent = paused ? (zh ? '已暂停' : 'Paused') : '♪ ♫ ♪';
}

function playRecord() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) {
    location.hash = 'music';
    return;
  }
  const context = player = new Audio();
  const startTime = context.currentTime;
  const notes = [60,64,67,71,74,71,67,64,57,60,64,67,69,67,64,60];
  notes.forEach((note,i) => {
    const start = startTime + i*.28;
    const tone = player.createOscillator();
    const gain = player.createGain();
    tone.frequency.value = 440 * 2 ** ((note-69)/12);
    gain.gain.setValueAtTime(0,start);
    gain.gain.linearRampToValueAtTime(.085,start+.018);
    gain.gain.exponentialRampToValueAtTime(.0001,start+.95);
    tone.connect(gain).connect(player.destination);
    if (i === notes.length - 1) {
      tone.onended = () => { if (player === context) stopSticker(); };
    }
    tone.start(start);
    tone.stop(start+1);
  });
  recordFeedback(false);
}

chapter.addEventListener('click', event => {
  const button = event.target.closest('button[data-sticker]');
  if (!button) return;
  const name = button.dataset.sticker;
  if (name === 'siamese') {
    clearTimeout(button.pawTimer);
    button.classList.remove('tracking');
    void button.offsetWidth;
    button.classList.add('tracking');
    button.pawTimer = setTimeout(() => button.classList.remove('tracking'), 3250);
    return;
  }
  const same = button === activeSticker;
  if (same && name === 'music' && player) {
    const context = player;
    const pause = !button.classList.contains('paused');
    recordFeedback(pause);
    (pause ? context.suspend() : context.resume()).catch(() => {
      if (context === player) stopSticker();
    });
    return;
  }
  stopSticker();
  if (same && name === 'yoga') return;
  const cue = button.querySelector('span');
  if (name === 'photo' || name === 'shades') {
    const photo = button.closest('.snapshot').querySelector('.cut-photo img');
    const pressed = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(pressed));
    if (name === 'photo') photo.src = pressed ? lifePortrait : aboutPortrait;
    else photo.classList.toggle('sunset', pressed);
    return;
  }
  activeSticker = button;
  button.classList.add('playing');
  if (name === 'music') return playRecord();
  if (name === 'yoga') {
    cue.textContent = zh ? '吸气' : 'Breathe in';
    cueTimer = setTimeout(() => {
      cue.textContent = zh ? '呼气' : 'Breathe out';
      cueTimer = setTimeout(stopSticker,5000);
    },4000);
  } else {
    cue.textContent = zh ? '喵 ♥' : 'Meow ♥';
    cueTimer = setTimeout(stopSticker,1450);
  }
});

function renderAbout() {
  const story = records.get(ids.story);
  const philosophy = records.get(ids.belief);
  const empty = `<p class="empty">${t(loadError ? 'loadFailed' : 'empty')}</p>`;
  const body = item => prose(localized(item, 'body'), textLanguage(item, 'body'));
  const projects = projectShortcuts().map(item =>
    `<a class="project-note" href="${entryPath(item.id)}"><strong>${escape(localized(item,'title'))}</strong>
      <span>${escape(localized(item,'summary'))}</span></a>`).join('');
  return `<div class="journal">
    <header class="journal-title"><h1 id="chapter-title" tabindex="-1">${t('about')}</h1>
      <span aria-hidden="true"></span>
      ${sticker('siamese')}</header>
    <section class="journal-row">
      <div class="scraps">
        ${aboutPortrait ? `<figure class="snapshot">
          ${sticker('photo')}
          <figcaption>${escape(brand('name',zh))}</figcaption>
          ${sticker('shades')}${sticker('cat')}
        </figure>` : ''}
        <div class="scrap-pair">${sticker('music')}${sticker('yoga')}</div>
      </div>
      <div class="notes"><h2>${t('myStory')}</h2>${body(story) || empty}</div>
    </section>
    ${philosophy ? `<section class="journal-row belief">
      <div class="notes"><h2>${escape(localized(philosophy,'title'))}</h2>${body(philosophy)}</div>
      <div class="scraps">${sticker('bci')}${sticker('book')}${sticker('flower')}</div>
    </section>` : ''}
    ${collect('about').filter(item => ![ids.story, ids.belief].includes(item.id)).map(item =>
      `<section class="journal-row belief"><div class="notes"><h2><a href="${entryPath(item.id)}">${escape(localized(item,'title'))}</a></h2>${body(item)}</div></section>`).join('')}
    <section class="journal-row projects">
      <div class="scraps">${sticker('pc')}${sticker('camera')}</div>
      <div class="notes"><h2>${t('recentProjects')}</h2>${projects || empty}</div>
    </section>
  </div>`;
}

function renderLife() {
  return heading(t('workspace'),t('life')) + lifeChapter({zh,records,localized,escape,entryLabel},spatial);
}

const readingLabels = {reading:'currentlyReading', finished:'finishedReading', rereading:'rereading'};

// A reread belongs to both filters, with one record in the shelf and reading pack.
function onShelf(item, filter) {
  return !filter || item.readingStatus === filter || item.readingStatus === 'rereading';
}

function entryLabel(item) {
  const stage = localized(item, 'stage');
  if (item.alsoVenture) return [...projectKindsFor(item).map(t), stage].filter(Boolean).join(' · ');
  if (item.type !== 'reading') return stage;
  const key = readingLabels[item.readingStatus];
  const status = key ? t(key) : '';
  const genre = status ? stage.replace(/^(?:读过|已读|正在读|重读中|Read|Finished|Reading|Currently reading|Rereading)(?:\s*·\s*|$)/i, '') : stage;
  return [status, genre, localized(item, 'author')].filter(Boolean).join(' · ');
}

function bookInfo(item) {
  const title = localized(item, 'title');
  const meta = entryLabel(item);
  const cover = publicLink(item.cover);
  const cloth = Array.from(item.id).reduce((n, ch) => (31 * n + ch.charCodeAt(0)) % 5, 0);
  // Reserve subtitles for the searchable caption and the detail view.
  const coverTitle = title.split(/：|: /)[0] || title;
  const long = coverTitle.length > (/[\u4E00-\u9FFF]/.test(coverTitle) ? 12 : 24);
  const art = `<span class="shelf-cover" lang="${titleLanguage(title)}" data-cloth="${cloth}" aria-hidden="true">${cover
      ? `<img src="${escape(cover)}" alt="" loading="lazy">`
      : `<span class="${long?'small-title':''}">${escape(coverTitle)}</span>`}</span>`;
  return {title, meta, art};
}

function shelfBook(item) {
  const {title, meta, art} = bookInfo(item);
  return `<a class="story-card shelf-book" data-progress="${escape(item.readingStatus)}" href="${entryPath(item.id)}">
    ${art}
    <h2 lang="${textLanguage(item,'title')}">${escape(title)}</h2>
    <span class="card-meta">${escape(meta)}</span>
  </a>`;
}

function getShelf() {
  return collect('bookshelf').filter(book => book.type === 'reading').sort((a,b) =>
    Number(onShelf(b,'reading')) - Number(onShelf(a,'reading')));
}

function shelfResults(books) {
  const query = shelfQuery.toLowerCase().trim().split(/\s+/);
  const list = books.filter(item => {
    if (!onShelf(item,shelfFilter)) return false;
    const text = [item.title,item.titleEn,item.author,item.authorEn,...(copy[readingLabels[item.readingStatus]] || [])].join(' ').toLowerCase();
    return query.every(word => text.includes(word));
  });
  const empty = loadError ? 'loadFailed' : shelfQuery.trim() ? 'noMatches'
    : shelfFilter === 'reading' ? 'noCurrentBooks' : 'noBooks';
  return list.length ? `<div class="card-grid shelf-list">${list.map(shelfBook).join('')}</div>`
    : `<p class="empty" role="status">${t(empty)}</p>`;
}

function renderShelf() {
  const books = getShelf();
  const filters = [['','all'],['reading','currentlyReading'],['finished','finishedReading']];
  const controls = filters.map(([key, label]) => {
    const count = books.filter(book => onShelf(book,key)).length;
    return `<button type="button" data-shelf="${key}" aria-pressed="${shelfFilter === key}">${t(label)} <small>${count}</small></button>`;
  }).join('');
  return chapterLead('bookshelf') + `<div class="filter-bar shelf-filters" data-page-interactive role="group" aria-label="${t('bookshelf')}">
      ${controls}
      <div class="shelf-lookup">
        <input type="search" data-shelf-query autocomplete="off" placeholder="${t('findBook')}" aria-label="${t('findBook')}" value="${escape(shelfQuery)}">
      </div>
    </div><div data-shelf-results>${shelfResults(books)}</div>`;
}

chapter.addEventListener('input', event => {
  const control = event.target;
  if (!control.matches('[data-shelf-query]')) return;
  shelfQuery = control.value;
  chapter.querySelector('[data-shelf-results]').innerHTML = shelfResults(getShelf());
});

function writingColumn(entries) {
  const column = entries.filter(inColumn);
  if (!column.length) return '';
  const fields = chapterText('betweenLines');
  const intro = fields[zh ? 3 : 2];
  return `<section class="research-group writing-column" aria-labelledby="between-lines">
    <h2 id="between-lines">${escape(fields[+zh])}</h2>
    ${intro ? `<p>${escape(intro)}</p>` : ''}
    ${cardGrid(column, 'h3')}
  </section>`;
}

function renderWrite() {
  const entries = collect('write').filter(item => item.id !== ids.notes);
  const tools = writingTools();
  const lead = chapterLead('write') + tools;
  const column = writingColumn(entries);
  if (!column) return lead + (entries.length || !tools ? cardGrid(entries) : '');
  const other = entries.filter(item => !inColumn(item));
  return lead + column + (other.length ? `<section class="research-group">
    <h2>${t('otherWriting')}</h2>${cardGrid(other, 'h3')}</section>` : '');
}

function renderChangeLog() {
  const list = ordered(content.filter(item => item.date));
  return chapterLead('archive') + (list.length
    ? `<ul class="timeline">${list.map(item => `<li>${journalDate(item.date)}<div><a href="${entryPath(item.id)}" lang="${textLanguage(item, 'title')}">${escape(localized(item, 'title'))}</a><p>${escape(localized(item, 'summary'))}</p></div></li>`).join('')}</ul>`
    : `<p class="empty">${t(loadError ? 'loadFailed' : 'empty')}</p>`);
}

function relatedTo(item) {
  if (!item) return [];
  return linkedIds(item, content).filter(id => records.has(id)).map(id => records.get(id));
}

function itemList(list) {
  return `<ul>${list.map(item => `<li><a href="${entryPath(item.id)}" lang="${textLanguage(item, 'title')}">${escape(localized(item, 'title'))}</a></li>`).join('')}</ul>`;
}

function eligibleNodes() {
  const nodes = content.filter(item => relatedTo(item).length > 0);
  const main = records.get(activeNode) || nodes.find(item => itemGroup(item) === 'now') || nodes[0];
  if (!main) return [];
  return [main, ...relatedTo(main), ...nodes].filter((item, i, list) => list.indexOf(item) === i).slice(0, 7);
}

function renderMap() {
  const nodes = eligibleNodes();
  if (!nodes.length) return `<p class="empty">${t('empty')}</p>`;
  const points = nodes.map((_, index) => index === 0 ? [50, 46] : [50 + 34 * Math.cos((index - 1) * 2 * Math.PI / (nodes.length - 1)), 46 + 32 * Math.sin((index - 1) * 2 * Math.PI / (nodes.length - 1))]);
  const edges = nodes.flatMap((a, i) => nodes.flatMap((b, j) => {
    if (j <= i || !relatedTo(a).includes(b)) return [];
    return `<line class="${i === 0 ? 'highlight' : ''}" x1="${points[i][0]}" y1="${points[i][1]}" x2="${points[j][0]}" y2="${points[j][1]}"></line>`;
  })).join('');
  const center = nodes[0];
  const related = relatedTo(center);
  return `<div class="map-shell">
    <div class="map-canvas" data-page-interactive role="group" aria-label="${t('map')}">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${edges}</svg>
      ${nodes.map((item, i) => `<button type="button" data-node="${escape(item.id)}" aria-pressed="${i === 0}" style="left:${points[i][0]}%;top:${points[i][1]}%"><span>${escape(localized(item, 'title'))}</span><i aria-hidden="true">✦</i></button>`).join('')}
    </div>
    <div class="map-detail"><h2><a href="${entryPath(center.id)}">${escape(localized(center, 'title'))}</a></h2>
      <p class="feedback">${t(related.length ? 'whyConnected' : 'noConnections')}</p>
      ${related.length ? itemList(related) : ''}</div>
  </div>`;
}

// Browse a record once in its primary chapter, even when it also appears in Create.
function exploreTopics() {
  const groups = new Map();
  for (const item of ordered(content)) {
    if (item.type === 'chapter') continue;
    const module = itemGroup(item);
    if (!groups.has(module)) groups.set(module, []);
    groups.get(module).push(item);
  }
  const sequence = ['create','write','research','practice','bookshelf','art','music','life','about','now','archive','connect'];
  const topics = sequence.filter(key => groups.has(key)).map((key, index) => {
    const items = groups.get(key);
    const label = key === 'now' ? (zh?'此刻':'Now') : t(key);
    return `<details data-topic="${key}" ${index ? '' : 'open'}>
      <summary data-page-interactive>${indexIcon(key)}<strong>${label}</strong><span>${formatNumber(items.length)}</span></summary>
      ${cardGrid(items, 'h3')}
    </details>`;
  });
  return `<header class="chapter-lead"><h2>${zh?'按主题翻阅':'Browse by topic'}</h2></header>
    <nav class="explore-paths">
      ${['practice','bookshelf','connect'].map((key,i) =>
        `<a href="#${key}">${t(['playSomething','findReading','startConversation'][i])} ↗</a>`).join('')}
    </nav>
    ${topics.join('') || `<p class="empty">${t('empty')}</p>`}`;
}

function exploreContent(view) {
  if (view === 'index') return exploreTopics();
  if (view === 'map') {
    const fields = chapterText('explore');
    return `<header class="chapter-lead"><h2>${escape(fields[+zh])}</h2>
      <p>${escape(fields[zh ? 3 : 2])}</p></header>${renderMap()}`;
  }
  return readingPack();
}

function readingPack() {
  const size = content.length;
  const count = zh ? `${size} 条公开记录<span>附原文链接</span>` : `${size} public ${size === 1 ? 'entry' : 'entries'} with links`;
  const questions = ['packStart', 'packConnect', 'packCollaborate'];
  return `<header class="chapter-lead pack-intro">
      <h2>${t('context')}</h2>
      <p>${t('contextIntro')}</p>
    </header>
    <div class="pack-file">
      <button class="pack-download" data-download-context type="button" ${size ? '' : 'disabled'}>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg>
        <span>${t('packDownload')}</span> <small>.md</small>
      </button>
      <span>${size ? count : t('empty')}</span>
    </div>
    <div class="pack-prompts" data-page-interactive>
      <p class="pack-next">${t('packAsk')}</p>
      ${questions.map((key, i) => `<button type="button" data-copy-prompt>
        <span aria-hidden="true" class="pack-number">${formatNumber(i + 1)}</span>
        <span class="pack-question">${t(key)}</span>
        <span class="pack-copy">
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M8 8h12v13H8zM4 16V3h11v2"/><path d="m4 13 5 5L20 6"/>
          </svg>
          <span>${t('packCopy')}</span>
        </span>
      </button>`).join('')}
      <div class="pack-status" role="status"></div>
    </div>`;
}

// Only copy the visible question. The visitor decides where to share the file.
let copyRequest = 0;
async function copyQuestion(button) {
  const request = ++copyRequest;
  const group = button.closest('.pack-prompts');
  const status = group.querySelector('.pack-status');
  const question = button.querySelector('.pack-question');
  function reset(target) {
    target.removeAttribute('data-copied');
    target.querySelector('.pack-copy span').textContent = t('packCopy');
  }
  group.querySelectorAll('[data-copied]').forEach(reset);
  status.textContent = '';
  status.classList.remove('sr-only');
  try {
    await navigator.clipboard.writeText(question.textContent);
  } catch {
    if (request !== copyRequest || !button.getClientRects().length) return;
    window.getSelection()?.selectAllChildren(question);
    button.after(status);
    status.textContent = t('packManual');
    status.scrollIntoView({block:'nearest'});
    return;
  }
  if (request !== copyRequest || !button.isConnected) return;
  button.setAttribute('data-copied', '');
  button.querySelector('.pack-copy span').textContent = t('packCopied');
  status.classList.add('sr-only');
  status.textContent = t('packCopied');
  setTimeout(() => {
    if (request === copyRequest) reset(button);
  }, 2200);
}

function openExplore(sheet, view) {
  selectExplore(sheet, view, exploreContent, true);
  history.replaceState({...history.state, explore:{view, node:activeNode}}, '');
}

const socialLinks = [
  { key: 'linkedin', title: 'LinkedIn', icon: 'in' },
  { key: 'xhs', title: '小红书', icon: '小红书' },
  { key: 'instagram', title: 'Instagram', icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.4" cy="6.8" r="1.1"/></svg>' },
  { key: 'email', title: 'email', icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5h20v14H2V5Zm2 2 8 5.5L20 7H4Zm0 2.3V17h16V9.3L12 15 4 9.3Z"/></svg>' },
  { key: 'x', title: 'X', icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.9 1.2h3.7l-8 9.2L24 22.8h-7.4l-5.8-7.5-6.6 7.5H.5l8.6-9.8L0 1.2h7.6l5.2 6.9L18.9 1.2Zm-1.3 19.4h2L6.5 3.3H4.3l13.3 17.3Z"/></svg>' },
];
function renderConnect() {
  const links = socialLinks.map(({key, title, icon}) => {
    const url = key === 'email' ? mail() : externalURL(settings[key]);
    if (!url) return '';
    return `<li><a href="${escape(url)}" ${key === 'email' ? '' : 'target="_blank" rel="noopener noreferrer"'}>
      <span class="contact-icon" aria-hidden="true">${icon}</span>${t(title)}</a></li>`;
  }).join('');
  return chapterLead('connect') + (links ? `<ul class="contact-list">${links}</ul>`
    : `<p class="empty">${t(loadError ? 'loadFailed' : 'empty')}</p>`);
}

function bookHeading(item) {
  const {title, meta, art} = bookInfo(item);
  const alt = (zh ? item.titleEn : item.title) || '';
  const showAlt = alt && alt.normalize('NFKC').toLowerCase() !== title.normalize('NFKC').toLowerCase();
  const summary = localized(item,'summary');
  return `<div class="book-heading" data-progress="${escape(item.readingStatus)}">
    ${art}
    <div>${heading(meta || t('bookshelf'), title, showAlt ? alt : '', titleLanguage(title), titleLanguage(alt))}</div>
  </div>${summary ? prose(summary, textLanguage(item,'summary')) : ''}`;
}

function renderDetail(item) {
  if (!item) return heading(t('record'), t('noEntry')) + `<div class="cta-row">${cta('#explore', t('explore'))}</div>`;
  const sections = itemSections(item).map(key => `<a class="card-meta" href="#${key === 'now' ? 'explore' : key}">${t(key)}</a>`).join('');
  const title = localized(item, 'title');
  const body = localized(item, 'body');
  const cover = publicLink(item.cover);
  const source = publicLink(item.source);
  const attachment = publicLink(item.attachment);
  const links = projectLinks(item);
  const related = relatedTo(item);
  const notes = localized(item, 'why');
  const history = Array.isArray(item.history) ? ordered(item.history) : [];
  const descendants = content.filter(child => child.type === 'chapter' && child.parent === item.id)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  const writing = item.id === ids.notes ? `<button class="button" data-writing="notes" aria-haspopup="dialog">${zh ? '翻阅研究手记' : 'Open Field Notes'}</button>`
    : item.id === ids.manuscript ? `<button class="button" data-writing="manuscript">${zh?'读书稿':'Read manuscript'}</button>` : '';
  return `<article><nav class="item-sections">${sections}</nav>
    ${item.type === 'reading' ? bookHeading(item) : heading(entryLabel(item) || t('record'), title, localized(item, 'summary'))}
    ${item.type !== 'reading' && item.date ? `<p class="card-meta" style="margin-top:1rem">${journalDate(item.date)}</p>` : ''}
    ${links || writing ? `<div class="item-actions">${writing}${links}</div>` : ''}
    ${item.type !== 'reading' && cover ? `<img class="item-cover" src="${escape(cover)}" alt="">` : ''}
    ${body && body !== localized(item, 'summary') ? prose(body, textLanguage(item, 'body')) : ''}
    ${notes ? `<section class="item-section"><h2>${t('why')}</h2>${prose(notes, textLanguage(item, 'why'))}</section>` : ''}
    ${(item.type === 'book' && !item.interactiveBook) || descendants.length ? `<section class="item-section"><h2>${t('chapters')}</h2>${descendants.length ? itemList(descendants) : `<p class="empty">${t('unannounced')}</p>`}</section>` : ''}
    ${related.length ? `<section class="item-section"><h2>${t('related')}</h2>${itemList(related)}</section>` : ''}
    ${history.length ? `<section class="item-section"><h2>${t('versions')}</h2><ul class="timeline">${history.map(row => `<li>${journalDate(row.date)} <span>${escape(localized(row, 'note'))}</span></li>`).join('')}</ul></section>` : ''}
    <div class="item-actions">
      ${source && !links ? `<a class="button" href="${escape(source)}" target="_blank" rel="noreferrer">${t('source')}</a>` : ''}
      ${attachment ? `<a class="button subtle" href="${escape(attachment)}" target="_blank" rel="noreferrer">${t('attachment')}</a>` : ''}
      ${cta(mail(title), t('discuss'), true)}
    </div>
  </article>`;
}

function renderCreate() {
  const projects = collect('create');
  const kinds = projectKinds.filter(kind => projects.some(item => projectKindsFor(item).includes(kind)));
  const filter = kinds.includes(projectFilter) ? projectFilter : '';
  const list = filter ? projects.filter(item => projectKindsFor(item).includes(filter)) : projects;
  const label = kind => kind === 'betweenLines' ? chapterText(kind)[+zh] : t(kind || 'all');
  const filters = kinds.length ? `<div class="filter-bar" data-page-interactive role="group" aria-label="${t('create')}">
    ${['', ...kinds].map(kind => `<button type="button" data-project-kind="${kind}" aria-pressed="${kind === filter}">${escape(label(kind))}</button>`).join('')}
  </div>` : '';
  const column = writingColumn(list);
  const other = list.filter(item => !inColumn(item));
  return chapterLead('create') + filters + (other.length || !column ? cardGrid(other) : '') + column;
}

function renderResearch() {
  const entries = collect('research');
  const group = (name, list) => `<section class="research-group" aria-labelledby="${name}">
    <h2 id="${name}">${t(name)}</h2>${cardGrid(list, 'h3')}
  </section>`;
  return chapterLead('research')
    + group('ongoingResearch', entries.filter(item => item.projectKind !== 'paper'))
    + group('researchOutputs', entries.filter(item => item.projectKind === 'paper'));
}

function soundTools() {
  const tool = records.get(ids.soundTool);
  return `<div class="cta-row sound-tools" data-page-interactive>
    ${studioLink()}
    ${tool ? playLink(tool, escape(brand('soundTool',zh))) : ''}
  </div>`;
}

function manuscriptLink() {
  return `<button data-writing="manuscript">
    <span class="thing t10" aria-hidden="true"></span>
    <span>${zh?'读书稿':'Read manuscript'}<small>${escape(localized(records.get(ids.manuscript),'title'))}</small></span>
  </button>`;
}

function renderPractice() {
  const entries = collect('practice');
  const manuscript = entries.find(item => item.id === ids.manuscript);
  const bookLink = manuscript ? `<div class="writing-tools soma-manuscript" data-page-interactive>
    <a class="story-card" href="${entryPath(manuscript.id)}">
      <span class="thing t10" aria-hidden="true"></span>
      <span><small>${escape(localized(manuscript,'stage'))}</small>${escape(localized(manuscript,'title'))}</span>
    </a>
    <button data-writing="manuscript">${zh?'读书稿':'Read manuscript'}</button>
  </div>` : '';
  return chapterLead('practice') + bookLink +
    '<div class="studio" data-page-interactive id="rhythm"></div>' +
    cardGrid(entries.filter(item => item !== manuscript));
}

function writingTools() {
  if (!records.has(ids.notes) && !records.has(ids.manuscript)) return '';
  return `<div class="writing-tools" data-page-interactive>
    ${records.has(ids.notes) ? `<button data-writing="notes" aria-haspopup="dialog">
      <span class="thing" aria-hidden="true"></span>
      <span>${zh?'研究手记':'Field Notes'}<small>${zh?'互动书 · 翻阅六篇插图笔记':'Interactive book · Six illustrated notes'}</small></span>
    </button>` : ''}
    ${records.has(ids.manuscript) ? manuscriptLink() : ''}
  </div>`;
}

function chapterContent(key) {
  switch (key) {
    case 'about': return renderAbout();
    case 'life': return renderLife();
    case 'bookshelf': return renderShelf();
    case 'archive': return renderChangeLog();
    case 'connect': return renderConnect();
    case 'write': return renderWrite();
    case 'music':
      return chapterLead(key) + soundTools() + cardGrid(collect(key));
    case 'create': return renderCreate();
    case 'research': return renderResearch();
    case 'practice':
      return renderPractice();
    default:
      return key.startsWith('entry/') ? renderDetail(records.get(key.slice(6))) : chapterLead(key) + cardGrid(collect(key));
  }
}

const roomAngles = new Map([['now/music',90],['now/wall',180],['now/library',-90]]);

function readHash() {
  let current;
  try { current = decodeURIComponent(location.hash.slice(1)); } catch { return 'home'; }
  if (!current) return location.pathname === '/create' ? 'create' : 'home';
  if(current.startsWith('now/life/') && isLife(current.slice(9)))return spatial?'now':'life';
  if (roomAngles.has(current) || ['workspace','explore','explore/reading-pack','entry/now','now/desktop','now/room','now/'+ids.instrument,'now/harp','now/synth'].includes(current)) return 'now';
  if (current.startsWith('entry/')) return current;
  if (current === 'changelog' || current === 'updates') {
    history.replaceState(history.state, '', '#archive');
    return 'archive';
  }
  current = aliases[current] || current;
  return order.includes(current) ? current : 'home';
}

function updateSearch() {
  const query = search.value.trim().toLowerCase();
  if (!query) primaryNav.hidden = false;
  searchResults.hidden = !query;
  if (!query) {
    searchResults.replaceChildren();
    return;
  }
  const parts = query.split(/\s+/).filter(Boolean);
  const matches = text => parts.every(part => text.toLowerCase().includes(part));
  const results = order.filter(key => {
    const object = spatial && roomChapters.has(key) ? roomObjects[key] : [];
    const filters = key === 'write' ? ['betweenLines'] : key === 'bookshelf' ? Object.values(readingLabels) : key === 'create' ? projectKinds : key === 'research' ? ['ongoingResearch','researchOutputs','paper'] : [];
    const topics = key === 'now' ? ['Now','此刻','Topics','主题','Map','关系图','Reading pack','阅读包',...chapterText('explore'),...copy.context] : [];
    const labels = filters.flatMap(kind => kind === 'betweenLines' ? chapterText(kind) : copy[kind]);
    return matches([...copy[key], ...chapterText(key), ...topics, ...object, ...labels].join(' '));
  }).map(key => {
    const title = key === 'now' ? t('now') : chapterText(key)[+zh];
    const label = title === t(key) ? title : `${t(key)} · ${title}`;
    return `<li><a href="#${spatial && key==='now' ? 'entry/now' : key}"><span>${escape(label)}</span><small>${roomChapters.has(key) ? t('workspaceShort') : t('collections')}</small></a></li>`;
  });
  if (matches(copy.workspace.join(' '))) {
    results.push(`<li><a href="#workspace" data-open-workspace><span>${t('workspace')}</span><small>${roomRange}</small></a></li>`);
  }
  for (const item of content.filter(record => matches([record.title, record.titleEn, record.author, record.authorEn, record.summary, record.summaryEn, record.body, record.bodyEn, localized(record, 'why'),
    ...projectKindsFor(record).flatMap(key => key === 'betweenLines' ? chapterText(key) : copy[key])].filter(Boolean).join(' ')))) {
    const credit = item.type === 'reading' ? localized(item, 'author') : '';
    const kinds = projectKindsFor(item).filter(key => key !== 'betweenLines');
    const meta = [credit, ...itemSections(item).map(t), ...kinds.map(t)].filter(Boolean).join(' · ');
    results.push(`<li><a href="${entryPath(item.id)}"><span lang="${textLanguage(item,'title')}">${escape(localized(item, 'title'))}</span><small>${escape(meta)}</small></a></li>`);
  }
  primaryNav.hidden = results.length > 0;
  searchResults.innerHTML = results.length ? `<ul>${results.join('')}</ul>` : `<p class="empty">${t('noResults')}</p>`;
}

function groupOf(path) {
  if (!path.startsWith('entry/')) return path;
  const entry = records.get(path.slice(6));
  return entry ? itemGroup(entry) : 'archive';
}

function fillSpread(spread, next, group = groupOf(next), restoreDesk, desktop = inRoom(next)) {
  const target = spread.querySelector('.chapter');
  const portrait = group==='about' ? auxiliaryPortrait(group) : '';
  const label = t(group);
  const journal = next === 'about';
  target.classList.toggle('journal-page', journal);
  const world=inRoom(next);
  const desk = (next==='now'||desktop) && loaded && !loadError;
  target.classList.toggle('desk-page', desk);
  if (desk) {
    const options = {
      zh, lite:!world, fallback:liteFallback, records, escape, localized, playLink, projectLinks, entryLabel, logs:collect('now'),
      sea:escape(externalURL(settings.sea)), nowText:chapterText('now'), empty:t('empty'),
      sections:roomKeys.map(key=>({key,label:t(key)})),
      closeChapter:returnToRoom, stopRhythm, openExplore,
      logLinks(item) {
        const related = relatedTo(item);
        const discuss = mail(localized(item, 'title'));
        return `${related.length ? `<h3>${t('related')}</h3>${itemList(related)}` : ''}
          ${discuss ? `<a class="${world?'os':'lite'}-discuss" href="${escape(discuss)}">${t('discuss')} ↗</a>` : ''}`;
      },
      // The Explore Projects folder is a view over records in their original chapters.
      projects:[...new Map([...projectShortcuts(), ...collect('research'),
        ...collect('practice').filter(inProjectFolder)].map(item=>[item.id,item])).values()],
      startChapter:desktop && next!=='now' ? group : null,
    };
    if (spread!==book || !deskSession) {
      target.innerHTML=deskMarkup(options);
      const stage=target.querySelector('.desk');
      if(spread===book)deskSession=mountDesk(stage,options,restoreDesk);
      else previewDesk(stage);
    }
    if(desktop && spread===book) {
      const panel=target.querySelector('.room-reader .os-content');
      const active=next!=='now';
      const name=target.querySelector('.desk > h1');
      name.id=active?'workspace-title':'chapter-title';
      panel.innerHTML=active?`<div class="chapter-reading" tabindex="0" role="region" aria-labelledby="chapter-title">
          <div class="reading-inner">${chapterContent(next)}</div>
        </div>`:'';
      deskSession.read(active?group:null, label, restoreDesk?.app);
    }
  } else {
    target.innerHTML = (journal ? '' : plateArt(group, escape(label), portrait, zh))
      + `<div class="chapter-reading" tabindex="0" role="region" aria-labelledby="chapter-title">
         <div class="reading-inner">${chapterContent(next)}</div>
       </div>`;
    if (spread===book && target.querySelector('[data-writing],[data-open-studio]')) {
      deskSession=mountLite(target, {zh,lite:true,records,localized,escape,projectLinks,entryLabel,stopRhythm,empty:t('empty')},restoreDesk);
    }
  }
  const studio = target.querySelector('#rhythm');
  if (studio) mountRhythm(studio, t, escape, { preview: spread !== book });
  const index = order.indexOf(group);
  const folio = spread.querySelector('.folio');
  // In the room, step over the entire group of chapters listed under the workspace.
  const adjacent = direction => {
    let i = index + direction;
    while (world && roomChapters.has(order[i])) i += direction;
    return spatial && roomChapters.has(order[i]) ? 'workspace' : order[i] || 'home';
  };
  const previous = !world && next.startsWith('entry/') ? group : adjacent(-1);
  const following = adjacent(1);
  const count = formatNumber(index + 1) + ' / ' + order.length;
  folio.textContent = count;
  folio.setAttribute('aria-label', t('index') + ' · ' + count);
  for (const [selector, key, label] of [['#previous-page', previous, 'previous'], ['#next-page', following, 'next']]) {
    const link = spread.querySelector(selector);
    link.href = '#' + key;
    link.textContent = t(key);
    link.setAttribute('aria-label', `${t(label)} · ${t(key)}`);
  }
}

// Keep the reading position with this history entry, including the originating sticker.
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || link.hasAttribute('data-open-studio') || link.hash === location.hash || book.hidden || event.defaultPrevented ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const reader = currentReader();
  if (!reader && !deskSession) return;
  const sheet = page === 'now' && chapter.querySelector('.explore-sheet');
  const explore = sheet ? {
    view:sheet.dataset.view,
    topics:[...sheet.querySelectorAll('[data-topic][open]')].map(el => el.dataset.topic),
    node:activeNode,
  } : null;
  const reading = { page, top: reader?.scrollTop || 0, sticker: link.dataset.sticker, desk:deskSession?.state() };
  history.replaceState({ ...history.state, reading, explore }, '');
}, true);

function renderRoute({ focus = false } = {}) {
  document.querySelector('.writing-dialog[open]')?.close();
  stopSticker();
  const next = readHash();
  // The Pages site has a stable chapter URL. Hash links and the Back button
  // continue to use the existing navigation on all hosting targets.
  if (cleanCreateURL) {
    const url = new URL(location.href);
    url.pathname = next === 'create' ? '/create' : '/';
    if (next === 'create') url.hash = '';
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }
  const before = page;
  const detail = next.startsWith('entry/') ? records.get(next.slice(6)) : null;
  const group = groupOf(next);
  const homeScreen = next === 'home';
  // Both record links and the instrument shortcut open on the same desk.
  const readingPackLink = location.hash === '#explore/reading-pack';
  const shortcut = readingPackLink || location.hash === '#explore' ? 'entry/now' : location.hash.slice(1);
  const workspaceEntry = shortcut === 'workspace';
  const directDesk = loaded && next === 'now' && shortcut && !workspaceEntry && shortcut !== 'now';
  const desktop = inRoom(next);
  const sameRoom = desktop && deskSession && deskSession.lite === !spatial && deskSession.zh === zh;
  const localJump = sameRoom && directDesk && (shortcut.startsWith('now/life/') || ['entry/now','now/desktop','now/room'].includes(shortcut));
  function deskTarget() {
    const instrument={tone:shortcut === 'now/synth' ? 'synth' : 'harp'};
    if (!desktop) {
      if (['now/synth','now/harp','now/'+ids.instrument].includes(shortcut)) return {inline:'studio',instrument};
      if (shortcut === 'now/wall') return {wall:true};
      return null;
    }
    if(shortcut.startsWith('now/life/'))return {lifeTopic:shortcut};
    if (shortcut === 'now/room') return overview;
    if (roomAngles.has(shortcut)) return {yaw:roomAngles.get(shortcut)};
    if (shortcut === 'entry/now') return {app:'log'};
    if (shortcut === 'now/desktop') return {app:'desktop'};
    return {app:'studio', instrument};
  }
  if (directDesk || (loaded && workspaceEntry)) {
    const state = readingPackLink ? {...history.state, explore:{view:'context'}} : history.state;
    history.replaceState(state, '', '#now');
  }
  const savedReading = history.state?.reading;
  const returning = next !== before && savedReading?.page === next;
  const restoreDesk = directDesk
    ? deskTarget()
    : next === before ? deskSession?.state() : returning && savedReading.desk;
  const scroll = next === before && !directDesk ? currentReader()?.scrollTop
    : returning ? savedReading.top : 0;
  // Chapter routes share the running desktop and its original room camera.
  if (!sameRoom || (directDesk && !localJump)) {
    deskSession?.destroy();
    deskSession=null;
  }
  if (next !== before) landing.dismiss();
  page = next;
  refreshMode();
  // The reader and the room share the same hover-revealed toolbar.
  if (homeScreen) {
    if (!home.contains(daylight)) home.querySelector('#top').prepend(daylight);
    updateWorkspaceSlip();
  } else if (!header.contains(daylight)) {
    header.querySelector('.edge').before(daylight);
  }
  home.hidden = !homeScreen;
  book.hidden = homeScreen;
  document.body.classList.toggle('is-cover', homeScreen);
  for (const element of [book, header]) element.dataset.section = group;
  landing.refresh();
  drawer.querySelectorAll('.row').forEach(link => {
    const active = link.hasAttribute('data-open-workspace') ? roomChapters.has(group)
      : (link.dataset.workspaceKey || link.hash.slice(1)) === group;
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  root.dataset.chapter = homeScreen ? 'cover' : group;
  if (homeScreen) {
    if (focus) document.querySelector('#mission').focus({ preventScroll: true });
    document.title = siteTitle(zh);
    description.content = document.title;
    return;
  }
  if (!loaded && (inRoom(next)||next === 'now' || next.startsWith('entry/'))) {
    chapter.innerHTML = '<div role="status" class="edition-loading">' + escape(brand('name',zh)) + '</div>';
    return;
  }
  stopRhythm();
  fillSpread(book, next, group, restoreDesk, desktop);
  if (next === 'now') {
    const sheet = chapter.querySelector('.explore-sheet');
    if (sheet) {
      const state = history.state?.explore;
      if (state?.node) activeNode = state.node;
      selectExplore(sheet, state?.view || 'now', exploreContent, directDesk && shortcut === 'entry/now');
      for (const topic of sheet.querySelectorAll('[data-topic]')) {
        if (state?.topics) topic.open = state.topics.includes(topic.dataset.topic);
      }
    }
  }
  const reader = currentReader();
  if (scroll && reader) reader.scrollTop = scroll;
  if (focus && (!restoreDesk||inRoom(next))) {
    const sticker = returning && savedReading.sticker && chapter.querySelector('[data-sticker="' + CSS.escape(savedReading.sticker) + '"]');
    (sticker || chapter.querySelector('#chapter-title'))?.focus({ preventScroll: true });
  }
  const pageTitle = next === 'now' ? t('now') : detail ? localized(detail, 'title') : chapter.querySelector('#chapter-title')?.textContent || t('record');
  document.title = spatial && next === 'now' ? t('workspace') : `${next === 'about' ? t('about') : pageTitle} · ${brand('name',zh)}`;
  const fields = chapterText(group);
  description.content = detail ? localized(detail,'summary') || pageTitle : fields[zh ? 3 : 2] || fields[+zh];
  if (localJump) deskSession.jump(shortcut);
  // The 3D entry shows the room. Its directory opens only on an explicit click.
  if (workspaceEntry && !spatial && !loadError) openWorkspace();
}

search.addEventListener('keydown', event => {
  if (event.isComposing) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    if (!search.value) return landing.dismiss(true);
    search.value = '';
    updateSearch();
  } else if (event.key === 'Enter') {
    event.preventDefault();
    searchResults.querySelector('a')?.click();
  }
});
search.addEventListener('input', updateSearch);
languageButton.addEventListener('click', () => {
  zh = !zh;
  if (pageLanguage) {
    const url = new URL(location.href);
    url.searchParams.set('lang',zh?'zh':'en');
    history.replaceState(history.state,'',url);
  }
  save('language', zh ? 'zh' : 'en');
  applyLanguage();
  renderRoute();
  updateSearch();
});
document.addEventListener('click', event => {
  const action = event.target.closest('button, a[href]');
  if (!action) return;
  if (action.hasAttribute('data-open-studio') && (deskSession?.lite || deskSession?.inOS()) && !event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
    event.preventDefault();
    deskSession.studio();
    return;
  }
  if (action.hasAttribute('data-project-kind')) {
    projectFilter = action.dataset.projectKind;
    renderRoute();
    chapter.querySelector('[data-project-kind][aria-pressed="true"]')?.focus({preventScroll:true});
    return;
  }
  if (action.dataset.writing || action.dataset.liteAction === 'notes') {
    stopRhythm();
    openWriting(action.dataset.writing || 'notes', {zh,records,localized,escape,projectLinks,entryLabel},deskSession);
    return;
  }
  if (action.hasAttribute('data-shelf')) {
    shelfFilter = action.dataset.shelf;
    renderRoute();
    chapter.querySelector('[data-shelf][aria-pressed="true"]')?.focus();
  }
  const sheet = action.closest('.explore-sheet');
  const currentLink = sheet && action.hash === entryPath('now') && !event.defaultPrevented &&
    !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  if (sheet && (action.dataset.exploreView || currentLink)) {
    if (currentLink) event.preventDefault();
    openExplore(sheet, currentLink ? 'now' : action.dataset.exploreView);
    if (currentLink) sheet.closest('.desk').querySelector('[data-explore-view=now]').focus({preventScroll:true});
  }
  if (action.dataset.node) {
    activeNode = action.dataset.node;
    const panel = action.closest('[data-explore-panel]');
    panel.querySelector('.map-shell').outerHTML = renderMap();
    panel.querySelector('[data-node][aria-pressed=true]')?.focus({preventScroll:true});
    history.replaceState({...history.state, explore:{view:'map', node:activeNode}}, '');
  }
  if (action.hasAttribute('data-copy-prompt')) {
    copyQuestion(action);
    return;
  }
  if (action.hasAttribute('data-download-context')) {
    const text = content.map(item => {
      const source = publicLink(item.source);
      const origin = new URL(entryPath(item.id), location.href).href;
      const related = relatedTo(item).map(row => `[${localized(row, 'title')}](${new URL(entryPath(row.id), location.href).href})`).join(', ');
      const why = localized(item, 'why');
      return [`## ${localized(item, 'title')}`, (item.type === 'reading' || item.alsoVenture) && entryLabel(item), item.date, `[${t('record')}](${origin})`,
        source && `[${t('source')}](${source})`, localized(item, 'body') || localized(item, 'summary'),
        why && `${t('why')}\n${why}`, related && `${t('related')}\n${related}`].filter(Boolean).join('\n\n');
    }).join('\n\n---\n\n');
    downloadFile(prefix + '-reading-context.md', `# ${brand('name',zh)}\n\n${t('contextInstructions')}\n\n${text}\n`, 'text/markdown;charset=utf-8');
    action.querySelector('span').textContent = t('packAgain');
  }
});

function returnToRoom(){
  if(!inRoom(page)||page==='now')return;
  history.replaceState({...history.state,reading:{page,desk:deskSession?.state(),top:currentReader()?.scrollTop||0}},'');
  location.hash='now';
}
// A minimized chapter still has the same URL. Reopening it needs no hash change.
document.addEventListener('click', event => {
  const link = event.target.closest('#chapters a, .os-shell [data-folder]');
  if (inRoom(page) && page !== 'now' && link?.hash === location.hash &&
      !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    deskSession?.read(groupOf(page), t(groupOf(page)));
  }
});
function canTurn() {
  // The room owns horizontal input even when focus is on the page title
  // or body. Its explicit corner links still navigate to other chapters.
  if (page === 'now' && inRoom(page)) return false;
  return !book.hidden && drawer.inert && !curl.active() && page === readHash();
}

function destination(delta) {
  return document.getElementById(delta < 0 ? 'previous-page' : 'next-page').hash;
}

function turn(delta) {
  if (canTurn()) location.hash = destination(delta);
}

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && event.target.closest('[data-shelf-query]')) return;
  if(event.key==='Escape' && inRoom(page) && page!=='now' && drawer.inert && !event.defaultPrevented) {
    event.preventDefault();returnToRoom();return;
  }
  if (handlesPageInput(event)) return;
  if (!book.hidden && event.key === '/') {
    event.preventDefault();
    landing.reveal();
    if (drawer.hasAttribute('data-workspace-list')) showDirectory(false);
    search.focus();
  }
  if (!event.target.closest('button') && !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey) {
    if (event.key === 'ArrowLeft') turn(-1);
    if (event.key === 'ArrowRight') turn(1);
  }
});

const motionEnabled = () => !motion.matches && root.dataset.motion !== 'paused';
let pendingFlip;
bindPageGestures(book, {
  canTurn:()=>!inRoom(page) && canTurn(),
  begin(dir) {
    if (motionEnabled()) {
      const next = destination(dir).slice(1);
      curl.start(dir, next === 'home' ? null : (bar, spread) => {
        const section = next === 'workspace' ? 'now' : next;
        bar.dataset.section = spread.dataset.section = section;
        fillSpread(spread, section);
      });
    }
    return true;
  },
  seek: curl.seek,
  commit(dir) {
    pendingFlip = destination(dir);
    location.hash = pendingFlip;
  },
  abort() { curl.finish(false); },
});
window.addEventListener('resize', curl.cancel);
motion.addEventListener('change', curl.cancel);

let lastTurn = -Infinity;
function scrollJournal(event) {
  // Forward wheel events over the margins without turning at either edge.
  const reader = currentReader();
  if (!reader || reader.contains(event.target) || !canTurn() || event.target.closest('.drawer')) return;
  reader.scrollTop += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? reader.clientHeight : 1);
}
book.addEventListener('wheel', event => {
  if (page === 'about' && Math.abs(event.deltaY) > Math.abs(event.deltaX) &&
      !event.ctrlKey && !handlesPageInput(event)) {
    scrollJournal(event);
    return;
  }
  if (Math.abs(event.deltaX) < 24 || Math.abs(event.deltaX) < Math.abs(event.deltaY) * 1.7 ||
      event.ctrlKey || handlesPageInput(event)) return;
  if (performance.now() - lastTurn > 650) {
    lastTurn = performance.now();
    turn(event.deltaX > 0 ? 1 : -1);
  }
}, { passive: false });

function navigate() {
  const next = readHash();
  if (next === page) {
    if (next === 'now' || (cleanCreateURL && next === 'create' && location.hash)) renderRoute();
    return;
  }
  const animate = page !== 'home' && !(inRoom(next)&&inRoom(page)) && motionEnabled();
  if (animate && !(pendingFlip === location.hash && curl.active())) {
    const change = order.indexOf(groupOf(next)) - order.indexOf(groupOf(page));
    const forward = next === 'home' ? page === order.at(-1) : change > 0 || (change === 0 && next.startsWith('entry/'));
    curl.start(forward ? 1 : -1);
  }
  pendingFlip = null;
  if (next === 'home') stopRhythm();
  renderRoute({ focus: true });
  window.scrollTo(0, 0);
  if (animate) {
    const finished = curl.finish(true);
    // Resume the cover's orbit and star field once the page is clear.
    if (next === 'home') finished.then(landing.hold);
  } else curl.cancel();
}

window.addEventListener('hashchange', navigate);
// Back/Forward across a clean path and a fragment may only emit popstate.
// Leave regular hash changes to the existing chapter navigation.
if (cleanCreateURL) window.addEventListener('popstate', () => {
  if ((page === 'create') !== (location.pathname === '/create')) navigate();
});

// A fresh visit always follows the local clock. Manual choices survive navigation.
daylight.addEventListener('click', event => {
  const button = event.target.closest('[data-daylight]');
  if (!button) return;
  daylightMode = button.dataset.daylight;
  syncDaylight();
});
syncDaylight();
window.addEventListener('pageshow',syncDaylight);
document.addEventListener('visibilitychange',()=>{ if (!document.hidden) syncDaylight(); });
applyLanguage();
renderRoute();
updateSearch();

publishedEdition()
  .then(data => {
    settings = projectSettings(data?.settings || {});
    const entries = (Array.isArray(data?.items) ? data.items : []).filter(item => item?.status === 'published' && typeof item.id === 'string');
    const ids = new Set(entries.map(item => item.id));
    content = entries.filter(item => item.type !== 'chapter' || ids.has(item.parent)).map(projectCredits).map(readingEntry);
    records = new Map(content.map(item => [item.id, item]));
  })
  .catch(() => { loadError = true; })
  .finally(() => {
    loaded = true;
    if (page !== 'practice' || !document.querySelector('#rhythm')?.contains(document.activeElement)) {
      renderRoute({ focus: document.activeElement.id === 'chapter-title' });
    }
    updateSearch();
  });

const editorLink = document.querySelector('#editor-link');
if (editorLink && !root.hasAttribute('data-preview') && !root.hasAttribute('data-static') && ['localhost', '127.0.0.1'].includes(location.hostname)) editorLink.hidden = false;
