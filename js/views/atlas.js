/* 首页引导与五种查卦方式。只挂载当前视图，切换时保留选中的卦。 */
import { homeHTML, wireHome } from '../home.js';
import { comparisonHref } from '../comparisons.js';
import { allHex, getHex, groupByGong, searchCorpus } from '../corpus.js';
import { TRIGRAMS, hexDom, hexSvg, trigramSvg, XIAN_ORDER, pad2, gongLabel,
  HEX_BY_BITS, changeLine } from '../engine.js';
import { trigramPickerHTML, wireTrigramPicker } from './jing.js';
import { wheelSVG, tinyHex, pointAt } from '../wheel.js';

const STATE = { view: 'order', sel: 63 };
const VIEWS = [
  ['order', '文王卦序', '依通行本顺读，乾至离为上经，咸至未济为下经。'],
  ['matrix', '上下卦表', '先找左侧的下卦，再找上方的上卦，交点就是重卦。'],
  ['wheel', '先天圆图', ''],
  ['palace', '京房八宫', '按京房八宫分组，每宫从本宫卦到归魂卦共八卦。'],
  ['xiaoxi', '十二消息', '从复到乾，阳爻逐渐增加。从姤到坤，阴爻逐渐增加。'],
];

/* 十二消息卦（十二辟卦）：阳息于复、阴息于姤，一卦对应一个地支月建。
   子月在正下，逆时针一周：复（子）→ 乾（巳）→ 姤（午）→ 坤（亥）。 */
const XIAOXI = [
  { zhi: '子', month: '十一月', num: 24, note: '一阳生' },
  { zhi: '丑', month: '十二月', num: 19, note: '二阳' },
  { zhi: '寅', month: '正月', num: 11, note: '三阳' },
  { zhi: '卯', month: '二月', num: 34, note: '四阳' },
  { zhi: '辰', month: '三月', num: 43, note: '五阳' },
  { zhi: '巳', month: '四月', num: 1, note: '六阳' },
  { zhi: '午', month: '五月', num: 44, note: '一阴生' },
  { zhi: '未', month: '六月', num: 33, note: '二阴' },
  { zhi: '申', month: '七月', num: 12, note: '三阴' },
  { zhi: '酉', month: '八月', num: 20, note: '四阴' },
  { zhi: '戌', month: '九月', num: 23, note: '五阴' },
  { zhi: '亥', month: '十月', num: 2, note: '六阴' },
];

/* 以本地年月日算日序，跨年、夏令时切换均不重置。 */
export function dailyNumber(date) {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const elapsed = (day - Date.UTC(2026, 0, 1)) / 86400000;
  return ((elapsed % 64) + 64) % 64 + 1;
}

function dateExample(now) {
  const year = now.getFullYear(), month = now.getMonth() + 1, day = now.getDate();
  const yearZhi = (((year - 4) % 12) + 12) % 12 + 1;
  const n = yearZhi + month + day;
  const upper = TRIGRAMS.find(t => t.xian === (n % 8 || 8));
  const lower = TRIGRAMS.find(t => t.xian === ((n + 1) % 8 || 8));
  const moving = (n + 1) % 6 || 6;
  const bits = lower.bits + upper.bits;
  const h = getHex(HEX_BY_BITS[bits].num);
  const target = getHex(HEX_BY_BITS[changeLine(bits, moving - 1)].num);
  return `
    <details class="daily__calc">
      <summary>用今天的日期试算一卦</summary>
      <p>本站的简化算例采用公历年月日，每年 1 月 1 日换年，时辰固定取子时。它只用来练习取余和变爻，与每日轮读无关。</p>
      <p>按公历年取地支数，子为 1，丑为 2，依次至亥为 12。今天为 ${year} 年 ${month} 月 ${day} 日，年支数加月、日为 ${yearZhi} ＋ ${month} ＋ ${day} ＝ ${n}。</p>
      <ol>
        <li>上卦用 ${n} 除以 8，取 ${upper.xian}，即${upper.name}。</li>
        <li>下卦加子时数 1，用 ${n + 1} 除以 8，取 ${lower.xian}，即${lower.name}。</li>
        <li>动爻用 ${n + 1} 除以 6，取 ${moving}，由下往上数第 ${moving} 爻。</li>
      </ol>
      <p>以上均取余数，整除时取除数。卦数依<a href="#/jing">先天次序</a>。</p>
      <p><a href="#/gua/${h.num}/${moving}">${h.full} · ${h.lines[moving - 1].title}</a>动，变为<a href="#/gua/${target.num}">${target.full}</a>。</p>
    </details>`;
}

