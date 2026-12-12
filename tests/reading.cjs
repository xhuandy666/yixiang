// 用正式发布包中的独立网址验证全书。预期值取自发布语料，不依赖视图实现。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const records = require('../data/hexagrams.json');
const { startSite } = require('./site-fixture.cjs');

const address = id => id < 0 || id >= 384 ? null :
  '#/lesson/' + (Math.floor(id / 6) + 1) + '/' + (id % 6 + 1);

function lineName(bits, index) {
  const symbol = bits[index] === '1' ? '九' : '六';
  if (index === 0) return '初' + symbol;
  if (index === 5) return '上' + symbol;
  return symbol + '一二三四五六'[index];
}

test('全书逐爻研读与个人档案', { timeout: 120000 }, async t => {
  const { ctx, root, browser, close } = await startSite();
  t.after(close);
  const errors = [];
  const open = async (context, path = '') => {
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(5000);
    await page.goto(root + path);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    return page;
  };

  await t.test('断网核对 384 个地址、六爻、原句、白话、选注、前后爻及变爻目标', async () => {
    const book = await open(ctx);
    await book.setViewportSize({width:320,height:710});
    await ctx.setOffline(true);
    await book.reload();
    const coverage = { none: 0, one: 0, three: 0 };
    const wide = [];
    try {
      for (const hex of records) {
        for (const [i, line] of hex.lines.entries()) {
          const id = (hex.num - 1) * 6 + i, path = address(id);
          await book.goto(root + path);
          const article = book.locator(`.folio[data-num="${hex.num}"][data-pos="${i + 1}"]`);
          const got = await article.evaluate(el => {
            const $ = selector => el.querySelector(selector);
            const href = selector => $(selector)?.getAttribute('href') ?? null;
            const text = selector => $(selector)?.textContent ?? null;
            const strokes = Array.from($('.folio-symbol svg').querySelectorAll('rect'));
            const ys = Array.from(new Set(strokes.map(r => +r.getAttribute('y')))).sort((a,b) => b-a);
            const groups = ys.map(y => strokes.filter(r => Number(r.getAttribute('y')) === y));
            return {
              full: text('h1'), name: text('.folio-line b'), original: text('.folio-words'),
              image: text('.folio-image'), plain: text('.folio-plain p'), apply: text('.folio-think p'),
              fullLink: href('.folio-full'), prev: href('a[rel=prev]'), next: href('a[rel=next]'),
              current: href('[data-pick-line][aria-current]'),
              tabs: [...el.querySelectorAll('[data-school]')].map(b => b.textContent),
              quote: text('.folio-quote p'), cite: text('.folio-quote cite'),
              header: text('.folio-schools h2'), selected: text('[data-school][aria-pressed=true]'),
              bits: groups.map(row => row.length === 1 ? '1' : '0').join(''),
              marked: groups.map(row => row.filter(r => r.classList.contains('selected-stroke')).length),
              targets: [...el.querySelectorAll('[data-pick-line]')].map(a => a.getAttribute('href')),
              change: href('.folio-actions a[href^="#/bian/"]'), changeText: text('.folio-actions a[href^="#/bian/"]'),
              github: !!$('a[href*="github.com"]'), overflow: document.documentElement.scrollWidth - innerWidth
            };
          });
          if (got.overflow > 0) wide.push([path,got.overflow]);
          const notes = hex.commentary.filter(c => c.lineIndex === i);
          const withTabs = notes.length > 1;
          const shown = withTabs ? notes.find(c => c.school === got.selected) : notes[0];
          const bits = [...hex.bits];
          bits[i] = bits[i] === '1' ? '0' : '1';
          const result = records.find(other => other.bits === bits.join(''));
          coverage[withTabs ? 'three' : shown ? 'one' : 'none']++;
          assert.deepEqual(got, {
            full:hex.full, name:lineName(hex.bits,i), original:line.text, image:'《象》曰：' + line.xiang,
            plain:line.plain, apply:notes.length ? null : line.apply,
            fullLink:`#/gua/${hex.num}/${i+1}`, prev:address(id-1), next:address(id+1), current:path,
            tabs:withTabs ? notes.map(c => c.school) : [],
            quote:shown?.text ?? null, cite:shown ? `《${shown.work}》${shown.location.split(' · ')[0]}` : null,
            header:withTabs ? '三家注疏' : shown ? shown.school+'选注' : null,
            selected:withTabs ? shown.school : null,
            bits:hex.bits, marked:[...hex.bits].map((bit,k) => i === k ? (bit === '1' ? 1 : 2) : 0),
            targets:hex.lines.map((_,k) => address(id - i + k)),
            change:`#/bian/${hex.num}/${i+1}`, changeText:'变此爻 · ' + result.name,
            github:false, overflow:got.overflow
          },path);
        }
      }
      assert.deepEqual(coverage,{none:375,one:1,three:8});
      assert.deepEqual(wide, [], '320px 下页面不应横向溢出');
      await book.reload();
      await book.goto(root+'#/lesson');
      await book.locator('.folio[data-num="64"][data-pos="6"]').waitFor();
      await book.goto(root+'#/lu');
      assert.match(await book.locator('.ledger-lesson').innerText(), /384 \/ 384/);
      assert.equal(await book.locator('#dueCount').innerText(), '0');
      assert.match(await book.locator('.heat__title').innerText(), /已自评 0 卦/);
    } finally {
      await ctx.setOffline(false);
      await book.close();
    }
  });

  await t.test('新读者按图换爻、键盘、提示收起和减弱动效', async () => {
    const mobile = await browser.newContext({viewport:{width:320,height:710},hasTouch:true,isMobile:true});
    try {
      const page = await open(mobile, '#/lesson');
      const hint = page.getByRole('complementary',{name:'初读提示'});
      assert.match(await hint.innerText(), /六爻从下往上读/);
      assert.equal(await page.locator('.is-first-read').count(),1);
      const hintBox = await hint.boundingBox(), symbol = await page.locator('.folio-symbol').boundingBox();
      assert(hintBox.x >= symbol.x + symbol.width || hintBox.y + hintBox.height < symbol.y);
      await hint.getByRole('button').tap();
      assert(!await hint.isVisible());
      await page.locator('[data-pick-line="1"]').tap();
      await page.locator('.folio[data-pos="2"] .is-moving').waitFor();
      assert.equal(await page.locator('.folio-line b').innerText(),'六二');
      await page.keyboard.press('ArrowDown');
      assert.equal(await page.evaluate(()=>document.activeElement.dataset.pickLine),'0');
      await page.keyboard.press('Enter');
      await page.locator('.folio[data-pos="1"]').waitFor();
      assert.equal(await hint.count(),0);
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.locator('.folio-turn a[rel="next"]').tap();
      await page.locator('.folio[data-pos="2"]').waitFor();
      assert.equal(await page.locator('.folio .is-moving').count(),0);
      await page.reload();
      assert.equal(await page.locator('.folio-line b').innerText(),'六二');
      await page.goto(root+'#/lesson');
      await page.locator('.folio-turn a[rel="next"]').tap();
      await page.locator('.folio[data-pos="3"]').waitFor();
      await page.goBack();
      await page.locator('.folio[data-pos="2"]').waitFor();
      assert.equal(page.url(),root+'#/lesson/63/2');
    } finally { await mobile.close(); }
  });

  await t.test('搜原句、选注、批注、摘录、查看全卦、刷新与备份恢复', async () => {
    const isolated = await browser.newContext({reducedMotion:'reduce'});
    const other = await browser.newContext({reducedMotion:'reduce'});
    try {
      const page = await open(isolated);
      await page.getByRole('button',{name:'检索卦象'}).click();
      const search = page.getByRole('combobox',{name:'检索卦象'});
      await search.fill('见龙在田');
      assert.match(await page.locator('#cmdkList').innerText(), /九二 · 研读/);
      await search.press('Enter');
      await page.waitForURL(root + '#/lesson/1/2');
      await page.getByRole('button',{name:'程颐'}).click();
      const quote = await page.locator('#folioNote').innerText();
      assert.match(quote,/伊川易传/);
      await page.locator('[data-keep]').click();
      await page.locator('[data-write]').click();
      const note = '九二批注 <保留原样> & 换行\n见龙在田。';
      await page.locator('#lessonNote textarea').fill(note);
      await page.getByRole('link',{name:'查看全卦'}).click();
      await page.waitForURL(root+'#/gua/1/2');
      await page.waitForFunction(()=>document.activeElement.id==='li-1');
      assert.equal(await page.locator('#li-1 .li__note').textContent(),note);
      assert.equal(await page.locator('#li-1 [data-excerpt]').getAttribute('aria-pressed'),'true');
      assert.equal(await page.locator('.li__tools .line-read').count(),6);
      assert.equal(await page.locator('#li-extra .line-read').count(),0);
      await page.locator('.brand').click();
      await page.waitForURL(root+'#/');
      await isolated.setOffline(true);
      await page.reload();
      assert.match(await page.locator('.home-read').innerText(),/续读乾\s*·\s*九二/);
      await page.locator('.home-read').click();
      assert.equal(await page.locator('#folioNote').innerText(),quote);
      assert.equal(await page.locator('[data-school][aria-pressed=true]').innerText(),'程颐');
      await page.locator('[data-write]').click();
      assert.equal(await page.locator('#lessonNote textarea').inputValue(),note);
      await page.locator('[data-nav=lu]').click();
      const download = page.waitForEvent('download');
      await page.locator('[data-act=export]').click();
      const file = await download;
      const target = await open(other,'#/lu');
      await target.locator('#importFile').setInputFiles(await file.path());
      assert.match(await target.locator('.archive-preview').innerText(), /乾九二/);
      await target.locator('[data-import=merge]').click();
      await target.locator('.ledger-lesson a[href="#/lesson/1/2"]').click();
      assert.equal(await target.locator('#folioNote').innerText(), quote);
      assert.equal(await target.locator('#lessonNote textarea').inputValue(),note);
      assert.equal(await target.locator('[data-keep]').getAttribute('aria-pressed'),'true');
      assert.equal(await target.locator('.folio button[data-review-card]').getAttribute('aria-pressed'),'false');
    } finally { await other.close(); await isolated.close(); }
  });

  await t.test('图谱筛选、全卦爻卡、附辞、切换卦与错误地址不串页', async () => {
    const page = await open(ctx);
    try {
      await page.locator('#atlasFilter').fill('见龙在田');
      await page.locator('.atlas-reading a').click();
      await page.waitForURL(root+'#/lesson/1/2');
      await page.locator('.folio-picker select').selectOption('53');
      await page.waitForURL(root+'#/lesson/53/1');
      await page.locator('.folio[data-num="53"][data-pos="1"]').waitFor();
      assert.equal(await page.locator('.folio-schools h2').innerText(),'朱熹选注');
      await page.locator('.folio-words [data-gloss="干"]').click();
      assert.match(await page.locator('#glossPop').innerText(),/水边/);
      await page.keyboard.press('Escape');
      await page.locator('.folio-image [data-gloss="咎"]').click();
      assert((await page.locator('#glossPop').innerText()).includes(records[52].lines[0].xiang.replace(/。$/, '')));
      await page.keyboard.press('Escape');
      await page.locator('a[rel=prev]').click();
      await page.waitForURL(root+'#/lesson/52/6');
      await page.locator('.folio[data-num="52"][data-pos="6"] a[rel=next]').click();
      await page.waitForURL(root+'#/lesson/53/1');
      await page.locator('.folio[data-num="53"][data-pos="1"]').waitFor();
      for (const path of ['#/lesson/0/1','#/lesson/65','#/lesson/1/7','#/lesson/6/0','#/lesson/1x/1','#/lesson/1/1/2','#/lesson//1']) {
        await page.goto(root+path);
        assert.match(await page.locator('.reading-error').innerText(),/返回图谱/);
      }
      await page.locator('.reading-error a[href="#/lesson"]').click();
      await page.waitForURL(root+'#/lesson/53/1');
      assert.equal(await page.locator('.folio h1').innerText(), '风山渐');
      assert.equal(await page.locator('.folio-line b').innerText(), '初六');
      const query = async term => {
        await page.locator('[data-act=cmdk]').click();
        await page.locator('#cmdkInput').fill(term);
        await page.locator('#cmdkInput').press('Enter');
      };
      for (const [term, n] of [['用九',1],['用六',2]]) {
        await query(term);
        await page.waitForURL(root+'#/gua/'+n+'/extra');
        await page.waitForFunction(()=>document.activeElement.id==='li-extra');
        assert.equal(await page.locator('#li-extra .li__title').innerText(),term);
      }
      await query('坤');
      await page.waitForURL(root+'#/gua/2');
      await page.locator('#li-1 .line-read').click();
      await page.waitForURL(root+'#/lesson/2/2');
      await page.locator('.folio[data-num="2"][data-pos="2"]').waitFor();
      assert.equal(await page.locator('.folio-schools').count(),0);
      assert(await page.locator('.folio-think').isVisible());
    } finally { await page.close(); }
  });

  await t.test('自评和卦卡分开操作，卦卡与对读的到期总数都有对应入口', async () => {
    const isolated = await browser.newContext({reducedMotion:'reduce'});
    try {
      const page = await open(isolated, '#/lesson/53/1');
      await page.locator('.folio-study summary').click();
      await page.locator('#levelrow [data-level=reading]').click();
      await page.goto(root+'#/lu');
      assert.equal(await page.locator('#dueCount').innerText(),'0');
      assert.match(await page.locator('.heat__title').innerText(),/已自评 1 卦/);
      await page.locator('.ledger-lesson a').first().click();
      await page.locator('.folio-study summary').click();
      await page.locator('[data-review-card]').click();
      assert.equal(await page.locator('[data-review-card]').getAttribute('aria-pressed'),'true');
      await page.locator('.folio-full').click();
      await page.locator('#sec-ji #levelrow [data-level=none]').click();
      assert.equal(await page.locator('[data-review-card]').getAttribute('aria-pressed'),'true');
      await page.goto(root+'#/lu');
      const proposed = { lesson: { last:null, review:{at:10,next:20,correct:false} } };
      await page.locator('#importFile').setInputFiles({name:'旧对读.json',mimeType:'application/json',
        buffer:Buffer.from(JSON.stringify(proposed))});
      await page.locator('[data-import=merge]').click();
      await page.locator('#dueCount').filter({hasText:'2'}).waitFor();
      assert.match(await page.locator('#reviewJump').innerText(),/卦卡 1.*对读 1/);
      await page.locator('.brand').click();
      await page.locator('.atlas-stats a[href="#/lu/review"]').click();
      await page.waitForFunction(()=>document.activeElement?.dataset.flash==='flip');
      await page.locator('[data-flash=flip]').click();
      assert.match(await page.locator('#flashName').innerText(), /风山渐/);
      await page.locator('[data-flash=good]').click();
      assert.equal(await page.locator('#dueCount').innerText(),'1');
      assert.equal(await page.locator('#reviewJump').getAttribute('href'),'#/compare/quiz');
      assert.match(await page.locator('#flashName').innerText(),/对读卡/);
      await page.locator('#flashBtns a').click();
      await page.locator('[data-answer="64:2"]').click();
      await page.locator('.recall button.jade').click();
      await page.locator('.recall a').click();
      assert.equal(await page.locator('#dueCount').innerText(),'0');
      assert.match(await page.locator('.heat__title').innerText(),/已自评 0 卦/);
      assert.equal(await page.locator('.ledger-lesson a').first().getAttribute('href'),'#/lesson/53/1');
    } finally { await isolated.close(); }
  });

  assert.deepEqual(errors, []);
});
