/* =============================================================================
   单卦研习阁 · 视图
   ============================================================================= */

import { getHex } from '../corpus.js';
import { variantHTML } from '../sources.js';
import {
  SOURCE_LINES, hexSvg, hexDom, trigramSvg, annotate, lineTitle, gongLabel, pad2,
  isDangWei, isZhong, isYing, isShi, isYingPos, changeLine, HEX_BY_BITS, xianCoords,
} from '../engine.js';

const S = {
  bits: null,        // 当前显示的六爻（可能是变爻后的状态）
  changed: [],       // 已变爻的索引
  hover: null,
  focus: null,
  mode: 'full',      // 'full' 逐句精讲 | 'text' 纯粹古籍
  showPersp: true,
  num: null,
  scrollLine: null,   // 右栏滚动到哪一爻，左栏就亮哪一爻
};

/* 爻线形变。阳→阴：自中线裂开；阴→阳：两段先合拢，动画结束后并为一段。
   静态模式直接使用目标爻。 */
function morphBar(bar, i, fromYang) {
  const toYang = S.bits[i] === '1';
  clearTimeout(bar._morph);
  if (fromYang === toYang || document.documentElement.dataset.calm === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    bar.className = `lbar lbar--${toYang ? 'yang' : 'yin'}`;
    bar.innerHTML = toYang ? '<i class="lbar__seg"></i>' : '<i class="lbar__seg"></i><i class="lbar__seg"></i>';
    return;
  }
  if (toYang) {
    bar.className = 'lbar lbar--yin is-merging';
    bar._morph = setTimeout(() => {
      if (S.bits[i] !== '1') return;
      bar.className = 'lbar lbar--yang';
      bar.innerHTML = '<i class="lbar__seg"></i>';
    }, 520);
  } else {
    bar.className = 'lbar lbar--yin is-splitting';
    bar.innerHTML = '<i class="lbar__seg"></i><i class="lbar__seg"></i>';
  }
}

const ORDER = ['象', '辞', '爻', '变', '记'];

export default function renderHex({ num, Store }) {
  const h = getHex(num);
  if (!h) {
    return { html: `<div class="sheet" style="padding:80px 0"><h1 class="masthead__title">未找到此卦</h1><p class="masthead__sub">请从图谱重新选择。</p><p style="margin-top:22px"><a class="btn" href="#/atlas">返回图谱</a></p></div>`, after: () => {} };
  }
  S.bits = h.bits;
  S.changed = [];
  S.hover = null;
  S.focus = null;
  S.scrollLine = null;
  S.num = num;
  S.mode = 'full';
  Store.touch(num);
  const lv = Store.levelOf(num);
  const collected = Store.isCollected(num);

  const html = `
  <div class="sheet">
    <nav class="crumb" aria-label="位置">
      <a href="#/atlas">六十四卦图谱</a><span class="crumb__sep">/</span>
      <span>第 ${pad2(num)} 卦</span>
    </nav>

    <div class="gua-strip" id="guaStrip">
      <span class="gua-strip__hex">${hexDom(h.bits)}</span>
      <span class="gua-strip__info">
        <span class="gua-strip__name">${h.full}</span>
        <span class="gua-strip__meta">第 ${pad2(h.num)} 卦 · ${h.shi}</span>
      </span>
      <select id="mobileChapter" aria-label="跳转章节">
        <option value="">章节</option><option value="xiang">大象</option><option value="ci">卦辞</option>
        <option value="yao">六爻</option><option value="bian">卦变</option><option value="ji">札记</option>
        <option value="ancient">古籍竖排</option>
      </select>
      <button class="btn gua-strip__btn" type="button" data-act="expand" aria-expanded="true">收起六爻</button>
    </div>

    <aside class="banxin" aria-hidden="true">
      <span>易象</span>
      <span>${num <= 30 ? '卷上' : '卷下'}</span>
      <span class="banxin__name">${h.full}</span>
      <span>${pad2(num)}</span>
    </aside>

    <div class="gua-grid">
      <aside class="gua-stage" aria-label="六爻交互画布">
        ${stageHTML(h, Store, lv)}
      </aside>

      <div class="reader">
        <button class="vback" type="button">返回精讲</button>
        ${readnavHTML(Store)}
        <header class="gua-title">
          <div class="gua-title__num">
            <b>${pad2(h.num)}</b>
            <span>${h.upper.name}上 ${h.lower.name}下</span>
            <span class="tag tag--bare">${gongLabel(h)}</span>
            <span class="tag tag--bare">世${['初','二','三','四','五','上'][h.shiPos-1]} 应${['初','二','三','四','五','上'][h.yingPos-1]}</span>
          </div>
          <h1>${h.full}<em class="gua-title__py">${h.pinyin}</em></h1>
          <p class="gua-title__theme">${h.theme}</p>
          <div class="gua-title__acts">
            <button class="seal gua-title__seal${collected ? ' is-pressed' : ''}" type="button"
              data-seal="${num}" aria-pressed="${collected}"
              aria-label="${collected ? '撤下印章' : '盖上印章，收入研习录'}">${h.name}</button>
          </div>
          ${[63,64].includes(num)?`<div class="pilot-shortcuts"><a href="#/lesson/${num}/${num===63?1:2}">逐爻研读 →</a><a href="#/compare">同句对读 · 曳其輪</a></div>`:''}
        </header>
        <section class="sec" id="sec-xiang">${xiangHTML(h)}</section>
        <section class="sec" id="sec-ci">${ciHTML(h)}</section>
        <section class="sec" id="sec-yao">${yaoHTML(h, Store)}</section>
        <section class="sec" id="sec-bian">${bianHTML(h)}</section>
        <section class="sec" id="sec-ji">${jiHTML(h, Store, lv)}</section>
      </div>
    </div>
  </div>`;

  return { html, after: () => wire(h, Store) };
}

