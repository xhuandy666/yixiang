import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCorpus, searchCorpus, searchHex } from '../js/corpus.js';
import { comparisons, comparisonHref, resolveComparison, forLine, lineId } from '../js/comparisons.js';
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
      const href = '#/lesson/' + hex.num + '/' + (line.index + 1);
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
    assert.deepEqual(hits.map(hit => hit.href), ['#/lesson/63/1', '#/lesson/64/2']);
    assert.ok(hits.every(hit => hit.excerpt.includes('曳其輪')));
  }
  assert.equal(searchCorpus('乾九二')[0].href, '#/lesson/1/2');
  assert.equal(searchCorpus('飞龙在天')[0].href, '#/lesson/1/5');
  assert.equal(searchCorpus('见龙在田')[0].href, '#/lesson/1/2');
  assert.equal(searchCorpus('乾')[0].href, '#/gua/1');
  assert.equal(searchCorpus('用九')[0].href, '#/gua/1/extra');
  assert.equal(searchCorpus('坤用六')[0].href, '#/gua/2/extra');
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
  assert.equal(Store.dueCount(300), 1);
  Store.setCardEnabled(1, true);
  assert.equal(Store.dueCount(300), 2);
  const day = 86400000;
  for (const [grade, days] of [['good', 1], ['good', 3], ['hard', 1]]) {
    const card = Store.reviewCard(1, grade);
    assert.equal(card.next - card.last, days * day);
  }
  Store.setLevel(1, 'none');
  assert.deepEqual(Store.dueCards(Number.MAX_SAFE_INTEGER), [1]);
  Store.setCardEnabled(1, false);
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

test('64 卦阅读位置按时间合并，逐爻保留注家，撤回导入能恢复足迹', async () => {
  Store.resetAll();
  const start = {num: 1, pos: 2, at: 10};
  const progress = {num: 53, pos: 1, at: 30};
  Store.saveLesson(start, '程颐');
  Store.setLineNote(1, 1, '九二的札记');
  Store.toggleExcerpt(1, 1);
  Store.saveLesson({num: 2, pos: 2, at: 25});
  assert.equal(Store.readingCount(), 2);
  assert.equal(Store.counts().none, 64);
  assert.equal(Store.dueCount(), 0);
  const incoming = {
    lesson:{last:progress,review:null},
    readLines:{ '1:1':{at:5,school:'王弼'},'53:0':{at:30},'2:1':{at:20} },
    lineNotes:{'53:0':'干，水涯也。'}
  };
  const before = structuredClone(Store.get());
  const preview = Store.previewImport(incoming);
  assert.deepEqual(preview.merged.last, progress);
  assert.equal(preview.local.readLines, 2);
  assert.equal(preview.merged.readLines, 3);
  assert.deepEqual(Store.get(), before);
  Store.importAll(incoming, 'merge');
  assert.equal(Store.readingOf(1,1).school, '程颐');
  assert.equal(Store.readingOf(2,1).at,25);
  assert.equal(Store.readingCount(),3);
  assert.deepEqual(Store.get().lesson.last, progress);
  const once = structuredClone(Store.get());
  Store.importAll(incoming, 'merge');
  assert.deepEqual(Store.get(), once);
  const reload = await import('../js/store.js?restored');
  assert.deepEqual(reload.init().lesson.last, progress);
  const archive = reload.exportAll();
  assert.deepEqual(JSON.parse(archive).data.lesson.last, progress);
  Store.importAll({notes:{}}, 'replace');
  Store.importAll(Store.previousBackup(), 'replace');
  assert.deepEqual(Store.get(), once);
  Store.resetAll();
  Store.importAll(archive, 'replace');
  assert.equal(Store.readingOf(1,1).school, '程颐');
  assert.equal(Store.lineNoteOf(53,0), '干，水涯也。');
  assert.deepEqual(Store.get().excerpts, ['1:1']);
  Store.saveLesson({num:1,pos:2,at:40});
  assert.equal(Store.readingOf(1,1).school, '程颐');
});