function dailyHTML(Store) {
  const now = new Date(), h = getHex(dailyNumber(now));
  const closed = Store.storedDailyOff();
  return `
  <section class="daily" id="daily" aria-label="每日一读">
    <div class="daily__head">
      <h2>每日一读</h2>
      <span>${now.getMonth() + 1} 月 ${now.getDate()} 日 · 文王卦序轮读</span>
      <button type="button" data-act="daily-close" aria-expanded="${!closed}" aria-controls="dailyBody">${closed ? '展开' : '收起'}</button>
    </div>
    <div id="dailyBody" ${closed ? 'hidden' : ''}>
      <a class="daily__body" href="#/gua/${h.num}">
        ${hexSvg(h.bits, { width: 40, lineH: 4, gap: 5 })}
        <span class="daily__name">${pad2(h.num)}　${h.full}</span>
        <span class="daily__line">${h.text.gua}</span>
      </a>
      ${dateExample(now)}
    </div>
  </section>`;
}

/* 十二消息卦环 */
function xiaoxiHTML() {
  const size = 680, cx = size / 2, cy = size / 2, R = size * 0.34;
  const now = new Date();
  /* 月建随节气换月，约在每月 5–8 日之间；这里以 6 日为界，是近似。 */
  const m = (now.getDate() < 6 ? now.getMonth() - 1 + 12 : now.getMonth()) % 12;
  const current = (m + 1) % 12;

  let els = '';
  XIAOXI.forEach((x, i) => {
    const a = Math.PI / 2 - i * Math.PI / 6;
    const p = pointAt(a, R, cx, cy);
    const pin = pointAt(a, R * 1.27, cx, cy);
    const pout = pointAt(a, R * 0.72, cx, cy);
    const h = getHex(x.num);
    els += `
      <g class="xx${i === current ? ' is-now' : ''}" data-num="${x.num}"
         transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"
         role="link" tabindex="0" aria-label="${x.month} · ${h.full} · ${x.note}">
        <circle class="xx__hit" r="26"/>
        ${tinyHex(h.bits, 24)}
      </g>
      <text class="xx__zhi" x="${pout.x.toFixed(1)}" y="${pout.y.toFixed(1)}">${x.zhi}</text>
      <text class="xx__name" x="${pin.x.toFixed(1)}" y="${pin.y.toFixed(1)}">${h.name}</text>`;
  });

  const cur = XIAOXI[current];
  const ch = getHex(cur.num);
  return `
    <div class="xx-wrap">
      <div class="xx-fig">
        <svg viewBox="0 0 ${size} ${size}" role="group" aria-label="十二消息卦：复临泰大壮夬乾姤遁否观剥坤，对应十二月建">
          <circle class="xx__ring" cx="${cx}" cy="${cy}" r="${R}"/>
          <circle class="xx__ring xx__ring--in" cx="${cx}" cy="${cy}" r="${R * 0.56}"/>
          ${els}
        </svg>
        <div class="xx__center">
          <span class="xx__now">${cur.month} · ${cur.zhi}</span>
          <a class="xx__full" href="#/gua/${cur.num}">${ch.full}</a>
          <span class="xx__note">${cur.note}</span>
        </div>
      </div>
      <p class="xx__hint">十二消息卦将阴阳消长与十二月建相配。图心按每月 6 日换月估算，交节前后可能与实际节气有偏差。</p>
    </div>`;
}

function question(h) {
  const label = name => name.length === 1 ? name + '卦' : name;
  return `为什么${label(h.name)}的错卦是${label(getHex(h.topology.cuo).name)}？`;
}

function wheelHTML(Store) {
  const h = getHex(STATE.sel);
  const wheel = wheelSVG({
    levelOf: Store.levelOf,
    sel: h.num,
    chord: { from: h.num, to: h.topology.cuo },
    interactive: true,
    tooltip: hex => hex.full,
    ariaLabel: '先天六十四卦圆图。点选或按方向键换卦，直径另一端为错卦。',
  });
  const choices = allHex().map(x => `<option value="${x.num}" ${x.num === h.num ? 'selected' : ''}>${pad2(x.num)}　${x.full}</option>`).join('');
  return `
  <div class="atlas-wheel">
    <figure class="wheel-wrap">
      <div class="wheel">${wheel}</div>
      <div class="wheel-choices" hidden></div>
    </figure>
    <div class="wheel-panel">
      <div class="wheel-tools">
        <select aria-label="选择圆图中的卦">${choices}</select>
        <a href="#/gua/${h.num}" class="wheel-read" aria-label="研读${h.full}">读这卦</a>
      </div>
      <h3 class="wheel-question" aria-live="polite" aria-atomic="true">${question(h)}</h3>
      <p>朱线两端的卦，每一爻的阴阳都相反。</p>
      <div class="wheel-actions">
        <a class="wheel-transform" href="#/transform/${h.num}/cuo">看六爻如何全反 <span aria-hidden="true">→</span></a>
        <button type="button" data-act="wheel-info" aria-expanded="false" aria-controls="wheelInfo">展开图解</button>
      </div>
      <aside class="wheel-card" id="wheelInfo" hidden aria-label="先天圆图图解">
        <p>南在上，北在下。每个扇区的八个重卦，下卦相同。点选卦画或按方向键换卦。</p>
        <div class="wheel-selection">${wheelSide(h)}</div>
      </aside>
    </div>
  </div>`;
}