/* ---------- 左：画布 ---------- */
function stageHTML(h, Store, lv) {
  return `
    <div class="canvas" id="canvas" data-tri="${h.upper.name}" data-tri-low="${h.lower.name}">
      <div class="canvas__scene" id="scene">${sceneSVG(h)}</div>
      <div class="canvas__topline">
        <span>六爻 · 自下而上</span>
        <button class="tool" type="button" id="perspective" aria-controls="factsPanel" aria-pressed="${S.showPersp}">数理透视</button>
        <span id="canvasState" role="status">本卦</span>
      </div>
      <div class="lines" id="lines" style="position:relative">
        ${lineRowsHTML(h, Store)}
      </div>
      ${toolsHTML()}
      ${factsPanelHTML(h)}
    </div>
    ${relbarHTML(h)}
    <div id="bianSlot"></div>`;
}

function lineRowsHTML(h, Store) {
  let out = '';
  for (let i = 5; i >= 0; i--) {
    const yang = S.bits[i] === '1';
    const facts = factsOf(h, i).join(' · ');
    out += `
      <div class="lrow" data-i="${i}" title="${facts}" tabindex="0">
        <span class="lrow__pos">
          <b>${lineTitle(h.bits, i)}</b>
          <span class="lrow__mark${isShi(h, i) || isYingPos(h, i) ? ' is-on' : ''}">${isShi(h, i) ? '世' : (isYingPos(h, i) ? '应' : '')}</span>
        </span>
        <span class="lbar lbar--${yang ? 'yang' : 'yin'}" data-bar="${i}">
          ${yang ? '<i class="lbar__seg"></i>' : '<i class="lbar__seg"></i><i class="lbar__seg"></i>'}
        </span>
        <span class="lrow__act">
          <button class="ltog" type="button" data-toggle="${i}" title="变此爻" aria-label="将${lineTitle(h.bits,i)}由${yang ? '阳' : '阴'}变为${yang ? '阴' : '阳'}">${yang ? '〇' : '×'}</button>
        </span>
      </div>`;
  }
  return out;
}

function factsOf(h, i) {
  const f = [];
  if (isShi(h, i)) f.push('世');
  if (isYingPos(h, i)) f.push('应');
  if (isZhong(i)) f.push('得中');
  f.push(isDangWei(h.bits, i) ? '当位' : '不当位');
  f.push(isYing(h.bits, i) ? '有应' : '无应');
  return f;
}

function toolsHTML() {
  return `
    <div class="tools" id="tools">
      <button class="tool is-on" type="button" data-mode="ben">本卦</button>
      <button class="tool" type="button" data-mode="cuo">错卦</button>
      <button class="tool" type="button" data-mode="zong">综卦</button>
      <button class="tool" type="button" data-mode="hu">互卦</button>
      <button class="tool tool--reset" type="button" data-act="reset">复位</button>
    </div>`;
}

function factsPanelHTML(h) {
  const dang = [0,1,2,3,4,5].filter(i => isDangWei(h.bits, i)).length;
  return `
    <div class="facts-panel" id="factsPanel" ${S.showPersp ? '' : 'hidden'}>
      <div class="facts-panel__row"><span class="facts-panel__k">卦体</span>
        <span>上 <b>${h.upper.name}</b> ${h.upper.nature} / 下 <b>${h.lower.name}</b> ${h.lower.nature}</span></div>
      <div class="facts-panel__row"><span class="facts-panel__k">当位</span>
        <span><b>${dang}</b> / 6 爻 · 得中 <b>${isZhong(1) ? '二、' : ''}${isZhong(4) ? '五' : ''}</b></span></div>
      <div class="facts-panel__row"><span class="facts-panel__k">世应</span>
        <span>世在 <b>${['初','二','三','四','五','上'][h.shiPos-1]}</b>，应在 <b>${['初','二','三','四','五','上'][h.yingPos-1]}</b></span></div>
      <div class="facts-panel__row"><span class="facts-panel__k">编码</span>
        <span><b>${h.bits}</b> · 先天第 <b>${xianCoords(h).row * 8 + xianCoords(h).col + 1}</b> 位索引</span></div>
      <div class="facts-panel__row"><span class="facts-panel__k">爻位</span><span id="lineFacts">选择一爻查看</span></div>
    </div>`;
}

function relbarHTML(h) {
  return `
    <div class="relbar">
      <a class="relcell" href="#/transform/${h.num}/cuo">
        <span class="relcell__k">错卦</span>
        <span class="relcell__v">${getHex(h.topology.cuo).name}</span>
        ${hexDom(getHex(h.topology.cuo).bits)}
      </a>
      <a class="relcell" href="#/transform/${h.num}/zong">
        <span class="relcell__k">综卦</span>
        <span class="relcell__v">${getHex(h.topology.zong).name}</span>
        ${hexDom(getHex(h.topology.zong).bits)}
      </a>
      <a class="relcell" href="#/transform/${h.num}/hu">
        <span class="relcell__k">互卦</span>
        <span class="relcell__v">${getHex(h.topology.hu).name}</span>
        ${hexDom(getHex(h.topology.hu).bits)}
      </a>
      <a class="relcell" data-to-lab href="#/bian/${h.num}">
        <span class="relcell__k">推演</span>
        <span class="relcell__v">实验室</span>
      </a>
    </div>`;
}

