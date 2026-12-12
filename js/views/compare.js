// 同句对读。题目只引用位置，正文、释文、注文均与逐爻研读共用语料。
import { hexSvg, pad2, trigramSvg } from '../engine.js';
import { getHex } from '../corpus.js';
import { lessonHref } from '../reading.js';
import { comparisonHref, comparisons, lineId } from '../comparisons.js';
import { variantHTML } from '../sources.js';
import { hexPlate, illuminate, imageText, quote } from './lesson.js';

function passage(side) {
  const hex = getHex(side.num), i = side.pos - 1;
  const line = hex.lines[i];
  return { ...side, hex, line, i, label: hex.name + line.title, href: lessonHref(side.num, side.pos) };
}

function courseBar(active, quiz, readURL) {
  const links = comparisons.map(c =>
    `<a href="${comparisonHref(c.id)}" ${active === c && !quiz ? 'aria-current="page"' : ''}>${c.name}</a>`);
  return `<div class="parallel-kicker">
    <span>${quiz ? '即时回忆' : '同句对读'}</span>
    ${quiz ? `<a href="${readURL}">${active.name} · 返回对读</a>` :
      `<nav aria-label="选择对读课">${links.join('')}</nav>`}
  </div>`;
}

// 相同、不同词先在原句内定位，按原有顺序拼回，保留每一处底本标点。
function markedText(text, common, words) {
  const marks = [common, ...words].map((word, index) =>
    ({ word, tag: index ? 'mark' : 'em', at: text.indexOf(word) })).sort((a, b) => a.at - b.at);
  let html = '', from = 0;
  for (const { word, tag, at } of marks) {
    if (at < from) continue;
    html += text.slice(from, at) + `<${tag}>${word}</${tag}>`;
    from = at + word.length;
  }
  return html + text.slice(from);
}

function sideHTML(s, common) {
  const { hex, line } = s;
  const sentence = line.plain.match(/^[^。！？]+[。！？]?/)?.[0] || line.plain;
  const plain = sentence.split(/(?<=；)/u).map(part => `<span class="folio-phrase">${part}</span>`).join('');
  return `<article class="parallel-side" data-source="${lineId(s)}">
    <h2><span>${pad2(s.num)}</span>　<a href="${s.href}">${hex.full} · ${line.title}</a></h2>
    <p class="parallel-line">${markedText(line.text, common, s.words)}</p>
    <p class="parallel-plain">${plain}</p>
  </article>`;
}

const place = i => (i < 3 ? '下卦' : '上卦') + ['之始', '之中', '之上'][i % 3];

function positionHTML(s) {
  return `<div class="parallel-pos">${hexPlate(s.hex, s.i, false)}
    <div><h3>${s.label} · ${place(s.i)}</h3>${imageText(s.hex, s.i, s.image)}</div>
  </div>`;
}

function dragonHTML(sides) {
  // 六爻在图上自上而下，从零开始的索引则自下而上。
  return `<div class="dragon-track" role="group" aria-label="点九二、九五对照爻位" data-at="2">
    <div class="dragon-plate" aria-hidden="true">
      ${hexSvg(sides[0].hex.bits, {width:120,lineH:8,gap:16})}<i></i>
      ${sides.map(s => `<label for="dragon-${s.pos}"></label>`).join('')}
    </div>
    ${sides.map((s, k) => `<div class="dragon-line" data-position="${s.pos}">
      <button type="button" id="dragon-${s.pos}" data-dragon="${s.pos}" aria-label="${s.label} · ${place(s.i)}" aria-pressed="${k === 0}">${s.label} · ${place(s.i)}</button>
      ${imageText(s.hex, s.i, s.image)}
    </div>`).join('')}
  </div>`;
}

function swapHTML(s) {
  const trigram = t => `<div>${trigramSvg(t.bits, 60)} <span>${t.name} · ${t.nature}</span></div>`;
  return `<div class="swap-demo" data-swapped="false">
    <div aria-hidden="true" class="swap-plate">${trigram(s.hex.upper)}${trigram(s.hex.lower)}</div>
    <div><p role="status">${structure(s)}</p>
      <button type="button" data-swap>交换上下卦 →</button>
    </div>
  </div>`;
}

function structure(s) {
  return `${s.hex.name}卦 · ${s.hex.upper.name}上${s.hex.lower.name}下`;
}

function evidenceHTML(course, sides) {
  const dragon = course.id === 'dragon', gates = course.id === 'gates';
  return `<section id="pairDiff" aria-label="看不同" hidden>
    ${gates ? `<div class="gate-step">
      <p>初九止于「戶庭」，九二止于「門庭」。小象用哪几个字解释「无咎」和「凶」？</p>
      <button type="button" data-xiang aria-expanded="false" aria-controls="pairImages">再看小象 ↓</button>
    </div>` : ''}
    <div id="pairImages" ${gates ? 'hidden' : ''}>
      ${dragon ? dragonHTML(sides) : `<div class="pair-positions">${sides.map(positionHTML).join('')}</div>`}
      ${course.id === 'roots' ? swapHTML(sides[0]) : ''}
      <div class="pair-reading">
        <p><b>本站导读</b>　${course.reading}</p>
      </div>
    </div>
  </section>`;
}

