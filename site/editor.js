import { ids, brand, prefix } from './profile.js';
document.title = brand('name',true) + ' · 内容工作室';
document.querySelector('[data-page="mispace"]').textContent = brand('workspaceName',true);
document.querySelector('#room-nav').setAttribute('aria-label',brand('workspaceName',true)+' 栏目');
for (const el of document.querySelectorAll('[data-brand]')) el.textContent = brand(el.dataset.brand,true);
import { mountFields, explain, describeSettings, chapterGuide, coverHints, explainPair, explainAction } from './editor.fields.js';
import { order, typeGroups as typeModules, sectionsFor, recentProject, impactFor,
  noteExcerpts, manuscriptFiles, inLifeReading, inProjectFolder, primarySection,
  coverLimits, coverDefaults, coverText } from './page-map.js';
import { chapterLabels, currentItem, projectSection, sectionVersion } from './editor.sections.mjs';
import { mountBookImport } from './book-import.js';

const form = document.querySelector('#edit-form');
const status = document.querySelector('#editor-status');
const draftStatus = document.querySelector('#draft-status');
const moduleFilter = document.querySelector('#module-filter');
const sectionFilter = document.querySelector('#section-filter');
const typeFilter = document.querySelector('#type-filter');
const contentSearch = document.querySelector('#content-search');
const contentList = document.querySelector('#content-list');
const linkList = document.querySelector('#link-list');
const addLink = document.querySelector('#add-link');
const linkTemplate = document.querySelector('#link-template');
const maxLinks = 8;
const historyDialog = document.querySelector('#history-dialog');
const settingsButton = document.querySelector('#settings-button');
const settingsDialog = document.querySelector('#settings-dialog');
const settingsForm = document.querySelector('#settings-form');
const settingsStatus = document.querySelector('#settings-status');
const chapterPicker = document.querySelector('#settings-chapter');
const arrangeFields = mountFields(form);
describeSettings(settingsForm);

// Unfold the section before native validation tries to focus a hidden field.
for (const editor of [form, settingsForm, document.querySelector('#cover-form')]) {
  editor.addEventListener('invalid', event => {
    const input = event.target;
    if (input.closest('#contact-fields')?.hidden || (input === settingsForm.elements.sea && input.closest('label').hidden)) {
      chapterPicker.value = 'connect';
      showChapter();
    }
    const panel = input.closest('details');
    if (panel) panel.open = true;
  }, true);
}
const proposalsDialog = document.querySelector('#proposals-dialog');
const proposalMessage = document.querySelector('#proposal-message');
const proposalFilter = document.querySelector('#proposal-filter');
const proposalReview = document.querySelector('#proposal-review');
const remixVersion = document.querySelector('#remix-version');
const restoreRemix = document.querySelector('#restore-remix');

const labels = {
  venture: '项目', research: '研究项目', book: '书稿', chapter: '章节',
  article: '文章', reading: '阅读', world: '生活与练习', update: '更新记录',
};
const defaultTypes = {
  create: 'venture', research: 'research', practice: 'world', bookshelf: 'reading',
  life: 'world', archive: 'update',
};
const proposalLabels = { pending: '待审', held: '暂存', accepted: '已收录', declined: '未收录' };
const trackNames = ['低鼓', '沙响', '音色'];
const fields = [
  'type', 'category', 'projectKind', 'date', 'title', 'titleEn', 'summary', 'summaryEn', 'body', 'bodyEn',
  'stage', 'stageEn', 'source', 'demo', 'cover', 'attachment', 'parent', 'order',
  'author', 'authorEn', 'readingStatus',
];
const readingLabels = { reading: '正在读', finished: '已读', rereading: '重读中' };
const projectLabels = {
  software: '软件', hardware: '硬件', interactiveBook: '互动电子书', venture: '创业',
  podcast: '播客', paper: '研究作品',
};
const sectionOptions = {
  about: { profile: '个人介绍与其他内容', recent: '近期项目' },
  archive: { dated: '自动收录', standalone: '独立更新' },
  now: { projects: '项目文件夹 · 原文', manuscript: '书稿 · 原文' },
  life: { lifeReading: '读书 · 书架原文' },
  create: { ...projectLabels, betweenLines: brand('columnName',true) },
  write: { betweenLines: brand('columnName',true), other: '其他写作', excerpts: '研究手记 · 原文', manuscript: '书稿 · 原文' },
  research: { ongoing: '正在进行', paper: '成果' },
  bookshelf: { reading: '正在读', finished: '已读' },
};
const sourceFilters = {
  projects: inProjectFolder, manuscript: item => Object.hasOwn(manuscriptFiles, item.id),
  excerpts: item => Object.hasOwn(noteExcerpts, item.id), lifeReading: inLifeReading,
};
const draftKey = id => `${prefix}-editor-${id}`;
// Hosted drafts stay inside this editor page, away from other same-origin pages.
const localEditor = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const pageDrafts = new Map();

let data;
let token;
let selected;
let changed = false;
let saving = false;
let settingsChanged = false;
let chapterDraft;
let draftTimer;
let remixes;
let selectedProposal;
let reviewing = false;

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function today() {
  const date = new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function message(text, error = false, target = status) {
  target.textContent = text;
  target.classList.toggle('error', error);
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    mode: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-Editor-Token': token || '', ...options.headers },
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || '操作未完成。');
  return result;
}

function sectionLabel(key) {
  if (key === 'betweenLines') return data.settings?.chapters?.betweenLines?.[1]?.trim() || brand('columnName',true);
  return sectionOptions[moduleFilter.value]?.[key] || projectLabels[key];
}

function updateSections() {
  const options = Object.keys(sectionOptions[moduleFilter.value] || {});
  document.querySelector('#section-filter-label').hidden = !options.length;
  const first = {now:'此刻', life:'生活文章', write:'全部写作'}[moduleFilter.value] || '全部分类';
  sectionFilter.replaceChildren(new Option(first, ''), ...options.map(key => new Option(sectionLabel(key), key)));
}

// Use the public filters, including the two places a reread or a venture can appear.
function matchesSection(item) {
  const key = sectionFilter.value;
  if (!key) return true;
  if (moduleFilter.value === 'about') return recentProject(item) === (key === 'recent');
  if (moduleFilter.value === 'archive') return sectionsFor(item).includes('archive') === (key === 'standalone');
  if (moduleFilter.value === 'bookshelf') return item.type === 'reading' &&
    (item.readingStatus === key || item.readingStatus === 'rereading');
  if (moduleFilter.value === 'research') return (item.projectKind === 'paper') === (key === 'paper');
  if (key === 'other') return !item.writingSeries && item.id !== ids.notes;
  if (key === 'betweenLines') return item.writingSeries === 'between-the-lines';
  if (key === 'interactiveBook') return item.type === 'book' && item.interactiveBook;
  return item.projectKind === key || (key === 'venture' && item.alsoVenture);
}

