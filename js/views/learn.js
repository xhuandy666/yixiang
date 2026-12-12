import { HEX_BY_BITS, TRIGRAMS, TRIGRAM_BY_BITS, changeLine, hexSvg, trigramSvg, pad2 } from '../engine.js';
import { getHex, allHex } from '../corpus.js';
import { lessonHref } from '../reading.js';
import {
  lessons, getUnit, initialPage, actOnPage, learningCounts, studyHref, resumeLearning, suggestedPractice, learningSources,
} from '../learn.js';

const numerals = '一二三四五六';
const positionNames = ['初', '二', '三', '四', '五', '上'];
const names = ['辨阴阳', '识八卦', '叠成一卦', '读爻位', '分经传', '看爻变'];
const samples = ['一根爻', '三根爻', '上下两卦', '初九到上六', '既济初九', '既济与蹇'];

function catalogue(id, learning) {
  const counts = learningCounts(learning);
  const active = getUnit(id);
  const classLink = (item, i) => {
    const finished = learning.pages[item.id]?.passed;
    return `<li><a ${id === item.id ? 'aria-current="step"' : ''} href="${studyHref(item.id)}">
      <span class="learn-index" aria-hidden="true">${numerals[i]}</span>
      <span>${names[i]}<small>${samples[i]}</small></span>
      ${finished ? '<span class="learn-check" aria-label="已完成">✓</span>' : ''}
    </a></li>`;
  };
  return `<aside class="learn-menu">
    <div class="learn-heading"><h2>学易入门</h2>
      <p>已完成 <b>${counts.lessons}</b> / 6 课</p></div>
    <nav aria-label="入门课目录">
      <ol>${lessons.map(classLink).join('')}</ol>
      <a class="learn-library" href="#/learn/practice" ${active?.num || !active ? 'aria-current="page"' : ''}>
        <span>六十四卦实练<small>已练 ${counts.practice} / 64 卦</small></span><span aria-hidden="true">→</span>
      </a>
    </nav>
    <label class="learn-select">切换课程
      <select aria-label="选择入门课程">
        ${lessons.map((item,i) => `<option value="${item.id}" ${item.id === id ? 'selected' : ''}>${numerals[i]} · ${names[i]}${learning.pages[item.id]?.passed ? '　✓' : ''}</option>`).join('')}
        <option value="practice" ${id === 'practice' ? 'selected' : ''}>六十四卦实练</option>
        ${active?.num ? `<option value="${id}" selected>实练 · ${getHex(active.num).name}卦</option>` : ''}
      </select>
    </label>
  </aside>`;
}

function practiceIndex(learning) {
  const { practice } = learningCounts(learning);
  const key = suggestedPractice(learning);
  const open = learning.pages[key];
  const start = getUnit(key);
  const part = (title, list) => `<section class="learn-book">
    <h2>${title}<small>${pad2(list[0].num)} — ${pad2(list.at(-1).num)}</small></h2>
    <div>${list.map(h => {
      const id = 'practice/' + h.num, page = learning.pages[id];
      const status = page?.passed ? '已练' : page ? '在练' : '';
      return `<a href="${studyHref(id)}" aria-label="第${h.num}卦 ${h.full} ${status}" class="${page?.passed ? 'passed' : ''}">
        <small>${pad2(h.num)}</small>${hexSvg(h.bits,{width:34,lineH:3,gap:3})}
        <span>${h.name}</span>${status ? `<i>${page.passed ? '✓' : '·'}</i>` : ''}
      </a>`;
    }).join('')}</div>
    </section>`;
  return `<article class="learn-atlas">
    <p class="learn-kicker">已练 ${practice} / 64 卦</p>
    <h1>自己读一卦</h1>
    <p class="learn-lead">先看下三爻，再看上三爻。认出上下卦后，找到其中一爻，读它的原句。</p>
    ${start ? `<a class="learn-main" href="${studyHref(key)}">${open ? '继续' : '试一卦'} · ${getHex(start.num).full} →</a>` :
      '<p class="learn-all">六十四卦都练过了。可任选一卦再试，或<a href="#/lesson">回到研读</a>。</p>'}
    ${part('上经', allHex().slice(0,30))}${part('下经', allHex().slice(30))}
  </article>`;
}

