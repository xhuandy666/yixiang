/* =============================================================================
   万象星图 · 三视图
   文王卦序矩阵 / 邵雍先天圆图 / 京房八宫
   ============================================================================= */

import { allHex, getHex, searchHex, groupByGong } from '../corpus.js';
import { TRIGRAMS, hexDom, hexSvg, trigramSvg, XIAN_ORDER, pad2, gongLabel,
  HEX_BY_BITS, changeLine } from '../engine.js';
import { wheelSVG, tinyHex, pointAt } from '../wheel.js';

const STATE = { view: 'matrix', q: '', sel: 63 };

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

/* 今日之象：以年支、月、日起卦，时辰取子时，故一整天不变。
   先天八卦数：乾一 兑二 离三 震四 巽五 坎六 艮七 坤八。
   这是梅花易数一路的日期起卦法，站内只作「今日之象」展示，不作占断。 */
function dailyHTML(Store) {
  if (Store.storedDailyOff()) return '';
  const now = new Date();
  const yearZhi = (((now.getFullYear() - 4) % 12) + 12) % 12 + 1;
  const n = yearZhi + (now.getMonth() + 1) + now.getDate();
  const upper = TRIGRAMS.find(t => t.xian === (n % 8 || 8));
  const lower = TRIGRAMS.find(t => t.xian === ((n + 1) % 8 || 8));
  const moving = (n + 1) % 6 || 6;
  const bits = lower.bits + upper.bits;
  const h = getHex(HEX_BY_BITS[bits].num);
  const target = getHex(HEX_BY_BITS[changeLine(bits, moving - 1)].num);
  const line = h.lines[moving - 1];
  return `
  <section class="daily" id="daily">
    <div class="daily__head">
      <span class="daily__k">今日之象</span>
      <span class="daily__date">${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日</span>
      <button class="daily__close" type="button" data-act="daily-close" aria-label="收起今日之象">×</button>
    </div>
    <div class="daily__body">
      <a class="daily__hex" href="#/gua/${h.num}" aria-label="${h.full}">${hexSvg(bits, { width: 40, lineH: 4, gap: 5 })}</a>
      <div class="daily__text">
        <a class="daily__name" href="#/gua/${h.num}">${h.full}</a>
        <span class="daily__meta">第 ${h.num} 卦 · ${line.title}动 · 之卦 <a href="#/gua/${target.num}">${target.name}</a></span>
        <p class="daily__line">${line.text}</p>
      </div>
    </div>
    <p class="daily__note">按年支、月、日以子时起卦。这是古人对处境的描述，不是对未来的预言。</p>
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
        <svg viewBox="0 0 ${size} ${size}" role="img" aria-label="十二消息卦：复临泰大壮夬乾姤遁否观剥坤，对应十二月建">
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
      <p class="xx__hint">十二消息卦以阴阳消长论一岁：自复卦一阳生，至乾卦六阳而极；自姤卦一阴生，至坤卦六阴而极。逐卦对应一个地支月建，是卦气说的骨架。中心所标为当前月建，按节气约略推算。</p>
    </div>`;
}