function itemLabel(item) {
  if (item.writingSeries === 'between-the-lines') {
    return [sectionLabel('betweenLines'), readingLabels[item.readingStatus]].filter(Boolean).join(' · ');
  }
  if (item.interactiveBook) return projectLabels.interactiveBook;
  if (item.projectKind) return [sectionLabel(item.projectKind), item.alsoVenture && projectLabels.venture].filter(Boolean).join(' · ');
  return readingLabels[item.readingStatus] || labels[item.type];
}

// Include tools even when the shortcut has a separate, fixed label.
function itemModules(item) {
  const modules = new Set(sectionsFor(item));
  if (item.id === ids.manuscript || item.id === ids.notes) modules.add('write');
  if (item.id === ids.instrument || item.id === ids.soundTool) modules.add('music');
  return [...modules];
}

function filteredItems() {
  const books = new Map(data.items.filter(item => item.type === 'book').map(item => [item.id, item]));
  const query = contentSearch.value.trim().toLowerCase();
  const rows = data.items
    .filter(item => typeFilter.value === 'all' || typeFilter.value === item.type)
    .filter(item => !query || [item.title, item.titleEn, item.author, item.authorEn, item.summary, item.summaryEn, item.body, item.bodyEn]
      .some(value => value && value.toLowerCase().includes(query)))
    .map(item => {
      const owner = item.type === 'chapter' ? books.get(item.parent) || item : item;
      return { item, owner, modules: itemModules(owner) };
    })
    .filter(({ item, owner, modules }) => {
      const key = moduleFilter.value;
      if (Object.hasOwn(sourceFilters, sectionFilter.value)) return sourceFilters[sectionFilter.value](item);
      if (key === 'archive') return Boolean(item.date) && matchesSection(item);
      if (key === 'about') return (modules.includes('about') || [ids.story,ids.belief].includes(item.id) || recentProject(item)) && matchesSection(item);
      return (key === 'all' || modules.includes(key)) && matchesSection(owner);
    });
  if (moduleFilter.value === 'about') rows.sort((a,b) => {
    const rank = row => row.item.id === ids.story ? 0 : recentProject(row.item) ? 2 : 1;
    return rank(a) - rank(b);
  });
  if (moduleFilter.value === 'archive') rows.sort((a,b) => b.item.date.localeCompare(a.item.date));
  return rows;
}

function renderList(rows = filteredItems()) {
  document.querySelector('#new-item').hidden = ['excerpts','manuscript'].includes(sectionFilter.value);
  document.querySelector('#filter-summary').textContent = rows.length
    ? `共 ${rows.length} 条` : data.items.length ? '没有符合条件的内容。' : '暂无内容，可新建第一条。';
  const outside = selected && !rows.some(({ item }) => item.id === selected.id)
    && (changed || data.items.some(item => item.id === selected.id));
  document.querySelector('#selection-hint').textContent = outside
    ? (changed ? '已保留当前编辑，切换条目前可先保存草稿。' : '当前条目不在筛选结果中。') : '';
  contentList.innerHTML = rows.map(({ item, modules }) =>
    `<button class="content-item ${item.id === selected?.id ? 'active' : ''}" type="button" data-id="${escapeHTML(item.id)}" aria-current="${item.id === selected?.id}">
      ${moduleFilter.value === 'archive' ? '<small>' + escapeHTML(item.date) + '</small>' : ''}
      ${item.id === ids.story ? '我的故事 · ' : ''}${escapeHTML(item.title)}
      ${item.author || item.authorEn ? `<small>${escapeHTML(item.author || item.authorEn)}</small>` : ''}
      <small>${modules.map(key => chapterLabels[key]).join(' / ')} · ${escapeHTML(itemLabel(item))} · ${pageDrafts.has(item.id) ? '未保存' : item.status === 'published' ? '已发布' : '草稿'}</small>
    </button>`).join('');
}

function changeFilter(event) {
  if (event?.target === sectionFilter) document.querySelector('#advanced-fields').open = false;
  contentList.scrollTop = 0;
  const rows = filteredItems();
  if (changed || rows.some(({ item }) => item.id === selected?.id)) {
    if (selected) refreshFields(readForm());
    return renderList(rows);
  }
  if (rows.length) return openItem(rows[0].item);
  selected = null;
  form.hidden = true;
  message('');
  renderList(rows);
}

function appendLink(link = {}) {
  const row = linkTemplate.content.firstElementChild.cloneNode(true);
  for (const input of row.querySelectorAll('input')) input.value = link[input.name] ?? '';
  explainAction(row);
  linkList.append(row);
  return row;
}

function syncLinks() {
  Array.from(linkList.children).forEach((row, index) => {
    row.querySelector('legend').textContent = `链接 ${index + 1}`;
    row.querySelector('[data-remove-link]').setAttribute('aria-label', `移除链接 ${index + 1}`);
  });
  addLink.disabled = saving || linkList.childElementCount >= maxLinks;
}

addLink.addEventListener('click', () => {
  if (saving || linkList.childElementCount >= maxLinks) return;
  const row = appendLink();
  syncLinks();
  markChanged();
  row.querySelector('input').focus();
});
linkList.addEventListener('click', event => {
  const button = event.target.closest('[data-remove-link]');
  if (saving || !button) return;
  const row = button.closest('.action-link');
  const next = row.nextElementSibling;
  row.remove();
  syncLinks();
  markChanged();
  (next?.querySelector('input') || addLink).focus();
});
linkList.addEventListener('input', ({ target }) => target.setCustomValidity(''));

function validateLinks() {
  for (const input of linkList.querySelectorAll('input[type="url"]')) {
    const value = input.value.trim();
    if (!value) continue;
    const url = URL.canParse(value) ? new URL(value) : null;
    if (!url || url.protocol !== 'https:' || url.username || url.password) {
      input.setCustomValidity('请输入不含账号密码的 HTTPS 网址。');
    }
  }
}

function readForm() {
  const item = { ...selected };
  for (const field of fields) item[field] = form.elements[field].value;
  if (item.type === 'reading') {
    item.title = item.title.trim();
    item.titleEn = item.titleEn.trim();
    if (!item.titleEn) delete item.titleEn;
  }
  for (const key of ['author', 'authorEn', 'readingStatus']) {
    if (item.type === 'reading' && item[key].trim()) item[key] = item[key].trim();
    else delete item[key];
  }
  if (form.elements.writingSeries.checked) item.writingSeries = form.elements.writingSeries.value;
  else delete item.writingSeries;
  if (item.type === 'book' && form.elements.interactiveBook.checked) item.interactiveBook = true;
  else delete item.interactiveBook;
  if (!item.projectKind || item.type === 'book' || item.type === 'chapter') delete item.projectKind;
  if (['software', 'hardware'].includes(item.projectKind) && (form.elements.alsoVenture.checked || selected.alsoVenture !== undefined)) {
    item.alsoVenture = form.elements.alsoVenture.checked;
  } else delete item.alsoVenture;
  if (!item.demo) delete item.demo;
  if (!item.date) delete item.date;
  const links = Array.from(linkList.children, row => Object.fromEntries(
    Array.from(row.querySelectorAll('input'), input => [input.name, input.value.trim()]),
  ));
  if (links.length) item.links = links;
  else delete item.links;
  item.order = Number(item.order) || 0;
  item.related = Array.from(form.elements.related.selectedOptions, option => option.value);
  return item;
}

