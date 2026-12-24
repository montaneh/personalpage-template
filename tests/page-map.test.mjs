import { brand, ids, siteConfig } from '../site/profile.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { siteSettings } from '../content-schema.mjs';
import { chapterLabels } from '../content-sections.mjs';
import { coverText, impactFor, sectionsFor } from '../site/page-map.js';

test('cover copy accepts only bounded bilingual pairs and falls back per language', () => {
  const { cover } = siteSettings({ cover:{ masthead:['', '  山川  '], buildFelt:['Build', ''] } });
  assert.equal(coverText(cover,'masthead',true), '山川');
  assert.equal(coverText(cover,'masthead',false), brand('name'));
  assert.equal(coverText(cover,'buildFelt',true), siteConfig.copyOverrides.buildFelt[1]);
  for (const value of [{bogus:['','']}, {catLabel:['a']}, {catLabel:[1,'']}, {masthead:['x'.repeat(19),'']}]) {
    assert.throws(() => siteSettings({ cover:value }), {status:400});
  }
});

test('project has one source even across tags, the timeline, notes, and reverse links', () => {
  const item = {id:siteConfig.ids.hardware, type:'venture', category:'create', projectKind:'hardware', alsoVenture:true, date:'2026-10-10'};
  const inbound = {id:ids.belief, status:'published', related:[item.id]};
  const hidden = {id:ids.story, status:'draft', related:[item.id]};
  const view = impactFor(item, [inbound, hidden], chapterLabels);
  assert.deepEqual(view.direct, ['创造 · 创业、硬件']);
  assert.deepEqual(view.related, [inbound]);
  for (const name of ['关于我', '探索', '写作', '更新']) assert.ok(view.references.some(s => s.startsWith(name)));
  assert.ok(!impactFor({...item,date:''}, [], chapterLabels).references.some(s => s.startsWith('更新')));
});

test('rereading and the shared column have distinct publication rules', () => {
  const item = {id:'book', type:'reading', writingSeries:'between-the-lines', readingStatus:'rereading'};
  assert.deepEqual(sectionsFor(item), ['bookshelf', 'write', 'create']);
  const view = impactFor(item, [], chapterLabels);
  assert.match(view.direct[0], /正在读、已读/);
  assert.deepEqual(view.references.map(s => s.split(' ')[0]), ['写作', '创造', '生活']);
  assert.equal(impactFor({type:'chapter',parent:'unpublished'}, [], chapterLabels).direct.length, 0);
});