export default function renderAtlas({ Store }) {
  const levels = Store.counts();
  const taught = 64 - levels.none;

  return `
  <div class="sheet sheet--bleed">
    ${dailyHTML(Store)}
    <header class="atlas-head">
      <div>
        <span class="atlas-head__latin">The Sixty-Four · 六十四卦</span>
        <h1>万象星图</h1>
      </div>
      <div class="atlas-head__side">
        <div><b>${taught}</b>已有所得</div>
        <div><b>${levels.mastered}</b>融会贯通</div>
        <div><b>${Store.dueCards().length}</b>待复习</div>
      </div>
    </header>

    <div class="atlas-bar">
      <div class="switch" role="tablist" aria-label="视角切换" id="atlasSwitch">
        <button class="switch__item is-on" role="tab" aria-selected="true" data-view="matrix">
          <span class="switch__num">A</span>文王卦序
        </button>
        <button class="switch__item" role="tab" aria-selected="false" data-view="wheel">
          <span class="switch__num">B</span>先天圆图
        </button>
        <button class="switch__item" role="tab" aria-selected="false" data-view="palace">
          <span class="switch__num">C</span>京房八宫
        </button>
        <button class="switch__item" role="tab" aria-selected="false" data-view="xiaoxi">
          <span class="switch__num">D</span>十二消息
        </button>
      </div>
      <div class="atlas-tools">
        <div class="searchbox">
          ${'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="11" cy="11" r="6.2"/><path d="m15.6 15.6 4 4"/></svg>'}
          <input type="search" id="atlasSearch" placeholder="卦名、拼音、处境、成语" aria-label="检索卦象">
        </div>
      </div>
    </div>

    <div class="atlas-body" id="atlasBody"></div>

    <div class="atlas-note">
      <div><b>读法</b>矩阵纵轴为下卦（内），横轴为上卦（外）。左上起为乾上乾下之乾，依次右行为上卦变，下行为下卦变。</div>
      <div><b>圆图</b>依邵雍先天次序排布，乾南坤北、离东坎西。图中细线连接互为「错卦」的两卦，六爻全反。</div>
      <div><b>八宫</b>依京房纳甲，每宫八卦依世次排列，标注世爻与应爻，用于理解一卦在整宫中的位置。</div>
      <div><b>消息</b>十二辟卦以阴阳消长论一岁，逐卦对应一个地支月建，是卦气说的骨架。</div>
    </div>
  </div>`;
}

export function atlasAfter() { /* 由 wireAtlas 接管 */ }

/* ---------- 渲染主体 ---------- */
function bodyHTML() {
  if (STATE.view === 'matrix') return matrixHTML();
  if (STATE.view === 'wheel') return wheelHTML();
  if (STATE.view === 'xiaoxi') return xiaoxiHTML();
  return palaceHTML();
}

function matrixHTML() {
  const q = STATE.q.trim();
  const pool = q ? searchHex(q) : allHex();
  const hit = new Set(pool.map(h => h.num));
  const searching = q.length > 0;

  let rows = '';
  // 表头：上卦
  rows += '<div class="matrix__corner" aria-hidden="true"></div>';
  for (const t of XIAN_ORDER.map(n => TRIGRAMS.find(x => x.name === n))) {
    rows += `<div class="matrix__h">${trigramSvg(t.bits, 20)}<b>${t.nature}</b><span>${t.name}</span></div>`;
  }
  // 行：下卦
  for (const lower of XIAN_ORDER.map(n => TRIGRAMS.find(x => x.name === n))) {
    rows += `<div class="matrix__v">${trigramSvg(lower.bits, 16)}<b>${lower.nature}</b></div>`;
    for (const upper of XIAN_ORDER.map(n => TRIGRAMS.find(x => x.name === n))) {
      const h = getHexByTrigrams(upper.name, lower.name);
      if (!h) { rows += '<div></div>'; continue; }
      const lv = levelOf(h.num);
      const isHit = hit.has(h.num);
      rows += `
        <a class="cell${searching && !isHit ? ' is-dim' : ''}${searching && isHit ? ' is-hit' : ''}"
           href="#/gua/${h.num}" data-level="${lv}" data-num="${h.num}"
           aria-label="第${h.num}卦 ${h.full}">
          <span class="cell__num">${pad2(h.num)}</span>
          <span class="cell__name">${h.name}</span>
          ${hexDom(h.bits, 'cell__hex')}
          <span class="cell__dots" aria-hidden="true">
            ${[0, 1, 2].map(i => `<i class="cell__dot${lv !== 'none' && levelVal(lv) > i ? ' is-on' : ''}"></i>`).join('')}
          </span>
          ${lv !== 'none' ? '<i class="cell__badge" aria-hidden="true"></i>' : ''}
        </a>`;
    }
  }
  return `<div class="matrix-wrap"><div class="matrix">${rows}</div></div>`;
}

function getHexByTrigrams(upperName, lowerName) {
  return allHex().find(h => h.upper.name === upperName && h.lower.name === lowerName);
}
let LEVEL_REF = null;
function levelOf(n) {
  if (!LEVEL_REF) return 'none';
  return LEVEL_REF.levelOf(n) || 'none';
}
function levelVal(l) { return { none: 0, seen: 1, reading: 2, mastered: 3 }[l] || 0; }