function refreshFields(item) {
  arrangeFields(item, {
    module: moduleFilter.value, filter: sectionFilter.value,
    unassigned: !selected.category && !data.items.some(entry => entry.id === selected.id),
    column: sectionLabel('betweenLines'),
  });
}

function renderImpact() {
  const item = readForm();
  document.querySelector('#impact-title').textContent = '发布影响范围 · ' + (selected.title || '新内容');
  refreshFields(item);
  const chosen = Array.from(form.elements.related.selectedOptions, option => option.text);
  document.querySelector('#selected-relations').textContent = chosen.length ?
    '本条主动关联 ' + chosen.length + ' 条 · ' + chosen.join('、') : '本条未主动关联其他内容。';
  const impact = entry => impactFor(entry, data.items, chapterLabels, sectionLabel('betweenLines'));
  const {direct, references, links, related, notes} = impact(item);
  const box = document.querySelector('#impact-details');
  box.replaceChildren();
  const row = (label, values) => {
    if (!values.length) return;
    const line = document.createElement('div'), title = document.createElement('strong');
    title.textContent = label;
    line.append(title, document.createTextNode(values.join(' / ')));
    box.append(line);
  };
  row('主栏目', direct);
  row('同步展示', references);
  row('独立入口', links);
  if (selected.status === 'published') {
    const before = impact(selected);
    const after = new Set([...direct, ...references]);
    row('原位置将移除', [...before.direct, ...before.references].filter(place => !after.has(place)));
  }
  row('提示', notes);
  const detail = document.createElement('details'), summary = document.createElement('summary');
  summary.textContent = '关联内容 ' + related.length + ' 条 · 其他展示位置';
  detail.append(summary);
  const link = document.createElement('p');
  link.textContent = related.length ? '关系图与详情中的双向关联会跟随标题更新，其他文章正文保持独立。' +
    related.map(record => '《' + record.title + '》').join('、') : '当前没有公开的双向关联。';
  detail.append(link, '公开记录也用于搜索、主题索引和阅读包。修改原文不会替换其他条目里手写的文字。');
  box.append(detail);
  const state = document.createElement('small');
  state.textContent = selected.status === 'published'
    ? '已发布 · 保存为草稿会从前台撤下这条内容。'
    : '草稿 · 访客暂时看不到，发布后按上方范围展示。';
  box.append(state);
}

// Export the last committed public edition, never the open form or private drafts.
document.querySelector('#export-list').addEventListener('click', () => {
  const records = new Map(data.items.filter(row => row.status === 'published').map(row => [row.id, row]));
  const items = [...records.values()].filter(row => row.type !== 'chapter' || records.get(row.parent)?.type === 'book');
  const section = row => primarySection(row, records);
  items.sort((a,b) => order.indexOf(section(a)) - order.indexOf(section(b)));
  const table = [['主栏目','标题','内容类型','栏目与标签','同步展示位置','独立入口','更新收录日期',
    '关联条数','关联内容（含反向引用）','编辑提示','内容 ID','前台详情链接']];
  const base = document.querySelector('.editor-header a[target="_blank"]').href;
  for (const item of items) {
    const {direct, references, links, related, notes} = impactFor(item, items, chapterLabels, sectionLabel('betweenLines'));
    const key = section(item), label = chapterLabels[key];
    const number = String(order.indexOf(key)+1).padStart(2,'0');
    const url = new URL('?lang=zh#entry/' + encodeURIComponent(item.id), base);
    table.push([number + ' ' + label, item.title, labels[item.type], direct.join('；') || label,
      references.join('；'), links.join('；'), item.date || '', related.length, related.map(row => row.title).join('；'),
      notes.join(' '), item.id, url.href]);
  }
  const quote = value => '"' + String(value).replace(/^\s*[=@+\-]/,s => "'" + s).replaceAll('"','""') + '"';
  const csv = '\uFEFF' + table.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n';
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8'}));
  link.download = brand('name')+'-content.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
});

function saveBrowserDraft() {
  clearTimeout(draftTimer);
  if (!selected || !changed) return true;
  const draft = {
    ...readForm(),
    editorSectionVersion: sectionVersion,
    editorNote: form.elements.revisionNote.value,
    editorNoteEn: form.elements.revisionNoteEn.value,
  };
  if (!localEditor) {
    pageDrafts.set(selected.id, draft);
    draftStatus.textContent = '仅暂存在本页，关闭前请保存。';
    return true;
  }
  try {
    localStorage.setItem(draftKey(selected.id), JSON.stringify(draft));
    localStorage.setItem(prefix+'-editor-last-draft', selected.id);
    draftStatus.textContent = '已自动保存在此浏览器';
    return true;
  } catch {
    draftStatus.textContent = '无法在浏览器暂存，可使用「保存草稿」。';
    return false;
  }
}

function clearBrowserDraft(id) {
  if (!localEditor) return pageDrafts.delete(id);
  try {
    localStorage.removeItem(draftKey(id));
    if (localStorage.getItem(prefix+'-editor-last-draft') === id) {
      localStorage.removeItem(prefix+'-editor-last-draft');
    }
  } catch {
    // Browser storage is optional. A database write may already have succeeded.
  }
}

