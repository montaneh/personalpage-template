import { brand } from './site/profile.js';
import { chapterLabels, currentSections, currentSettings, normalizeSection, projectSection, projectSections, sectionVersion } from './content-sections.mjs';
import { projectCredits, projectSettings } from './site/project-credits.js';
import { coverLimits } from './site/page-map.js';

export function currentEdition(data) {
  if (data.sectionVersion > sectionVersion) return data;
  const edition = currentSections(data);
  if (edition.settings) edition.settings = projectSettings(edition.settings);
  return { ...edition, items: edition.items.map(projectCredits) };
}

// The map and writing series have their own introductions within chapters.
const chapterTextKeys = new Set([...Object.keys(chapterLabels), 'explore', 'betweenLines', 'changelog']);
const invalid = message => { throw Object.assign(new Error(message), {status:400}); };
const object = value => value && typeof value === 'object' && !Array.isArray(value);
export function siteSettings(value = {}) {
  if (!object(value)) invalid('请检查站点设置。');
  const {email = '', chapters:copy = {}} = value;
  if (typeof email !== 'string' || email.length > 254 ||
      (email && !/^[^\s@?&#<>]+@[^\s@?&#<>.]+(?:\.[^\s@?&#<>.]+)+$/.test(email))) invalid('请检查联系邮箱。');
  const settings = {email};
  if (value.cover !== undefined) {
    if (!object(value.cover)) invalid('请检查首页与跳转页设置。');
    settings.cover = {};
    for (const [key, pair] of Object.entries(value.cover)) {
      if (!Object.hasOwn(coverLimits, key) || !Array.isArray(pair) || pair.length !== 2 ||
          pair.some(text => typeof text !== 'string' || text.length > coverLimits[key])) {
        invalid('请检查首页与跳转页的中英文内容和长度。');
      }
      settings.cover[key] = pair.map(text => text.trim());
    }
  }
  for (const key of ['linkedin','xhs','instagram','x','sea']) {
    const url = value[key] ?? '';
    if (typeof url !== 'string' || url.length > 2048 ||
        (url && (!URL.canParse(url) || new URL(url).protocol !== 'https:' ||
        new URL(url).username || new URL(url).password))) invalid('链接须为不含账号密码的 HTTPS 网址。');
    settings[key] = url;
  }
  if (!object(copy)) invalid('请检查章节信息。');
  settings.chapters = {};
  for (const [key, fields] of Object.entries(copy)) {
    if (!chapterTextKeys.has(key) || !Array.isArray(fields) || fields.length !== 4 ||
        fields.some((s,i) => typeof s !== 'string' || s.length > (i < 2 ? 160 : 2000))) {
      invalid('请检查章节标题和简介。');
    }
    settings.chapters[key] = fields;
  }
  return currentSettings(settings);
}

const types = new Set(['venture', 'research', 'book', 'article', 'reading', 'world', 'update', 'chapter']);
const categories = new Set(['about', 'now', 'create', 'write', 'research', 'practice', 'life', 'bookshelf', 'art', 'music', 'archive', '']);

function fail(status, message) {
  throw Object.assign(Error(message), { status });
}

function validateContent(data) {
  if (!Array.isArray(data.items) || data.items.length > 2000) fail(400, '内容格式错误。');
  const ids = new Set();
  for (const item of data.items) {
    if (!item || typeof item.id !== 'string' || !/^[\w-]{1,100}$/.test(item.id) || ids.has(item.id)
      || !types.has(item.type) || !['draft', 'published'].includes(item.status)
      || typeof item.title !== 'string' || !item.title.trim()
      || (item.category !== undefined && !categories.has(normalizeSection(item).category))) {
      fail(400, '请检查标题、类型与内容标识。');
    }
    ids.add(item.id);
    const reading = item.type === 'reading' && (!item.category || item.category === 'bookshelf') && !item.projectKind;
    const essay = item.type === 'article' && (!item.category || item.category === 'write') && !item.projectKind;
    for (const [key, value] of Object.entries(item)) {
      if ((key === 'author' || key === 'authorEn') && (!reading || typeof value !== 'string' || value.length > 200)) {
        fail(400, '请检查书架作者，姓名最多 200 字。');
      }
      if (key === 'readingStatus' && (!reading || !['reading', 'finished', 'rereading'].includes(value))) {
        fail(400, '请选择书架书籍的阅读状态。');
      }
      if (key === 'writingSeries' && (!(essay || reading) || value !== 'between-the-lines')) {
        fail(400, '只有写作文章和书架记录可以加入「' + brand('columnName',true) + '」。');
      }
      if (key === 'projectKind' && (item.type === 'book' || item.type === 'chapter' || !projectSections.has(value))) {
        fail(400, '请检查项目类型，书籍和章节无需填写。');
      }
      if (key === 'links') {
        const title = s => typeof s === 'string' && s.trim() && s.length <= 100;
        const link = s => {
          if (typeof s !== 'string' || s.length > 2048 || !URL.canParse(s)) return false;
          const parsed = new URL(s);
          return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
        };
        if (!Array.isArray(value) || value.length>8 || !value.every(row => object(row) &&
          Object.keys(row).every(k=>['label','labelEn','url','urlEn'].includes(k)) &&
          title(row.label) && link(row.url) &&
          (row.labelEn == null || row.labelEn==='' || title(row.labelEn)) &&
          (row.urlEn == null || row.urlEn==='' || link(row.urlEn)))) {
          fail(400, '请检查作品链接的标题与 HTTPS 网址，最多支持 8 条链接。');
        }
        continue;
      }
      if (key === 'alsoVenture') {
        if (!['software', 'hardware'].includes(item.projectKind) || typeof value !== 'boolean') {
          fail(400, '只有软件和硬件项目可以同时归入创业。');
        }
        continue;
      }
      if (key === 'interactiveBook') {
        if (item.type !== 'book' || typeof value !== 'boolean') fail(400, '只有书籍可以标记为互动书。');
        continue;
      }
      if (key === 'demo' && value && (typeof value !== 'string' || !URL.canParse(value) ||
        !['http:', 'https:'].includes(new URL(value).protocol))) {
        fail(400, '请填写有效的 HTTP 或 HTTPS 体验网址。');
      }
      if (key === 'order' && Number.isInteger(value)) continue;
      if (key === 'related' && Array.isArray(value) && value.length <= 100
        && value.every(id => typeof id === 'string' && /^[\w-]{1,100}$/.test(id))) continue;
      if (key === 'history' && Array.isArray(value) && value.length <= 100
        && value.every(entry => entry && typeof entry.date === 'string'
          && typeof entry.note === 'string' && typeof entry.noteEn === 'string'
          && [entry.date, entry.note, entry.noteEn].every(text => text.length <= 2000))) continue;
      if (typeof value !== 'string' || value.length > 200000) fail(400, '内容字段格式错误或长度超限。');
    }
  }
  for (const item of data.items.filter(item => item.type === 'chapter')) {
    if (!data.items.some(parent => parent.id === item.parent && parent.type === 'book')) {
      fail(400, '请选择章节所属的书。');
    }
  }
}

export function prepareItems(incoming) {
  if (incoming.sectionVersion !== undefined && incoming.sectionVersion !== sectionVersion) {
    fail(409, '栏目已更新，请重新载入后再保存。');
  }
  validateContent(incoming);
  const items = incoming.items.map(item => {
    const category = projectSection(item);
    return category ? { ...item, category } : normalizeSection(item);
  });
  return items;
}
