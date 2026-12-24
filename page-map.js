// Pure data shared by the public reader and the content studio. Pairs are [English, Chinese].
import { brand, siteConfig, ids, brandPair, translateCopy } from './profile.js';

export const coverDefaults = translateCopy({
  masthead: brandPair('name'), catLabel: brandPair('workspaceName'),
  orbitText: ['Explore {brand} ✦ Create ✦ Read ✦ Listen', '探索 {brand} ✦ 创造 ✦ 阅读 ✦ 聆听'],
  openBook: ['Open the book', '翻开这本书'],
  workspaceLink: ['Enter 3D {workspace}', '进入 3D {workspace}'],
  nowLink: ['Start with what I’m working on', '从我最近在做的事看起'],
  buildFelt: ['Make something', '动手创造'],
  feelBuilt: ['Share something', '分享所见'],
});
export const coverLimits = {
  masthead: 18, orbitText: 4000, catLabel: 12, workspaceLink: 60, nowLink: 60,
  openBook: 32, buildFelt: 48, feelBuilt: 48,
};
export function coverText(cover, key, zh) {
  return cover?.[key]?.[+zh]?.trim() || coverDefaults[key][+zh];
}

export const order = ['about', 'now', 'create', 'write', 'research', 'practice', 'bookshelf', 'art', 'music', 'life', 'archive', 'connect'];
export const typeGroups = { venture: 'create', research: 'research', book: 'write', article: 'write', reading: 'bookshelf', world: 'life', update: 'archive', chapter: 'write' };
export const projectKinds = ['software', 'hardware', 'interactiveBook', 'venture', 'podcast', 'paper', 'betweenLines'];

export function primarySection(item, records) {
  if (item.type === 'chapter' && records?.get(item.parent)?.type === 'book') return primarySection(records.get(item.parent), records);
  if (item.type === 'book' && item.interactiveBook) return 'write';
  if (item.projectKind === 'podcast') return 'music';
  if (item.projectKind === 'paper') return 'research';
  if (item.category === 'changelog') return 'archive';
  return order.includes(item.category) ? item.category : typeGroups[item.type] || 'create';
}
export const inColumn = item => item.writingSeries === 'between-the-lines';
export function projectKindsFor(item) {
  if (inColumn(item)) return ['betweenLines'];
  if (item.type === 'book' && item.interactiveBook) return ['interactiveBook'];
  if (!projectKinds.includes(item.projectKind)) return [];
  return item.alsoVenture ? ['venture', item.projectKind] : [item.projectKind];
}
// Keep one record for work that belongs to multiple chapters.
export function sectionsFor(item, records) {
  const main = primarySection(item, records);
  const sections = [main];
  if (main !== 'write' && inColumn(item)) sections.push('write');
  if (item.id === ids.manuscript && main === 'write') sections.push('practice');
  if (main !== 'create' && projectKindsFor(item).length) sections.push('create');
  return sections;
}

export const recentProject = item => item.type !== 'chapter' && !inColumn(item) && sectionsFor(item).includes('create');
export const inProjectFolder = item => item.type !== 'chapter' && (recentProject(item) ||
  sectionsFor(item).includes('research') || (item.type === 'research' && sectionsFor(item).includes('practice')));
export function linkedIds(item, items) {
  const ids = new Set(item.related || []);
  for (const other of items) if (other.related?.includes(item.id)) ids.add(other.id);
  ids.delete(item.id);
  return [...ids];
}

export const {manuscriptFiles, noteExcerpts} = siteConfig;
export const lifeBooks = siteConfig.life.bookshelf.books;

export const inLifeReading = item => item.type === 'reading' &&
  (lifeBooks.includes(item.id) || ['reading','rereading'].includes(item.readingStatus));

// Describe a prospective publication. Only other public records can refer back to it.
export function impactFor(item, items, labels, column = brand('columnName',true)) {
  const live = new Map(items.filter(row => row.status === 'published').map(row => [row.id, row]));
  live.set(item.id, item);
  const direct = [], references = [], links = [], notes = [];
  const main = primarySection(item, live);
  const kinds = { software:'软件', hardware:'硬件', venture:'创业', interactiveBook:'互动电子书',
    podcast:'播客', paper:'研究作品', betweenLines:column };
  if (item.type === 'chapter') {
    const parent = live.get(item.parent);
    if (parent?.type !== 'book') return { direct, references, links, related:[], notes:['请先发布所属书稿，章节才会公开。'] };
    direct.push(labels[main] + ' · ' + parent.title + ' · 章节');
  } else {
    for (const key of sectionsFor(item)) {
      const where = key === main ? direct : references;
      if (key === 'create') {
        const tags = projectKindsFor(item).map(kind => kinds[kind]);
        where.push(['创造', tags.join('、')].filter(Boolean).join(' · '));
      } else if (key === 'about') {
        where.push(item.id === ids.story ? '关于我 · 我的故事（正文）' : '关于我（标题、正文）');
      } else if (key === 'bookshelf') {
        const filter = { reading:'正在读', rereading:'正在读、已读', finished:'已读' };
        where.push('书架 · ' + (filter[item.readingStatus] || '全部'));
      } else if (key === 'write' && item.id === ids.notes) {
        links.push('写作 · 研究手记（入口名称固定，内页摘自六条原文）');
      } else if (key === 'write') where.push('写作 · ' + (inColumn(item) ? column : '其他写作'));
      else if (key === 'research') where.push('研究 · ' + (item.projectKind === 'paper' ? '成果' : '正在进行'));
      else if (key === 'life') notes.push('生活主题卡片单独维护。这条文章可在探索的主题列表及详情页查看。');
      else if (key === 'now') where.push('探索 · 此刻');
      else if (key !== 'archive') where.push(labels[key]);
    }
    if (main !== 'about' && [ids.story,ids.belief].includes(item.id)) {
      references.push(item.id === ids.story ? '关于我 · 我的故事（正文）' : '关于我（标题、正文）');
    }
    if (recentProject(item)) references.push('关于我 · 近期项目（标题、摘要）');
    if (inProjectFolder(item)) references.push('探索 · 项目文件夹');
    if (inLifeReading(item)) {
      references.push('生活 · 读书（书名、状态）');
    }
    if (Object.hasOwn(noteExcerpts, item.id)) {
      const count = noteExcerpts[item.id];
      references.push('写作 · 研究手记（标题、日期、' + (count ? '正文前' + count + '段' : '正文') + '，无正文时用摘要）');
    }
    if (Object.hasOwn(manuscriptFiles, item.id)) references.push('探索 / 写作 · 书稿 · ' + manuscriptFiles[item.id][1]);
    if ([ids.instrument, ids.soundTool].includes(item.id)) links.push('声音实验室 · 工具入口（名称独立）');
    if (Object.hasOwn(siteConfig.impactNotes ?? {},item.id)) notes.push(siteConfig.impactNotes[item.id]);
  }
  if (item.date) (main === 'archive' ? direct : references).push('更新 · ' + item.date + '（标题、摘要）');
  else notes.push('未填日期，不进入「更新」。');
  const visible = [...live.values()].filter(row => row.type !== 'chapter' || live.get(row.parent)?.type === 'book');
  const visibleIds = new Set(visible.map(row => row.id));
  const related = linkedIds(item, visible).filter(id => visibleIds.has(id)).map(id => live.get(id));
  return { direct, references, links, related, notes };
}
