// 以发布包和独立浏览器档案检查四课，期望地址与答案独立于页面模块。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const book = require('../data/hexagrams.json');
const { startSite } = require('./site-fixture.cjs');

const courses = [
  {id:'wheel', title:'曳轮', path:'#/compare', sides:['63:1','64:2'], correct:1},
  {id:'dragon', title:'见龙', path:'#/compare/dragon', sides:['1:2','1:5'], correct:1},
  {id:'gates', title:'不出', path:'#/compare/gates', sides:['60:1','60:2'], correct:0, image:true},
  {id:'roots', title:'拔茅', path:'#/compare/roots', sides:['11:1','12:1'], correct:0, image:true},
];
const side = key => {
  const [num,pos] = key.split(':').map(Number);
  const hex = book[num-1];
  return {num,pos,hex,line:hex.lines[pos-1],path:`#/lesson/${num}/${pos}`};
};
const noOverflow = async page => assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth - innerWidth),0,page.url());

test('同句对读四课与回忆题', {timeout:120000}, async t => {
  const { ctx, browser, root, close } = await startSite();
  t.after(close);
  const errors = [];
  async function open(context=ctx, path='') {
    const page = await context.newPage();
    page.setDefaultTimeout(5500);
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(root+path);
    await page.waitForFunction(()=>navigator.serviceWorker.controller);
    return page;
  }
  async function ready(page,c,quiz=false) {
    const el = page.locator(`[data-course="${c.id}"]`);
    await el.locator(quiz ? '.recall-options' : '.parallel-pair').waitFor();
    return el;
  }

  await t.test('四课八爻均可从研读或全卦爻卡进入，返回时保留原位置和注家', async () => {
    const page=await open();
    for (const c of courses) for (const id of c.sides) {
      const {num,pos,path}=side(id);
      const lesson = page.locator(`.folio[data-num="${num}"][data-pos="${pos}"]`);
      await page.goto(root+path);
      await lesson.getByRole('button',{name:'朱熹'}).click();
      await lesson.locator('.folio-forward').click();
      const pair = await ready(page,c);
      assert.equal(page.url(),root+c.path);
      assert.equal(await pair.locator('.pair-origin').getAttribute('href'),path);
      await pair.locator('.pair-origin').click();
      await lesson.waitFor();
      assert.equal(await lesson.locator('[data-school][aria-pressed=true]').innerText(),'朱熹');
      await lesson.locator('.folio-full').click();
      const card = page.locator('#li-'+(pos-1));
      await card.locator('a[href^="#/compare"]').click();
      await ready(page,c);
      assert.equal(await pair.locator('.pair-origin').getAttribute('href'),`#/gua/${num}/${pos}`);
      await pair.getByRole('link',{name:/试着回忆/}).click();
      await ready(page,c,true);
      await page.reload();
      await pair.locator('.pair-origin').click();
      await page.waitForFunction(id=>document.activeElement.id===id,'li-'+(pos-1));
      assert.equal(page.url(),root+`#/gua/${num}/${pos}`);
    }
    await page.close();
  });

  await t.test('断网后四课内容、两列选注、窄屏排版与首屏操作',async()=>{
    const page=await open();
    await ctx.setOffline(true);
    try {
      for (const c of courses) {
        await page.setViewportSize({width:1460,height:733});
        await page.goto(root+c.path);
        await page.reload();
        const pair=await ready(page,c);
        assert.equal(await pair.locator('.parallel-kicker [aria-current=page]').innerText(),c.title);
        assert.equal(await pair.locator('.parallel-kicker nav a').count(),4);
        assert.equal(await pair.locator('#pairDiff').isVisible(),false);
        const action=await pair.locator('.parallel-actions').boundingBox();
        assert(action.y + action.height <=733, c.id+' 首屏操作应可见，实际下沿 '+(action.y+action.height));
        const originals=c.sides.map(key=>side(key).line.text);
        assert.deepEqual(await pair.locator('.parallel-line').allTextContents(),originals);
        assert.deepEqual(await pair.locator('.parallel-side h2 a').evaluateAll(a=>a.map(x=>x.hash)),c.sides.map(k=>side(k).path));
        const illustration=await pair.locator('.parallel-scene').evaluate(async el=>{
          const src = getComputedStyle(el).backgroundImage.match(/url\("(.+?)"\)/)[1];
          const img=new Image();
          img.src=src;
          await img.decode();
          return new URL(src).pathname.split('/').pop();
        });
        assert.equal(illustration, c.id==='wheel'?'compare.webp':`compare-${c.id}.webp`);
        await page.setViewportSize({width:320,height:710});
        const [a,b]=await pair.locator('.parallel-side').evaluateAll(items=>items.map(el=>el.getBoundingClientRect().top));
        assert(b>a);
        await noOverflow(page);
        await pair.locator('[data-panel=pos]').click();
        if (c.id==='gates') {
          assert.equal(await pair.locator('#pairImages').isVisible(),false);
          await pair.locator('[data-xiang]').click();
        }
        assert.deepEqual(await pair.locator('.parallel-line').allTextContents(),originals);
        assert.deepEqual(await pair.locator('#pairImages .folio-image').allTextContents(),
          c.sides.map(key=>'《象》曰：'+side(key).line.xiang));
        assert.equal(await pair.locator('#pairImages .folio-image mark:visible').count(),2);
        await noOverflow(page);
        await pair.locator('[data-panel=notes]').click();
        assert.equal(await pair.locator('#pairDiff').isVisible(),false);
        if (c.id==='roots') {
          await pair.locator('.source-variant summary').click();
          assert.match(await pair.locator('.source-variant').innerText(),/貞吉亨.*征吉亨/);
        }
        for (const [i,key] of c.sides.entries()) {
          const {hex,pos}=side(key), notes=pair.locator('.parallel-notes').nth(i);
          const expected=hex.commentary.filter(n=>n.lineIndex===pos-1);
          assert.equal(await notes.locator('blockquote:visible').count(),3);
          assert.deepEqual(await notes.locator('h4').allTextContents(),expected.map(n=>n.school));
          assert.deepEqual(await notes.locator('blockquote p').allTextContents(),expected.map(n=>n.text));
          assert.deepEqual(await notes.locator('cite').allTextContents(),expected.map(n=>'《'+n.work+'》'+n.location.split(' · ')[0]));
        }
        assert.equal(await pair.locator('a[href*="github.com"]').count(),0);
        await noOverflow(page);
      }
    } finally { await ctx.setOffline(false);await page.close(); }
  });

  await t.test('手机点乾卦九五、键盘切九二，交换泰否两卦并支持静态模式',async()=>{
    const mobile = await browser.newContext({viewport:{width:320,height:710},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    try {
      const page=await open(mobile,'#/compare/dragon');
      await page.locator('[data-panel=pos]').tap();
      const plate=page.locator('.dragon-plate');
      const marker=plate.locator('i');
      const index = async()=>plate.evaluate(el=>{
        const line=el.querySelector('i').getBoundingClientRect();
        return [...el.querySelectorAll('rect')].reverse().findIndex(r=>Math.abs(r.getBoundingClientRect().y-line.y)<1)+1;
      });
      assert.equal(await index(),2);
      await plate.locator('label[for=dragon-5]').tap();
      assert.equal(await page.locator('#dragon-5').getAttribute('aria-pressed'),'true');
      assert.equal(await index(),5);
      assert.equal(await marker.evaluate(el=>el.getAnimations().length),0);
      await page.locator('#dragon-2').press('Enter');
      assert.equal(await index(),2);
      await page.locator('.parallel-kicker a[href="#/compare/roots"]').click();
      await ready(page,courses[3]);
      await page.locator('[data-panel=pos]').tap();
      const diagram=page.locator('.swap-demo');
      const arrangement=()=>diagram.locator('.swap-plate>div').evaluateAll(items=>items
        .sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top)
        .map(el=>el.querySelectorAll('rect').length));
      assert.deepEqual(await arrangement(),[6,3]);
      await diagram.locator('[data-swap]').tap();
      assert.deepEqual(await arrangement(),[3,6]);
      assert.match(await diagram.innerText(),/否卦 · 乾上坤下/);
      await noOverflow(page);
      await diagram.locator('[data-swap]').press('Space');
      assert.deepEqual(await arrangement(),[6,3]);
      assert.match(await diagram.innerText(),/泰卦 · 坤上乾下/);
      await page.reload();
      await page.locator('.parallel-pair').waitFor();
      await noOverflow(page);
    } finally {await mobile.close();}
  });

  await t.test('四题均可答错看原句并重答，同卦答案分爻记录，查看反馈不自动入队',async()=>{
    const fresh=await browser.newContext({viewport:{width:320,height:710}});
    try {
      const page=await open(fresh);
      await fresh.setOffline(true);
      const reviews=()=>page.evaluate(async()=>(await import('./js/store.js')).get().comparisonReviews);
      const seen={};
      for (const c of courses) {
        await page.goto(root+c.path+'/quiz');
        const quiz=await ready(page,c,true);
        assert.equal(await quiz.locator('.parallel-line:visible').count(),0);
        assert.deepEqual(await quiz.locator('[data-answer]').evaluateAll(options=>options.map(o=>o.dataset.answer)),c.sides);
        const correct=c.sides[c.correct], wrong=c.sides[1-c.correct];
        await quiz.locator(`[data-answer="${wrong}"]`).click();
        const feedback=await quiz.locator('.recall-result').innerText();
        assert.match(feedback,/再看原句/);
        assert(feedback.includes('你选') && feedback.includes('应选'));
        assert.equal(await quiz.locator('.recall-options .is-key').getAttribute('data-answer'),correct);
        const heading = await quiz.locator('h1').boundingBox();
        const controls = await quiz.locator('.recall-plan').boundingBox();
        assert(heading.y >= 62 && controls.y + controls.height <= 710);
        for (const id of c.sides) assert(feedback.includes(side(id).line[c.image?'xiang':'text']),c.id+' '+id);
        assert.equal(await quiz.locator('[data-schedule]').innerText(),'十分钟后再复习');
        assert.deepEqual(await reviews(),seen);
        await noOverflow(page);
        await quiz.locator('[data-retry]').click();
        assert.equal(await quiz.locator('#pairBody').isVisible(),false);
        await quiz.locator(`[data-answer="${correct}"]`).click();
        assert.match(await quiz.locator('.recall-result').innerText(),/答对了/);
        assert.equal(await quiz.locator('[data-schedule]').innerText(),'明天再复习');
        await quiz.locator('[data-schedule]').click();
        await quiz.locator('.recall-saved a').waitFor();
        const records=await reviews();
        seen[c.id]=records[c.id];
        assert.equal(seen[c.id].answer,correct);
        assert.equal(seen[c.id].next-seen[c.id].at,86400000);
        assert.deepEqual(records,seen);
        await noOverflow(page);
      }
      await page.goto(root+'#/lu');
      await page.reload();
      assert.equal(await page.locator('.ledger-courses li').count(),4);
      assert.equal(await page.locator('.ledger-courses li p').filter({hasText:'上次答对'}).count(),4);
      assert.deepEqual(await reviews(),seen);
      await noOverflow(page);
      const download=page.waitForEvent('download');
      await page.locator('[data-act=export]').click();
      const file=await download;
      const other=await browser.newContext();
      try {
        const restored=await open(other,'#/lu');
        await restored.locator('#importFile').setInputFiles(await file.path());
        assert.match(await restored.locator('.archive-preview tr').filter({hasText:'其中对读卡'}).innerText(),/0\s+4\s+4/);
        await restored.locator('[data-import=merge]').click();
        await restored.locator('.ledger-courses li p').filter({hasText:'上次答对'}).first().waitFor();
        assert.deepEqual(await restored.evaluate(async()=>(await import('./js/store.js')).get().comparisonReviews),seen);
      } finally {await other.close();}
    } finally {await fresh.close();}
  });

  await t.test('到期顺序不依赖课次，复习入口、错题排期及异常网址',async()=>{
    const fresh=await browser.newContext({reducedMotion:'reduce'});
    try {
      const page=await open(fresh,'#/lu');
      const data={comparisonReviews:{
        gates:{at:10,next:22,correct:true},dragon:{at:12,next:20,correct:false},
        roots:{at:13,next:25,correct:false},wheel:{at:1,next:50,correct:false}
      }};
      await page.locator('#importFile').setInputFiles({name:'复习.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
      await page.locator('[data-import=merge]').click();
      await page.locator('#dueCount').filter({hasText:'4'}).waitFor();
      assert.equal(await page.locator('.ledger-quiz.is-due').count(),4);
      assert.equal(await page.locator('#reviewJump').getAttribute('href'),'#/compare/dragon/quiz');
      assert.match(await page.locator('#reviewJump').innerText(),/对读 4/);
      await page.locator('.brand').click();
      await page.locator('.atlas-stats a').filter({hasText:'4 张待复习'}).click();
      await ready(page,courses[1],true);
      await page.locator('[data-answer="1:2"]').click();
      await page.locator('[data-schedule]').click();
      await page.locator('.recall-saved a').click();
      await page.locator('#dueCount').filter({hasText:'3'}).waitFor();
      assert.equal(await page.locator('#reviewJump').getAttribute('href'),'#/compare/gates/quiz');
      const state=()=>page.evaluate(async()=>(await import('./js/store.js')).get().comparisonReviews);
      const checked=await state();
      assert.equal(checked.dragon.next-checked.dragon.at,600000);
      for (const key of ['wheel','roots','gates']) assert.deepEqual(checked[key],data.comparisonReviews[key]);
      for(const bad of ['#/compare/unknown','#/compare/roots/quiz/extra','#/compare/gates?from=gua-63-1']) {
        await page.goto(root+bad);
        await page.locator('.reading-error').waitFor();
        assert.equal(await page.locator('[data-answer]').count(),0);
        assert.deepEqual(await state(),checked);
      }
    } finally {await fresh.close();}
  });
  await t.test('保存复习时间失败时保留反馈，恢复存储后可以重试', async () => {
    const fresh = await browser.newContext();
    try {
      const page = await open(fresh,'#/compare/dragon/quiz');
      await page.locator('[data-answer="1:2"]').click();
      // 只在隔离档案里让一次写入失败，不触碰真实的读者数据。
      await page.evaluate(() => {
        const write=Storage.prototype.setItem;
        Storage.prototype.setItem=function(key, value) {
          if (key === 'yixiang.v1') {
            Storage.prototype.setItem=write;
            throw new DOMException('配额不足','QuotaExceededError');
          }
          return write.call(this,key,value);
        };
      });
      const submit=page.locator('[data-schedule]');
      await submit.click();
      assert.match(await page.locator('.recall-saved').innerText(),/未保存/);
      assert.match(await page.locator('.recall-result').innerText(),/應選|应选/);
      assert.equal(await page.evaluate(async()=>(await import('./js/store.js')).get().comparisonReviews.dragon),undefined);
      await submit.click();
      await page.locator('.recall-saved a').click();
      await page.locator('.ledger-courses li').filter({hasText:'上次答错'}).waitFor();
      assert.equal(await page.locator('.ledger-courses li p').filter({hasText:'下次'}).count(),1);
    } finally { await fresh.close(); }
  });
  assert.deepEqual(errors,[]);
});