// 画面自上至下，DOM 顺序自下至上。点选和键盘操作共享同一爻位索引。
function strokes(bits, { selected = -1, active = true, labels = false, group = '', caption = '' } = {}) {
  const row = (bit, i) => {
    const kind = bit === '1' ? '阳' : '阴';
    const index = bits.length === 3 ? '下中上'[i] : positionNames[i];
    const text = bits.length === 1 ? kind + '爻' : `自下第${numerals[i]}爻，${kind}爻`;
    const attrs = `class="learn-stroke ${i === selected ? 'chosen' : ''} ${group && (i < 3 ? 'lower' : 'upper') === group ? 'in-group' : ''}" data-bit="${bit}"`;
    const content = `${labels ? `<span class="learn-order">${index}</span>` : ''}<span class="learn-bar"></span>`;
    return active ? `<button type="button" data-do="line-${i}" ${attrs} aria-label="${text}" ${selected >= 0 ? `aria-pressed="${i === selected}"` : ''}>${content}</button>`
      : `<div ${attrs} role="img" aria-label="${text}">${content}</div>`;
  };
  return `<div class="learn-scene" data-active="${active}" data-lines="${bits.length}">
    <div class="learn-figure" role="group" aria-label="从下往上读">${[...bits].map(row).join('')}</div>
    ${caption ? `<p class="learn-caption">${caption}</p>` : ''}
  </div>`;
}

function trigramOptions({ pick = false, current = '' } = {}) {
  return `<div class="learn-eight" role="group" aria-label="八经卦">
    ${TRIGRAMS.map(t => {
      const text = `${trigramSvg(t.bits, 34)}<span>${t.name} · ${t.nature}</span><small>${HEX_BY_BITS[t.bits + t.bits].pinyin}</small>`;
      if (pick) return `<button type="button" data-do="tri-${t.bits}" aria-label="${t.name}为${t.nature}" aria-pressed="${t.bits === current}">${text}</button>`;
      return `<div class="${current === t.bits ? 'is-current' : ''}">${text}</div>`;
    }).join('')}
  </div>`;
}

function polarity({ value, step }) {
  const yang = value === '1';
  return {
    lead:'卦画里的一条横线叫爻（yáo）。整条相连，叫阳爻。中间断开，叫阴爻。',
    graphic:strokes(value, { caption:yang ? '阳爻 · 相连' : '阴爻 · 中断' }),
    prompt:['点一下这根阳爻，让它从中间断开。','现在是阴爻。再点一次，把两段合成阳爻。'][step],
    result:'整画为阳，断画为阴。下一课试着把三根爻叠在一起。',
    tool:step < 2 ? `<button type="button" class="learn-main" data-do="line-0" data-shortcut>${yang ? '断开这根爻' : '合成阳爻'}<span aria-hidden="true"> →</span></button>` : '',
    help:'中间有空隙的两段合起来只算一爻。六课里，你会从这一根爻画出整卦，再从卦画找到一句爻辞。',
  };
}

function trigrams({ value, step }) {
  const tri = TRIGRAM_BY_BITS[value], goal = lessons[1].goals[step];
  const difference = goal ? [...value].findIndex((bit,i) => bit !== goal[i]) : -1;
  const hint = difference < 0 ? '' : `试着点${['最下面','中间','最上面'][difference]}一爻。`;
  const shapes = [...value].map(bit => bit === '1' ? '阳' : '阴').join('、');
  return {
    lead:'三根爻自下而上组成一个经卦。每根爻有两种画法，合起来有八种。',
    graphic:strokes(value,{labels:true,caption:`${tri.name} · ${tri.nature}`}),
    prompt:['点爻画出离卦。上下是阳爻，中间是阴爻。','再画坎卦。上下是阴爻，中间是阳爻。'][step],
    tool:trigramOptions({current:value}),
    feedback:`${tri.name}卦从下往上是${shapes}。${hint}`,
    result:'离为火，坎为水。两卦每一爻的阴阳都相反。再试着画一卦，下方会标出它的名字。',
    help:'点山水图上的三根爻切换阴阳。下方八幅小图按先天次序排列，每卦列出一个常用的取象。也可以打开八经卦页，读它的卦德与方位。',
    further:['#/jing','查八经卦'],
  };
}