test('阅读足迹与卦卡的非法数据、旧档案升级、配额失败不损坏记录', t => {
  const old = {version:1, createdAt:1, notes:{1:'原札记'}, progress:{1:'seen', 2:'none', 3:'reading'},
    cards:{2:{last:4, next:30, step:2, reps:1, lapses:0},3:{last:8,next:20}},
    lesson:{last:{num:63,pos:1,at:17},review:{at:18,next:24,correct:true}}};
  disk.clear();
  disk.set('yixiang.v1',JSON.stringify(old));
  Store.init();
  assert.deepEqual(JSON.parse(Store.upgradeBackup()),old);
  assert.equal(Store.readingCount(),1);
  assert.equal(Store.readingOf(63,0).at,17);
  assert.deepEqual(Store.dueCards(19),[1]);
  assert.equal(Store.hasCard(2),false);
  assert.deepEqual(Store.dueSummary(24), {cards:[1,3],comparisons:['wheel'],total:3});
  assert.equal(Store.cardOf(2).next,30);
  Store.saveLesson({num:1,pos:2,at:31},'王弼');
  Store.init();
  assert.deepEqual(JSON.parse(Store.upgradeBackup()),old);
  assert.equal(Store.get().lesson.last.num,1);
  assert.equal(Store.get().lesson.review.next,24);
  const before = structuredClone(Store.get()), oldDisk = new Map(disk);
  for (const invalid of [
    {readLines:{'01:1':{at:0}}}, {readLines:{'0:1':{at:9}}}, {readLines:{'1:6':{at:9}}},
    {readLines:{'65:0':{at:0}}}, {readLines:{'1:2':{at:-1}}}, {readLines:{'1:1':{at:20,school:'未知注家'}}},
    {lesson:{last:{num:65,pos:1,at:9},review:null}}, {lesson:{last:{num:2,pos:0,at:9},review:null}},
    {explicitCards:1,progress:{}}, {cards:{1:{next:0,paused:'是'}}}, {cards:{2:{next:1,updated:-1}}}
  ]) assert.throws(()=>Store.importAll(invalid, 'merge'));
  assert.equal(Store.saveLesson({num:1,pos:2,at:35},'假的'),false);
  assert.deepEqual(disk, oldDisk);
  const set = memory.setItem;
  t.after(()=>{memory.setItem=set;});
  memory.setItem = () => { throw new Error('quota'); };
  t.mock.method(console, 'warn', () => {});
  assert.equal(Store.saveLesson({num:5,pos:3,at:40}),false);
  assert.equal(Store.setCardEnabled(1,false),false);
  assert.equal(Store.setLevel(2,'mastered'),false);
  assert.equal(Store.reviewCard(1,'good'),null);
  assert.deepEqual(Store.get(),before);
  assert.deepEqual(disk,oldDisk);
  memory.setItem = set;
  Store.resetAll();
  assert.equal(Store.upgradeBackup(),null);
});

test('连续换爻时间相同或设备时钟回拨时，重开与 JSON 恢复仍回到主动选择的爻', () => {
  Store.resetAll();
  Store.saveLesson({num:63,pos:1,at:45});
  Store.saveLesson({num:53,pos:1,at:45});
  assert.deepEqual(Store.init().lesson.last, {num:53,pos:1,at:45});
  const last = {num:1,pos:2,at:42};
  Store.saveLesson(last, '程颐');
  assert.deepEqual(Store.init().lesson.last,last);
  const archive = JSON.parse(Store.exportAll());
  assert.deepEqual(archive.data.lesson,{last,review:null});
  Store.resetAll();
  Store.importAll(archive);
  assert.deepEqual(Store.init().lesson.last,last);
  assert.equal(Store.readingOf(1,1).school,'程颐');
  assert.equal(Store.readingCount(),3);
});