function wheelSide(h) {
  return `
    <p>${h.upper.name}（${h.upper.nature}）上，${h.lower.name}（${h.lower.nature}）下　·　${gongLabel(h)}</p>
    <div class="wheel-relations">
      ${[['cuo', '错'], ['zong', '综'], ['hu', '互']].map(([key, label]) =>
        `<a href="#/transform/${h.num}/${key}">${label}卦 · ${getHex(h.topology[key]).name}</a>`).join('')}
    </div>`;
}

export default function renderAtlas({ Store }) {
  const started = Store.readingCount(), due = Store.dueSummary();
  return `
  <div class="atlas-home">
    ${homeHTML(Store)}
    <section class="atlas-index sheet" aria-labelledby="atlasTitle">
      <header class="atlas-head">
        <h2 id="atlasTitle" tabindex="-1">六十四卦图谱</h2>
        <div class="atlas-stats">
          ${started ? `<a href="#/lu">已读 ${started} 卦</a>` : ''}
          ${due.total ? `<a href="${due.cards.length ? '#/lu/review' : comparisonHref(due.comparisons[0], true)}">${due.total} 张待复习</a>` : ''}
        </div>
      </header>
      <div class="switch" role="tablist" aria-label="查卦方式" id="atlasSwitch">
        ${VIEWS.map(([id, name]) =>
          `<button class="switch__item" type="button" role="tab" data-view="${id}" id="view-${id}" aria-controls="atlasBody">${name}</button>`
        ).join('')}
      </div>
      <div class="atlas-body" id="atlasBody" role="tabpanel" tabindex="0"></div>
      ${dailyHTML(Store)}
    </section>
  </div>`;
}

function cell(h, Store) {
  const level = Store.levelOf(h.num);
  const state = Store.LEVELS.find(x => x.key === level)?.label;
  return `
    <a class="cell" href="#/gua/${h.num}" data-level="${level}" data-num="${h.num}"
       aria-label="第${h.num}卦 ${h.full}${level === 'none' || !state ? '' : '，' + state}">
      <span class="cell__num">${pad2(h.num)}</span>
      <span class="cell__name">${h.name}</span>
      ${hexDom(h.bits, 'cell__hex')}
      ${level !== 'none' ? '<i class="cell__badge" aria-hidden="true"></i>' : ''}
    </a>`;
}

function matrixHTML(Store) {
  const order = XIAN_ORDER.map(name => TRIGRAMS.find(t => t.name === name));
  const top = order.map(t =>
    `<div class="matrix__h">${trigramSvg(t.bits, 20)}<b>${t.nature}</b><span>${t.name}</span></div>`
  ).join('');
  const rows = order.map(lower => `
    <div class="matrix__v">${trigramSvg(lower.bits, 16)}<b>${lower.nature}</b></div>
    ${order.map(upper => cell(getHex(HEX_BY_BITS[lower.bits + upper.bits].num), Store)).join('')}`).join('');
  return `${trigramPickerHTML()}<div class="matrix-wrap" tabindex="0" role="region" aria-label="上下卦表，可左右滚动">
    <div class="matrix"><div class="matrix__corner" aria-hidden="true"></div>${top}${rows}</div>
  </div>`;
}

/* ---------- 八宫 ---------- */
function palaceHTML() {
  const gongs = groupByGong();
  const order = ['乾宫', '坎宫', '艮宫', '震宫', '巽宫', '离宫', '坤宫', '兑宫'];
  let html = '<div class="palaces">';
  for (const key of order) {
    const list = gongs.get(key) || [];
    const t = TRIGRAMS.find(t => t.name === key[0]);
    html += `
      <section class="palace">
        <header class="palace__head">
          <span class="palace__sym">${trigramSvg(t.bits, 18)}</span>
          <span class="palace__name">${key.replace('宫', '')}</span>
          <span class="palace__el">${t.element} · ${t.nature}</span>
        </header>
        <div class="palace__list">
          ${list.map(h => `
            <a class="palace__item" data-num="${h.num}" href="#/gua/${h.num}">
              <span class="n">${pad2(h.num)}</span>
              <span class="t">${h.name}</span>
              <span class="s">${h.shi}</span>
            </a>`).join('')}
        </div>
      </section>`;
  }
  return html + '</div>';
}

