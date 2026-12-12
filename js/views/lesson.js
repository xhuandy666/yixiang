// 专题研读复用正式发布的爻辞、选注、摘录和爻注。地址用 1–6，语料用 0–5。
import { annotate, hexSvg, pad2 } from '../engine.js';
import { getHex } from '../corpus.js';
import { variantHTML } from '../sources.js';

const focusLines = { 63: 0, 64: 1 };
const lessonUrl = (num, i = focusLines[num]) => `#/lesson/${num}/${i + 1}`;
const title = n => n === 63 ? '第六十三卦' : '第六十四卦';

function imageText(h, i) {
  return `<p class="folio-image">《象》曰：${annotate(h.lines[i].xiang, h.num, `lines.${i}.xiang`)}</p>`;
}

function quote(c) {
  return `<blockquote class="folio-quote"><p>${c.text}</p>
    <cite>《${c.work}》${c.location?.split(' · ')[0] || ''}</cite></blockquote>`;
}

// 与图谱共用六位编码，图形从上到下排；键盘从初爻开始。
function hexPlate(h, idx, interactive = true) {
  const controls = interactive ? h.lines.map((l,i) => `
    <a href="${lessonUrl(h.num,i)}" data-pick-line="${i}" aria-label="读${l.title}，${l.yang?'阳':'阴'}爻"
      ${i===idx ? 'aria-current="step"' : ''}><span>${l.title}</span></a>`).join('') : '';
  return `<div class="folio-symbol" data-selected="${idx}">
    ${hexSvg(h.bits,{width:300,lineH:22,gap:41})}
    ${interactive ? `<nav aria-label="选择研读爻位">${controls}</nav>` : ''}
  </div>`;
}

function illuminate(root) {
  for (const plate of root.querySelectorAll('.folio-symbol')) {
    const y = (5 - Number(plate.dataset.selected)) * 63;
    plate.querySelectorAll(`rect[y="${y}"]`).forEach(r => r.classList.add('selected-stroke'));
  }
}