function syncType(control) {
  const { type, interactiveBook, projectKind, category, readingStatus, writingSeries } = form.elements;
  if (control === category && category.value === 'bookshelf') type.value = 'reading';
  // Keep legacy reading notes assigned to a different module in place.
  const reading = type.value === 'reading' && (control === type ||
    (!projectKind.value && (!category.value || category.value === 'bookshelf')));
  if (reading) {
    category.value = 'bookshelf';
    if (!readingStatus.value && (control === type || control === category)) readingStatus.value = 'reading';
    if (control === readingStatus) {
      // Preserve the genre in pre-status records such as “Read · Essays”.
      form.elements.stage.value = form.elements.stage.value.replace(/^(?:读过|已读|正在读|重读中)(?:\s*·\s*|$)/, '');
      form.elements.stageEn.value = form.elements.stageEn.value.replace(/^(?:Read|Finished|Reading|Currently reading|Rereading)(?:\s*·\s*|$)/i, '');
    }
  } else if (control === type && category.value === 'bookshelf') category.value = '';
  readingStatus.required = reading;
  form.elements.parent.required = type.value === 'chapter';
  document.querySelector('#edition-help').hidden = !reading;
  document.querySelector('#reading-fields').hidden = !reading;
  document.querySelector('#reading-note-help').hidden = !reading;
  document.querySelector('#title-label').textContent = reading ? '书名' : '中文标题';
  document.querySelector('#title-en-label').textContent = reading ? '英文版书名（可选）' : '英文标题';
  const canChooseProject = !reading && type.value !== 'book' && type.value !== 'chapter';
  document.querySelector('#chapter-fields').hidden = type.value !== 'chapter';
  document.querySelector('#interactive-book-field').hidden = type.value !== 'book';
  document.querySelector('#project-kind-field').hidden = !canChooseProject;
  if (!canChooseProject) projectKind.value = '';
  if (type.value !== 'book') interactiveBook.checked = false;
  // Only a deliberate change of type should move a research entry out of a custom module.
  if (control === type && type.value === 'research') {
    category.value = 'research';
    if (projectKind.value !== 'paper') projectKind.value = '';
  }
  if (control === category && projectKind.value === 'paper' && (category.value || typeModules[type.value]) !== 'research') {
    projectKind.value = '';
  }
  const section = projectSection({
    type: type.value, interactiveBook: interactiveBook.checked, projectKind: projectKind.value, category: category.value,
  });
  if (section) category.value = section;
  category.disabled = saving || reading || Boolean(section && section !== 'research');
  const canJoinVenture = ['software', 'hardware'].includes(projectKind.value);
  document.querySelector('#also-venture-field').hidden = !canJoinVenture;
  if (!canJoinVenture) form.elements.alsoVenture.checked = false;
  const canJoinSeries = reading || (type.value === 'article' && (!category.value || category.value === 'write') && !projectKind.value);
  document.querySelector('#writing-series-field').hidden = !canJoinSeries;
  if (!canJoinSeries) writingSeries.checked = false;
  document.querySelector('#now-help').hidden = category.value !== 'now';
  document.querySelector('#life-help').hidden = (category.value || typeModules[type.value]) !== 'life';

  const dedicated = (category.value || typeModules[type.value]) === 'archive';
  form.elements.date.required = dedicated;
  document.querySelector('#date-label').textContent = dedicated ? '更新日期' : '发布日期（可选，填入后列入更新）';
  if (control?.name === 'source' || control?.name === 'demo') refreshFields(readForm());
  if (selected && !form.hidden && (!control || ['category','type','parent','date','projectKind','readingStatus',
    'writingSeries','interactiveBook','alsoVenture','related'].includes(control.name))) renderImpact();

  const research = (category.value || typeModules[type.value]) === 'research';
  const mode = research ? 'research' : 'project';
  if (!canChooseProject || projectKind.dataset.mode === mode) return;
  projectKind.dataset.mode = mode;
  document.querySelector('#project-kind-label').textContent = research ? '研究进度' : '项目类型（可选）';
  document.querySelector('#project-default').textContent = research ? '正在进行' : '不指定，保留所选栏目';
  document.querySelector('#project-paper').textContent = research ? '成果' : '研究作品';
  document.querySelector('#project-kind-help').textContent = research
    ? '论文及其他成果也会显示在「创造」的「研究作品」中。'
    : '选择后会改变栏目归属并进入「创造」。播客同时列入「声音实验室」，研究作品同时列入「研究」。普通介绍请留空。';
  for (const option of projectKind.options) {
    if (!option.value || option.value === 'paper') continue;
    option.hidden = research;
    option.disabled = research;
  }
}

function syncCover() {
  const image = document.querySelector('#cover-preview');
  const value = form.elements.cover.value;
  if (value.startsWith('assets/uploads/')) {
    image.src = `/api/editor/uploads/${encodeURIComponent(value.slice('assets/uploads/'.length))}`;
  } else if (/^https?:\/\//i.test(value)) {
    image.src = value;
  } else {
    image.removeAttribute('src');
  }
  image.hidden = !image.hasAttribute('src');
}

function openItem(item) {
  // An unsaved new item has no list entry to reopen after switching.
  if (changed && (!saveBrowserDraft() || !data.items.some(entry => entry.id === selected.id))) {
    if (!confirm('切换后将放弃当前修改。若要保留，请取消并先保存草稿。确定切换？')) return;
    clearBrowserDraft(selected.id);
  }
  selected = { ...item };
  delete selected.editorSectionVersion;
  delete selected.editorNote;
  delete selected.editorNoteEn;
  delete selected.editorPublishLog;
  let browserDraft = pageDrafts.get(item.id);
  if (localEditor) {
    try { browserDraft = JSON.parse(localStorage.getItem(draftKey(item.id))); } catch {}
  }
  const values = browserDraft ? currentItem(browserDraft, browserDraft.editorSectionVersion) : item;
  document.querySelector('#parent-book').innerHTML = '<option value="">选择一本书</option>'
    + data.items.filter(entry => entry.type === 'book' && entry.id !== item.id)
      .map(entry => `<option value="${escapeHTML(entry.id)}">${escapeHTML(entry.title)}</option>`).join('');
  const relationshipIds = new Set(values.related || []);
  form.elements.related.innerHTML = data.items.filter(entry => entry.id !== item.id)
    .map(entry => `<option value="${escapeHTML(entry.id)}" ${relationshipIds.has(entry.id) ? 'selected' : ''}>${escapeHTML([entry.title, entry.author || entry.authorEn].filter(Boolean).join(' · '))}</option>`)
    .join('');
  fields.forEach(field => { form.elements[field].value = values[field] ?? (field === 'order' ? 0 : ''); });
  linkList.replaceChildren();
  if (Array.isArray(values.links)) values.links.forEach(appendLink);
  syncLinks();
  form.elements.interactiveBook.checked = values.interactiveBook === true;
  form.elements.alsoVenture.checked = (values.alsoVenture ?? item.alsoVenture) === true;
  form.elements.writingSeries.checked = values.writingSeries === 'between-the-lines';
  form.elements.revisionNote.value = browserDraft?.editorNote || '';
  form.elements.revisionNoteEn.value = browserDraft?.editorNoteEn || '';
  document.querySelector('#advanced-fields').open = false;
  form.hidden = false;
  changed = Boolean(browserDraft);
  draftStatus.textContent = browserDraft ? '已恢复未保存的编辑' : '';
  message('');
  syncType();
  syncCover();
  renderList();
  return true;
}

function setSaving(value) {
  saving = value;
  document.querySelectorAll(':is(.editor-shell, #settings-form, #cover-form) :is(button, input, textarea, select), #history-list button')
    .forEach(control => { control.disabled = value; });
  if (!value) {
    syncType();
    syncLinks();
  }
}

function writeItems(items, settings = data.settings) {
  return request('/api/content', {
    method: 'PUT',
    body: JSON.stringify({ revision: data.revision, sectionVersion, items, settings }),
  });
}