function combine({ value, step }) {
  const h = HEX_BY_BITS[value];
  const prompt = step === 0 ? '把坎（水）放在上面，离（火）放在下面。'
    : h.num === 63 ? '水在火上，得既济。点「互换上下」，让火在水上。'
      : '再配出未济。把离（火）放在上面，坎（水）放在下面。';
  const picker = (part, name) => `<label>${name}
    <select data-part="${part}" aria-label="选择${name}">
      ${TRIGRAMS.map(t => `<option value="${t.bits}" ${t === h[part] ? 'selected' : ''}>${t.name} · ${t.nature}</option>`).join('')}
    </select>
  </label>`;
  return {
    lead:'上、下各放一个经卦，合成六爻。上下各有八种选择，8 × 8 就是六十四卦。说全名时，通常先说上卦之象。',
    graphic:strokes(value,{active:false,group:'upper',caption:h.full}),
    prompt,
    tool:`<div class="learn-pickers">${picker('upper','上卦')}<button type="button" data-do="swap">互换上下 ⇅</button>${picker('lower','下卦')}</div>`,
    feedback:`现在是${h.upper.name}上${h.lower.name}下，${h.full}。朱色三爻是上卦。`,
    result:'坎上离下是水火既济，离上坎下是火水未济。也可以自由搭配，看看六十四卦是怎样组成的。',
    help:'先看上面三爻，再看下面三爻。上卦又叫外卦，下卦又叫内卦。互换上下时，每组内部的次序保持不变。',
    further:[`#/gua/${h.num}`,`读${h.full}`],
  };
}

function positions({ value, step }) {
  const h = getHex(63);
  const i = value === '' ? -1 : Number(value);
  const chosen = h.lines[i];
  return {
    lead:'最下面叫初，最上面叫上。阳爻称九，阴爻称六。中间四爻先读阴阳再读位置，两端把「初」「上」放在前面。',
    graphic:strokes(h.bits,{labels:true,selected:i,caption:'水火既济' + (chosen ? ' · ' + chosen.title : '')}),
    prompt:['先点最下面的阳爻，找到初九。','找六二。它是从下往上数的第二爻。','找九五。它在上卦的正中。','最后找上六。它是最上面的一根阴爻。'][step],
    feedback:chosen ? `自下第${numerals[i]}爻是${chosen.yang ? '阳' : '阴'}爻，读作「${chosen.title}」。` : '点一根爻，看它的名字。',
    result:'六二和九五分别在下卦、上卦的中间，称为「得中」。点其余爻，可以继续查看各自的爻名。',
    help:'中间的位置用二、三、四、五来数。举例说，同是第二爻，阴爻叫六二，阳爻就叫九二。用九和用六是乾、坤的附辞，六爻之外不再多算一爻。',
    further:['#/lesson/63/1','在卦画上读初九'],
  };
}

function texts({ value, step }) {
  const h = getHex(63), line = h.lines[0];
  const parts = [
    ['gua','卦辞',h.text.gua,'说整卦。这里的主角是既济这一卦。'],
    ['yao','爻辞',`${line.title}：${line.text}`,'只说最下面的一爻。开头的「初九」告诉你读到哪里。'],
    ['xiang','小象',`《象》曰：${line.xiang}`,'《象传》引用了爻辞中的「曳其輪」和「无咎」。'],
    ['plain','本站白话',line.plain,'这是本站用现代汉语写的解释，便于理解。'],
  ];
  const chosen = parts.find(part => part[0] === value);
  // 辨出小象后才标出对应字词，原文和文字顺序保持不变。
  const paired = (id, words) => step >= 3 && (id === 'yao' || id === 'xiang')
    ? words.replace(/曳其輪|无咎/g, '<mark>$&</mark>') : words;
  return {
    lead:'卦辞说一卦，爻辞说一爻。《象传》里解释单爻的文字，常叫「小象」。本站还在旁边放了一段白话。',
    graphic:`<div class="learn-extract" role="group" aria-label="既济卦的四段文字">
      ${parts.map(([id, name, words], i) => `<button type="button" data-do="${id}" aria-pressed="${value === id}">
        <span>${i < step || id === value ? name : '· ' + numerals[i] + ' ·'}</span><span>${paired(id,words)}</span>
      </button>`).join('')}
    </div>`,
    prompt:['哪一句说整卦？点出既济的卦辞。','现在点出专讲初九的爻辞。','哪一段是解释初九的「小象」？','最后，找出由本站编写的白话。'][step],
    feedback:chosen ? chosen[1] + ' · ' + chosen[3] : '读一读这四段，点选后看它们各自的作用。',
    result:'卦辞、爻辞属于经文，小象属于传文。对照标出的「曳其輪」和「无咎」，看小象怎样解释爻辞。白话是今人的解释。',
    help:'这里按阅读层次选排四段文字。既济的卦辞和初九爻辞取自《周易》既济卦，小象取自相应的《象传》。本站白话与历代选注分开标识。',
    further:['#/lesson/63/1','看初九的三家选注'],
  };
}

