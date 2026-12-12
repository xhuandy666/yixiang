// 全书研读和同句对读共用爻画、底本原句及爻位批注。
import { annotate, hexSvg, pad2 } from '../engine.js';
import { allHex, getHex } from '../corpus.js';
import { adjacentLine, lessonHref, ordinal } from '../reading.js';
import { variantHTML } from '../sources.js';
import { studyControls, wireStudy } from './study.js';

const positions = '一二三四五六';
const paired = {
  '63:1': { num: 64, pos: 2 },
  '64:2': { num: 63, pos: 1 },
};

// 小屏优先按原有句读折行。短句是一组，特别长的分句仍可在组内自然换行。
function lineText(h, i) {
  return h.lines[i].text.split(/(?<=[，。；！？])/u).map(part =>
    `<span class="folio-phrase">${annotate(part, h.num, `lines.${i}.text`)}</span>`
  ).join('');
}

function imageText(h, i) {
  // 避免释义按钮让短引文中的左引号单独留在上一行。
  const text = h.lines[i].xiang.split(/(「[^「」]{1,10}」[、，。]?)/u).map((part, k) => {
    const phrase = annotate(part, h.num, `lines.${i}.xiang`);
    return k % 2 ? `<span class="folio-phrase">${phrase}</span>` : phrase;
  }).join('');
  return `<p class="folio-image">《象》曰：${text}</p>`;
}

function quote(c) {
  return `<blockquote class="folio-quote"><p>${c.text}</p>
    <cite>《${c.work}》${c.location?.split(' · ')[0] || ''}</cite></blockquote>`;
}

function commentaryHTML(line, notes, active) {
  if (!notes.length) {
    return `<section class="folio-think"><h2>研读提示</h2><p>${line.apply}</p></section>`;
  }
  if (notes.length === 1) {
    return `<section class="folio-schools"><h2>${notes[0].school}选注</h2>${quote(notes[0])}</section>`;
  }
  return `<section class="folio-schools" aria-label="本爻选注">
    <div class="folio-tabs" role="group" aria-label="切换注家">
      <h2>${notes.length === 3 ? '三家注疏' : '历代选注'}</h2>
      ${notes.map((c, k) => `<button type="button" data-school="${k}" aria-controls="folioNote" aria-pressed="${k === active}">${c.school}</button>`).join('')}
    </div>
    <div id="folioNote" aria-live="polite">${quote(notes[active])}</div>
  </section>`;
}

// 自上而下画图，自下而上排列可聚焦的爻位。
const plateSize = { width: 300, lineH: 22, gap: 41 };
function hexPlate(h, idx, interactive = true) {
  const controls = interactive ? h.lines.map((l, i) => `
    <a href="${lessonHref(h.num, i + 1)}" data-pick-line="${i}" aria-label="读${l.title}，${l.yang ? '阳' : '阴'}爻"
      ${i === idx ? 'aria-current="step"' : ''}><span>${l.title}</span></a>`).join('') : '';
  return `<div class="folio-symbol" data-selected="${idx}">
    ${hexSvg(h.bits, plateSize)}
    ${interactive ? `<nav aria-label="选择研读爻位">${controls}</nav>` : ''}
  </div>`;
}

function illuminate(root) {
  for (const plate of root.querySelectorAll('.folio-symbol')) {
    const y = (5 - Number(plate.dataset.selected)) * (plateSize.lineH + plateSize.gap);
    plate.querySelectorAll(`rect[y="${y}"]`).forEach(r => r.classList.add('selected-stroke'));
  }
}

function hexPicker(num) {
  return `<label class="folio-picker">
    <span aria-hidden="true">${ordinal(num)}</span>
    <select aria-label="切换研读卦">
      ${allHex().map(h => `<option value="${h.num}" ${h.num === num ? 'selected' : ''}>${pad2(h.num)}　${h.full}</option>`).join('')}
    </select>
  </label>`;
}