const contacts = ['email', 'linkedin', 'xhs', 'instagram', 'x', 'sea'];
const chapterFields = ['chapterTitleEn', 'chapterTitle', 'chapterIntroEn', 'chapterIntro'];
const embeddedFields = {
  explore: ['exploreTitleEn', 'exploreTitle', 'exploreIntroEn', 'exploreIntro'],
  betweenLines: ['betweenLinesTitleEn', 'betweenLinesTitle', 'betweenLinesIntroEn', 'betweenLinesIntro'],
};
// Keep the nine workspace chapters together, in the same order as the public index.
for (const select of [moduleFilter, form.elements.category, chapterPicker]) {
  const room = document.createElement('optgroup');
  room.label = brand('workspaceName',true);
  Object.entries(chapterLabels).forEach(([key, label], index) => {
    // Contact links live in site settings. The entry schema has no "connect" category.
    if (key === 'connect' && select === form.elements.category) return;
    const title = select === chapterPicker ? `${String(index + 1).padStart(2, '0')} · ${label}` : label;
    if (key === 'now') select.append(room);
    const group = ['about', 'archive', 'connect'].includes(key) ? select : room;
    group.append(new Option(title, key));
  });
}

function showChapter() {
  const key = chapterPicker.value;
  chapterGuide(settingsForm,key);
  document.querySelector('#now-usage').hidden = key !== 'now';
  document.querySelector('#explore-settings').hidden = key !== 'now';
  document.querySelector('#between-lines-settings').hidden = key !== 'write' && key !== 'create';
  chapterFields.forEach((name, index) => {
    settingsForm.elements[name].value = chapterDraft[key][index];
  });
}

function openSettings(key) {
  const settings = data.settings || {};
  for (const name of contacts) {
    const input = settingsForm.elements[name];
    input.value = settings[name] || '';
    input.setCustomValidity('');
  }
  // Keep unpublished changes separate from the edition used by ordinary item saves.
  chapterDraft = Object.fromEntries([...Object.keys(chapterLabels), ...Object.keys(embeddedFields)].map(key => [
    key, chapterFields.map((_, index) => settings.chapters?.[key]?.[index] || ''),
  ]));
  for (const [key, names] of Object.entries(embeddedFields)) {
    names.forEach((name, index) => {
      settingsForm.elements[name].value = chapterDraft[key][index];
    });
  }
  chapterPicker.value = key === 'all' ? 'about' : key;
  showChapter();
  settingsChanged = false;
  message('', false, settingsStatus);
  settingsDialog.showModal();
  settingsDialog.scrollTop = 0;
}
settingsButton.addEventListener('click', () => openSettings(moduleFilter.value));
chapterPicker.addEventListener('change', () => {
  showChapter();
  settingsDialog.scrollTop = 0;
});
settingsForm.addEventListener('input', ({target}) => {
  if (target === chapterPicker) return;
  const index = chapterFields.indexOf(target.name);
  if (index >= 0) chapterDraft[chapterPicker.value][index] = target.value;
  for (const [key, names] of Object.entries(embeddedFields)) {
    const embeddedIndex = names.indexOf(target.name);
    if (embeddedIndex >= 0) chapterDraft[key][embeddedIndex] = target.value;
  }
  if (target.type === 'url') target.setCustomValidity('');
  settingsChanged = true;
  message('有未发布的修改', false, settingsStatus);
});
function cancelSettings(event) {
  event.preventDefault();
  if (saving || (settingsChanged && !confirm('放弃未发布的站点信息修改？'))) return;
  settingsDialog.close();
}
settingsDialog.addEventListener('cancel', cancelSettings);
settingsForm.querySelectorAll('[data-cancel-settings]').forEach(button => button.addEventListener('click', cancelSettings));
settingsForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (saving) return;
  const settings = { ...data.settings, chapters: chapterDraft };
  for (const name of contacts) {
    const input = settingsForm.elements[name];
    const value = input.value.trim();
    if (input.type === 'url' && value) {
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.username || url.password) {
        input.setCustomValidity('请输入不含账号密码的 HTTPS 网址。');
        input.reportValidity();
        return;
      }
    }
    settings[name] = value;
  }
  setSaving(true);
  message('正在发布…', false, settingsStatus);
  try {
    data = await writeItems(data.items, settings);
  } catch (error) {
    message(error.message, true, settingsStatus);
    return;
  } finally {
    setSaving(false);
  }
  settingsDialog.close();
  for (const option of sectionFilter.options) {
    if (option.value === 'betweenLines') option.text = sectionLabel(option.value);
  }
  renderList();
  if (selected) renderImpact();
  message('站点信息已发布。刷新主页可查看更新。');
});

async function save(publish) {
  if (saving) return;
  validateLinks();
  if (!form.reportValidity()) return;
  const item = { ...readForm(), status: publish ? 'published' : 'draft' };
  if (item.type === 'reading' && item.authorEn && !item.titleEn) {
    if (item.author) return message('请核对英文版书名。只录入一个版本时，请只填写「书名」和「作者」。', true);
    item.author = item.authorEn;
    delete item.authorEn;
  }
  if (item.type === 'chapter' && !item.parent) return message('请选择章节所属的书。', true);
  const note = form.elements.revisionNote.value.trim();
  const noteEn = form.elements.revisionNoteEn.value.trim();
  if (note || noteEn) {
    item.history = [...(item.history || []), { date: today(), note, noteEn }];
  }
  saveBrowserDraft();
  setSaving(true);
  const nextItems = [...data.items];
  const existingIndex = nextItems.findIndex(entry => entry.id === item.id);
  nextItems.splice(existingIndex < 0 ? nextItems.length : existingIndex, existingIndex < 0 ? 0 : 1, item);
  try {
    data = await writeItems(nextItems);
    selected = data.items.find(entry => entry.id === item.id);
    changed = false;
    clearTimeout(draftTimer);
    clearBrowserDraft(item.id);
    form.elements.revisionNote.value = '';
    form.elements.revisionNoteEn.value = '';
    draftStatus.textContent = '已保存';
    renderList();
    message(publish ? '已发布。刷新主页可查看更新。' : '草稿已保存。');
  } catch (error) {
    message(error.message, true);
  } finally {
    setSaving(false);
  }
}

function markChanged(event) {
  changed = true;
  draftStatus.textContent = '正在编辑…';
  clearTimeout(draftTimer);
  draftTimer = setTimeout(saveBrowserDraft, 700);
  syncType(event?.target);
}
form.addEventListener('input', markChanged);
form.elements.cover.addEventListener('change', syncCover);
form.addEventListener('submit', event => { event.preventDefault(); save(true); });
document.querySelector('#save-draft').addEventListener('click', () => save(false));
function showShelf() {
  selectModule('bookshelf');
  if (selected) refreshFields(readForm());
  contentSearch.value = '';
  contentList.scrollTop = 0;
  renderList();
}

function newItem(type, category, preset = {}) {
  const item = { id: crypto.randomUUID(), type, category, title: '', status: 'draft', ...preset };
  if (type === 'reading') {
    item.category = 'bookshelf';
    item.readingStatus ||= 'reading';
  } else item.date = today();
  if (!openItem(item)) return;
  if (type === 'reading' && !preset.readingStatus) showShelf();
  (form.elements.title.closest('details') ? form.elements.body : form.elements.title).focus();
}