function notesHTML(s) {
  const notes = s.hex.commentary.filter(c => c.lineIndex === s.i);
  return `<section class="parallel-notes"><h3>${s.label} · 选注</h3>
    ${notes.map(c => `<div><h4>${c.school}</h4>${quote(c)}</div>`).join('')}
  </section>`;
}

function recallHTML(sides) {
  return `<div class="recall">
    <p>凭记忆选出一爻。</p>
    <div class="recall-options">${sides.map(s =>
      `<button type="button" data-answer="${lineId(s)}">${s.hex.name} · ${s.line.title}</button>`).join('')}</div>
    <p tabindex="-1" class="recall-result" role="status"></p>
    <div class="recall-plan" hidden>
      <button type="button" class="jade" data-schedule></button>
      <button type="button" data-retry>再答一次</button>
    </div>
    <p role="status" class="recall-saved"></p>
  </div>`;
}

export function renderComparison({ Store, course, quiz, card }) {
  const sides = course.sides.map(passage);
  const current = card || Store.get().lesson.last;
  const variants = sides.map(s => variantHTML(s.num, `lines.${s.i}.text`) + variantHTML(s.num, `lines.${s.i}.xiang`)).join('');
  const origin = current && sides.find(s => lineId(s) === lineId(current));
  const back = card ? `#/gua/${card.num}/${card.pos}` : origin?.href;
  const next = comparisons[(comparisons.indexOf(course) + 1) % comparisons.length];
  const readURL = comparisonHref(course.id, false, card);
  const quizURL = comparisonHref(course.id, true, card);
  const html = `<section class="parallel" data-course="${course.id}">
    <header>
      ${courseBar(course, quiz, readURL)}
      <h1>${quiz ? course.quiz.question : course.title}</h1>
    </header>
    <div class="parallel-scene" ${quiz ? 'aria-hidden="true"' : `role="img" aria-label="取象示意。${course.scene}"`}></div>
    ${quiz ? recallHTML(sides) : ''}
    <div id="pairBody" ${quiz ? 'hidden' : ''}>
      <div class="parallel-pair">${sides.map(s => sideHTML(s, course.common)).join('')}</div>
      <div class="parallel-actions">
        <button type="button" class="jade" data-panel="pos" aria-controls="pairDiff" aria-expanded="false">看不同　→</button>
        <button type="button" data-panel="notes" aria-controls="pairNotes" aria-expanded="false">查阅注疏</button>
      </div>
      ${evidenceHTML(course, sides)}
      <div id="pairNotes" hidden>${sides.map(notesHTML).join('')}</div>
      ${variants ? `<div class="pair-variants" hidden>${variants}</div>` : ''}
      <div class="parallel-more">
        <a class="folio-forward" href="${quiz ? readURL : quizURL}">${quiz ? '返回对读' : '试着回忆'} →</a>
        <p class="parallel-credit">图为取象示意。${course.id === 'wheel' ? '狐狸见于<a href="#/gua/64">未济卦辞</a>及朱熹的既济初九注。' : course.scene}</p>
      </div>
    </div>
    <nav class="pair-links" aria-label="返回研读或切换对读">
      ${origin ? `<a class="pair-origin" href="${back}">← 回到${origin.label}${card ? '爻卡' : ''}</a>` : ''}
      ${sides.filter(s => s.href !== back).map(s => `<a href="${s.href}">读${s.label}</a>`).join('')}
      ${course.id === 'wheel' ? '<a href="#/transform/63/cuo">看错、综、互</a>' : ''}
      ${course.id === 'roots' ? '<a href="#/transform/11/zong">看泰否的错与综</a>' : ''}
      <a class="pair-next" href="${comparisonHref(next.id)}">${next === comparisons[0] ? '第一课' : '下一课'} · ${next.name} →</a>
    </nav>
  </section>`;
  return { html, after() {
    const root = document.querySelector('.parallel');
    illuminate(root);
    const setPanel = wirePanels(root, sides);
    if (quiz) wireRecall(root, course, sides, setPanel, Store);
  }};
}