function change({ value }) {
  const h = getHex(63), i = value === '' ? -1 : Number(value);
  const bits = i < 0 ? h.bits : changeLine(h.bits, i);
  const target = HEX_BY_BITS[bits];
  const description = i < 0 ? '现在是坎上离下，水火既济。' :
    `${h.lines[i].title}变为${target.bits[i] === '1' ? '阳' : '阴'}爻，${i < 3 ? '下' : '上'}卦由${i < 3 ? h.lower.name : h.upper.name}变为${i < 3 ? target.lower.name : target.upper.name}。`;
  return {
    lead:'让一根阳爻变阴，或让一根阴爻变阳，其余五爻保持原样。这里从既济出发，每次只演示一处变化。',
    graphic:strokes(bits,{selected:i,labels:true,caption:i < 0 ? h.full : `${h.name} → ${target.full}（${target.pinyin}）`}),
    prompt:'点既济的初九，把下卦从离（火）变为艮（山）。',
    feedback:description,
    result:'初九变阴，离变艮，水火既济就变成了水山蹇（jiǎn）。再点原爻还原，也可以换一爻试试。',
    help:'这里演示的是一爻变化。第三课的「互换上下」则是把两组三爻整体换位。到推演页可以尝试同时变动多爻。',
    further:[`#/bian/63${i < 0 ? '' : '/' + (i + 1)}`,'带入推演'],
  };
}

function practice(unit, page) {
  const { num, index } = unit;
  const { value, step } = page;
  const h = getHex(num), target = h.lines[index];
  const selected = step >= 2 && value !== '' ? Number(value) : -1;
  const line = h.lines[selected];
  const tri = step < 2 && TRIGRAM_BY_BITS[value];
  const label = step === 0 ? '下面' : '上面';
  const side = step === 0 ? '下卦' : '上卦';
  const match = step === 0 ? h.lower : h.upper;
  const clue = [...match.bits].map(bit => bit === '1' ? '阳' : '阴').join('、');
  const explain = step < 2
    ? tri ? `你选了${tri.name}。对照朱色的三爻，从下往上是${clue}。` :
      step === 1 ? `下卦是${h.lower.name}（${h.lower.nature}）。接着认上卦。` : '先认下面的三爻。可以对着下方八幅小图找。'
    : line ? `点到的是${line.title}，自下第${numerals[selected]}爻。` :
      `${h.upper.name}上${h.lower.name}下，合为${h.full}。`;
  return {
    lead:step < 2 ? `看${label}三根朱色的爻。先从这三爻的最下面往上读，再选对应的经卦。` :
      `上卦${h.upper.name}（${h.upper.nature}），下卦${h.lower.name}（${h.lower.nature}）。现在按从下到上的顺序定位。`,
    graphic:strokes(h.bits,{active:step >= 2,group:step < 2 ? (step === 0 ? 'lower' : 'upper') : '',selected,labels:step >= 2,
      caption:step === 0 ? '下卦' : step === 1 ? '上卦' : h.full + (line ? ' · ' + line.title : '')}),
    prompt:step < 2 ? `${side}是哪一个经卦？` : `在卦画上点出${h.name}卦的${target.title}。`,
    tool:step < 2 ? trigramOptions({pick:true,current:value}) : '',
    feedback:step === 3 ? '' : explain,
    result:selected === index ? `你找到了${h.name}卦${target.title}。点卦画也能换读其他爻。`
      : `现在读${h.name}卦${line?.title}。点自下第${numerals[index]}爻，可以回到${target.title}。`,
    excerpt:step === 3 && line ? `<div class="learn-passage" tabindex="-1"><h2>${h.name}${line.title}</h2>
      <p>${line.text}</p><p>《象》曰：${line.xiang}</p>
      <details><summary>本站白话</summary><p>${line.plain}</p></details>
      <a href="${lessonHref(num,selected + 1)}">研读${h.name}${line.title} →</a></div>` : '',
    help:step < 2 ? `朱色三爻由下往上是${clue}。找一幅三根爻都与它相同的小图。` :
      `${target.title}是自下第${numerals[index]}爻。初、上是最下和最上的位置。九表示阳，六表示阴。`,
    further:['#/learn/practice','换一卦'],
  };
}