function wheelHTML() {
  /* 只画选中卦与其错卦之间的那一条直径 */
  const sel = getHex(STATE.sel);
  const svg = wheelSVG({
    levelOf,
    sel: STATE.sel,
    chord: sel ? { from: STATE.sel, to: sel.topology.cuo } : null,
    interactive: true,
  });

  return `
    <div class="wheel-wrap">
      <div class="wheel">${svg}</div>
      ${wheelSide(sel)}
    </div>`;
}

/* 侧栏改为浮层：默认立于圆图右下角，不占宽度，圆图因此独占整幅。
   内容仍是同一段数据，只是不再作为分栏存在。 */
function wheelSide(sel) {
  return `
    <aside class="wheel-card" aria-label="当前选中的卦">
      <button class="wheel-card__close" type="button" data-act="close-card" aria-label="收起">×</button>
      <h2 class="wheel-card__title">${sel.full}</h2>
      <p class="wheel-card__sub">第 ${sel.num} 卦 · ${gongLabel(sel)}</p>
      <div class="relrow">
        <span class="relrow__k">上卦 / 下卦</span>
        <span class="relrow__v">${sel.upper.name}${sel.upper.nature} · ${sel.lower.name}${sel.lower.nature}</span>
      </div>
      <a class="relrow relrow--link" href="#/gua/${sel.topology.cuo}">
        <span class="relrow__k">错卦 · 直径对</span><span class="relrow__v">${getHex(sel.topology.cuo).name}</span>
      </a>
      <a class="relrow relrow--link" href="#/gua/${sel.topology.zong}">
        <span class="relrow__k">综卦</span><span class="relrow__v">${getHex(sel.topology.zong).name}</span>
      </a>
      <a class="relrow relrow--link" href="#/gua/${sel.topology.hu}">
        <span class="relrow__k">互卦</span><span class="relrow__v">${getHex(sel.topology.hu).name}</span>
      </a>
      <p class="wheel-card__hint">${sel.theme}</p>
      <a class="btn btn--seal wheel-card__cta" href="#/gua/${sel.num}">进入研习阁</a>
    </aside>`;
}

