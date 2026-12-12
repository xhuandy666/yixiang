const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startSite } = require('./site-fixture.cjs');

test('对读四课 → 下载中断 → 入门六课 → 回退 → 再升级，保留学习步骤、批注、注家与原有排期', { timeout: 90000 }, async t => {
  const {config, ctx, root, close} = await startSite();
  t.after(close);
  config.version = 'previous';
  let page = await ctx.newPage();
  const open = async () => {
    await page.goto(root + '#/gua/2');
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await page.locator('#noteBox').waitFor();
  };
  await open();
  await page.locator('#noteBox').fill('升级前的坤卦笔记');
  await page.locator('#levelrow [data-level=reading]').click();
  await page.locator('[data-review-card]').click();
  await page.goto(root + '#/lesson/63/1');
  await page.locator('[data-write]').click();
  await page.locator('#lessonNote textarea').fill('旧版初九批注');
  await page.goto(root + '#/compare/quiz');
  await page.locator('[data-answer="64:2"]').click();
  await page.locator('.recall button.jade').click();
  await page.locator('.recall a').click();
  await page.locator('.ledger-lesson').waitFor();
  let quizTime = await page.evaluate(async () => (await import('./js/store.js')).get().lesson.review.next);
  await page.goto(root + '#/gua/2');
  await page.locator('#noteBox').waitFor();
  async function update() {
    return page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      const installing = new Promise(resolve => reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker.addEventListener('statechange', () => {
          if (['redundant', 'installed'].includes(worker.state)) resolve(worker.state);
        });
      }, {once: true}));
      await reg.update();
      return installing;
    });
  }
  async function offlineRead(expected) {
    await ctx.setOffline(true);
    await page.reload();
    assert.equal(await page.locator('meta[name=test-release]').getAttribute('content'), expected);
    assert.equal(await page.locator('#noteBox').inputValue(), '升级前的坤卦笔记');
    await page.goto(root + '#/gua/64');
    assert.equal(await page.locator('[data-li="1"] .li__title').textContent(), '九二');
    await ctx.setOffline(false);
    await page.goto(root + '#/gua/2');
  }
  let added;
  config.version = 'site';
  config.revision = 'test-failed';
  config.fail = true;
  assert.equal(await update(), 'redundant');
  await offlineRead('previous');
  config.fail = false;
  for (const [version, rev] of [['site', 'test-B'], ['previous', 'test-rollback'], ['site', 'test-reinstall']]) {
    config.version = version;
    config.revision = rev;
    assert.equal(await update(), 'installed');
    await page.close();
    page = await ctx.newPage();
    await open();
    await page.waitForFunction(async revision => {
      const names = await caches.keys();
      return names.length === 1 && names[0].endsWith(':' + revision);
    }, rev);
    await offlineRead(version);
    await ctx.setOffline(true);
    const progress = await page.evaluate(async () => {
      const store = await import('./js/store.js');
      return [store.lineNoteOf(63,0),store.get().lesson.review?.next,store.dueCount()];
    });
    assert.deepEqual(progress,['旧版初九批注',quizTime,1]);
    if (rev === 'test-B') {
      const initial = await page.evaluate(async () => (await import('./js/store.js')).get().comparisonReviews);
      assert.deepEqual(Object.keys(initial),['wheel']);
      assert.equal(initial.wheel.next, quizTime);
      await page.goto(root+'#/lesson/1/2');
      await page.locator('[data-school="2"]').click();
      await page.locator('[data-write]').click();
      await page.locator('#lessonNote textarea').fill('新版九二批注');
      for (const [id, answer] of [['dragon','1:5'],['gates','60:2'],['roots','11:1']]) {
        await page.goto(root+'#/compare/'+id+'/quiz');
        await page.locator(`[data-answer="${answer}"]`).click();
        await page.locator('[data-schedule]').click();
        await page.locator('.recall-saved a').waitFor();
      }
      added = await page.evaluate(async () => (await import('./js/store.js')).get().comparisonReviews);
      assert.equal(Object.keys(added).length,4);
      assert.deepEqual(added.wheel,initial.wheel);
      await page.goto(root+'#/learn/yin-yang');
      await page.locator('[data-shortcut]').click();
      await page.locator('[data-shortcut]').click();
      await page.locator('.learn-next a').click();
      await page.locator('[data-do="line-1"]').click();
      await page.locator('[data-unit=trigrams][data-step="1"]').waitFor();
    }
    if (rev === 'test-rollback') {
      await page.goto(root+'#/gua/1/2');
      assert.equal(await page.locator('#li-1 .li__note').textContent(),'新版九二批注');
      // 回退到上一版，重新答曳轮。新版本必须只更新这一课。
      await page.goto(root+'#/compare/quiz');
      await page.locator('[data-answer="63:1"]').click();
      await page.locator('.recall button.jade').click();
      await page.locator('.recall a').waitFor();
      quizTime = await page.evaluate(async () => (await import('./js/store.js')).get().lesson.review.next);
      assert(quizTime < added.wheel.next);
    }
    if (rev === 'test-reinstall') {
      const restored = await page.evaluate(async () => (await import('./js/store.js')).get().comparisonReviews);
      assert.equal(restored.wheel.next,quizTime);
      assert.equal(restored.wheel.correct,false);
      for (const id of ['dragon','gates','roots']) assert.deepEqual(restored[id], added[id]);
      await page.goto(root+'#/learn');
      await page.locator('[data-unit=trigrams][data-step="1"]').waitFor();
      assert.match(await page.locator('.learn-heading').innerText(),/已完成 1/);
      assert.match(await page.locator('.learn-caption').innerText(),/离/);
      await page.goto(root+'#/lesson');
      await page.locator('.folio[data-num="1"][data-pos="2"]').waitFor();
      assert.equal(await page.locator('[data-school][aria-pressed=true]').innerText(),'朱熹');
      assert.equal(await page.locator('#lessonNote textarea').inputValue(),'新版九二批注');
    }
    await ctx.setOffline(false);
  }
});
