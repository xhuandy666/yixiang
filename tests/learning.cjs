const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {startSite} = require('./site-fixture.cjs');

async function checkHome(page, touch = false) {
  assert.equal((await page.locator('.home-hero h1').innerText()).replace(/\s/g,''), '易经研习馆');
  assert.equal(await page.locator('.wheel').count(), 0);
  assert.equal(await page.locator('#atlasBody .cell').count(), 64);
  const link = page.locator('.home-hero a[href="#/atlas"]');
  if (touch) await link.tap(); else await link.click();
  await page.waitForFunction(() => {
    const title = document.getElementById('atlasTitle');
    const y = title?.getBoundingClientRect().top;
    return location.hash === '#/atlas' && y >= 0 && y < innerHeight;
  }, null, {timeout: 3000});
  const wheel = page.locator('[data-view=wheel]');
  if (touch) await wheel.tap(); else await wheel.click();
  await page.locator('.wheel').waitFor();
  assert.equal(await page.locator('.wheel .node').count(), 64);
}

async function checkCitations(page, scope, count) {
  const cites = await page.locator(scope + ' blockquote:visible cite:visible').allInnerTexts();
  assert.equal(cites.length, count);
  for (const text of cites) assert.match(text, /《[^》]+》\s*卷[一二三四五六七八九十]+/);
  await checkNoGithub(page);
}

async function checkNoGithub(page) {
  const links = await page.locator('#stage a[href]').evaluateAll(nodes =>
    nodes.filter(a => /(^|\.)(github\.com|githubusercontent\.com)$/i.test(a.hostname)).map(a => a.href));
  assert.deepEqual(links, [], '正文中只保留书目信息');
}