/* ---------- 背景意境 ---------- */
function sceneSVG(h) {
  const up = h.upper, low = h.lower;
  const key = `${up.name}${low.name}`;
  // 八种基础纹样，按上下卦组合取用
  const uid = 'sc' + h.num;
  if (up.name === '坎' || low.name === '坎') {
    return `<svg viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="var(--water)" stop-opacity="0"/><stop offset="1" stop-color="var(--water)" stop-opacity="0.2"/></linearGradient></defs>
      <rect width="400" height="300" fill="url(#${uid})"/>
      ${[0,1,2,3,4].map(i => `<ellipse cx="${200}" cy="${120 + i * 42}" rx="${150 - i * 16}" ry="${9 + i * 2}" fill="none" stroke="var(--water)" stroke-opacity="${0.16 - i * 0.02}"/>`).join('')}
    </svg>`;
  }
  if (up.name === '离' || low.name === '离') {
    return `<svg viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">
      <defs><radialGradient id="${uid}" cx="50%" cy="72%" r="62%">
        <stop offset="0" stop-color="var(--fire)" stop-opacity="0.26"/><stop offset="1" stop-color="var(--fire)" stop-opacity="0"/></radialGradient></defs>
      <rect width="400" height="300" fill="url(#${uid})"/>
      ${Array.from({length: 18}, (_, i) => `<circle cx="${40 + (i * 67) % 330}" cy="${200 - (i * 41) % 150}" r="${1 + (i % 3) * 0.7}" fill="var(--fire)" opacity="${0.28 - (i % 4) * 0.05}"/>`).join('')}
    </svg>`;
  }
  if (up.name === '震' || low.name === '震') {
    return `<svg viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">
      <path d="M200 0 L120 130 L180 128 L96 300 L286 138 L214 141 L300 0 Z" fill="var(--wood)" opacity="0.06"/>
      <path d="M200 10 L150 120 L186 118 L128 270" fill="none" stroke="var(--wood)" stroke-opacity="0.2" stroke-width="1"/>
    </svg>`;
  }
  if (up.name === '巽' || low.name === '巽') {
    return `<svg viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">
      ${[0,1,2,3,4,5].map(i => `<path d="M-20 ${40 + i * 44} C 90 ${14 + i * 44}, 190 ${70 + i * 44}, 420 ${26 + i * 44}" fill="none" stroke="var(--wood)" stroke-opacity="${0.13 - i * 0.014}" stroke-width="1"/>`).join('')}
    </svg>`;
  }
  if (up.name === '艮' || low.name === '艮') {
    return `<svg viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 300 L0 214 L86 150 L160 196 L232 128 L318 182 L400 148 L400 300 Z" fill="var(--earth)" opacity="0.1"/>
      <path d="M0 300 L0 248 L112 200 L206 240 L300 190 L400 226 L400 300 Z" fill="var(--earth)" opacity="0.07"/>
    </svg>`;
  }
  if (up.name === '兑' || low.name === '兑') {
    return `<svg viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0.3" stop-color="var(--metal)" stop-opacity="0"/><stop offset="1" stop-color="var(--metal)" stop-opacity="0.17"/></linearGradient></defs>
      <rect y="120" width="400" height="180" fill="url(#${uid})"/>
      ${[0,1,2].map(i => `<ellipse cx="200" cy="${180 + i * 34}" rx="${170 - i * 34}" ry="8" fill="none" stroke="var(--metal)" stroke-opacity="0.16"/>`).join('')}
    </svg>`;
  }
  // 乾坤 · 默认：极简地平线
  const col = up.name === '乾' ? 'var(--ink)' : 'var(--earth)';
  return `<svg viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">
    ${[0,1,2,3].map(i => `<line x1="0" y1="${80 + i * 46}" x2="400" y2="${80 + i * 46}" stroke="${col}" stroke-opacity="${0.09 - i * 0.016}"/>`).join('')}
  </svg>`;
}

/* ---------- 右：研习流 ---------- */
function readnavHTML(Store) {
  return `
    <nav class="readnav" id="readnav" aria-label="章节">
      <a class="readnav__item" href="#sec-xiang">象传</a>
      <a class="readnav__item" href="#sec-ci">卦辞</a>
      <a class="readnav__item" href="#sec-yao">六爻</a>
      <a class="readnav__item" href="#sec-bian">卦变</a>
      <a class="readnav__item" href="#sec-ji">札记</a>
      <span class="readnav__mode" id="readmode">
        <button type="button" data-read="full" class="is-on">精讲</button>
        <button type="button" data-read="text">古籍</button>
      </span>
    </nav>`;
}

function xiangHTML(h) {
  return `
    <div class="sec__head">
      <span class="sec__mark" aria-hidden="true"></span>
      <h2 class="sec__title">大象</h2>
      <span class="sec__meta">${h.upper.name}${h.upper.nature} · ${h.lower.name}${h.lower.nature}</span>
    </div>
    <p class="classic">${annotate(h.text.xiang, h.num, 'text.xiang')}</p>
    <div class="pull" data-full>
      <span class="pull__k">本站取象</span>
      ${h.read.daXiang}
    </div>
  `;
}

