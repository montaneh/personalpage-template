import {test} from 'node:test';
import assert from 'node:assert/strict';
import {importCandidates} from '../site/book-import.js';

test('Mac and manual lists preserve quoted fields and only admit recognized reading states', () => {
  const csv = '\ufefftitle,author,readingStatus\r\n"A, ""B""",C,finished\r\nOld,,unknown\r\nNew,,reading\r\n';
  assert.deepEqual(importCandidates(csv,[]), {duplicates:0, skipped:1, books:[
    {title:'A, "B"',author:'C',readingStatus:'finished'}, {title:'New',author:'',readingStatus:'reading'}
  ]});
  assert.throws(()=>importCandidates('title,author\nTitle,Name',[]));
  assert.throws(()=>importCandidates('title,readingStatus\n"Unclosed,finished',[]));
});

test('repeat imports recognize bilingual and legacy titles without truncating new ones', () => {
  const existing = [{type:'reading', id:'older-note', title:'《文化苦旅》 · 余秋雨'},
    {type:'reading',title:'银河 · 下册',titleEn:'Volume Two'}];
  const csv = '书名,阅读状态\n文化苦旅,已读\n银河 · 下册,正在读\nvolume two,已读\n银河,已读\n《银河》,正在读';
  assert.deepEqual(importCandidates(csv,existing), {duplicates:4, skipped:0,
    books:[{title:'银河',author:'',readingStatus:'finished'}]});
});

test('single-language and paired editions round-trip through a bilingual shelf export', () => {
  const csv = '书名,作者,阅读状态,English title,Author,链接\n' +
    '青山,作者甲,已读,,,https://example.org/one\n' +
    'Cloud Atlas,David Mitchell,正在读,,,https://example.org/two\n' +
    '海岸,作者乙,重读中,Coast,Author B,https://example.org/three\n' +
    'Coast,Author B,已读,,,https://example.org/three';
  assert.deepEqual(importCandidates(csv, []), {duplicates:1,skipped:0,books:[
    {title:'青山',author:'作者甲',readingStatus:'finished'},
    {title:'Cloud Atlas',author:'David Mitchell',readingStatus:'reading'},
    {title:'海岸',author:'作者乙',titleEn:'Coast',authorEn:'Author B',readingStatus:'rereading'},
  ]});
  const manual = 'title,author,readingStatus,titleEn,authorEn\n木,林,finished,,Lin\n石,李,finished,Stone,Li';
  assert.deepEqual(importCandidates(manual,[]).books,[
    {title:'木',author:'林',readingStatus:'finished'},
    {title:'石',author:'李',titleEn:'Stone',authorEn:'Li',readingStatus:'finished'},
  ]);
});

test('different authors can share a title, while repeat readings do not create a second entry', () => {
  const csv = '书名,作者,状态\n旅途,一,已读\n旅途,二,已读\n旅途,二,正在读';
  const out = importCandidates(csv,[{type:'reading',title:'旅途',author:'一'}]);
  assert.deepEqual(out,{duplicates:2, skipped:0, books:[{title:'旅途',author:'二',readingStatus:'finished'}]});
});