/* 在图上仅选中，确认阅读走独立链接，避免触屏误触小卦画直接跳页。 */
function wireWheel(root) {
  const wheel = root.querySelector('.wheel');
  const picker = root.querySelector('.wheel-tools select');
  const details = root.querySelector('#wheelInfo');
  const toggle = root.querySelector('[data-act="wheel-info"]');
  const read = root.querySelector('.wheel-read');
  const choices = root.querySelector('.wheel-choices');
  const bySlot = [...wheel.querySelectorAll('.node')].sort((a, b) => +a.dataset.slot - +b.dataset.slot);
  const line = wheel.querySelector('.wheel__chord');

  function select(node) {
    const num = Number(node.dataset.num);
    choices.hidden = true;
    if (STATE.sel === num) return;
    STATE.sel = num;
    const h = getHex(num);
    const partner = wheel.querySelector(`.node[data-num="${h.topology.cuo}"]`);
    const old = wheel.querySelector('.is-active');
    old.classList.remove('is-active');
    old.setAttribute('tabindex', '-1');
    old.setAttribute('aria-pressed', 'false');
    wheel.querySelector('.is-paired')?.classList.remove('is-paired');
    node.classList.add('is-active');
    node.setAttribute('tabindex', '0');
    node.setAttribute('aria-pressed', 'true');
    partner.classList.add('is-paired');
    [node, partner].forEach((el, index) => {
      const { e, f } = el.transform.baseVal.getItem(0).matrix;
      line.setAttribute('x' + (index + 1), e);
      line.setAttribute('y' + (index + 1), f);
    });
    if (!document.documentElement.dataset.calm && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      line.getAnimations?.().forEach(animation => { animation.currentTime = 0; });
    }
    picker.value = String(num);
    read.href = `#/gua/${num}`;
    read.setAttribute('aria-label', `研读${h.full}`);
    root.querySelector('.wheel-transform').href = `#/transform/${num}/cuo`;
    root.querySelector('.wheel-question').textContent = question(h);
    details.querySelector('.wheel-selection').innerHTML = wheelSide(h);
  }

  picker.addEventListener('change', () => select(wheel.querySelector(`.node[data-num="${picker.value}"]`)));
  choices.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    choices.hidden = true;
    if (button.dataset.pickNum) {
      select(wheel.querySelector(`.node[data-num="${button.dataset.pickNum}"]`));
    }
    picker.focus({ preventScroll: true });
  });
  wheel.addEventListener('click', event => {
    const sector = event.target.closest('[data-lower]');
    if (sector) {
      const lower = sector.dataset.lower;
      const group = allHex().filter(h => h.lower.name === lower);
      choices.innerHTML = `<div><b>下卦为${lower}，选一卦预览</b><button type="button">收起</button></div>
        ${group.map(h => `<button type="button" data-pick-num="${h.num}" aria-pressed="${STATE.sel === h.num}">${h.full}</button>`).join('')}`;
      choices.hidden = false;
      choices.scrollIntoView({ block: 'nearest' });
      return;
    }
    const node = event.target.closest('.node');
    if (node) select(node);
  });
  wheel.addEventListener('keydown', event => {
    const node = event.target.closest('.node');
    if (!node) return;
    let next;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = bySlot[(+node.dataset.slot + 1) % 64];
    else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = bySlot[(+node.dataset.slot + 63) % 64];
    else if (event.key === 'Enter' || event.key === ' ') next = node;
    else return;
    event.preventDefault();
    select(next);
    next.focus({ preventScroll: true });
  });
  toggle.addEventListener('click', () => {
    details.hidden = !details.hidden;
    toggle.setAttribute('aria-expanded', String(!details.hidden));
    toggle.textContent = details.hidden ? '展开图解' : '收起图解';
    if (!details.hidden) details.scrollIntoView({ block: 'nearest' });
  });
}