function ciHTML(h) {
  return `
    <div class="sec__head">
      <span class="sec__mark" aria-hidden="true"></span>
      <h2 class="sec__title">卦辞</h2>
      <span class="sec__meta">${h.name} · ${h.upper.nature}${h.lower.nature}</span>
    </div>
    <p class="classic classic--lg">${annotate(h.text.gua, h.num, 'text.gua')}</p>
    <p class="plain" data-full><b>本站白话</b>　${h.read.gua}</p>
    <p class="plain"><b>彖传</b>　${annotate(h.text.tuan, h.num, 'text.tuan')}</p>
    <p class="plain" data-full><b>本站解读</b>　${h.read.tuan}</p>
    <details class="text-notes"><summary>序卦、杂卦${h.text.wenyan ? '与文言' : ''}</summary>
      <p><b>序卦</b>　${h.text.xu}</p>
      <p><b>杂卦</b>　${h.text.za}</p>
      ${h.text.wenyan ? `<p><b>文言</b>　${h.text.wenyan}</p>` : ''}
    </details>
    ${notesHTML(h.commentary.filter(c => c.lineIndex == null), '卦辞注疏')}
  `;
}

function notesHTML(entries, title) {
  return entries.length ? `<details class="text-notes"><summary>${title} · ${entries.length} 则</summary>
      ${entries.map(c => `<blockquote><p>${c.text}</p><cite>${c.school}《${c.work}》${c.location?.split(' · ')[0] || ''}</cite></blockquote>`).join('')}
    </details>` : '';
}