const activities = { 'yin-yang':polarity, trigrams, combine, positions, texts, change };

function onward(unit, learning) {
  const id = resumeLearning({ ...learning, last:unit.id });
  const target = getUnit(id);
  if (!target) return [id, '六十四卦都练过了'];
  if (unit.num) return [id, '下一卦 · ' + getHex(target.num).name];
  if (target.num) return [id, (learning.pages[id] ? '继续实练' : '自己读一卦') + ' · ' + getHex(target.num).name];
  const label = lessons.indexOf(target) > lessons.indexOf(unit) ? '下一课' : '接着学';
  return [id, label + ' · ' + target.name];
}

function article(unit, page, learning) {
  const item = unit.num ? practice(unit, page) : activities[unit.id](page);
  const done = page.step === unit.goals.length;
  const h = unit.num && getHex(unit.num);
  const title = h ? `${h.name}卦 <small>${h.pinyin}</small>` : unit.title;
  const top = h ? `实练 · 第 ${pad2(h.num)} 卦` : `第${numerals[lessons.indexOf(unit)]}课 · ${unit.name}`;
  const source = learningSources[unit.id];
  const [to, label] = done ? onward(unit, learning) : [];
  const allDone = !unit.num && done && learningCounts(learning).lessons === lessons.length;
  const footer = item.further && `<a href="${item.further[0]}">${item.further[1]} ↗</a>`;
  return `<article class="learn-class" data-unit="${unit.id}" data-step="${page.step}">
    <header><p class="learn-kicker">${top}</p><h1>${title}</h1><p class="learn-lead">${item.lead}</p></header>
    <div class="learn-task" role="status">
      <span>${done ? (unit.num ? '已练' : '完成') : `${page.step + 1} / ${unit.goals.length}`}</span>
      <p>${done ? item.result : item.prompt}</p>
    </div>
    ${item.graphic}
    ${item.tool || ''}
    ${item.feedback ? `<p class="learn-feedback" aria-live="polite">${item.feedback}</p>` : ''}
    ${item.excerpt || ''}
    ${done ? `<div class="learn-next">${allDone && to !== 'practice' ? '<p>六课已完成，试着独立读一卦。</p>' : ''}<a class="learn-main" href="${studyHref(to)}">${label} →</a></div>` : ''}
    <div class="learn-note">
      <details class="learn-help"><summary>${done ? '读法与出处' : '提示与读法'}</summary>
        <p>${item.help}</p>${source ? `<blockquote>${source[2]}<cite>《${source[0]}》</cite></blockquote>` : ''}
      </details>
      <div>${footer || ''}<button type="button" data-do="restart">${unit.num ? '再练一次' : '重新试一遍'}</button></div>
    </div>
  </article>`;
}

