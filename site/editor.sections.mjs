import { brand, siteConfig } from './profile.js';
// The editor also imports this module to recover drafts stored in the browser.
export const sectionVersion = 2;
// Navigation labels are independent of the editable introductions. The first
// workspace chapter keeps its original item key and embeds the relationship map.
export const chapterLabels = Object.freeze({
  about: '关于我', now: '探索', create: '创造', write: '写作', research: '研究',
  practice: brand('practiceName',true), bookshelf: '书架', art: '艺术', music: '声音实验室',
  life: '生活', archive: '更新', connect: '联系我',
});
export const projectSections = new Map([
  ['software', 'create'], ['hardware', 'create'], ['venture', 'create'], ['podcast', 'music'], ['paper', 'research'],
]);
const migrations = siteConfig.migrations ?? {};

export function projectSection(item) {
  if (item.type === 'book') return item.interactiveBook ? 'write' : undefined;
  if (item.type !== 'chapter') return projectSections.get(item.projectKind);
}

// V2 editions and old editor drafts can predate both of these changes. Use
// the old category / missing status to recognize only the original records,
// so unticking the series in the editor stays effective on the next read.
export function normalizeSection(item) {
  if (item.category === 'changelog') return { ...item, category: 'archive' };
  return migrations.shelfDefaults?.(item) ?? item;
}

export function currentSettings(settings) {
  if (!settings?.chapters) return settings;
  const { changelog, ...chapters } = settings.chapters;
  if (changelog && Array.isArray(chapters.archive)) {
    const fields = [...chapters.archive];
    if (fields[0] === 'Looking back') fields[0] = 'ChangeLog';
    if (fields[1] === '回望来路') fields[1] = '更新';
    chapters.archive = fields;
  }
  const shelf = chapters.bookshelf;
  if (!chapters.betweenLines && migrations.legacyColumn?.some((label,i) => label === shelf?.[i])) {
    chapters.betweenLines = shelf;
    chapters.bookshelf = ['On my bookshelf', '我的书架',
      'Books I’m reading and books I’ve finished.', '这里放着我正在读和已经读完的书。'];
  }
  return { ...settings, chapters };
}

export function currentItem(original, version) {
  const item = normalizeSection(migrations.renameDefaults?.(original) ?? original);
  if (version >= sectionVersion) return item;
  const projectKind = item.projectKind || migrations.legacyProjects?.get(item.id);
  if (projectSections.has(projectKind) && item.type !== 'book' && item.type !== 'chapter') {
    return { ...item, projectKind, category: projectSections.get(projectKind) };
  }
  if (item.id === migrations.writingId) return { ...item, category: 'write' };
  if (item.category === 'work') return { ...item, category: 'create' };
  if (item.category === 'create') return { ...item, category: 'write' };
  return item;
}

export function currentSections(content) {
  if (content.sectionVersion > sectionVersion) return content;
  const items = content.items.map(item => currentItem(item, content.sectionVersion));
  const result = { ...content, sectionVersion, items };
  if (content.settings) result.settings = currentSettings(content.settings);
  return result;
}