/* ---------- 八宫 ---------- */
function palaceHTML() {
  const gongs = groupByGong();
  const order = ['乾', '坎', '艮', '震', '巽', '离', '坤', '兑'];
  const tri = {
    '乾': TRIGRAMS[0], '坎': TRIGRAMS[5], '艮': TRIGRAMS[6], '震': TRIGRAMS[3],
    '巽': TRIGRAMS[4], '离': TRIGRAMS[2], '坤': TRIGRAMS[7], '兑': TRIGRAMS[1],
  };
  const order2 = ['乾宫', '坎宫', '艮宫', '震宫', '巽宫', '离宫', '坤宫', '兑宫'];
  let html = '<div class="palaces">';
  for (const key of order2) {
    const list = gongs.get(key) || [];
    const t = tri[key.replace('宫', '')];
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

/* ---------- 挂载交互 ---------- */
export function wireAtlas({ Store }) {
  LEVEL_REF = Store;
  const body = document.getElementById('atlasBody');
  const sw = document.getElementById('atlasSwitch');
  const input = document.getElementById('atlasSearch');
  if (!body) return;

  const draw = (animate = true) => {
    /* 圆图独占首屏：四角安放题签、统计、检索与罗盘（样式见 atlas.css 的 is-wheel 段） */
    body.closest('.sheet')?.classList.toggle('is-wheel', STATE.view === 'wheel');
    body.innerHTML = bodyHTML();
    if (animate) {
      body.classList.remove('view-enter');
      void body.offsetWidth;
      body.classList.add('view-enter');
    }
    body.querySelectorAll('.node').forEach(node => {
      const select = () => {
        STATE.sel = Number(node.dataset.num);
        const selected = getHex(STATE.sel);
        body.querySelector('.node.is-active')?.classList.remove('is-active');
        node.classList.add('is-active');
        const partner = body.querySelector(`.node[data-num="${selected.topology.cuo}"]`);
        const chord = body.querySelector('.wheel__chord');
        [node, partner].forEach((element, index) => {
          const { e, f } = element.transform.baseVal.getItem(0).matrix;
          chord.setAttribute(`x${index + 1}`, e);
          chord.setAttribute(`y${index + 1}`, f);
        });
        /* 错卦对端同步亮起 */
        body.querySelectorAll('.node.is-paired').forEach(n => n.classList.remove('is-paired'));
        partner?.classList.add('is-paired');
        /* 重启光迹：从悬停的这一端扫向对端。SVG 元素没有 offsetWidth，
           用 getBoundingClientRect 强制一次样式重算，动画才会重新开始。 */
        if (chord) {
          chord.classList.remove('is-live');
          void chord.getBoundingClientRect();
          chord.classList.add('is-live');
        }
        /* 浮层随选中而换内容，位置不动，读的人不会跟丢 */
        const card = body.querySelector('.wheel-card');
        const wasHidden = card?.hidden;
        if (card) {
          card.outerHTML = wheelSide(selected);
          const next = body.querySelector('.wheel-card');
          if (wasHidden) next.hidden = true;
          next.classList.add('is-live');
        }
      };
      const enter = () => { location.hash = `#/gua/${node.dataset.num}`; };
      node.addEventListener('click', enter);
      node.addEventListener('mouseenter', select);
      node.addEventListener('focus', select);
      node.addEventListener('keydown', e => { if (e.key === 'Enter') enter(); });
    });
    body.querySelectorAll('.xx').forEach(el => {
      const enter = () => { location.hash = `#/gua/${el.dataset.num}`; };
      el.addEventListener('click', enter);
      el.addEventListener('keydown', e => { if (e.key === 'Enter') enter(); });
    });
    body.querySelectorAll('[data-num]').forEach(el => {
      el.style.viewTransitionName = `hex-${el.dataset.num}`;
    });

    /* 指针视差：圆图随指针微微偏移，像隔着一层玻璃在观星。
       用 translate 而非 transform，避免与入场动画 wheelturn 抢同一个属性。 */
    const wrap = body.querySelector('.wheel-wrap');
    const wheelEl = body.querySelector('.wheel');
    if (wrap && wheelEl) {
      let raf = 0;
      wrap.addEventListener('pointermove', (e) => {
        const r = wrap.getBoundingClientRect();
        const px = ((e.clientX - r.left) / r.width - 0.5) * 2;
        const py = ((e.clientY - r.top) / r.height - 0.5) * 2;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          wheelEl.style.setProperty('--px', px.toFixed(3));
          wheelEl.style.setProperty('--py', py.toFixed(3));
        });
      });
      wrap.addEventListener('pointerleave', () => {
        cancelAnimationFrame(raf);
        wheelEl.style.setProperty('--px', '0');
        wheelEl.style.setProperty('--py', '0');
      });
    }
  };
  input.value = STATE.q;
  sw.querySelectorAll('[data-view]').forEach(button => {
    const on = button.dataset.view === STATE.view;
    button.classList.toggle('is-on', on);
    button.setAttribute('aria-selected', String(on));
  });
  draw();

  sw?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-view]');
    if (!b) return;
    STATE.view = b.dataset.view;
    sw.querySelectorAll('[data-view]').forEach(x => {
      const on = x === b;
      x.classList.toggle('is-on', on);
      x.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      /* 页面切到后台时浏览器会中断过渡并抛错，此时视图其实已经画好，直接忽略 */
      document.startViewTransition(() => draw(false)).finished.catch(() => {});
    } else draw();
  });

  input?.addEventListener('input', () => {
    STATE.q = input.value;
    if (STATE.view !== 'matrix') {
      STATE.view = 'matrix';
      sw?.querySelectorAll('[data-view]').forEach(x => {
        const on = x.dataset.view === 'matrix';
        x.classList.toggle('is-on', on);
        x.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    }
    // 输入时只重绘矩阵，避免搜索框被销毁导致失焦
    draw(false);
  });

  /* 浮层收起与重新展开。收起后圆图右下留一个极小的提示，不遮挡星图。 */
  /* 今日之象：收起后写入档案，不再出现 */
  body.closest('.sheet')?.addEventListener('click', (e) => {
    if (!e.target.closest('[data-act="daily-close"]')) return;
    Store.setDailyOff(true);
    document.getElementById('daily')?.remove();
  });

  body.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="close-card"]')) {
      const card = body.querySelector('.wheel-card');
      if (card) card.hidden = true;
      return;
    }
    const reopen = e.target.closest('[data-act="open-card"]');
    if (reopen) {
      const card = body.querySelector('.wheel-card');
      if (card) card.hidden = false;
    }
  });
}