test('自评、阅读和卦卡分别操作，合并旧备份不会重开已移出的卡', () => {
  Store.resetAll();
  Store.setLevel(1,'mastered');
  Store.saveLesson({num:1,pos:1,at:Date.now()});
  assert.equal(Store.dueCount(),0);
  Store.setCardEnabled(2,true);
  assert.equal(Store.levelOf(2),'none');
  assert.equal(Store.dueCount(),1);
  const card = Store.reviewCard(2,'good');
  assert.equal(Store.levelOf(2),'none');
  Store.setCardEnabled(2,false);
  Store.importAll({ cards:{2:{last:99,next:100}},progress:{2:'seen'} }, 'merge');
  assert.equal(Store.hasCard(2),false);
  assert.equal(Store.reviewCard(2,'good'),null);
  Store.setCardEnabled(2,true);
  assert.equal(Store.cardOf(2).next,card.next);
  assert.equal(Store.dueCount(card.next-1),0);
  assert.equal(Store.dueCount(card.next),1);
  assert.deepEqual(Store.dueCards(card.next),[2]);
});

test('四堂对读的圈点、答案、三家选注可以逐一定位到八个原爻', () => {
  const expected = {
    wheel: ['63:1','64:2','64:2'], dragon: ['1:2','1:5','1:5'],
    gates: ['60:1','60:2','60:1'], roots: ['11:1','12:1','11:1']
  };
  assert.deepEqual(comparisons.map(c => c.id), Object.keys(expected));
  for (const c of comparisons) {
    assert.deepEqual([...c.sides.map(lineId),c.quiz.answer],expected[c.id]);
    const correct = [];
    for (const s of c.sides) {
      assert.equal(forLine(s.num,s.pos),c);
      const h = views[s.num-1], l = h.lines[s.pos-1];
      assert.deepEqual(h.commentary.filter(n=>n.lineIndex===s.pos-1).map(n=>n.school),['王弼','程颐','朱熹']);
      for (const key of [c.common,...s.words]) assert.equal(l.text.split(key).length,2,lineId(s)+' '+key);
      assert.equal(l.xiang.split(s.image).length,2,lineId(s)+' '+s.image);
      if (l[c.quiz.field].includes(c.quiz.cue)) correct.push(lineId(s));
      for (const quiz of [false,true]) {
        const path = comparisonHref(c.id,quiz,s).slice(2);
        assert.deepEqual(resolveComparison(path),{course:c,quiz,card:s});
      }
    }
    assert.deepEqual(correct,[c.quiz.answer]);
    assert(c.quiz.question.includes(c.quiz.cue));
  }
  assert.equal(resolveComparison('compare').course.id,'wheel');
  assert.equal(resolveComparison('compare/quiz').quiz,true);
  assert.equal(resolveComparison('compare/roots').course.quiz.field,'xiang');
  for (const path of ['compare/quiz/quiz','compare/nope','compare/foo/quiz','compare///','compare?from=gua-1-2',
    'compare/dragon?from=gua-1-3','compare/dragon/quiz?from=bad','compare/dragon/quiz/9']) {
    assert.equal(resolveComparison(path),null,path);
  }
});