export function renderLearning({ Store, id }) {
  if (!id) return { html:`<section class="sheet reading-error"><h1 class="masthead__title">找不到这堂课</h1>
    <p>请从入门六课或六十四卦实练重新选择。</p>
    <a class="btn" href="#/learn">继续入门</a> <a class="btn" href="#/learn/practice">选择实练</a></section>`,
    after() {} };
  const unit = getUnit(id);
  const learning = Store.get().learning;
  let page = unit && (learning.pages[id] || initialPage(unit));
  const layout = data => catalogue(id, data) + (unit ? article(unit, page, data) : practiceIndex(data));
  const html = `<div class="learn-wrap">${layout(learning)}</div>`;
  return { html, after() {
    const root = document.querySelector('.learn-wrap');
    const choose = root.querySelector('.learn-select select');
    const select = target => { location.hash = studyHref(target.value); };
    if (!unit) { choose.onchange = () => select(choose); return; }

    const announce = document.createElement('div');
    announce.className = 'learn-announce';
    announce.setAttribute('role','status');
    root.after(announce);

    function save() {
      root.querySelector('.learn-warning')?.remove();
      if (Store.saveLearning(id, page)) return;
      root.querySelector('.learn-task').insertAdjacentHTML('afterend',
        '<p role="alert" class="learn-warning">这一步还未保存。检查本机存储后可重试。 <button type="button" data-do="retry">重试保存</button></p>');
    }
    if (learning.last !== id) save();

    function update(action, control) {
      const next = actOnPage(unit, page, action);
      if (!next) return;
      const previous = page;
      const changed = previous.step !== next.step;
      const hasShortcut = control.hasAttribute('data-shortcut');
      const opened = root.querySelector('.learn-help').open;
      page = next;
      const latest = Store.latest().learning;
      const view = { ...latest, pages:{ ...latest.pages, [id]:next } };
      root.innerHTML = layout(view);
      root.querySelector('.learn-help').open = opened && action !== 'restart';
      save();
      // 仅在实际改变阴阳时画出开合。静态模式直接呈现结果。
      const rows = [...root.querySelectorAll('button.learn-stroke')];
      if (action === 'swap' && previous.value !== page.value) {
        root.querySelector('.learn-figure').classList.add('learn-swapping');
      }
      announce.textContent = ['.learn-task','.learn-caption','.learn-feedback','.learn-passage h2'].map(selector =>
        root.querySelector(selector)?.textContent.trim()).filter(Boolean).join(' ');
      if (unit.id === 'yin-yang' || unit.id === 'trigrams') {
        rows.forEach((row, i) => {
          if (row.dataset.bit !== previous.value[i]) row.classList.add('learn-changing');
        });
      }
      let focus = hasShortcut ? root.querySelector('[data-shortcut]') :
        control.dataset.part ? root.querySelector(`[data-part="${control.dataset.part}"]`) :
          root.querySelector(`[data-do="${action}"]`);
      const passage = root.querySelector('.learn-passage');
      if (changed && page.step === unit.goals.length) focus = passage || root.querySelector('.learn-main');
      if (!focus) focus = rows[0] || root.querySelector('[data-do]');
      focus?.focus({preventScroll:true});
      const task = root.querySelector('.learn-task');
      const head = document.querySelector('.rail').getBoundingClientRect().bottom;
      const warning = root.querySelector('.learn-warning');
      if (warning) {
        warning.scrollIntoView({block:'nearest',behavior:'instant'});
      } else if (changed && page.step === unit.goals.length) {
        // 第一次完成时露出后续入口。再自由点爻时留在原处。
        const end = root.querySelector('.learn-next').getBoundingClientRect().bottom;
        if (end > innerHeight - 12) window.scrollBy({top:end - innerHeight + 12, behavior:'instant'});
      } else if (action === 'restart' || (changed && task.getBoundingClientRect().top < head)) {
        task.scrollIntoView({block:'start',behavior:'instant'});
      } else if (focus?.matches(':focus-visible')) {
        focus.scrollIntoView({block:'nearest',behavior:'instant'});
      } else if (!changed && page.step < unit.goals.length) {
        // 窄屏选错时只移动足够露出提示的距离，题目和操作区仍留在视口内。
        const feedback = root.querySelector('.learn-feedback');
        const delta = (feedback?.getBoundingClientRect().bottom || 0) - innerHeight + 12;
        if (delta > 0 && task.getBoundingClientRect().top - delta > head) {
          window.scrollBy({top:delta, behavior:'instant'});
        }
      }
    }
    root.addEventListener('change', event => {
      const control = event.target;
      if (control.closest('.learn-select')) return select(control);
      if (control.dataset.part) update(control.dataset.part + '-' + control.value, control);
    });
    root.addEventListener('click', event => {
      const control = event.target.closest('button[data-do]');
      if (!control) return;
      if (control.dataset.do === 'retry') return save();
      update(control.dataset.do, control);
    });
    root.addEventListener('keydown', event => {
      const row = event.target.closest('button.learn-stroke');
      if (!row || !['ArrowUp','ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      const rows = [...root.querySelectorAll('button.learn-stroke')];
      rows[rows.indexOf(row) + (event.key === 'ArrowUp' ? 1 : -1)]?.focus();
    });
  }};
}