export function wireAtlas({ Store, view }) {
  const body = document.getElementById('atlasBody');
  if (!body) return;
  const root = body.closest('.atlas-home');
  const dispose = wireHome(root);
  const tabs = [...root.querySelectorAll('#atlasSwitch [role=tab]')];
  function draw(tab) {
    STATE.view = tab.dataset.view;
    for (const item of tabs) {
      item.classList.toggle('is-on', item === tab);
      item.setAttribute('aria-selected', String(item === tab));
      item.tabIndex = item === tab ? 0 : -1;
    }
    const help = VIEWS.find(([id]) => id === STATE.view)[2];
    let html;
    switch (STATE.view) {
      case 'order':
        html = `<div class="atlas-order">${allHex().map(h => cell(h, Store)).join('')}</div>`;
        break;
      case 'matrix': html = matrixHTML(Store); break;
      case 'wheel': html = wheelHTML(Store); break;
      case 'palace': html = palaceHTML(); break;
      case 'xiaoxi': html = xiaoxiHTML(); break;
    }
    body.setAttribute('aria-labelledby', tab.id);
    const filter = ['order', 'matrix'].includes(STATE.view) ? `
      <div class="atlas-filter">
        <input type="search" id="atlasFilter" placeholder="卦名、拼音或原句" aria-label="筛选本表">
        <span role="status"></span><div class="atlas-reading"></div>
      </div>` : '';
    const method = help ? `<div class="atlas-method"><p class="atlas-note">${help}</p>${filter}</div>` : '';
    body.innerHTML = method + html;
    if (STATE.view === 'wheel') wireWheel(body.querySelector('.atlas-wheel'));
    if (STATE.view === 'matrix') wireTrigramPicker(body.querySelector('.tri-picker'));
  }

  draw(tabs.find(tab => tab.dataset.view === view) || tabs.find(tab => tab.dataset.view === STATE.view));
  function choose(tab) {
    if (tab.dataset.view !== STATE.view) draw(tab);
    // 可直接分享当前查卦方式，不给每次切换增加一条后退记录。
    const hash = STATE.view === 'order' ? '#/atlas' : '#/atlas/' + STATE.view;
    history.replaceState(null, '', hash);
    if (tab.getBoundingClientRect().top > window.innerHeight * .36) {
      root.querySelector('#atlasTitle').scrollIntoView({ block: 'start' });
    }
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => choose(tab));
    tab.addEventListener('keydown', event => {
      const keys = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      const next = tabs[(keys[event.key] + tabs.length) % tabs.length];
      next.focus();
      choose(next);
    });
  });
  body.addEventListener('input', e => {
    if (e.target.id !== 'atlasFilter') return;
    const query = e.target.value.trim();
    const hits = searchCorpus(query);
    const matches = new Set(hits.map(hit => hit.hex.num));
    const targets = hits.filter(hit => hit.lineIndex !== null || hit.href.endsWith('/extra'));
    const reading = body.querySelector('.atlas-reading');
    reading.replaceChildren();
    for (const hit of targets.slice(0, 2)) {
      const link = document.createElement('a');
      link.href = hit.href;
      link.textContent = (hit.lineIndex === null ? '查看' : '研读') + hit.hex.name + hit.label;
      reading.append(link);
    }
    if (targets.length > 2) {
      const more = document.createElement('button');
      more.type = 'button';
      more.dataset.act = 'cmdk';
      more.dataset.query = query;
      more.textContent = '全部结果';
      reading.append(more);
    }
    for (const cell of body.querySelectorAll('.cell')) {
      const hit = matches.has(Number(cell.dataset.num));
      cell.classList.toggle('is-hit', !!query && hit);
      cell.classList.toggle('is-dim', !!query && matches.size > 0 && !hit);
    }
    body.querySelector('.atlas-filter [role="status"]').textContent = !query ? ''
      : matches.size ? `匹配 ${matches.size} 卦` : '未匹配，试试卦名或卦号';
  });
  body.addEventListener('keydown', e => {
    if (e.target.id !== 'atlasFilter' || e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
    const links = body.querySelectorAll('.atlas-reading a');
    if (links.length === 1) links[0].click();
    else if (links.length > 1) links[0].focus();
  });
  body.addEventListener('click', e => {
    const target = e.target.closest('.xx');
    if (target) location.hash = `#/gua/${target.dataset.num}`;
  });
  body.addEventListener('keydown', e => {
    const target = e.target.closest('.xx');
    if (target && e.key === 'Enter') location.hash = `#/gua/${target.dataset.num}`;
  });

  root.querySelector('[data-act="daily-close"]').addEventListener('click', e => {
    const content = root.querySelector('#dailyBody');
    content.hidden = !content.hidden;
    Store.setDailyOff(content.hidden);
    e.currentTarget.setAttribute('aria-expanded', String(!content.hidden));
    e.currentTarget.textContent = content.hidden ? '展开' : '收起';
  });
  return dispose;
}