document.querySelector('#add-book').addEventListener('click', () => newItem('reading', 'bookshelf'));
document.querySelector('#new-item').addEventListener('click', () => {
  const category = moduleFilter.value === 'all' ? '' : moduleFilter.value;
  const key = sectionFilter.value;
  if (key === 'lifeReading') return newItem('reading', 'bookshelf');
  if (key === 'recent' || key === 'projects') return newItem('venture', 'create');
  if (key === 'betweenLines') return newItem('article', 'write', { writingSeries: 'between-the-lines' });
  if (key === 'interactiveBook') return newItem('book', 'write', { interactiveBook: true });
  if (key === 'paper') return newItem('research', 'research', { projectKind: 'paper' });
  if (category === 'create' && key) return newItem('venture', key === 'podcast' ? 'music' : 'create', { projectKind: key });
  if (category === 'bookshelf' && key) return newItem('reading', 'bookshelf', { readingStatus: key });
  const type = typeFilter.value === 'all' ? defaultTypes[category] || 'article' : typeFilter.value;
  newItem(category === 'bookshelf' ? 'reading' : type, category);
});

async function saveBookDrafts(items) {
  if (!items.length || saving) return false;
  if (changed) throw Error('请先保存当前编辑，再导入书单。');
  setSaving(true);
  try {
    data = await writeItems([...data.items, ...items]);
    openItem(data.items.find(item => item.id === items[0].id));
    showShelf();
    message(`已导入 ${items.length} 本书，均为草稿。核对后可逐本发布。`);
    return true;
  } finally {
    setSaving(false);
  }
}
const pageNav = document.querySelector('#page-nav');
const roomNav = document.querySelector('#room-nav');
const roomKeys = order.slice(1, -2);
for (const [index, key] of roomKeys.entries()) {
  const button = document.createElement('button');
  button.disabled = true;
  button.type = 'button';
  button.dataset.page = key;
  button.textContent = String(index + 2).padStart(2, '0') + ' ' + chapterLabels[key];
  roomNav.append(button);
}
const pageTips = {
  all: document.querySelector('#page-help').textContent,
  about: '「我的故事」使用个人介绍的正文。「近期项目」引用创造中的标题与摘要，' + brand('columnName',true) + '除外。可按分类筛选。',
  now: '这里编辑「此刻」的标题、摘要和正文。在分类中选择项目文件夹或书稿，可修改引用的原文。关系图标题和简介在「站点信息」修改。',
  create: '项目分类会影响「创造」的筛选和其他栏目中的展示。自定义操作按钮在正文下方，外部链接和体验地址可在高级设置中查看。',
  research: '研究进度决定作品出现在「正在进行」或「成果」。成果也会出现在「创造 → 研究作品」。',
  practice: '此处编辑 ' + brand('practiceName',true) + ' 的内容卡片与书稿入口。节奏及默认版本在「审核访客提案」管理。',
  music: '播客卡片同时收录到「创造」。工具名称固定，' + brand('soundTool',true) + ' 的体验网址控制快捷入口。' + brand('instrument',true) + ' 的演奏入口由站点提供。',
  write: brand('columnName',true) + '与创造共用。在「分类」中选择研究手记或书稿，可逐条修改内页引用的原文。',
  life: '读书卡片引用书架。旅行、音乐、瑜伽、网球、滑雪、高尔夫和徒步卡片在 site-config.js 的 life 中维护。此处管理生活文章。',
  archive: '已发布且有日期的条目按日期自动排列。可改原条目的日期、标题和摘要，也可新建独立更新。修订说明只进详情页。',
};
function showPage(key) {
  const room = roomKeys.includes(key);
  roomNav.hidden = !room;
  pageNav.querySelector('[data-page="mispace"]').setAttribute('aria-expanded', String(room));
  for (const button of pageNav.querySelectorAll('button:not([aria-haspopup])')) {
    button.setAttribute('aria-pressed', String(button.dataset.page === key || (room && button.dataset.page === 'mispace')));
  }
  document.querySelector('.editor-intro h1').textContent = (room ? brand('workspaceName',true) + ' · ' : '') + (chapterLabels[key] || '内容工作室');
  document.querySelector('#page-help').textContent = pageTips[key] || '在左侧筛选条目。栏目标题和简介可在「站点信息」修改。';
}
pageNav.addEventListener('click', event => {
  const key = event.target.closest('button')?.dataset.page;
  if (!key || saving) return;
  if (key === 'home' || key === 'transition') return openCover(key);
  if (key === 'connect') return openSettings(key);
  selectModule(key === 'mispace' ? 'now' : key);
  contentSearch.value = '';
  changeFilter();
});

const coverDialog = document.querySelector('#cover-dialog');
const coverForm = document.querySelector('#cover-form');
const coverStatus = document.querySelector('#cover-status');
const pageFields = {
  home: { masthead:'封面大标题', orbitText:'轨道文字', catLabel:'猫咪标签', openBook:'翻书提示',
    workspaceLink:'3D 入口提示', nowLink:'轻量版入口提示' },
  transition: { buildFelt:'左页标语', feelBuilt:'右页标语' },
};
let coverChanged = false;
function openCover(key) {
  coverForm.dataset.page = key;
  const home = key === 'home';
  document.querySelector('#cover-title').textContent = home ? '首页 · 封面与轨道' : '跳转页 · 翻书标语';
  document.querySelector('#cover-help').textContent = home
    ? '只影响首页。轨道文字可换行分句，或用 ✦ 和 ✧ 分隔。猫咪入口仍指向 ' + brand('workspaceName',true) + ' 或「此刻」。增加新的轨道模块需要调整页面布局。'
    : '从首页点开书本后，进入「关于我」前短暂展示。暂停动画或开启减少动态效果时会跳过。';
  const advanced = document.querySelector('#cover-advanced');
  advanced.hidden = !home;
  advanced.open = false;
  const secondary = advanced.querySelector('.field-stack');
  secondary.replaceChildren();
  const fields = document.querySelector('#cover-fields');
  fields.replaceChildren();
  for (const [name, label] of Object.entries(pageFields[key])) {
    const grid = document.createElement('div');
    grid.className = 'form-grid';
    for (const zh of [true, false]) {
      const field = document.createElement('label');
      const input = document.createElement(name === 'orbitText' ? 'textarea' : 'input');
      input.name = name + (zh ? '' : 'En');
      input.lang = zh ? 'zh-CN' : 'en';
      if (name === 'orbitText') input.rows = 7;
      input.maxLength = coverLimits[name];
      input.placeholder = coverDefaults[name][+zh];
      input.value = coverText(data.settings?.cover, name, zh);
      field.append(label + (zh ? ' · 中文' : ' · 英文'), input);
      grid.append(field);
    }
    explainPair(grid, coverHints[name]);
    (['openBook','workspaceLink','nowLink'].includes(name) ? secondary : fields).append(grid);
  }
  coverChanged = false;
  message('', false, coverStatus);
  coverDialog.showModal();
  coverDialog.scrollTop = 0;
}
function cancelCover(event) {
  event.preventDefault();
  if (saving || (coverChanged && !confirm('放弃此页未发布的修改？'))) return;
  coverDialog.close();
}
coverDialog.addEventListener('cancel', cancelCover);
coverForm.querySelectorAll('[data-cancel-cover]').forEach(button => button.addEventListener('click', cancelCover));
coverForm.addEventListener('input', () => {
  coverChanged = true;
  message('有未发布的修改', false, coverStatus);
});
coverForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (saving) return;
  const cover = { ...data.settings?.cover };
  for (const name of Object.keys(pageFields[coverForm.dataset.page])) {
    const pair = [name + 'En', name].map((field, i) => {
      const value = coverForm.elements[field].value.trim();
      return value === coverDefaults[name][i] ? '' : value;
    });
    if (pair.some(Boolean)) cover[name] = pair;
    else delete cover[name];
  }
  setSaving(true);
  message('正在发布…', false, coverStatus);
  try {
    data = await writeItems(data.items, { ...data.settings, cover });
    coverDialog.close();
    message('文案已发布。刷新主页可查看更新。');
  } catch (error) {
    message(error.message, true, coverStatus);
  } finally {
    setSaving(false);
  }
});