function stepLink(num, pos, offset, compact) {
  const dest = adjacentLine(num, pos, offset);
  const prev = offset < 0;
  if (!dest) return prev ? '' : '<a class="folio-end" href="#/atlas">返回图谱 →</a>';
  const h = getHex(dest.num);
  const line = h.lines[dest.pos - 1];
  const same = num === dest.num;
  const prompt = (prev ? '上一' : '下一') + (same ? '爻' : '卦');
  const name = same ? line.title : h.name + line.title;
  return `<a rel="${prev ? 'prev' : 'next'}" href="${lessonHref(dest.num, dest.pos)}"
    aria-label="${prompt}，${h.name}${line.title}">${prev ? '← ' : ''}${prompt}${compact ? '' : `<span> · ${name}</span>`}${prev ? '' : ' →'}</a>`;
}

function readingGuide(line, index) {
  return `<details class="folio-guide"><summary>初、九、六怎么读？</summary>
    <p>六爻从下往上读。整条是阳爻，叫「九」，中间断开的是阴爻，叫「六」。最下面称「初」，最上面称「上」。</p>
    <p>现在是自下第${positions[index]}爻，${line.yang ? '整条相连，是阳爻' : '中间断开，是阴爻'}，所以叫「${line.title}」。</p>
    <p>点卦画换爻位，用「变此爻」翻转阴阳。批注和摘录仅存本机。</p>
  </details>`;
}

export function renderLesson({ num, pos, Store, previous }) {
  const h = getHex(num), i = pos - 1, line = h.lines[i];
  const pair = paired[`${num}:${pos}`];
  const partner = pair && getHex(pair.num);
  const partnerName = partner && partner.name + partner.lines[pair.pos - 1].title;
  const full = `<a class="folio-full" href="#/gua/${num}/${pos}">查看全卦</a>`;
  const notes = h.commentary.filter(c => c.lineIndex === i);
  const entry = Store.readingOf(num, i);
  const active = Math.max(0, notes.findIndex(n => n.school === (entry?.school || (pair ? '程颐' : ''))));
  const firstHint = num === 63 && pos === 1 && !entry;
  const kept = Store.get().excerpts.includes(`${num}:${i}`);
  const collected = Store.isCollected(num);
  const note = Store.lineNoteOf(num, i);
  const html = `<article class="folio" data-num="${num}" data-pos="${pos}">
    <div class="folio-plate">
      <div class="folio-etch" aria-hidden="true"></div>
      ${firstHint ? `<aside class="folio-hint" aria-label="初读提示">
        <p>六爻从下往上读。最下面是一整条，叫<b>初九</b>。<br>点第二爻，看看中间断开的爻叫什么。</p>
        <button type="button" aria-label="收起初读提示">收起</button></aside>` : ''}
      ${hexPlate(h, i)}
      <div class="folio-caption">${h.upper.name}上 · ${h.lower.name}下</div>
    </div>
    <div class="folio-copy">
      <div class="folio-top">
        ${hexPicker(num)}
        ${pair ? `<a href="${lessonHref(pair.num, pair.pos)}">${partnerName} →</a>` : full}
      </div>
      <div class="folio-title"><h1>${h.full}</h1><button type="button" data-seal="${num}" class="seal gua-title__seal folio-seal ${collected ? 'is-pressed' : ''}"
        aria-pressed="${collected}" aria-label="${collected ? '撤下印章' : '盖上印章，收入研习录'}">易</button></div>
      <div class="folio-line"><b>${line.title}</b><span>自下第${positions[i]}爻 · ${line.yang ? '阳' : '阴'}爻</span></div>
      <p class="folio-words">${lineText(h, i)}</p>
      ${imageText(h, i)}
      <div class="folio-plain"><h2>本站白话</h2><p>${line.plain}</p></div>
      ${commentaryHTML(line, notes, active)}
      ${variantHTML(num, `lines.${i}.xiang`)}${variantHTML(num, `lines.${i}.text`)}
      <nav class="folio-turn" aria-label="顺读六十四卦">
        ${stepLink(num, pos, -1, pair)}
        ${pair ? `<a class="folio-forward" href="#/compare">对读${partnerName} →</a>` : ''}
        ${stepLink(num, pos, 1, pair)}
      </nav>
      <div class="folio-actions">
        ${pair ? full : ''}
        <a href="#/bian/${num}/${pos}">变此爻 · ${getHex(line.bian).name}</a>
        <button type="button" data-keep aria-pressed="${kept}">${kept ? '已摘录' : '摘录爻辞'}</button>
        <button type="button" data-write aria-expanded="false" aria-controls="lessonNote">${note ? '查看批注' : '记一笔'}</button>
      </div>
      <div id="lessonNote" hidden><textarea rows="3" aria-label="${h.name}${line.title}批注" placeholder="写下对这句爻辞的理解…"></textarea></div>
      <div class="folio-status" role="status"></div>
      <details class="folio-guide folio-study"><summary>本卦自评与复习</summary>
        ${studyControls(h, Store)}
      </details>
      ${readingGuide(line, i)}
    </div>
  </article>`;
  return { html, after() {
    const el = document.querySelector('.folio');
    const status = el.querySelector('.folio-status');
    const save = school => {
      if (!Store.saveLesson({ num, pos, at: Date.now() }, school)) {
        status.textContent = '本机未能保存阅读位置，请检查存储空间。';
      }
    };
    illuminate(el);
    wirePlate(el, { num, pos, firstHint, previous });
    wireStudy(el, h, Store);
    save();
    el.querySelector('.folio-picker select').onchange = e => {
      location.hash = lessonHref(Number(e.target.value), 1);
    };
    el.querySelectorAll('[data-school]').forEach(b => b.onclick = () => {
      el.querySelectorAll('[data-school]').forEach(t => t.setAttribute('aria-pressed', String(t === b)));
      const selected = notes[Number(b.dataset.school)];
      el.querySelector('#folioNote').innerHTML = quote(selected);
      save(selected.school);
    });
    const keep = el.querySelector('[data-keep]');
    keep.onclick = () => {
      if (!Store.toggleExcerpt(num, i)) { status.textContent = '保存失败，请导出备份。'; return; }
      const on = Store.get().excerpts.includes(`${num}:${i}`);
      keep.setAttribute('aria-pressed', String(on));
      keep.textContent = on ? '已摘录' : '摘录爻辞';
      status.textContent = on ? '已保存到本机研习录。' : '已取消摘录。';
    };
    const write = el.querySelector('[data-write]'), box = el.querySelector('#lessonNote'), input = box.querySelector('textarea');
    input.value = note;
    write.onclick = () => {
      box.hidden = !box.hidden;
      write.setAttribute('aria-expanded', String(!box.hidden));
      write.textContent = !box.hidden ? '收起批注' : input.value.trim() ? '查看批注' : '记一笔';
      if (!box.hidden) input.focus();
    };
    input.oninput = () => {
      status.textContent = Store.setLineNote(num, i, input.value) ? '批注已保存到本机。' : '写入失败，请先复制批注。';
    };
  }};
}