export function renderLesson({num,pos,Store}) {
  const h = getHex(num), i = pos-1, l = h.lines[i];
  const pair = i === focusLines[num];
  const notes = h.commentary.filter(x=>x.lineIndex===i);
  const active = Math.max(0,notes.findIndex(n=>n.school==='程颐'));
  const kept = Store.get().excerpts.includes(`${num}:${i}`);
  const intro = pair ? l.plain.split('。')[0]+'。' : l.plain;
  const html = `<article class="folio">
    <div class="folio-plate">
      <div class="folio-etch" aria-hidden="true"></div>
      ${hexPlate(h,i)}
      <div class="folio-caption">${h.upper.name}上 · ${h.lower.name}下</div>
    </div>
    <div class="folio-copy">
      <div class="folio-top"><a href="#/gua/${num}">${title(num)}</a>
        <a href="${lessonUrl(num===63?64:63)}">${num===63?'未济九二 →':'← 既济初九'}</a></div>
      <div class="folio-title"><h1>${h.full}</h1><button data-seal="${num}" class="seal gua-title__seal folio-seal ${Store.isCollected(num)?'is-pressed':''}"
        aria-pressed="${Store.isCollected(num)}" aria-label="${Store.isCollected(num)?'撤下印章':'盖上印章，收入研习录'}">易</button></div>
      <div class="folio-line"><b>${l.title}</b><span>自下第${'一二三四五六'[i]}爻 · ${l.yang?'阳':'阴'}爻</span></div>
      <p class="folio-words">${annotate(l.text, h.num, `lines.${i}.text`)}</p>
      ${imageText(h,i)}
      <div class="folio-plain"><h2>本站白话</h2><p>${intro}</p></div>
      ${notes.length ? `<section class="folio-schools" aria-label="本爻选注">
        <div class="folio-tabs" role="group" aria-label="切换注家"><h2>三家注疏</h2>
        ${notes.map((c,k)=>`<button data-school="${k}" aria-controls="folioNote" aria-pressed="${k===active}">${c.school}</button>`).join('')}</div>
        <div id="folioNote" aria-live="polite">${quote(notes[active])}</div>
      </section>` : `<section class="folio-think"><h2>研读</h2><p>${l.apply}</p></section>`}
      <div class="folio-links">
        <a class="folio-forward" href="${pair?'#/compare':lessonUrl(num,(i+1)%6)}">${pair?'对读'+(num===63?'未济九二':'既济初九'):(i===5?'回到初爻':'下一爻 · '+h.lines[i+1].title)}　→</a>
        <a href="#/gua/${num}/${pos}">查看全卦</a>
      </div>
      ${variantHTML(num, `lines.${i}.xiang`)}${variantHTML(num, `lines.${i}.text`)}
      <div class="folio-actions">
        <a href="#/bian/${num}/${pos}">变此爻 · ${getHex(l.bian).name}</a>
        <button data-keep aria-pressed="${kept}">${kept?'已摘录':'摘录爻辞'}</button>
        <button data-write aria-expanded="false" aria-controls="lessonNote">${Store.lineNoteOf(num,i)?'查看批注':'记一笔'}</button>
      </div>
      <div id="lessonNote" hidden><textarea rows="3" aria-label="${h.name}${l.title}批注" placeholder="写下对这句爻辞的理解…"></textarea></div>
      <div class="folio-status" role="status"></div>
      <details class="folio-guide"><summary>初、九、六怎么读？</summary>
       <p>六条线从下往上读。整条为阳，称九；断开的为阴，称六。最下一爻叫初爻，最上一爻叫上爻。${l.title}是从下数第${'一二三四五六'[i]}条，是${l.yang?'阳':'阴'}爻。</p>
       <p>点卦画换爻位，点「变此爻」才改变阴阳。批注和摘录仅存本机。</p>
      </details>
    </div>
  </article>`;
  return {html,after() {
    const el=document.querySelector('.folio');
    const status=el.querySelector('.folio-status');
    illuminate(el);
    el.querySelector('.folio-symbol nav').addEventListener('keydown', event=>{
      const link=event.target.closest('[data-pick-line]');
      if (!link || !['ArrowUp','ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      const index=Number(link.dataset.pickLine);
      const next=Math.max(0,Math.min(5,index+(event.key==='ArrowUp'?1:-1)));
      el.querySelector(`[data-pick-line="${next}"]`).focus();
    });
    Store.touch(num);
    if (!Store.saveLesson({num,pos,at:Date.now()})) status.textContent='本机未能保存阅读位置，请检查存储空间。';
    el.querySelectorAll('[data-school]').forEach(b=>b.onclick=()=>{
      el.querySelectorAll('[data-school]').forEach(t=>t.setAttribute('aria-pressed',String(t===b)));
      el.querySelector('#folioNote').innerHTML=quote(notes[Number(b.dataset.school)]);
    });
    const keep=el.querySelector('[data-keep]');
    keep.onclick=()=>{
      if (!Store.toggleExcerpt(num,i)) {status.textContent='保存失败，请导出备份。';return;}
      const on=Store.get().excerpts.includes(`${num}:${i}`);
      keep.setAttribute('aria-pressed',String(on));keep.textContent=on?'已摘录':'摘录爻辞';
      status.textContent=on?'已保存到本机研习录。':'已取消摘录。';
    };
    const write=el.querySelector('[data-write]'),box=el.querySelector('#lessonNote'),input=box.querySelector('textarea');
    input.value=Store.lineNoteOf(num,i)||'';
    write.onclick=()=>{
      box.hidden=!box.hidden;
      write.setAttribute('aria-expanded',String(!box.hidden));
      write.textContent=!box.hidden?'收起批注':input.value?'查看批注':'记一笔';
      if (!box.hidden) input.focus();
    };
    input.oninput=()=>{status.textContent=Store.setLineNote(num,i,input.value)?'批注已保存到本机。':'写入失败，请先复制批注。'};
  }};
}

function compareSide(h,i) {
  const l=h.lines[i];
  const same=l.text.split('，')[0], rest=l.text.slice(same.length);
  const ending=rest.match(/(无咎|貞吉)。$/)?.[1];
  return `<article class="parallel-side">
    <h2><span>${pad2(h.num)}</span>　<a href="${lessonUrl(h.num)}">${h.full} · ${l.title}</a></h2>
    <p class="parallel-line"><em>${same}</em>${ending?rest.replace(ending,`<u>${ending}</u>`):rest}</p>
    <p class="parallel-plain">${l.plain.split('。')[0]}。</p>
    <div class="parallel-pos" hidden>${hexPlate(h,i,false)}
      <div><h3>${l.title} · ${i===0?'下卦之始':'下卦之中'}</h3>${imageText(h,i)}</div></div>
    <section class="parallel-notes" hidden><h3>${h.name}${l.title} · 选注</h3>
    ${h.commentary.filter(n=>n.lineIndex===i).map(c=>`<h4>${c.school}</h4>${quote(c)}`).join('')}
    ${variantHTML(h.num, `lines.${i}.xiang`)}</section>
  </article>`;
}

export function renderComparison({ Store, quiz }) {
  const a=getHex(63), b=getHex(64);
  const html=`<section class="parallel">
    <header><div class="parallel-kicker">同句对读</div><h1>${quiz?'哪一爻以「貞吉」收尾？':'同是曳轮，何以不同？'}</h1></header>
    <div class="parallel-scene" role="img" aria-label="取象示意，岸边的木轮与涉水的狐狸。狐见未济卦辞及朱熹的既济初九注。"></div>
    ${quiz?`<div class="recall">
      <p>两句都从「曳其輪」开始。凭记忆选出一爻。</p>
      <div><button data-answer="63">既济 · 初九</button><button data-answer="64">未济 · 九二</button></div>
      <p tabindex="-1" class="recall-result" role="status"></p>
    </div>`:''}
    <div id="pairBody" ${quiz?'hidden':''}>
      <div class="parallel-pair">${compareSide(a,0)}${compareSide(b,1)}</div>
      <div class="parallel-actions">
        <button class="jade" data-panel="pos" aria-expanded="false">看两爻的位置　→</button>
        <button data-panel="notes" aria-expanded="false">查阅注疏</button>
      </div>
      <div class="parallel-more">
        <p><b>本站解读</b>　既济初九说「无咎」，程颐着眼于才渡过时能停下来。未济九二说「貞吉」，小象特别点出「中」，九二正处下卦的中间。读两句时，留意动作相同，处境和判断各有不同。</p>
        <p class="parallel-credit">图为取象示意。狐狸见于<a href="#/gua/64">未济卦辞</a>及朱熹的既济初九注。</p>
        <div class="folio-links"><a href="#/lesson/63/1">读既济初九</a><a href="#/lesson/64/2">读未济九二</a>
          <a href="#/transform/63/cuo">看错、综、互</a>
          <a class="folio-forward" href="${quiz?'#/compare':'#/compare/quiz'}">${quiz?'返回对读':'试着回忆'} →</a></div>
      </div>
    </div>
  </section>`;
  return {html,after(){
    const root=document.querySelector('.parallel'),body=root.querySelector('#pairBody');
    illuminate(root);
    root.querySelectorAll('[data-panel]').forEach(button=>button.onclick=()=>{
      const opening=button.getAttribute('aria-expanded')!=='true';
      for (const b of root.querySelectorAll('[data-panel]')) {
        const active=opening && button===b;
        b.setAttribute('aria-expanded',String(active));
        b.textContent=b.dataset.panel==='pos'?(active?'收起爻位':'看两爻的位置　→'):(active?'收起注疏':'查阅注疏');
        root.querySelectorAll('.parallel-'+b.dataset.panel).forEach(el=>el.hidden=!active);
      }
      root.querySelector('.parallel-pair').scrollIntoView({block:'start',behavior:'instant'});
    });
    root.querySelectorAll('[data-answer]').forEach(b=>b.onclick=()=>{
      const correct=b.dataset.answer==='64';
      root.querySelectorAll('[data-answer]').forEach(el=>{el.disabled=true;el.setAttribute('aria-pressed',String(el===b))});
      const result=root.querySelector('.recall-result');
      result.textContent=(correct?'答对了。':'再看一次。')+'未济九二是「貞吉」，既济初九是「无咎」。';
      body.hidden=false;
      const review=document.createElement('button');
      review.className='jade';
      review.textContent=correct?'明天再复习':'十分钟后再复习';
      result.after(review);
      review.onclick=()=>{
        const at=Date.now(), next=at+(correct?86400000:600000);
        if (Store.saveLessonReview({at,next,correct})) {
          review.replaceWith(Object.assign(document.createElement('a'),{href:'#/lu',textContent:'已加入研习录 · 查看复习时间 →'}));
        } else result.textContent='写入失败，请检查本机存储。';
      };
      result.focus({preventScroll:true});
      root.querySelector('.recall').scrollIntoView({block:'start',behavior:'instant'});
    });
  }};
}
