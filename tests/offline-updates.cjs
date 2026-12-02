const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startSite } = require('./site-fixture.cjs');

test('旧版本 → 下载中断 → 新版本 → 回退；三次保留离线批注', { timeout: 90000 }, async t => {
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
  config.version = 'site';
  config.revision = 'test-failed';
  config.fail = true;
  assert.equal(await update(), 'redundant');
  await offlineRead('previous');
  config.fail = false;
  for (const [version, rev] of [['site', 'test-B'], ['previous', 'test-rollback']]) {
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
  }
});