let activeModule = 'all';
function selectModule(key) {
  moduleFilter.value = activeModule = key;
  typeFilter.value = 'all';
  updateSections();
  showPage(key);
  document.querySelector('#advanced-fields').open = false;
}
moduleFilter.addEventListener('change', () => {
  if (moduleFilter.value === 'connect') {
    moduleFilter.value = activeModule;
    return openSettings('connect');
  }
  selectModule(moduleFilter.value);
  changeFilter();
});
sectionFilter.addEventListener('change', changeFilter);
typeFilter.addEventListener('change', changeFilter);
contentSearch.addEventListener('input', changeFilter);
contentList.addEventListener('click', event => {
  const button = event.target.closest('[data-id]');
  if (!button) return;
  if (selected?.id !== button.dataset.id && !openItem(data.items.find(item => item.id === button.dataset.id))) return;
  if (matchMedia('(max-width: 730px)').matches) form.scrollIntoView({block:'start'});
});
document.querySelector('#delete-item').addEventListener('click', async () => {
  if (!selected || saving || !confirm(`删除「${selected.title || '未命名内容'}」？历史版本仍可恢复。`)) return;
  if (data.items.some(item => item.type === 'chapter' && item.parent === selected.id)) {
    return message('请先移动或删除这本书的章节。', true);
  }
  setSaving(true);
  try {
    data = await writeItems(data.items.filter(item => item.id !== selected.id));
    clearBrowserDraft(selected.id);
    selected = null;
    changed = false;
    clearTimeout(draftTimer);
    form.hidden = true;
    renderList();
    message('内容已删除，可在历史版本中恢复。');
  } catch (error) {
    message(error.message, true);
  } finally {
    setSaving(false);
  }
});

for (const field of ['cover', 'attachment']) {
  document.querySelector(`#${field}-upload`).addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) return message('文件超过 15 MB。', true);
    setSaving(true);
    message('正在上传…');
    try {
      const encoded = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const upload = await request('/api/upload', { method: 'POST', body: JSON.stringify({ name: file.name, data: encoded }) });
      form.elements[field].value = upload.url;
      changed = true;
      saveBrowserDraft();
      syncCover();
      message('上传完成。发布后，附件可由访客访问。');
    } catch (error) {
      message(error.message, true);
    } finally {
      event.target.value = '';
      setSaving(false);
    }
  });
}

document.querySelector('#history-button').addEventListener('click', async () => {
  try {
    const versions = await request('/api/history');
    document.querySelector('#history-list').innerHTML = versions.map(name =>
      `<button class="content-item" type="button" data-version="${escapeHTML(name)}">恢复 ${new Date(Number(name.split('-')[0])).toLocaleString('zh-CN')}</button>`)
      .join('') || '<p>保存后会自动生成历史版本。</p>';
    historyDialog.showModal();
  } catch (error) {
    message(error.message, true);
  }
});
document.querySelector('#history-list').addEventListener('click', async event => {
  const button = event.target.closest('[data-version]');
  if (!button || saving || !confirm('恢复此版本的全部内容和已有的站点信息？当前版本会先保存到历史记录。')) return;
  saveBrowserDraft();
  setSaving(true);
  try {
    const old = await request(`/api/history/${button.dataset.version}`);
    data = await writeItems(old.items, old.settings);
    changed = false;
    selected = null;
    form.hidden = true;
    renderList();
    historyDialog.close();
    message(old.settings ? '内容和站点信息已恢复。' : '仅恢复了内容条目，保留了当前站点信息。');
  } catch (error) {
    historyDialog.close();
    message(error.message, true);
  } finally {
    setSaving(false);
  }
});

function versionTitle(id) {
  if (!id) return '原作';
  return remixes.versions.find(version => version.id === id)?.title || '未找到版本';
}

function renderRemixHistory() {
  remixVersion.innerHTML = '<option value="">原作</option>' + remixes.versions.map(version =>
    `<option value="${escapeHTML(version.id)}">${escapeHTML(version.title)}</option>`).join('');
  remixVersion.value = remixes.current || '';
  restoreRemix.disabled = true;
  const time = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' });
  document.querySelector('#remix-history').innerHTML = remixes.changes.length
    ? `<ol>${remixes.changes.slice(0, 12).map(change => `<li>${time.format(new Date(change.date))} · ${escapeHTML(versionTitle(change.from))} → ${escapeHTML(versionTitle(change.to))}</li>`).join('')}</ol>`
    : '<p>当前使用原作。</p>';
}

