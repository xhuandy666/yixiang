/* =============================================================================
   先天圆图 · 共享几何与绘制
   星图页（可交互、带错卦光迹）与研习录（你的星图）共用同一套排布，
   避免两处各写一份几何，日后改动走样。
   ============================================================================= */

import { allHex, getHex } from './corpus.js';
import { TRIGRAMS, xianCoords, XIAN_ORDER } from './engine.js';

/* 先天两仪分列半圆。下卦定扇区，每一对互补编码占相隔 32 格的位置。 */
export const WHEEL_SIZE = 680;

export function kOf(h) {
  const { row, col } = xianCoords(h);
  return row * 8 + col;
}
function slotOf(k) { return k < 32 ? k : 95 - k; }
export function angleOfK(k) {
  const slot = slotOf(k);
  // 各组八卦的中线对准八方，不能把乾组的第一个节点当作正南。
  return -Math.PI / 2 - (slot - 3.5) * Math.PI / 32;
}
export function pointAt(a, r, cx, cy) {
  return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
}

/* 六爻微图：自下而上，中心在原点 */
export function tinyHex(bits, w = 16) {
  const lh = 1.75, gap = 1.2, total = 6 * lh + 5 * gap;
  let g = `<g transform="translate(${-w / 2} ${-total / 2})">`;
  for (let i = 5; i >= 0; i--) {
    const y = (5 - i) * (lh + gap);
    if (bits[i] === '1') {
      g += `<rect x="0" y="${y.toFixed(2)}" width="${w}" height="${lh}"/>`;
    } else {
      g += `<rect x="0" y="${y.toFixed(2)}" width="${(w * 0.42).toFixed(2)}" height="${lh}"/>`;
      g += `<rect x="${(w * 0.58).toFixed(2)}" y="${y.toFixed(2)}" width="${(w * 0.42).toFixed(2)}" height="${lh}"/>`;
    }
  }
  return g + '</g>';
}

/* 生成圆图 SVG。
   levelOf(num)  → 'none' | 'seen' | 'reading' | 'mastered'
   sel           选中的卦号（星图页用）
   chord         { from, to } 两个卦号，画一条直径（错卦光迹的载体）
   interactive   节点是否可聚焦、可点击
   tooltip(num)  返回节点内的 <title> 文本，传入即启用原生提示
   ariaLabel     无障碍描述
   首页以单个制表位选择卦；研习录保持原来的直达链接。 */
export function wheelSVG({
  levelOf = () => 'none',
  sel = null,
  chord = null,
  interactive = false,
  tooltip = null,
  ariaLabel = '先天六十四卦圆图，乾南坤北，错卦相对',
} = {}) {
  const size = WHEEL_SIZE, cx = size / 2, cy = size / 2;
  const R = size * 0.365;

  const picking = interactive && sel != null;
  let spokes = '', sectors = '';
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 - (i * 8 - 4) * Math.PI / 32;
    const p1 = pointAt(a, R * 0.62, cx, cy);
    // 窄屏用整段圆弧作为选择区。八卦分区按下卦排列，后半圈的次序相反。
    if (picking) {
      const p = pointAt(a, R, cx, cy);
      const q = pointAt(a - Math.PI / 4, R, cx, cy);
      const lower = XIAN_ORDER[i < 4 ? i : 11 - i];
      sectors += `<path class="wheel__sector" aria-hidden="true" data-lower="${lower}"
        d="M${p.x} ${p.y} A${R} ${R} 0 0 0 ${q.x} ${q.y}"/>`;
    }
    const p2 = pointAt(a, R * 1.2, cx, cy);
    spokes += `<line class="wheel__spoke" x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}"/>`;
  }

  let nodes = '';
  for (const h of allHex()) {
    const k = kOf(h);
    const a = angleOfK(k);
    const p = pointAt(a, R, cx, cy);
    const label = pointAt(a, 43, 0, 0);
    const lv = levelOf(h.num);
    const cls = ['node', h.num === sel ? 'is-active' : h.num === chord?.to ? 'is-paired' : '', lv !== 'none' ? 'is-taught' : ''].filter(Boolean).join(' ');
    const role = picking
      ? `role="button" aria-pressed="${h.num === sel}" tabindex="${h.num === sel ? 0 : -1}"`
      : 'role="link" tabindex="0"';
    const a11y = interactive ? ` ${role} aria-label="第${h.num}卦 ${h.full}"` : '';
    nodes += `
      <g class="${cls}" data-num="${h.num}" data-level="${lv}" data-slot="${slotOf(k)}"
         transform="translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})"${a11y}>
        ${tooltip ? `<title>${tooltip(h, lv)}</title>` : ''}
        <circle class="node__hit" r="12"/>
        ${tinyHex(h.bits)}
        ${picking ? `<text class="node__name" aria-hidden="true" x="${label.x.toFixed(2)}" y="${label.y.toFixed(2)}">${h.name}</text>` : ''}
      </g>`;
  }

  let ringLabels = '';
  for (let i = 0; i < 8; i++) {
    const t = TRIGRAMS.find(x => x.name === XIAN_ORDER[i]);
    const p = pointAt(angleOfK(i * 8 + 3.5), R * 1.2, cx, cy);
    ringLabels += `<text class="wheel__trigram" x="${p.x.toFixed(1)}" y="${p.y.toFixed(1)}">${t.name}</text>`;
  }

  /* 四正方位：古图以南为上 */
  let cardinals = '';
  [['南', -90], ['东', 180], ['北', 90], ['西', 0]].forEach(([t, deg]) => {
    const p = pointAt(deg * Math.PI / 180, R * 1.36, cx, cy);
    cardinals += `<text class="wheel__cardinal" x="${p.x.toFixed(1)}" y="${p.y.toFixed(1)}">${t}</text>`;
  });

  let chordEl = '';
  if (chord) {
    const A = getHex(chord.from), B = getHex(chord.to);
    if (A && B) {
      const pA = pointAt(angleOfK(kOf(A)), R, cx, cy);
      const pB = pointAt(angleOfK(kOf(B)), R, cx, cy);
      /* pathLength=1：让 stroke-dasharray 用「整条线」为单位，光迹才能从一端扫到另一端 */
      chordEl = `<line class="wheel__chord is-live" pathLength="1" x1="${pA.x.toFixed(1)}" y1="${pA.y.toFixed(1)}" x2="${pB.x.toFixed(1)}" y2="${pB.y.toFixed(1)}"/>`;
    }
  }

  return `<svg viewBox="0 0 ${size} ${size}" role="${interactive ? 'group' : 'img'}" aria-label="${ariaLabel}">
    <g class="wheel__spin">
      <circle class="wheel__ring" cx="${cx}" cy="${cy}" r="${R * (picking ? 1.14 : 1)}"/>
      <circle class="wheel__ring wheel__ring--faint" cx="${cx}" cy="${cy}" r="${R * 1.19}"/>
      <circle class="wheel__ring wheel__ring--faint" cx="${cx}" cy="${cy}" r="${R * 0.62}"/>
      ${picking ? `<circle class="wheel__ring wheel__ring--faint" cx="${cx}" cy="${cy}" r="${R * 0.38}"/>` : ''}
      ${spokes}
      ${chordEl}
      ${picking ? '' : ringLabels + cardinals}
      ${nodes}
      ${sectors}
    </g>
  </svg>`;
}
