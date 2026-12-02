/* =============================================================================
   万象星图 · 三视图
   文王卦序矩阵 / 邵雍先天圆图 / 京房八宫
   ============================================================================= */

import { allHex, getHex, searchHex, groupByGong } from '../corpus.js';
import { TRIGRAMS, hexDom, trigramSvg, xianCoords, XIAN_ORDER, pad2, gongLabel } from '../engine.js';

const STATE = { view: 'matrix', q: '', sel: 63 };

export default function renderAtlas({ Store }) {
  const levels = Store.counts();
  const taught = 64 - levels.none;

  return `
  <div class="sheet sheet--bleed">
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
    </div>
  </div>`;
}

export function atlasAfter() { /* 由 wireAtlas 接管 */ }

/* ---------- 渲染主体 ---------- */
function bodyHTML() {
  if (STATE.view === 'matrix') return matrixHTML();
  if (STATE.view === 'wheel') return wheelHTML();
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

/* 先天两仪分列半圆。下卦定扇区，每一对互补编码占相隔 32 格的位置。 */
const WHEEL_SIZE = 680;
function kOf(h) {
  const { row, col } = xianCoords(h);
  return row * 8 + col;
}
function angleOfK(k) {
  const slot = k < 32 ? k : 95 - k;
  return -Math.PI / 2 - slot * Math.PI / 32;
}
function pointAt(a, r, cx, cy) { return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }; }

function tinyHex(bits, cx, cy, angleDeg, w = 16) {
  const lh = 1.75, gap = 1.2, total = 6 * lh + 5 * gap;
  let g = `<g transform="translate(${cx.toFixed(2)} ${cy.toFixed(2)})">`;
  g += `<g transform="translate(${-w / 2} ${-total / 2})">`;
  for (let i = 5; i >= 0; i--) {
    const y = (5 - i) * (lh + gap);
    if (bits[i] === '1') {
      g += `<rect x="0" y="${y.toFixed(2)}" width="${w}" height="${lh}"/>`;
    } else {
      g += `<rect x="0" y="${y.toFixed(2)}" width="${w * 0.42}" height="${lh}"/>`;
      g += `<rect x="${w * 0.58}" y="${y.toFixed(2)}" width="${w * 0.42}" height="${lh}"/>`;
    }
  }
  return g + '</g></g>';
}

function wheelHTML() {
  const size = WHEEL_SIZE, cx = size / 2, cy = size / 2;
  const R = size * 0.365;

  /* 八扇区界线 */
  let spokes = '';
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 - (i * 8 - 0.5) * Math.PI / 32;
    const p1 = pointAt(a, R * 0.62, cx, cy);
    const p2 = pointAt(a, R * 1.14, cx, cy);
    spokes += `<line class="wheel__spoke" x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}"/>`;
  }

  /* 64 卦微图 */
  let nodeEls = '';
  for (const h of allHex()) {
    const k = kOf(h);
    const a = angleOfK(k);
    const p = pointAt(a, R, cx, cy);
    const lv = levelOf(h.num);
    const isSel = h.num === STATE.sel;
    nodeEls += `
      <g class="node${isSel ? ' is-active' : ''}${lv !== 'none' ? ' is-taught' : ''}"
         data-num="${h.num}" transform="translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})"
         role="link" tabindex="0" aria-label="第${h.num}卦 ${h.full}">
        <circle class="node__hit" r="9"/>
        ${tinyHex(h.bits, 0, 0, 0)}
      </g>`;
  }

  /* 八卦扇区标签 */
  let ringLabels = '';
  for (let i = 0; i < 8; i++) {
    const t = TRIGRAMS.find(x => x.name === XIAN_ORDER[i]);
    const a = angleOfK(i * 8 + 3.5);
    const p = pointAt(a, R * 1.2, cx, cy);
    ringLabels += `<text class="wheel__trigram" x="${p.x.toFixed(1)}" y="${p.y.toFixed(1)}">${t.name}</text>`;
  }

  /* 四正方位：古图以南为上 */
  let cardinals = '';
  [['南', -90], ['东', 180], ['北', 90], ['西', 0]].forEach(([t, deg]) => {
    const a = deg * Math.PI / 180;
    const p = pointAt(a, R * 1.36, cx, cy);
    cardinals += `<text class="wheel__cardinal" x="${p.x.toFixed(1)}" y="${p.y.toFixed(1)}">${t}</text>`;
  });

  /* 只画选中卦与其错卦之间的那一条直径 */
  const sel = getHex(STATE.sel);
  let chord = '';
  if (sel) {
    const pA = pointAt(angleOfK(kOf(sel)), R, cx, cy);
    const pB = pointAt(angleOfK(kOf(getHex(sel.topology.cuo))), R, cx, cy);
    chord = `<line class="wheel__chord is-live" x1="${pA.x.toFixed(1)}" y1="${pA.y.toFixed(1)}" x2="${pB.x.toFixed(1)}" y2="${pB.y.toFixed(1)}"/>`;
  }

  return `
    <div class="wheel-wrap">
      <div class="wheel">
        <svg viewBox="0 0 ${size} ${size}" role="img" aria-label="先天六十四卦圆图，乾南坤北，错卦相对">
          <circle class="wheel__ring" cx="${cx}" cy="${cy}" r="${R}"/>
          <circle class="wheel__ring wheel__ring--faint" cx="${cx}" cy="${cy}" r="${R * 1.19}"/>
          <circle class="wheel__ring wheel__ring--faint" cx="${cx}" cy="${cy}" r="${R * 0.62}"/>
          ${spokes}
          ${chord}
          ${ringLabels}
          ${cardinals}
          ${nodeEls}
        </svg>
      </div>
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
    body.querySelectorAll('[data-num]').forEach(el => {
      el.style.viewTransitionName = `hex-${el.dataset.num}`;
    });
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
