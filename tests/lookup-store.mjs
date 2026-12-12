import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCorpus, searchCorpus, searchHex } from '../js/corpus.js';
import * as Store from '../js/store.js';

// 直接读仓库快照，不启动浏览器，也不接触用户的存储。
const disk = new Map();
const memory = {
  getItem(key) { return disk.get(key) ?? null; },
  setItem(key, raw) { disk.set(key, raw); },
  removeItem(key) { disk.delete(key); },
};
Object.defineProperty(globalThis, 'localStorage', { value: memory, configurable: true });
globalThis.fetch = url => ({ ok: true, json: async () => JSON.parse(await readFile(url, 'utf8')) });
const views = await loadCorpus();

test('64 个卦名、全称、编号与编码精确首选，384 条爻题和原句可寻回', () => {
  assert.equal(views.length, 64);
  for (const hex of views) {
    for (const query of [hex.name, hex.full, hex.slug, '第' + hex.num + '卦', hex.bits]) {
      assert.equal(searchHex(query)[0]?.num, hex.num, query);
    }
    for (const line of hex.lines) {
      const href = '#/gua/' + hex.num + '/' + (line.index + 1);
      assert.equal(searchCorpus(hex.name + line.title)[0]?.href, href);
      assert.ok(searchCorpus(line.text).some(hit => hit.href === href), href + ' ' + line.text);
    }
  }
});

test('两种卦名组合、简繁原句、带调拼音、成语和处境共用索引', () => {
  for (const query of ['水火', '坎离', '坎、離', '水火既濟', 'jiji', 'jì jì']) {
    assert.deepEqual(searchHex(query).map(h => h.num), [63]);
  }
  for (const query of ['曳其輪', '曳其轮，']) {
    const hits = searchCorpus(query);
    assert.deepEqual(hits.map(hit => hit.href), ['#/gua/63/1', '#/gua/64/2']);
    assert.ok(hits.every(hit => hit.excerpt.includes('曳其輪')));
  }
  assert.equal(searchCorpus('乾九二')[0].href, '#/gua/1/2');
  assert.equal(searchCorpus('飞龙在天')[0].href, '#/gua/1/5');
  assert.equal(searchHex('lu')[0].num, 10);
  assert.equal(searchHex('lǚ')[0].num, 10);
  assert.equal(searchHex('lv')[0].num, 10);
  assert.equal(searchHex('开创期')[0].num, 1);
  assert.equal(searchHex('兑').length, 15);
  assert.equal(searchHex('九二').length, 32);
  assert.deepEqual(searchHex('不在语料中的内容'), []);
});

test('导入预览只读，合并保留两版批注，重复导入去重，导入前副本可恢复', () => {
  Store.init();
  Store.setSky('night');
  Store.setLevel(63, 'reading');
  Store.setNote(63, '本机');
  Store.setLineNote(63, 0, '一');
  Store.toggleExcerpt(63, 0);
  const previous = structuredClone(Store.get());
  const incoming = {
    progress: { 63: 'seen', 64: 'mastered' }, excerpts: ['63:0', '64:1'],
    notes: { 63: '另一版' }, lineNotes: { '63:0': '二', '64:1': '三' }, sky: 'dusk',
  };
  const before = new Map(disk);
  const summary = Store.previewImport(incoming);
  assert.deepEqual(disk, before);
  assert.deepEqual(Store.get(), previous);
  assert.deepEqual(summary.conflicts, ['63', '63:0']);
  assert.equal(summary.merged.lineNotes, 2);
  Store.importAll(incoming, 'merge');
  assert.deepEqual(JSON.parse(Store.previousBackup()).data, previous);
  assert.equal(Store.storedSky(), 'night');
  assert.equal(Store.levelOf(63), 'reading');
  assert.equal(Store.levelOf(64), 'mastered');
  assert.match(Store.noteOf(63), /本机.*另一版/s);
  assert.match(Store.lineNoteOf(63, 0), /一.*二/s);
  assert.equal(Store.lineNoteOf(64, 1), '三');
  assert.deepEqual(Store.get().excerpts, ['63:0', '64:1']);
  const merged = structuredClone(Store.get());
  Store.importAll(incoming, 'merge');
  assert.deepEqual(Store.get(), merged);
  Store.importAll({ progress: { 1: 'seen' } }, 'replace');
  assert.deepEqual(Store.notesIndex(), []);
  Store.importAll(Store.previousBackup(), 'replace');
  assert.deepEqual(Store.get(), merged);
  Store.resetAll();
  assert.equal(Store.previousBackup(), null);
});

