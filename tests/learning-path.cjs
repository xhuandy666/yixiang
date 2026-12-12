// 从正式静态包点完入门课。期望卦画取自发布语料，不调用课程判定函数。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const book = require('../data/hexagrams.json');
const { startSite } = require('./site-fixture.cjs');

const names = ['yin-yang','trigrams','combine','positions','texts','change'];
const stroke = (page,i) => page.locator(`button.learn-stroke[data-do="line-${i}"]`);
const choose = (page,bits) => page.locator(`[data-do="tri-${bits}"]`);
const board = page => page.locator('.learn-stroke').evaluateAll(rows=>rows.map(el=>el.dataset.bit).join(''));
const at = (page,id,step) => page.locator(`[data-unit="${id}"]${step===undefined?'':'[data-step="'+step+'"]'}`).waitFor();
const state = page => page.evaluate(async () => (await import('./js/store.js')).get());
const next = async (page,id) => {
  await page.locator('.learn-next .learn-main').click();
  await at(page,id);
};
const fits = async page => {
  const [content,viewport] = await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
  assert.equal(content,viewport,page.url());
};

test('学易入门与六十四卦实练', {timeout:120000}, async t=>{
  const {ctx,root,close,browser}=await startSite();
  t.after(close);
  const errors=[];
  const open=async (context,path='')=>{
    const page=await context.newPage();
    page.on('pageerror',err=>errors.push(err.message));
    page.setDefaultTimeout(4500);
    await page.goto(root+path);
    await page.waitForFunction(()=>navigator.serviceWorker.controller);
    return page;
  };

  await t.test('第一次入门，断网完成六课，接入渐卦，个人笔记、续读和自评独立',async()=>{
    const page=await open(ctx);
    try {
      await page.setViewportSize({width:1460,height:733});
      assert.equal(await page.locator('.home-links a').count(),2);
      assert.match(await page.locator('.home-read').innerText(),/开始研读/);
      await page.goto(root+'#/lesson/1/2');
      await page.locator('[data-school="1"]').click();
      await page.locator('[data-write]').click();
      await page.locator('#lessonNote textarea').fill('这条笔记应保持原样');
      const {learning,...before}=await state(page);
      assert.deepEqual(learning,{last:null,pages:{}});
      await ctx.setOffline(true);
      await page.getByRole('link',{name:'入门',exact:true}).click();
      await at(page,names[0],0);
      assert.equal(page.url(),root+'#/learn/yin-yang');
      assert.equal(await board(page),'1');
      await stroke(page,0).press('Enter');
      assert.equal(await board(page),'0');
      await page.reload();
      await at(page,names[0],1);
      assert.equal(await board(page),'0');
      await page.locator('[data-shortcut]').click();
      await at(page,names[0],2);
      await next(page,names[1]);
      assert.equal(await page.locator('.learn-eight>div').count(),8);
      assert.equal(await board(page),'111');
      await stroke(page,0).focus();
      await page.keyboard.press('ArrowUp');
      assert(await stroke(page,1).evaluate(el=>el===document.activeElement));
      await page.keyboard.press('Space');
      assert.equal(await board(page),'101');
      assert.match(await page.locator('.learn-caption').innerText(),/离/);
      await page.locator('[data-nav=lu]').click();
      const resume=page.locator('.ledger-learn a');
      assert.equal(await resume.getAttribute('href'),'#/learn/trigrams');
      assert.match(await page.locator('.ledger-learn').innerText(),/已完成 1/);
      await resume.click();
      await at(page,'trigrams',1);
      for (const i of [0,2,1]) await stroke(page,i).click();
      assert.equal(await board(page),'010');
      await next(page,'combine');
      await page.locator('[data-part=upper]').selectOption('010');
      await at(page,'combine',1);
      assert.equal(await board(page),'101010');
      assert.equal(await page.locator('.learn-caption').innerText(),'水火既济');
      await page.locator('[data-do=swap]').click();
      assert.equal(await page.locator('.learn-caption').innerText(),'火水未济');
      await next(page,'positions');
      await stroke(page,3).click();
      await at(page,'positions',0);
      assert.match(await page.locator('.learn-feedback').innerText(),/六四/);
      for (const [i,title] of [[0,'初九'],[1,'六二'],[4,'九五'],[5,'上六']]) {
        await stroke(page,i).click();
        assert((await page.locator('.learn-caption').innerText()).includes(title));
      }
      await next(page,'texts');
      const ji=book[62], first=ji.lines[0];
      assert.deepEqual(await page.locator('.learn-extract button span+span').allTextContents(),
        [ji.text.gua,'初九：'+first.text,'《象》曰：'+first.xiang,first.plain]);
      assert.equal(await page.locator('.learn-extract mark').count(),0);
      await page.locator('[data-do=plain]').click();
      await at(page,'texts',0);
      for(const word of ['gua','yao','xiang','plain']) await page.locator('[data-do='+word+']').click();
      assert.deepEqual(await page.locator('.learn-extract mark').allTextContents(),['曳其輪','无咎','曳其輪','无咎']);
      assert.equal(await page.locator('[data-do=yao] span+span').textContent(),'初九：'+first.text);
      await next(page,'change');
      for(const i of [3,4,5,2,1,0]) {
        await stroke(page,i).click();
        const bits=ji.bits.split('');
        bits[i]=bits[i]==='1'?'0':'1';
        const target=book.find(h=>h.bits===bits.join(''));
        assert.equal(await board(page),target.bits);
        assert((await page.locator('.learn-caption').innerText()).includes(target.full));
        assert.equal(await page.locator('.learn-note a').getAttribute('href'),'#/bian/63/'+(i+1));
      }
      assert.equal(await board(page),'001010');
      assert.match(await page.locator('.learn-caption').innerText(),/水山蹇/);
      assert.match(await page.locator('.learn-heading').innerText(),/已完成 6/);
      await next(page,'practice/53');
      await choose(page,'001').click();
      await choose(page,'011').click();
      await stroke(page,0).click();
      await at(page,'practice/53',3);
      assert.equal(await page.locator('.learn-passage h2+p').innerText(),book[52].lines[0].text);
      await stroke(page,4).click();
      assert.match(await page.locator('.learn-task').innerText(),/现在读渐卦九五/);
      assert.equal(await page.locator('.learn-passage a').getAttribute('href'),'#/lesson/53/5');
      await stroke(page,0).click();
      const {learning:learned,...after}=await state(page);
      assert.equal(Object.values(learned.pages).filter(p=>p.passed).length,7);
      assert.deepEqual(after,before);
      await page.locator('.brand').click();
      assert.match(await page.locator('.home-read').innerText(),/续读乾.*九二/);
      await page.goto(root+'#/learn/practice/53');
      await at(page,'practice/53',3);
      await page.locator('.learn-passage a').click();
      await page.locator('.folio[data-num="53"][data-pos="1"]').waitFor();
      assert.equal((await state(page)).lesson.last.num,53);
    } finally {await ctx.setOffline(false);await page.close();}
  });

  await t.test('全书所有上下卦搭配，三爻作图可以画全八种经卦',async()=>{
    const page=await open(ctx,'#/learn/trigrams');
    try {
      const set=new Set([await board(page)]);
      for(const i of [0,1,0,2,0,1,0]) {
        await stroke(page,i).click();
        set.add(await board(page));
        assert.equal(await page.locator('.learn-eight .is-current').count(),1);
      }
      assert.equal(set.size,8);
      await page.goto(root+'#/learn/combine');
      await at(page,'combine');
      for(const h of book) {
        await page.locator('[data-part=lower]').selectOption(h.bits.slice(0,3));
        await page.locator('[data-part=upper]').selectOption(h.bits.slice(3));
        assert.equal(await board(page),h.bits);
        assert.equal(await page.locator('.learn-caption').innerText(),h.full);
        assert.equal(await page.locator('.learn-note a').getAttribute('href'),'#/gua/'+h.num);
      }
    } finally {await page.close();}
  });

  await t.test('手机断网逐一练习 64 卦，错选不前进，原句、白话和链接仍匹配正确爻位',async()=>{
    const phone=await browser.newContext({viewport:{width:320,height:710},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    try{
      const page=await open(phone,'#/learn/practice');
      await page.locator('.learn-book').first().waitFor();
      assert.equal(await page.locator('.learn-book a').count(),64);
      await fits(page);
      await phone.setOffline(true);
      await page.reload();
      for (const h of book) {
        const key='practice/'+h.num;
        await page.goto(root+'#/learn/'+key);
        await at(page,key,0);
        await fits(page);
        assert.equal(await board(page),h.bits);
        assert.equal(await page.locator('.learn-stroke.in-group').count(),3);
        const lo=h.bits.slice(0,3),hi=h.bits.slice(3);
        if(h.num===1) {
          await choose(page,'000').tap();
          await at(page,key,0);
          assert.match(await page.locator('.learn-feedback').innerText(),/坤/);
          const feedback=await page.locator('.learn-feedback').boundingBox();
          const prompt=await page.locator('.learn-task').boundingBox();
          assert(feedback.y+feedback.height<=710 && prompt.y>=62,'触控选错应能同时看清问题和解释');
        }
        await choose(page,lo).tap();
        await at(page,key,1);
        await choose(page,hi).tap();
        await at(page,key,2);
        // 从读者看到的爻题推算位置，不借用练习的出题代码。
        const task=await page.locator('.learn-task').innerText();
        const i=['初','二','三','四','五','上'].findIndex(label=>task.includes(label+'九')||task.includes(label+'六')||task.includes('九'+label)||task.includes('六'+label));
        assert(i>=0,task);
        await stroke(page,(i+1)%6).tap();
        await at(page,key,2);
        await stroke(page,i).tap();
        await at(page,key,3);
        await fits(page);
        const l=h.lines[i];
        assert.equal(await page.locator('.learn-passage h2+p').textContent(),l.text);
        assert.equal(await page.locator('.learn-passage h2+p+p').textContent(),'《象》曰：'+l.xiang);
        assert.equal(await page.locator('.learn-passage details p').textContent(),l.plain);
        assert.equal(await page.locator('.learn-passage a').getAttribute('href'),`#/lesson/${h.num}/${i+1}`);
      }
      await page.locator('.learn-next a').tap();
      await page.locator('.learn-all').waitFor();
      assert.equal(await page.locator('.learn-book a.passed').count(),64);
      await page.reload();
      await page.locator('.learn-all').waitFor();
      assert.deepEqual((await state(page)).readLines,{});
      assert.deepEqual((await state(page)).cards,{});
    }finally{await phone.close();}
  });
  await t.test('中途入门进度可导出、预览、跨档案合并，错误地址不篡改上次学习位置',async()=>{
    const one=await browser.newContext(),two=await browser.newContext();
    try{
      const page=await open(one,'#/learn/yin-yang');
      await stroke(page,0).click();
      await stroke(page,0).click();
      await next(page,'trigrams');
      await stroke(page,1).click();
      const saved=(await state(page)).learning;
      assert.equal(saved.pages.trigrams.step,1);
      for(const bad of ['#/learn/unknown','#/learn/practice/65','#/learn/practice/3/1']) {
        await page.goto(root+bad);
        await page.locator('.reading-error').waitFor();
        assert.deepEqual((await state(page)).learning,saved);
      }
      await page.goto(root+'#/lu');
      const download=page.waitForEvent('download');
      await page.locator('[data-act=export]').click();
      const file=await download;
      const other=await open(two,'#/lu');
      await other.locator('#importFile').setInputFiles(await file.path());
      const counts=other.locator('.archive-preview tr').filter({hasText:'入门 / 实练'});
      assert.match(await counts.innerText(),/0课 \/ 0卦\s+1课 \/ 0卦\s+1课 \/ 0卦/);
      await other.locator('[data-import=merge]').click();
      await other.locator('.ledger-learn a[href="#/learn/trigrams"]').click();
      await at(other,'trigrams',1);
      assert.deepEqual((await state(other)).learning,saved);
      await other.locator('[data-do=restart]').click();
      await at(other,'trigrams',0);
      assert.equal(await board(other),'111');
      assert.equal((await state(other)).learning.pages['yin-yang'].passed,true);
    }finally{await one.close();await two.close();}
  });

  await t.test('首次保存失败不丢当前画法，重试后可重开；导航、夜间和静态模式可用',async()=>{
    const mobile=await browser.newContext({viewport:{width:320,height:710},hasTouch:true,isMobile:true});
    try{
      const page=await open(mobile);
      await page.getByRole('link',{name:'入门',exact:true}).tap();
      await at(page,'yin-yang',0);
      await page.evaluate(()=>{
        const set=Storage.prototype.setItem;
        Storage.prototype.setItem=function(key,data){
          if (key==='yixiang.v1'){
            Storage.prototype.setItem=set;
            throw new DOMException('配额不足','QuotaExceededError');
          }
          return set.call(this,key,data);
        };
      });
      await stroke(page,0).tap();
      await page.getByRole('button',{name:'重试保存'}).waitFor();
      assert.equal(await board(page),'0');
      assert.equal((await state(page)).learning.pages['yin-yang'].step,0);
      await page.locator('[data-do=retry]').tap();
      assert.equal(await page.locator('.learn-warning').count(),0);
      await page.reload();
      await at(page,'yin-yang',1);
      assert.equal(await board(page),'0');
      await page.locator('[data-act=sky]').tap();
      await page.locator('[data-pick=night]').tap();
      await page.locator('[data-act=sky]').tap();
      await page.locator('[data-calm-toggle]').tap();
      await page.keyboard.press('Escape');
      await page.emulateMedia({reducedMotion:'reduce'});
      for(const id of [...names,'practice']){
        await page.getByRole('combobox',{name:'选择入门课程'}).selectOption(id);
        if(id==='practice') await page.locator('.learn-atlas').waitFor();
        else await at(page,id);
        await fits(page);
        if (id==='combine') {
          await page.locator('[data-part=upper]').selectOption('010');
          await page.locator('[data-do=swap]').tap();
          await at(page,'combine',2);
          assert.equal(await page.locator('.learn-figure').evaluate(el=>el.getAnimations({subtree:true}).length),0);
        }
      }
      await page.getByRole('combobox',{name:'选择入门课程'}).selectOption('change');
      await stroke(page,0).tap();
      assert.equal(await page.locator('.learn-next a').getAttribute('href'),'#/learn/yin-yang');
      const nextRect=await page.locator('.learn-next a').boundingBox();
      assert(nextRect.y+nextRect.height<=710,'跳课也能看到下一步');
      await page.getByRole('combobox',{name:'选择入门课程'}).selectOption('practice');
      await page.locator('.learn-atlas>.learn-main').tap();
      await at(page,'practice/53',0);
      const rect=await page.locator('.learn-eight').boundingBox();
      assert(rect.y+rect.height<=710,'八个经卦均应在窄屏首屏内');
      await choose(page,'001').tap();
      await choose(page,'011').tap();
      await stroke(page,0).tap();
      await at(page,'practice/53',3);
      const top=await stroke(page,5).locator('.learn-bar').boundingBox();
      const rail=await page.locator('.rail').boundingBox();
      assert(top.y>=rail.y+rail.height,'渐初六完成后最上面一爻也应可见');
      const link=await page.locator('.learn-passage a').boundingBox();
      assert(link.y>=62 && link.y+link.height<=710,'完成实练后可直接打开研读');
    }finally{await mobile.close();}
  });
  await t.test('宽窄切换时导航入口不重叠，爻辞和小象的对应词不拆行',async()=>{
    const sized=await browser.newContext({reducedMotion:'reduce'});
    const page=await open(sized,'#/learn/texts');
    try {
      await at(page,'texts',0);
      for(const word of ['gua','yao','xiang','plain']) await page.locator('[data-do='+word+']').click();
      await at(page,'texts',4);
      for (const width of [320,360,375,390,414,660,661,768,920,921,1024,1140,1280,1460]) {
        await page.setViewportSize({width,height:760});
        await fits(page);
        assert.equal(await page.getByRole('link',{name:'入门',exact:true}).count(),1);
        const bars=await page.locator('.rail .brand,.rail [data-nav],.rail__tools,.rail__menu')
          .evaluateAll(elements=>elements.map(el=>el.getBoundingClientRect()).filter(r=>r.width>0)
          .sort((a,b)=>a.left-b.left).map(r=>[r.left,r.right]));
        for (let i=1;i<bars.length;i++) assert(bars[i][0]>=bars[i-1][1]-1,`${width}px 导航重叠`);
        assert.deepEqual(await page.locator('.learn-extract mark').evaluateAll(items=>
          items.map(el=>el.getClientRects().length)),[1,1,1,1]);
        const help=await page.locator('.learn-help summary').boundingBox();
        const other=await page.locator('.learn-note>div').boundingBox();
        assert(help.x+help.width <= other.x,`${width}px 提示与研读入口重叠`);
      }
    }finally{await sized.close();}
  });

  assert.deepEqual(errors,[]);
});