function renderReview() {
  const proposal = remixes.proposals.find(item => item.id === selectedProposal);
  if (!proposal) {
    proposalReview.innerHTML = '<p>选择一条提案查看详情。</p>';
    return;
  }
  const editable = ['pending', 'held'].includes(proposal.status);
  const time = new Date(proposal.submittedAt).toLocaleString('zh-CN');
  const original = escapeHTML(versionTitle(proposal.baseVersion));
  const trackInputs = proposal.steps.map((track, line) => `<div class="rhythm-track">
    <span>${trackNames[line]}</span>
    ${track.map((active, beat) => `<label>
      <input type="checkbox" aria-describedby="beat-guide" name="step-${line}-${beat}" aria-label="${trackNames[line]}第 ${beat + 1} 拍"
        ${active ? 'checked' : ''} ${editable ? '' : 'disabled'}>
    </label>`).join('')}
  </div>`).join('');
  proposalReview.innerHTML = `<h3>${escapeHTML(proposal.title)}</h3>
    <p>${escapeHTML(time)} · ${proposalLabels[proposal.status]} · 源自「${original}」</p>
    <p class="proposal-reason">${escapeHTML(proposal.reason)}</p>
    <p>访客 ${escapeHTML(proposal.author || '匿名')} · ${proposal.credit ? '同意公开署名' : '保留匿名'}</p>
    <form id="review-form">
      <fieldset>
        <legend>${editable ? '收录前可编辑标题与节奏' : '原始提案节奏'}</legend>
        <div class="form-grid">
          <label>标题<input name="title" required maxlength="80" value="${escapeHTML(proposal.title)}" ${editable ? '' : 'readonly'}></label>
          <label>速度 BPM<input type="number" name="tempo" required min="48" max="144" value="${proposal.tempo}" ${editable ? '' : 'readonly'}></label>
        </div>
        <small id="beat-guide">勾选代表该拍发声。收录后成为 ${brand('practiceName',true)} 公开节奏，可在版本列表中选择。</small>
        <div class="rhythm-editor">${trackInputs}</div>
      </fieldset>
      ${editable ? `<button type="submit" class="primary" value="accept">收录并发布</button>
        <button type="submit" class="secondary" value="hold" formnovalidate ${proposal.status === 'held' ? 'hidden' : ''}>暂存</button>
        <button type="submit" class="danger" value="decline" formnovalidate>拒绝</button>` : ''}
    </form>`;
  const review = proposalReview.querySelector('form');
  explain(review.elements.title, brand('practiceName',true) + ' → 节奏版本名称。');
  explain(review.elements.tempo, '该公开版本的初始播放速度。');
}

function renderProposals() {
  const proposals = remixes.proposals.filter(item => item.status === proposalFilter.value).toReversed();
  if (!proposals.some(item => item.id === selectedProposal)) selectedProposal = proposals[0]?.id;
  document.querySelector('#proposal-list').innerHTML = proposals.map(proposal =>
    `<button type="button" class="content-item ${selectedProposal === proposal.id ? 'active' : ''}"
      data-proposal="${escapeHTML(proposal.id)}">${escapeHTML(proposal.title)}
      <small>${escapeHTML(proposal.author || '匿名')}</small>
    </button>`).join('') || '<p>这里暂时没有提案。</p>';
  renderReview();
  renderRemixHistory();
}

document.querySelector('#proposals-button').addEventListener('click', async () => {
  try {
    remixes = await request('/api/editor/proposals');
    message('', false, proposalMessage);
    proposalsDialog.showModal();
    renderProposals();
  } catch (error) {
    message(error.message, true);
  }
});
proposalFilter.addEventListener('change', () => {
  if (!reviewing) {
    message('', false, proposalMessage);
    renderProposals();
  }
});
document.querySelector('#proposal-list').addEventListener('click', event => {
  const button = event.target.closest('[data-proposal]');
  if (!button || reviewing) return;
  selectedProposal = button.dataset.proposal;
  message('', false, proposalMessage);
  renderProposals();
});

function updateBusy(value) {
  reviewing = value;
  proposalsDialog.querySelectorAll('button, select, input').forEach(control => {
    if (control.classList.contains('close-reader')) return;
    if (control === restoreRemix) {
      control.disabled = value || (remixVersion.value || null) === remixes.current;
    } else if (control.closest('#review-form') && control.type === 'checkbox' && !value) {
      const proposal = remixes.proposals.find(item => item.id === selectedProposal);
      control.disabled = !['pending', 'held'].includes(proposal?.status);
    } else {
      control.disabled = value;
    }
  });
}

proposalReview.addEventListener('submit', async event => {
  event.preventDefault();
  if (reviewing) return;
  const action = event.submitter?.value;
  const proposal = remixes.proposals.find(item => item.id === selectedProposal);
  if (!proposal || !action) return;
  if (action === 'decline' && !confirm('拒绝这份提案？它仍会保留在工作室。')) return;
  const review = event.target;
  const payload = { action, expectedStatus: proposal.status };
  if (action === 'accept') {
    payload.version = {
      title: review.elements.title.value,
      tempo: Number(review.elements.tempo.value),
      steps: proposal.steps.map((track, line) => track.map((_, beat) => review.elements[`step-${line}-${beat}`].checked)),
    };
    if (!confirm('发布此公开版本？访客将看到这份节奏。')) return;
  }
  updateBusy(true);
  try {
    remixes = await request(`/api/editor/proposals/${proposal.id}`, {
      method: 'PATCH', body: JSON.stringify(payload),
    });
    renderProposals();
    proposalFilter.focus();
    const feedback = { accept: '已收录，访客可打开公开版本。', hold: '提案已暂存。', decline: '提案已拒绝。' };
    message(feedback[action], false, proposalMessage);
  } catch (error) {
    message(error.message, true, proposalMessage);
  } finally {
    updateBusy(false);
  }
});

remixVersion.addEventListener('change', () => {
  restoreRemix.disabled = (remixVersion.value || null) === remixes.current;
});
restoreRemix.addEventListener('click', async () => {
  const versionId = remixVersion.value || null;
  if (reviewing || versionId === remixes.current || !confirm('切换公开默认版本？已收录的版本仍保留在版本历史中。')) return;
  updateBusy(true);
  try {
    remixes = await request('/api/editor/remix', {
      method: 'PUT', body: JSON.stringify({ versionId, expectedCurrent: remixes.current }),
    });
    renderRemixHistory();
    message(`公开默认版本已切换到「${versionTitle(remixes.current)}」。`, false, proposalMessage);
  } catch (error) {
    message(error.message, true, proposalMessage);
  } finally {
    updateBusy(false);
    remixVersion.focus();
  }
});

addEventListener('beforeunload', event => {
  saveBrowserDraft();
  if (changed || pageDrafts.size || (settingsDialog.open && settingsChanged) || (coverDialog.open && coverChanged)) {
    event.preventDefault();
    event.returnValue = '';
  }
});

try {
  const response = await request('/api/content');
  if (!response?.token || !Array.isArray(response.items) || !Number.isInteger(response.revision)) {
    throw Error('编辑服务不可用。');
  }
  token = response.token;
  data = { revision: response.revision, items: response.items, settings: response.settings };
  let lastDraft;
  try {
    const lastDraftId = localEditor && localStorage.getItem(prefix+'-editor-last-draft');
    if (lastDraftId) lastDraft = JSON.parse(localStorage.getItem(draftKey(lastDraftId)));
  } catch {}
  message('');
  if (lastDraft?.id) openItem(data.items.find(item => item.id === lastDraft.id) || lastDraft);
  else if (data.items.length) openItem(data.items[0]);
  else renderList();
  mountBookImport({ getItems: () => data.items, saveDrafts: saveBookDrafts });
  document.querySelectorAll('.editor-sidebar :is(button, select, input), #page-nav button, #export-list').forEach(control => { control.disabled = false; });
} catch {
  message('无法连接内容工作室。请检查站点服务和登录状态后刷新。', true);
}