test('旧版单课并入曳轮，四课按课号分别计时、合并和去重', () => {
  Store.resetAll();
  const old = { at:10, next:500, correct:true };
  Store.importAll({lesson:{last:{num:1,pos:2,at:1},review:old}});
  assert.deepEqual(Store.get().comparisonReviews,{wheel:old});
  const recent = {at:50,next:200,correct:true,answer:'1:5'};
  assert.ok(Store.saveLessonReview(recent,'dragon'));
  const backup = {
    lesson:{last:null,review:{at:6,next:8,correct:false}},
    comparisonReviews:{
      wheel: { at:20, next:400, correct:false, answer:'63:1' },
      dragon:{ at:40, next:70, correct:false, answer:'1:2' },
      roots:{ at:33, next:250, correct:true, answer:'11:1' },
      gates:{ at:32, next:250, correct:true, answer:'60:1' },
    }
  };
  const prev = Store.previewImport(backup);
  assert.deepEqual([prev.local.comparisons,prev.incoming.comparisons,prev.merged.comparisons],[2,4,4]);
  assert.equal(prev.merged.cards,4);
  assert.equal(Store.dueCount(500),2);
  Store.importAll(backup,'merge');
  assert.equal(Store.dueCount(199),0);
  assert.deepEqual(Store.dueSummary(200).comparisons,['dragon']);
  assert.deepEqual(Store.dueSummary(250).comparisons,['dragon','gates','roots']);
  assert.deepEqual(Store.dueSummary(400),{cards:[],comparisons:['dragon','gates','roots','wheel'],total:4});
  assert.deepEqual(Store.get().comparisonReviews.dragon,recent);
  assert.deepEqual(Store.get().lesson.review,backup.comparisonReviews.wheel);
  const once = structuredClone(Store.get());
  Store.importAll(backup,'merge');
  assert.deepEqual(Store.get(),once);
  const saved = Store.exportAll();
  Store.resetAll();
  Store.importAll(saved);
  assert.deepEqual(Store.init(),once);
  Store.importAll({lesson:{last:null,review:{at:99,next:1000,correct:true}}},'merge');
  assert.equal(Store.get().comparisonReviews.wheel.next,1000);
  assert.equal(Store.dueCount(400),3);
  Store.importAll(Store.previousBackup());
  assert.deepEqual(Store.get(),once);
});

test('无效课号、答案与同卦错误爻位不能改档案，写入失败可重试', t => {
  Store.resetAll();
  Store.saveLessonReview({at:5,next:7,correct:true});
  const snapshot = structuredClone(Store.get()), oldDisk = new Map(disk);
  const valid = {at:30,next:50,answer:'1:5',correct:true};
  for (const [id,review] of [
    ['unknown',valid], ['constructor',valid], ['roots',valid], ['dragon',null],
    ['dragon',{...valid,answer:'1:3'}], ['dragon',{...valid,answer:'1:2'}],
    ['dragon',{...valid,answer:1}], ['dragon',{...valid,next:-50}]
  ]) {
    assert.throws(()=>Store.importAll({comparisonReviews:{[id]:review}},'merge'));
    assert.equal(Store.saveLessonReview(review,id),false);
  }
  assert.throws(()=>Store.importAll({comparisonReviews:[]}));
  assert.deepEqual(Store.get(),snapshot);
  assert.deepEqual(disk,oldDisk);
  const set = memory.setItem;
  t.after(()=>{memory.setItem=set;});
  t.mock.method(console,'warn',()=>{});
  memory.setItem = ()=>{throw new Error('quota');};
  assert.equal(Store.saveLessonReview(valid,'dragon'),false);
  assert.equal(Store.saveLessonReview({at:30,next:50,correct:false}),false);
  assert.deepEqual(Store.get(),snapshot);
  assert.deepEqual(disk,oldDisk);
  memory.setItem=set;
  assert.ok(Store.saveLessonReview(valid,'dragon'));
  assert.equal(Store.dueSummary(99).total,2);
});

test('两个窗口分别答课和记批注，重新读取时都保留', async () => {
  Store.resetAll();
  const other = await import('../js/store.js?compare-window');
  other.init();
  assert.ok(Store.saveLessonReview({at:100,next:200,correct:true,answer:'1:5'},'dragon'));
  other.setLineNote(1,4,'乾九五的札记');
  assert.ok(other.saveLessonReview({at:101,next:201,correct:true,answer:'60:1'},'gates'));
  assert.ok(Store.saveLessonReview({at:102,next:204,correct:false,answer:'12:1'},'roots'));
  assert.deepEqual(other.latest(),Store.get());
  assert.deepEqual(Store.dueSummary(204).comparisons,['dragon','gates','roots']);
  assert.equal(Store.lineNoteOf(1,4),'乾九五的札记');
  assert.equal(Store.get().lesson.review,null);
});