test('发布包的卦理、教学专题及个人研习流程', { timeout: 120000 }, async t => {
  const {ctx, root, close, browser} = await startSite();
  t.after(close);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const go = hash => page.goto(root + hash);
  await go('');
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  console.log('Chrome', browser.version());

  await t.test('新档案从既济初九开始，回首页与刷新后可续读未济九二', async () => {
    const home = await browser.newPage({ reducedMotion: 'reduce' });
    try {
      await home.goto(root);
      const read = home.locator('.home-read');
      assert.match(await read.innerText(), /^开始研读/);
      await read.click();
      assert.equal(await home.locator('.folio-line b').innerText(), '初九');
      assert.equal(home.url(), root + '#/lesson/63/1');
      await home.locator('.folio-top a[href="#/lesson/64/2"]').click();
      await home.locator('.folio-line b').filter({hasText:'九二'}).waitFor();
      await home.locator('.brand').click();
      assert.match(await read.innerText(), /续读未济\s*·\s*九二/);
      await home.reload();
      assert.match(await read.innerText(), /续读未济\s*·\s*九二/);
      await read.click();
      assert.equal(await home.locator('.folio-line b').innerText(), '九二');
      assert.equal(home.url(), root + '#/lesson/64/2');
    } finally { await home.close(); }
  });

  await t.test('首页进入图谱、64 卦、32 条圆图直径与八宫世次', async () => {
    await checkHome(page);
    const failed = await page.evaluate(async () => {
      const {allHex} = await import('./js/corpus.js');
      const point = n => document.querySelector('.node[data-num="'+n+'"]').transform.baseVal.getItem(0).matrix;
      return allHex().filter(h => {
        const a = point(h.num), b = point(h.topology.cuo);
        return Math.abs(a.e+b.e-680) > .02 || Math.abs(a.f+b.f-680) > .02;
      }).map(h => h.num);
    });
    assert.deepEqual(failed, []);
    assert.equal(page.url(), root + '#/atlas/wheel');
    await page.reload();
    const huan = page.getByRole('button', {name:'第59卦 风水涣'});
    await huan.click();
    assert.equal(await huan.getAttribute('aria-pressed'), 'true');
    assert(await huan.evaluate(el => {
      const ink = getComputedStyle(el.querySelector('.node__name')).fill;
      return el.matches(':focus') && getComputedStyle(el).outlineStyle === 'none'
        && getComputedStyle(el.querySelector('.node__hit')).stroke === 'none'
        && ink === getComputedStyle(document.querySelector('.wheel__chord')).stroke;
    }), '点选只标朱砂色，不出现浏览器矩形框');
    await page.keyboard.press('ArrowRight');
    assert.equal(await huan.getAttribute('aria-pressed'), 'false');
    assert(await page.locator('.wheel .node.is-active').evaluate(el =>
      el.matches(':focus-visible') && getComputedStyle(el.querySelector('.node__hit')).stroke !== 'none'
    ), '键盘换卦时显示圆形焦点');
    await page.locator('.wheel-tools select').selectOption('18');
    assert.match(await page.locator('.wheel-question').innerText(), /蛊卦.*随卦/);
    assert.equal(await page.locator('.wheel-transform').getAttribute('href'), '#/transform/18/cuo');
    await page.locator('[data-view=palace]').click();
    const palace = await page.evaluate(async () => {
      const {groupByGong, getHex} = await import('./js/corpus.js');
      return {groups:[...groupByGong().values()].map(g=>g.map(h=>h.shi)), last:[getHex(64).gong,getHex(64).shi]};
    });
    assert.deepEqual(palace.groups, Array(8).fill(['本宫','一世','二世','三世','四世','五世','游魂','归魂']));
    assert.deepEqual(palace.last,['离宫','三世']);
    await go('#/gua/1');
    await page.locator('[data-toggle="0"]').click();
    assert.match(await page.locator('.bian-drawer').innerText(),/天风姤/);
    await page.locator('[data-toggle="0"]').click();
    assert.equal(await page.locator('#canvasState').innerText(),'本卦');
  });

  await t.test('首屏动效响应系统和站内静态开关，离开首屏自动暂停', async () => {
    const home = await ctx.newPage();
    try {
      await home.goto(root);
      const fish = home.locator('.home-fish');
      const playState = state => home.waitForFunction(s => {
        const el = document.querySelector('.home-fish');
        return el && getComputedStyle(el).animationPlayState === s;
      }, state, {timeout:3000});
      await fish.waitFor();
      assert.equal(await home.locator('.home-orbit svg').count(), 8);
      await playState('paused');
      await home.emulateMedia({ reducedMotion: 'no-preference' });
      await playState('running');
      await home.locator('[data-act=sky]').click();
      await home.locator('[data-calm-toggle]').click();
      await playState('paused');
      if (!await home.locator('[data-calm-toggle]').isVisible()) await home.locator('[data-act=sky]').click();
      await home.locator('[data-calm-toggle]').click();
      await playState('running');
      await home.keyboard.press('Escape');
      await home.locator('.home-links a[href="#/atlas"]').click();
      await playState('paused');
    } finally { await home.close(); }
  });

  await t.test('爻位对读与离线古文字', async () => {
    await ctx.setOffline(true);
    await go('#/gua/63/1');
    await page.locator('#li-0 summary').click();
    await checkCitations(page, '#li-0', 3);
    await page.locator('#li-0 a[href="#/gua/64/2"]').click();
    await page.waitForFunction(()=>document.activeElement.id==='li-1');
    await page.locator('#li-1 summary').click();
    await checkCitations(page, '#li-1', 3);
    for (const [num, ch] of [[1,'貞'],[5,'孚'],[63,'咎']]) {
      await go('#/gua/'+num);
      const button = page.locator('[data-gloss="'+ch+'"]:visible').first();
      await button.focus();
      await button.press('Enter');
      await page.waitForFunction(()=>document.querySelector('#glossPop img')?.naturalWidth > 0);
      assert.match(await page.locator('#glossPop').innerText(),/说文解字.*小篆/);
      await page.keyboard.press('Escape');
    }
    await ctx.setOffline(false);
  });

  await t.test('屯卦取爻与十八变手算', async () => {
    await go('#/gua/3');
    await page.locator('[data-mode=hu]').click();
    assert.match(await page.locator('.line-trace p').innerText(),/本卦六二.*本卦六三.*本卦六四/);
    await page.locator('[data-half="1"]').click();
    assert.match(await page.locator('.line-trace p').innerText(),/本卦六三.*本卦六四.*本卦九五/);
    await page.locator('[data-mode=zong]').click();
    assert.match(await page.locator('.line-trace p').innerText(),/本卦上六.*本卦九五.*本卦六四/);
    await go('#/bian');
    const amounts = [[40,32,24],[44,36,28],[44,40,32],[44,40,36],[40,36,32],[44,36,32]];
    for (let step = 0; step < 18; step++) {
      if (step) await page.locator('[data-step="1"]').click();
      const expected = amounts[Math.floor(step/3)][step%3];
      assert((await page.locator('#yarrowExample output').innerText()).includes('= '+expected+' 策'), '第 '+(step+1)+' 变');
    }
    assert.equal(await page.locator('#yarrowExample output a').count(),2);
    assert(await page.locator('[data-step="1"]').isDisabled());
    await page.locator('#yarrowExample select').selectOption('0');
    assert(await page.locator('[data-step="-1"]').isDisabled());
  });

  await t.test('三钱法逐掷和一次六掷覆盖四种爻值', async () => {
    async function fixRandom() {
      await page.evaluate(() => {
        const coins = ['000','100','110','111','100','110'].join('');
        let i = 0;
        Math.random = () => coins[i++ % coins.length] === '1' ? .1 : .9;
      });
    }
    await fixRandom();
    for (let i=0;i<6;i++) await page.locator('[data-act=toss]').click();
    const text = await page.locator('#castLog').innerText();
    assert.deepEqual([...text.matchAll(/[6-9]/g)].map(m=>+m[0]),[6,7,8,9,7,8]);
    const pair = await page.locator('.rescard__name').allTextContents();
    const expected = await page.evaluate(async () => {
      const {HEX_BY_BITS} = await import('./js/engine.js');
      return ['010110','110010'].map(b=>HEX_BY_BITS[b].full);
    });
    assert.deepEqual(pair,expected);
    await fixRandom();
    await page.locator('[data-act=castall]').click();
    assert.deepEqual(await page.locator('.rescard__name').allTextContents(),pair);
  });

  await t.test('375 像素触控模拟 · 日夜模式与离线字形', async () => {
    const touch = await browser.newContext({viewport:{width:375,height:812}, hasTouch:true,
      isMobile:true, colorScheme:'light', reducedMotion:'reduce'});
    try {
      const phone = await touch.newPage();
      await phone.goto(root + '#/gua/63');
      await phone.waitForFunction(() => navigator.serviceWorker.controller);
      assert.match(await phone.locator('html').getAttribute('data-sky'), /^(dawn|noon|dusk|night)$/);
      await phone.locator('[data-act=sky]').tap();
      await phone.locator('[data-pick=night]').tap();
      assert.equal(await phone.locator('html').getAttribute('data-theme'), 'night');
      assert.equal(await phone.locator('html').getAttribute('data-sky'), 'night');
      await touch.setOffline(true);
      await phone.locator('#li-0 .li__text [data-gloss="咎"]').tap();
      await phone.waitForFunction(()=>document.querySelector('#glossPop img')?.naturalWidth > 0);
      assert.match(await phone.locator('#glossPop').innerText(), /本卦用例/);
      await phone.keyboard.press('Escape');
      await phone.locator('[data-line-note="0"]').tap();
      await phone.locator('.li__editor textarea').fill('窄屏触控记录');
      await phone.reload();
      assert.match(await phone.locator('#li-0').innerText(), /窄屏触控记录/);
      await phone.goto(root + '#/');
      await checkHome(phone, true);
      assert(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    } finally { await touch.close(); }
  });

  await t.test('逐爻研读、同句对读、回忆与续读，均可离线', async () => {
    const book = await ctx.newPage();
    try {
      await ctx.setOffline(true);
      await book.goto(root + '#/lesson/63/1');
      await book.setViewportSize({width:320, height:710});
      const text = book.locator('.folio-words');
      assert(await text.evaluate(el => el.offsetHeight < 1.5 * parseFloat(getComputedStyle(el).lineHeight)), '既济初九的句号应与正文同行');
      await book.setViewportSize({width:1460, height:733});
      await book.locator('[data-school="0"]').click();
      assert.match(await book.locator('#folioNote').innerText(), /《周易注》卷六/);
      await checkCitations(book, '#folioNote', 1);
      await book.locator('[data-pick-line="1"]').click();
      await book.locator('.folio-line b').filter({hasText:'六二'}).waitFor({timeout:3000});
      await book.locator('[data-pick-line="0"]').click();
      await book.locator('.folio-forward').click();
      const actions = await book.locator('.parallel-actions').boundingBox();
      assert(actions.y + actions.height <= 733, '对读的两个主要操作应在短屏首屏内');
      await book.locator('[data-panel=pos]').click();
      assert.equal(await book.locator('.parallel-pos:visible').count(), 2);
      await book.locator('[data-panel=notes]').click();
      await checkCitations(book, '.parallel-notes', 6);
      await book.locator('.parallel-more a[href="#/compare/quiz"]').click();
      await book.locator('[data-answer="64:2"]').click();
      await book.locator('.recall button.jade').click();
      await book.locator('.recall a').click();
      assert.match(await book.locator('.ledger-lesson').innerText(), /上次答对/);
      assert.equal(await book.locator('.ledger-lesson a').first().getAttribute('href'), '#/lesson/63/1');
    } finally { await ctx.setOffline(false); await book.close(); }
  });

  await t.test('单爻预演不叠加，带入实验室后可以继续翻转和撤回', async () => {
    await go('#/gua/1');
    await page.locator('[data-bian="0"]').click();
    assert.match(await page.locator('.bian-preview').innerText(), /天风姤/);
    for (let i=0;i<2;i++) {
      await page.locator('[data-bian="1"]').click();
      assert.match(await page.locator('.bian-drawer').innerText(), /天火同人/);
    }
    await page.locator('.bian-preview a[href="#/bian/1/2"]').click();
    await page.locator('.bigbar[data-i="0"]').click();
    assert.match(await page.locator('.rescard--bian').innerText(), /天山遁/);
    await page.locator('[data-act=undo]').click();
    assert.match(await page.locator('.rescard--bian').innerText(), /天火同人/);
    await page.locator('[data-act=clear]').click();
    assert.equal(await page.locator('.rescard--main .rescard__name').textContent(),'乾为天');
    assert.equal(await page.locator('.rescard--bian').count(),0);
  });

  await t.test('互卦的两处复用与同字异义', async () => {
    await go('#/transform/63/hu');
    assert.match(await page.locator('#trace').innerText(),/九三取作未济·九二，也取作九四/);
    assert.equal(await page.locator('#to .is-copy').count(),1);
    await page.locator('[data-transform-num="11"]').click();
    assert.equal(await page.locator('#to a').innerText(),'雷泽归妹');
    await go('#/gua/34/3');
    await page.locator('#li-2 [data-gloss="羸"]').click();
    assert.match(await page.locator('#glossPop').innerText(),/困住/);
    await go('#/gua/48');
    await page.locator('#sec-ci .classic [data-gloss="羸"]').click();
    assert.match(await page.locator('#glossPop').innerText(),/破损/);
  });

  await t.test('批注、摘录、复习和备份恢复', async () => {
    await go('#/gua/63');
    await page.locator('[data-line-note="1"]').click();
    await page.locator('.li__editor textarea').fill('核对卦号与爻位 <六二>');
    await page.locator('[data-excerpt="1"]').click();
    await page.locator('#levelrow [data-level=seen]').click();
    await page.locator('[data-review-card]').click();
    await go('#/lu');
    await page.locator('#flashName svg').waitFor();
    await page.locator('[data-flash=flip]').click();
    await page.locator('[data-flash=good]').click();
    async function download(action) {
      const file = page.waitForEvent('download');
      await page.locator('[data-act='+action+']').click();
      return fs.readFile(await (await file).path(),'utf8');
    }
    assert.match(await download('exportmd'),/六二　核对卦号与爻位 <六二>/);
    const backup = JSON.parse(await download('export'));
    assert.deepEqual(backup.data.excerpts,['63:1']);
    assert(backup.data.cards[63].next > backup.data.cards[63].last);
    const imported = await browser.newContext();
    try {
      const other = await imported.newPage();
      await other.goto(root+'#/lu');
      await other.locator('#importFile').setInputFiles({name:'学习档案.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
      await other.locator('[data-import="merge"]').click();
      await other.getByText('核对卦号与爻位 <六二>',{exact:true}).waitFor();
      const restored = await other.evaluate(async () => {
        const store = await import('./js/store.js');
        const before = JSON.stringify(store.get());
        try { store.importAll({excerpts:['1:8']}); } catch {}
        const intact = before === JSON.stringify(store.get());
        const state = JSON.parse(before);
        const legacy = {...state}; delete legacy.excerpts;
        store.importAll(legacy);
        return [state, intact, store.get().excerpts];
      });
      assert.equal(restored[0].cards[63].next,backup.data.cards[63].next);
      assert.equal(restored[0].progress[63], 'seen');
      assert.deepEqual(restored[0].excerpts,['63:1']);
      assert.deepEqual(restored.slice(1),[true,[]]);
    } finally { await imported.close(); }
    await ctx.setOffline(true);
    await go('#/gua/63');
    await page.reload();
    await page.locator('#noteBox').fill('离线札记');
    await page.reload();
    assert.equal(await page.locator('#noteBox').inputValue(),'离线札记');
    for(let n=1;n<=64;n++) {
      await go('#/gua/'+n);
      await page.waitForFunction(n=>document.querySelector('[data-seal]')?.dataset.seal===String(n),n);
      assert.equal(await page.locator('.li:not([data-li=extra])').count(),6, '第 '+n+' 卦');
      await checkNoGithub(page);
    }
    await page.setViewportSize({width:375,height:812});
    await go('#/');
    await page.locator('[data-view=wheel]').click();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
  });
});