function wirePlate(root, { num, pos, firstHint, previous }) {
  const nav = root.querySelector('.folio-symbol nav');
  const current = nav.querySelector('[aria-current]');
  const hint = root.querySelector('.folio-hint');
  if (hint) hint.querySelector('button').onclick = () => {
    hint.hidden = true;
    current.focus({ preventScroll: true });
  };
  nav.addEventListener('keydown', event => {
    const link = event.target.closest('[data-pick-line]');
    if (!link || !['ArrowUp','ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const index = Number(link.dataset.pickLine);
    const next = Math.max(0, Math.min(5, index + (event.key === 'ArrowUp' ? 1 : -1)));
    nav.querySelector(`[data-pick-line="${next}"]`).focus();
  });
  if (document.documentElement.dataset.calm || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (firstHint) {
    for (const bar of root.querySelectorAll('.folio-symbol rect')) {
      const row = Number(bar.getAttribute('y')) / (plateSize.lineH + plateSize.gap);
      bar.style.setProperty('--stroke-delay', `${(5 - row) * 65}ms`);
    }
    root.classList.add('is-first-read');
  }
  // 红色指示线从上一个位置移到当前爻，爻画本身始终保留六条。
  if (previous?.num === num && previous.pos !== pos) {
    const distance = current.getBoundingClientRect().height * (pos - previous.pos);
    current.style.setProperty('--from-line', `${distance}px`);
    current.classList.add('is-moving');
  }
}

function compareSide(h,i) {
  const l=h.lines[i];
  const same=l.text.split('，')[0], rest=l.text.slice(same.length);
  const ending=rest.match(/(无咎|貞吉)。$/)?.[1];
  return `<article class="parallel-side">
    <h2><span>${pad2(h.num)}</span>　<a href="${lessonHref(h.num, i + 1)}">${h.full} · ${l.title}</a></h2>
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