function yaoHTML(h, Store) {
  let rows = '';
  for (let i = 0; i < 6; i++) {
    const L = h.lines[i];
    const path = `lines.${i}`;
    const note = Store.lineNoteOf(h.num, i);
    const excerpted = Store.get().excerpts.includes(`${h.num}:${i}`);
    rows += `
      <article class="li" data-li="${i}" id="li-${i}" tabindex="-1">
        <header class="li__head">
          <span class="li__title">${L.title}</span>
          <span class="li__facts">
            ${L.facts.map(f => `<span class="tag ${f.kind === 'seal' ? 'tag--cin' : (f.kind === 'good' ? '' : 'tag--bad')}">${f.t}</span>`).join('')}
          </span>
        </header>
        <p class="li__text">${annotate(L.text, h.num, path + '.text')}</p>
        <p class="li__xiang">《象》曰：${annotate(L.xiang, h.num, path + '.xiang')}</p>
        <p class="li__plain" data-full><span class="source-label">本站白话</span>${L.plain}</p>
        <p class="li__apply" data-full>${L.apply}</p>
        ${variantHTML(h.num, path + '.text')}${variantHTML(h.num, path + '.xiang')}
        ${notesHTML(h.commentary.filter(c => c.lineIndex === i), L.title + '注疏')}
        ${h.num === 63 && i === 0 ? '<a class="source-note" href="#/gua/64/2">对读未济九二 · 曳其輪，貞吉 →</a>' : ''}
        ${h.num === 64 && i === 1 ? '<a class="source-note" href="#/gua/63/1">对读既济初九 · 曳其輪，濡其尾，无咎 →</a>' : ''}
        ${note ? `<p class="li__note" data-note="${i}">${note.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>` : ''}
        <div class="li__tools">
          <button class="btn btn--quiet" type="button" data-line-note="${i}">${note ? '修改批注' : '记一笔'}</button>
          <button class="btn btn--quiet" type="button" data-excerpt="${i}" aria-pressed="${excerpted}">${excerpted ? '已摘录' : '摘录爻辞'}</button>
        </div>
      </article>`;
  }

  const extra = h.extra ? `
    <article class="li" data-li="extra">
      <header class="li__head">
        <span class="li__title">${h.extra.title.split('：')[0]}</span>
        <span class="li__facts"><span class="tag tag--cin">通变</span></span>
      </header>
      <p class="li__text">${annotate(h.extra.title, h.num, 'extra.title')}</p>
      <p class="li__xiang">《象》曰：${annotate(h.extra.xiang, h.num, 'extra.xiang')}</p>
      <p class="li__plain" data-full><span class="source-label">本站白话</span>${h.extra.plain}</p>
      <p class="li__apply" data-full>${h.extra.apply}</p>
    </article>` : '';

  return `
    <div class="sec__head">
      <span class="sec__mark" aria-hidden="true"></span>
      <h2 class="sec__title">六爻</h2>
      <button type="button" class="order-by-line" aria-pressed="true">初爻起读 · 切换为按图看</button>
    </div>
    ${rows}
    ${extra}
  `;
}

function bianHTML(h) {
  const pairs = [0,1,2,3,4,5].map(i => {
    const nb = HEX_BY_BITS[changeLine(h.bits, i)];
    return `
      <button type="button" class="relrow relrow--link" data-bian="${i}" aria-pressed="false">
        <span class="relrow__k">${lineTitle(h.bits, i)} 动</span>
        <span class="relrow__v">${nb.full} <span style="color:var(--ink-3);font-size:11px">第 ${nb.num} 卦</span></span>
      </button>`;
  }).join('');
  return `
    <div class="sec__head">
      <span class="sec__mark" aria-hidden="true"></span>
      <h2 class="sec__title">卦变</h2>
      <span class="sec__meta">一爻动则卦变</span>
    </div>
    <p class="plain" style="margin-top:0;margin-bottom:12px">六爻之中，任有一爻由阴转阳或由阳转阴，本卦即变为另一卦，称为「之卦」。下表每次只预演一爻。若要同时改变多爻，请使用卦画旁的变爻按钮。</p>
    <div class="bian-preview" role="status"></div>${pairs}
  `;
}

function jiHTML(h, Store, lv) {
  const note = Store.noteOf(h.num);
  return `
    <div class="sec__head">
      <span class="sec__mark" aria-hidden="true"></span>
      <h2 class="sec__title">研习札记</h2>
      <span class="sec__meta">自动保存于本机</span>
    </div>
    <div class="notepad">
      <p class="notepad__tip">写下此卦与你的关联。这些话只存在你自己的设备上。</p>
      <textarea class="input" id="noteBox" placeholder="例：读此卦时，我正在……">${note.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</textarea>
      <div class="notepad__foot">
        <span>${[...note].length} 字</span>
        <span class="st" id="noteSt">已保存</span>
      </div>
    </div>
    <div style="margin-top:22px">
      <p class="notepad__tip" style="margin-bottom:8px">掌握程度</p>
      <div class="levelrow" id="levelrow">
        ${Store.LEVELS.map(L => `<button type="button" data-level="${L.key}" class="${lv === L.key ? 'is-on' : ''}">${L.label}</button>`).join('')}
      </div>
    </div>
  `;
}

/* ---------- 交互 ---------- */
function wire(h, Store) {
  const canvas = document.getElementById('canvas');
  const lines = document.getElementById('lines');
  const stateEl = document.getElementById('canvasState');
  const bianSlot = document.getElementById('bianSlot');
  const factsPanel = document.getElementById('factsPanel');
  const tools = document.getElementById('tools');
  let viewMode = 'ben';
  const preview = document.querySelector('.bian-preview');
  const labLink = document.querySelector('[data-to-lab]');
  const rows = document.querySelectorAll('[data-bian]');
  function clearPreview() {
    preview.replaceChildren();
    labLink.href = `#/bian/${h.num}`;
    rows.forEach(r => r.setAttribute('aria-pressed','false'));
  }
  document.querySelector('.order-by-line').addEventListener('click', e => {
    const button = e.currentTarget;
    const asc = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(asc));
    button.textContent = asc ? '初爻起读 · 切换为按图看' : '按图看 · 切换为初爻起读';
    const section = document.getElementById('sec-yao');
    const extra = section.querySelector('[data-li="extra"]');
    const lines = [...section.querySelectorAll('.li:not([data-li="extra"])')];
    lines.reverse().forEach(line => section.insertBefore(line, extra));
  });
  let linkLayer = null;

  /* --- 应爻连线 --- */
  function drawLinks(activeIdx = null) {
    linkLayer?.remove();
    if (!S.showPersp || activeIdx === null) return;
    const host = canvas;
    const rect = host.getBoundingClientRect();
    const rowEls = [...lines.querySelectorAll('.lrow')];
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.classList.add('linklayer');
    svg.setAttribute('viewBox', `0 0 ${rect.width} ${rect.height}`);
    svg.setAttribute('width', rect.width);
    svg.setAttribute('height', rect.height);
    svg.style.position = 'absolute';
    svg.style.inset = '0';
    svg.style.width = '100%';
    svg.style.height = '100%';
    svg.style.zIndex = '1';
    svg.style.pointerEvents = 'none';

    const center = (i) => {
      const row = rowEls.find(r => Number(r.dataset.i) === i);
      if (!row) return null;
      const b = row.querySelector('.lbar');
      const br = b.getBoundingClientRect();
      return {
        y: br.top + br.height / 2 - rect.top,
        x0: br.right - rect.left,
      };
    };

    if (activeIdx !== null) {
      const pair = (activeIdx + 3) % 6;
      const a = center(activeIdx), b = center(pair);
      if (a && b) {
        const path = document.createElementNS(svgNS, 'path');
        const bulge = 34 + Math.abs(a.y - b.y) * 0.06;
        const d = `M ${a.x0 + 6} ${a.y} C ${a.x0 + bulge} ${a.y}, ${b.x0 + bulge} ${b.y}, ${b.x0 + 6} ${b.y}`;
        path.setAttribute('d', d);
        path.setAttribute('class', S.bits[activeIdx] !== S.bits[pair] ? 'link-ying' : 'link-wu');
        svg.appendChild(path);
      }
    }
    host.appendChild(svg);
    linkLayer = svg;
  }

  /* 优先级：指针悬停 > 点选聚焦 > 滚动位置。三者都没有才熄灭。 */
  function applyActive() {
    const active = S.hover ?? S.focus ?? S.scrollLine ?? null;
    lines.querySelectorAll('.lrow').forEach(r => {
      r.classList.toggle('is-hot', Number(r.dataset.i) === active);
    });
    const row = active === null ? null : lines.querySelector(`[data-i="${active}"]`);
    document.getElementById('lineFacts').textContent = row ? `${lineTitle(S.bits, active)} · ${row.title}` : '选择一爻查看';
    drawLinks(active);
  }
  function setHover(i) {
    S.hover = i;
    applyActive();
  }
  document.getElementById('perspective').addEventListener('click', e => {
    S.showPersp = !S.showPersp;
    e.currentTarget.setAttribute('aria-pressed', String(S.showPersp));
    factsPanel.hidden = !S.showPersp;
    setHover(S.hover);
  });

  lines.addEventListener('mouseover', (e) => {
    const row = e.target.closest('.lrow');
    if (row) setHover(Number(row.dataset.i));
  });
  lines.addEventListener('mouseleave', () => setHover(null));
  lines.addEventListener('focusout', e => {
    if (!lines.contains(e.relatedTarget)) setHover(null);
  });

  lines.addEventListener('click', (e) => {
    const tog = e.target.closest('[data-toggle]');
    if (tog) {
      e.stopPropagation();
      toggleLine(Number(tog.dataset.toggle));
      return;
    }
    const row = e.target.closest('.lrow');
    if (row) focusLine(Number(row.dataset.i));
  });

  function syncStructure(display) {
    for (const row of lines.querySelectorAll('.lrow')) {
      const i = Number(row.dataset.i);
      row.title = factsOf(display, i).join(' · ');
      row.querySelector('.lrow__pos b').textContent = lineTitle(display.bits, i);
      const mark = row.querySelector('.lrow__mark');
      mark.textContent = isShi(display, i) ? '世' : isYingPos(display, i) ? '应' : '';
      mark.classList.toggle('is-on', Boolean(mark.textContent));
      row.querySelector('[data-toggle]').setAttribute('aria-label', `翻转${lineTitle(display.bits, i)}`);
    }
    if (factsPanel) {
      const panel = document.createElement('div');
      panel.innerHTML = factsPanelHTML(display);
      factsPanel.replaceChildren(...panel.firstElementChild.childNodes);
      setHover(S.hover);
    }
  }
  lines.addEventListener('focusin', e => {
    const row = e.target.closest('.lrow');
    if (row) setHover(Number(row.dataset.i));
  });
  lines.addEventListener('keydown', e => {
    if (e.target.matches('.lrow') && ['Enter',' '].includes(e.key)) {
      e.preventDefault(); focusLine(Number(e.target.dataset.i));
    }
  });

  /* --- 变爻 --- */
  function toggleLine(i) {
    clearPreview();
    lines.querySelectorAll('.is-traced').forEach(row => row.classList.remove('is-traced'));
    if (viewMode !== 'ben') {
      const focused = lines.contains(document.activeElement);
      reset();
      if (focused) lines.querySelector(`[data-toggle="${i}"]`).focus({preventScroll:true});
    }
    const wasYang = S.bits[i] === '1';
    const arr = S.bits.split('');
    arr[i] = wasYang ? '0' : '1';
    S.bits = arr.join('');
    S.changed = [...S.bits].flatMap((bit, index) => bit === h.bits[index] ? [] : [index]);
    viewMode = 'ben';
    tools.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('is-on', !S.changed.length && b.dataset.mode === 'ben'));
    // 重绘该爻
    const row = lines.querySelector(`.lrow[data-i="${i}"]`);
    const bar = row.querySelector('.lbar');
    const nowYang = S.bits[i] === '1';
    morphBar(bar, i, wasYang);
    // 涟漪
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    bar.appendChild(ripple);
    setTimeout(() => ripple.remove(), 660);

    row.querySelector('[data-toggle]').textContent = nowYang ? '〇' : '×';


    // 更新状态与抽屉
    const nowHex = getHex(HEX_BY_BITS[S.bits].num);
    syncStructure(nowHex);
    if (S.changed.length) labLink.href = `#/bian/${h.num}/${S.changed.map(i=>i+1).join('')}`;
    if (S.changed.length === 0) {
      stateEl.textContent = '本卦';
      bianSlot.innerHTML = '';
    } else {
      stateEl.textContent = `${S.changed.length} 爻动 → ${nowHex.name}`;
      bianSlot.innerHTML = `
        <div class="bian-drawer">
          <div class="bian-drawer__k">${h.name} · ${S.changed.map(j=>h.lines[j].title).join("、")}动</div>
          <div class="bian-drawer__main">
            <span>${hexSvg(nowHex.bits, { width: 44, lineH: 4, gap: 5 })}</span>
            <span>
              <span class="bian-drawer__name">${nowHex.full}</span>
              <span style="display:block;font-family:var(--sans);font-size:10.5px;color:var(--ink-3);letter-spacing:.08em">第 ${nowHex.num} 卦 · ${gongLabel(nowHex)}</span>
            </span>
          </div>
          <p class="bian-drawer__meta">${nowHex.theme}</p>
          <div class="bian-drawer__row">
            <a class="btn btn--seal" href="#/gua/${nowHex.num}">研习之卦</a>
            <button class="btn" type="button" data-act="reset">复位本卦</button>
          </div>
        </div>`;
      bianSlot.querySelector('[data-act="reset"]')?.addEventListener('click', reset);
    }
    setHover(i);
  }

  function reset() {
    clearPreview();
    S.bits = h.bits;
    S.changed = [];
    lines.innerHTML = lineRowsHTML(h, Store);
    lines.classList.remove('is-redraw');
    void lines.offsetWidth;
    lines.classList.add('is-redraw');
    stateEl.textContent = '本卦';
    bianSlot.innerHTML = '';
    tools.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('is-on', b.dataset.mode === 'ben'));
    viewMode = 'ben';
    syncStructure(h);
    focusLine(null);
  }

  /* --- 错综互 --- */
  function setView(mode) {
    clearPreview();
    lines.querySelectorAll('.is-traced').forEach(row => row.classList.remove('is-traced'));
    viewMode = mode;
    const nh = mode === 'ben' ? h : getHex(h.topology[mode]);
    const bits = nh.bits;
    const prevBits = S.bits;
    S.bits = bits;
    S.changed = [];
    tools.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('is-on', b.dataset.mode === mode));

    lines.querySelectorAll('.lrow').forEach(r => {
      const i = Number(r.dataset.i);
      morphBar(r.querySelector('.lbar'), i, prevBits[i] === '1');
      r.querySelector('[data-toggle]').textContent = bits[i] === '1' ? '〇' : '×';
    });

    syncStructure(nh);
    stateEl.textContent = mode === 'ben' ? '本卦'
      : mode === 'cuo' ? `错卦 · ${nh.name}`
      : mode === 'zong' ? `综卦 · ${nh.name}`
      : `互卦 · ${nh.name}`;

    bianSlot.innerHTML = mode === 'ben' ? '' : `
      <div class="bian-drawer">
        <div class="bian-drawer__k">${mode === 'cuo' ? '错卦 · 六爻尽反' : mode === 'zong' ? '综卦 · 上下颠倒' : '互卦 · 二三四五爻重组'}</div>
        <div class="bian-drawer__main">
          <span>${hexSvg(nh.bits, { width: 44, lineH: 4, gap: 5 })}</span>
          <span>
            <span class="bian-drawer__name">${nh.full}</span>
            <span style="display:block;font-family:var(--sans);font-size:10.5px;color:var(--ink-3);letter-spacing:.08em">第 ${nh.num} 卦</span>
          </span>
        </div>
        <p class="bian-drawer__meta">${nh.theme}</p>
        <a class="btn btn--seal" href="#/gua/${nh.num}">研习此卦</a>
        <a class="btn" href="#/transform/${h.num}/${mode}">看爻位来源</a>
      </div>`;
    if (SOURCE_LINES[mode]) {
      const guide = document.createElement('div');
      guide.className = 'line-trace';
      guide.innerHTML = `<div class="lab__actions"><button class="btn" type="button" data-half="0">取下卦</button>
        <button class="btn" type="button" data-half="1">取上卦</button></div><p aria-live="polite"></p>`;
      bianSlot.querySelector('.bian-drawer__meta').after(guide);
      const showHalf = half => {
        const start = 3 * half;
        const from = SOURCE_LINES[mode].slice(start, start + 3);
        guide.querySelector('p').textContent = from.map((src, i) =>
          `本卦${lineTitle(h.bits, src)} → ${nh.name}${lineTitle(bits, start + i)}`).join('　');
        for (const row of lines.querySelectorAll('.lrow')) {
          const idx = Number(row.dataset.i);
          row.classList.toggle('is-traced', idx >= start && idx < start + 3);
        }
        for (const btn of guide.querySelectorAll('button')) btn.setAttribute('aria-pressed', String(+btn.dataset.half === half));
      };
      guide.addEventListener('click', event => {
        const btn = event.target.closest('[data-half]');
        if (btn) showHalf(Number(btn.dataset.half));
      });
      showHalf(0);
    }
    focusLine(null);
  }

  tools.addEventListener('click', (e) => {
    const m = e.target.closest('[data-mode]');
    if (m) { setView(m.dataset.mode); return; }
    if (e.target.closest('[data-act="reset"]')) reset();
  });

  /* --- 爻卡联动 --- */
  function focusLine(i) {
    S.focus = S.focus === i ? null : i;
    setHover(S.focus);
    document.querySelectorAll('.li').forEach(el => {
      const idx = el.dataset.li;
      el.classList.toggle('is-focus', idx === String(S.focus));
      el.classList.toggle('is-dim', S.focus !== null && idx !== String(S.focus));
    });
    const target = document.getElementById(`li-${S.focus}`);
    target?.scrollIntoView({ block: 'center' });
  }

  document.querySelectorAll('.li').forEach(el => {
    el.addEventListener('mouseenter', () => {
      const i = Number(el.dataset.li);
      if (Number.isNaN(i)) return;
      setHover(i);
    });
    el.addEventListener('mouseleave', () => setHover(null));
  });

  document.getElementById('sec-yao').addEventListener('click', e => {
    const button = e.target.closest('[data-excerpt]');
    if (!button) return;
    const idx = Number(button.dataset.excerpt);
    if (!Store.toggleExcerpt(h.num, idx)) {
      button.textContent = '保存失败，点击重试';
      return;
    }
    const saved = Store.get().excerpts.includes(`${h.num}:${idx}`);
    button.setAttribute('aria-pressed', String(saved));
    button.textContent = saved ? '已摘录' : '摘录爻辞';
  });

  /* --- 单爻批注 --- */
  document.querySelectorAll('[data-line-note]').forEach(btn => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.lineNote);
      const card = document.getElementById(`li-${i}`);
      const toolsRow = btn.closest('.li__tools');
      if (card.querySelector('.li__editor')) {
        card.querySelector('.li__editor').remove();
        btn.textContent = Store.lineNoteOf(h.num, i) ? '修改批注' : '记一笔';
        return;
      }
      const cur = Store.lineNoteOf(h.num, i);
      const box = document.createElement('div');
      box.className = 'li__editor';
      box.innerHTML = `<textarea class="input" placeholder="对这一爻的体会……">${cur.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</textarea>
        <div class="notepad__foot"><span>仅存本机</span><span class="st">已保存</span></div>`;
      toolsRow.after(box);
      const ta = box.querySelector('textarea');
      ta.focus();
      ta.addEventListener('input', () => {
        const saved = Store.setLineNote(h.num, i, ta.value);
        box.querySelector('.st').textContent = saved ? '已保存' : '本机存储写入失败，请导出备份';
        let preview = card.querySelector('.li__note');
        if (!preview) {
          preview = document.createElement('p');
          preview.className = 'li__note';
          toolsRow.before(preview);
        }
        preview.textContent = ta.value;
        preview.hidden = !ta.value.trim();
      });
      btn.textContent = '收起';
    });
  });

  /* --- 阅读模式 --- */
  const rm = document.getElementById('readmode');
  const reader = document.querySelector('.reader');
  rm?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-read]');
    if (!b) return;
    S.mode = b.dataset.read;
    rm.querySelectorAll('[data-read]').forEach(x => x.classList.toggle('is-on', x === b));
    document.querySelectorAll('[data-full]').forEach(el => {
      el.style.display = S.mode === 'text' ? 'none' : '';
    });
    document.querySelectorAll('.li__apply').forEach(el => {
      el.style.display = S.mode === 'text' ? 'none' : '';
    });
    /* 古籍 = 竖排、从右至左，只留经传原文 */
    reader?.classList.toggle('is-vertical', S.mode === 'text');
  });
  /* 竖排时 readnav 被隐去，留一个固定按钮回到精讲 */
  document.querySelector('.vback')?.addEventListener('click', () => {
    rm?.querySelector('[data-read="full"]')?.click();
  });

  // 表格只演示本卦上的一个变爻，和画布的自由累积操作分开。
  rows.forEach(btn => btn.addEventListener('click', () => {
    const i = Number(btn.dataset.bian);
    const target = getHex(h.lines[i].bian);
    if (S.bits !== h.bits || viewMode !== 'ben') reset();
    toggleLine(i);
    btn.setAttribute('aria-pressed','true');
    preview.innerHTML = `<span>${h.name} · ${h.lines[i].title}动 → ${target.full}</span>
      <a href="#/gua/${target.num}">研习之卦</a><a href="${labLink.hash}">继续推演</a>`;
  }));

  /* --- 札记 --- */
  const noteBox = document.getElementById('noteBox');
  const noteSt = document.getElementById('noteSt');
  if (noteBox) {
    noteBox.addEventListener('input', () => {
      const saved = Store.setNote(h.num, noteBox.value);
      noteSt.textContent = saved ? '已保存' : '本机存储写入失败，请导出备份';
      noteSt.classList.toggle('is-saved', saved);
      noteSt.previousElementSibling.textContent = `${[...noteBox.value].length} 字`;
    });
  }

  /* --- 掌握度 --- */
  document.getElementById('levelrow')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-level]');
    if (!b) return;
    Store.setLevel(h.num, b.dataset.level);
    document.querySelectorAll('#levelrow button').forEach(x => x.classList.toggle('is-on', x === b));
  });

  /* --- 章节高亮 --- */
  const nav = document.getElementById('readnav');
  const secs = [...document.querySelectorAll('.sec')];
  const navItems = [...(nav?.querySelectorAll('a') || [])];
  const io = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      const id = en.target.id;
      navItems.forEach(a => a.classList.toggle('is-on', a.getAttribute('href') === `#${id}`));
    });
  }, { rootMargin: '-20% 0px -70% 0px' });
  secs.forEach(s => io.observe(s));

  const expand = document.querySelector('[data-act="expand"]');
  document.getElementById('mobileChapter').onchange = e => {
    const value = e.target.value;
    e.target.value = '';
    if (value === 'ancient') {
      document.querySelector('[data-read="text"]').click();
      document.querySelector('.reader').scrollIntoView();
    } else if (value) {
      if (reader.classList.contains('is-vertical')) document.querySelector('[data-read="full"]').click();
      document.getElementById('sec-' + value)?.scrollIntoView({ block:'start' });
    }
  };
  expand.addEventListener('click', () => {
    const visible = canvas.getBoundingClientRect().bottom > document.getElementById('guaStrip').getBoundingClientRect().bottom;
    canvas.classList.toggle('is-collapsed',visible);
    expand.setAttribute('aria-expanded',String(!visible));
    expand.textContent = visible ? '展开卦画' : '收起卦画';
    if (!visible) canvas.scrollIntoView({block:'start', behavior:'instant'});
  });

  /* --- 滚动联动：玩辞观象 ---
     右栏读到哪一爻，左栏对应爻线自动点亮并浮出应爻连线，不必再回头去悬停。
     判定线取视口 40% 处：落在哪张爻卡里就选哪张（标准 scroll-spy），
     都不落在时退而求其次取最近的一张。
     用 rAF 节流的 scroll 监听而不是 IntersectionObserver：
     站点开了 scroll-behavior: smooth，IO 只在交叉状态变化时回调，
     平滑滚动结束后不再触发，选中的会停在滚动中途的位置。 */
  const cards = [...document.querySelectorAll('.li[data-li]')];
  let scrollRaf = 0;
  function pickLine() {
    const zone = window.innerHeight * 0.4;
    let best = null, bestD = Infinity;
    for (const el of cards) {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) continue;
      const d = r.top <= zone && zone <= r.bottom
        ? -1
        : Math.min(Math.abs(r.top - zone), Math.abs(r.bottom - zone));
      if (d < bestD) { bestD = d; best = el; }
    }
    const next = best && best.dataset.li !== 'extra' ? Number(best.dataset.li) : null;
    if (S.scrollLine !== next) { S.scrollLine = next; applyActive(); }
    if (expand.offsetWidth && !canvas.classList.contains('is-collapsed')) {
      const above = canvas.getBoundingClientRect().bottom <= document.getElementById('guaStrip').getBoundingClientRect().bottom;
      const label = above ? '查看卦画' : '收起卦画';
      if (expand.textContent !== label) expand.textContent = label;
    }
  }
  const onScroll = () => {
    cancelAnimationFrame(scrollRaf);
    scrollRaf = requestAnimationFrame(pickLine);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  pickLine();

  const resize = () => drawLinks(S.hover ?? S.focus ?? S.scrollLine);
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('hashchange', () => {
    cancelAnimationFrame(scrollRaf);
    window.removeEventListener('resize', resize);
    window.removeEventListener('scroll', onScroll);
    io.disconnect();
  }, { once: true });
}