test('对读课程记录随档案恢复，最新答题生效，复习卡按真实时刻到期', () => {
  Store.resetAll();
  const last = { num: 63, pos: 1, at: 100 };
  const review = { at: 200, next: 300, correct: true };
  assert.ok(Store.saveLesson(last));
  assert.ok(Store.saveLessonReview(review));
  assert.equal(Store.dueCount(299), 0);
  assert.equal(Store.dueCount(300), 1);
  const saved = Store.exportAll();
  Store.importAll({ lesson: { last: { num: 64, pos: 2, at: 150 }, review: { at: 10, next: 20, correct: false } } }, 'merge');
  assert.equal(Store.get().lesson.last.num, 64);
  assert.deepEqual(Store.get().lesson.review, review);
  Store.importAll(saved);
  assert.deepEqual(Store.get().lesson, { last, review });
  assert.equal(Store.saveLesson({ num: 64, pos: 7, at: 100 }), false);
  Store.setLevel(1, 'seen');
  assert.equal(Store.dueCount(300), 2);
  const day = 86400000;
  for (const [grade, days] of [['good', 1], ['good', 3], ['hard', 1]]) {
    const card = Store.reviewCard(1, grade);
    assert.equal(card.next - card.last, days * day);
  }
  Store.setLevel(1, 'none');
  assert.deepEqual(Store.dueCards(Number.MAX_SAFE_INTEGER), []);
});

test('无效备份、存储不足或其他窗口已修改档案时不会覆盖当前档案', t => {
  Store.resetAll();
  Store.setNote(1, '当前笔记');
  Store.importAll({ notes: { 2: '第二条' } }, 'merge');
  const before = new Map(disk);
  const current = structuredClone(Store.get());
  for (const invalid of ['{', { excerpts: ['1:8'] }, { lesson: { last: null, review: { at: 9 } } }]) {
    assert.throws(() => Store.importAll(invalid, 'merge'));
  }
  const original = memory.setItem;
  t.after(() => { memory.setItem = original; });
  for (const fail of ['yixiang.v1.before-import', 'yixiang.v1']) {
    memory.setItem = (key, raw) => {
      if (key === fail) throw new Error('quota');
      original(key, raw);
    };
    assert.throws(() => Store.importAll({ notes: {} }), /quota/);
    assert.deepEqual(disk, before);
    assert.deepEqual(Store.get(), current);
  }
  memory.setItem = original;
  disk.set('yixiang.v1', '{"notes":{"3":"新笔记"}}');
  assert.throws(() => Store.importAll({ notes: {} }), /另一窗口/);
  assert.match(disk.get('yixiang.v1'), /新笔记/);
});

test('另一窗口导入的笔记不会因旧窗口浏览、记笔记或记录对读课而消失', async () => {
  Store.init();
  Store.resetAll();
  Store.setNote(63, '初始');
  const other = await import('../js/store.js?second-tab');
  other.init();
  Store.importAll({ notes: { 64: '刚导入' } }, 'merge');
  other.touch(1);
  other.setLineNote(1, 0, '另一窗口写的批注');
  Store.saveLesson({ num: 64, pos: 2, at: 20 });
  const saved = JSON.parse(memory.getItem('yixiang.v1'));
  assert.deepEqual(saved.notes, { 63: '初始', 64: '刚导入' });
  assert.equal(saved.lineNotes['1:0'], '另一窗口写的批注');
  assert.deepEqual(JSON.parse(other.exportAll()).data, saved);
  Store.resetAll();
  other.touch(2);
  assert.deepEqual(JSON.parse(memory.getItem('yixiang.v1')).notes, {});
});