function wirePanels(root, sides) {
  const buttons = root.querySelectorAll('[data-panel]');
  const xiang = root.querySelector('[data-xiang]');
  function expandXiang(show) {
    if (!xiang) return;
    xiang.setAttribute('aria-expanded', String(show));
    xiang.textContent = show ? '收起小象 ↑' : '再看小象 ↓';
    root.querySelector('#pairImages').hidden = !show;
  }
  if (xiang) xiang.onclick = () => expandXiang(xiang.getAttribute('aria-expanded') !== 'true');

  function setPanel(panel, answered = false) {
    root.classList.toggle('is-marked', Boolean(panel) || root.classList.contains('is-answered'));
    for (const button of buttons) {
      const active = button.dataset.panel === panel;
      button.setAttribute('aria-expanded', String(active));
      button.textContent = button.dataset.panel === 'pos'
        ? (active ? '收起对照 ↑' : '看不同　→') : (active ? '收起注疏' : '查阅注疏');
      root.querySelector('#' + button.getAttribute('aria-controls')).hidden = !active;
    }
    const variants = root.querySelector('.pair-variants');
    if (variants) variants.hidden = !panel;
    if (answered) expandXiang(true);
    if (!panel) expandXiang(false);
  }
  for (const button of buttons) button.onclick = () => {
    setPanel(button.getAttribute('aria-expanded') === 'true' ? null : button.dataset.panel);
    root.querySelector('.parallel-pair').scrollIntoView({ block: 'start', behavior: 'instant' });
  };
  const track = root.querySelector('.dragon-track');
  if (track) {
    const choices = track.querySelectorAll('[data-dragon]');
    for (const choice of choices) choice.onclick = () => {
      track.dataset.at = choice.dataset.dragon;
      for (const other of choices) other.setAttribute('aria-pressed', String(other === choice));
    };
  }
  const swap = root.querySelector('[data-swap]');
  if (swap) swap.onclick = () => {
    const diagram = root.querySelector('.swap-demo');
    const changed = diagram.dataset.swapped === 'false';
    diagram.dataset.swapped = String(changed);
    diagram.querySelector('[role=status]').textContent = structure(sides[Number(changed)]);
    swap.textContent = changed ? '换回泰卦 ←' : '交换上下卦 →';
  };
  return setPanel;
}

function wireRecall(root, course, sides, setPanel, Store) {
  const body = root.querySelector('#pairBody');
  const options = root.querySelectorAll('[data-answer]');
  const result = root.querySelector('.recall-result');
  const plan = root.querySelector('.recall-plan');
  const schedule = root.querySelector('[data-schedule]');
  const saved = root.querySelector('.recall-saved');
  const expected = sides.find(s => lineId(s) === course.quiz.answer);
  const evidence = side => {
    const { field, cue } = course.quiz;
    const text = side.line[field].replace(cue, `<mark>${cue}</mark>`);
    return side.label + (field === 'xiang' ? '《象》曰：' : '　') + text;
  };

  for (const choice of options) choice.onclick = () => {
    const answer = choice.dataset.answer;
    const correct = answer === course.quiz.answer;
    const selected = sides.find(s => lineId(s) === answer);
    for (const button of options) {
      button.disabled = true;
      button.classList.toggle('is-key', button.dataset.answer === course.quiz.answer);
      button.setAttribute('aria-pressed', String(button === choice));
    }
    // 答错时原样展示所选爻与目标爻，保留两者的字形和句读。
    result.innerHTML = correct ? `<b>答对了。</b>${evidence(expected)}`
      : `<b>再看原句</b><span><small>你选</small>${evidence(selected)}</span><span><small>应选</small>${evidence(expected)}</span>`;
    root.classList.add('is-answered');
    body.hidden = false;
    setPanel('pos', true);
    plan.hidden = false;
    schedule.textContent = correct ? '明天再复习' : '十分钟后再复习';
    schedule.onclick = () => {
      const at = Date.now(), next = at + (correct ? 86400000 : 600000);
      if (!Store.saveLessonReview({ at, next, correct, answer }, course.id)) {
        saved.textContent = '复习时间未保存，请检查本机存储后重试。';
        return;
      }
      plan.hidden = true;
      const time = new Date(next).toLocaleString('zh-CN', { month:'long', day:'numeric', hour:'2-digit', minute:'2-digit', hour12:false });
      saved.innerHTML = `<a href="#/lu">已加入研习录 · ${time} 复习 →</a>`;
      saved.querySelector('a').focus({ preventScroll: true });
    };
    result.focus({ preventScroll: true });
    // 只滚动展示反馈所需的距离，尽量让题目、两项选择和结果同屏。
    const end = plan.getBoundingClientRect().bottom + window.scrollY + 16;
    window.scrollTo({ top: Math.max(0, end - window.innerHeight), behavior: 'instant' });
  };

  root.querySelector('[data-retry]').onclick = () => {
    body.hidden = plan.hidden = true;
    result.textContent = saved.textContent = '';
    root.classList.remove('is-answered');
    setPanel(null);
    for (const button of options) {
      button.disabled = false;
      button.classList.remove('is-key');
      button.removeAttribute('aria-pressed');
    }
    options[0].focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
}
