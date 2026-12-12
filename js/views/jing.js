import { TRIGRAMS, HEX_BY_BITS, pad2, trigramSvg, hexSvg } from '../engine.js';
import { allHex } from '../corpus.js';

// 《说卦》用同版 KR1a0001_067。卦德见 113–121 行，家人取象见 144–160 行，
// 后天图参读 50–93 行，先天图参读 32–35 行。
export function trigramPickerHTML() {
  const field = (label, key, current) => `
    <label>${label}
      <select name="${key}">
        ${TRIGRAMS.map(t => `<option value="${t.bits}" ${t.name === current ? 'selected' : ''}>${t.name} · ${t.nature}</option>`).join('')}
      </select>
    </label>`;
  return `
    <div class="tri-picker" role="group" aria-label="将下卦与上卦相重">
      ${field('下卦', 'lower', '离')}
      ${field('上卦', 'upper', '坎')}
      <button type="button">互换上下</button>
      <div class="tri-outcome" role="status"></div>
    </div>`;
}

export function wireTrigramPicker(el) {
  const lower = el.querySelector('[name="lower"]');
  const upper = el.querySelector('[name="upper"]');
  const draw = () => {
    const h = HEX_BY_BITS[lower.value + upper.value];
    el.querySelector('.tri-outcome').innerHTML = `
      ${hexSvg(h.bits, { width: 32, lineH: 3, gap: 3 })}
      <a href="#/gua/${h.num}">${h.full}</a>
      <a href="#/bian/${h.num}">带入实验室 →</a>`;
  };
  el.addEventListener('change', draw);
  el.querySelector('button').addEventListener('click', () => {
    [lower.value, upper.value] = [upper.value, lower.value];
    draw();
  });
  draw();
}


/* ==========================================================================
   八经卦
   ========================================================================== */
export default function renderJing() {
  const usedIn = (tri) => allHex().filter(h => h.upper.name === tri.name || h.lower.name === tri.name).length;

  const cards = TRIGRAMS.map((t, idx) => `
    <article class="tri" data-tri="${t.name}">
      <div class="tri__top">
        <span class="tri__glyph">${trigramSvg(t.bits, 46, 'var(--c)')}</span>
        <span class="tri__no">${pad2(idx + 1)} / 08</span>
      </div>
      <h2 class="tri__name">${t.name}</h2>
      <p class="tri__nature">${t.nature} · ${t.quality}</p>
      <p class="tri__body">${t.body}</p>
      <div class="tri__rows">
        <div class="tri__row"><span>五行</span><b>${t.element}</b></div>
        <div class="tri__row"><span>人伦</span><b>${t.family}</b></div>
        <div class="tri__row"><span>后天方位</span><b>${t.direction}</b></div>
        <div class="tri__row"><span>先天数</span><b>${t.xian}</b></div>
        <button type="button" data-act="cmdk" data-query="${t.name}" class="tri-match">
          含${t.name}的重卦 · ${usedIn(t)} 卦
        </button>
      </div>
    </article>`).join('');

  return `
  <div class="sheet sheet--palette">
    <nav class="crumb"><a href="#/atlas">六十四卦图谱</a><span class="crumb__sep">/</span><span>八经卦基石</span></nav>

    <header class="masthead">
      <h1 class="masthead__title">八经卦基石</h1>
      <p class="masthead__sub">三爻组成一个经卦。下卦和上卦各有八种选法，叠起来便是六十四卦。以乾为例，上、下各有八卦含乾，乾上乾下只计一次，所以有 8 ＋ 8 − 1 ＝ 15 卦含乾。</p>
      <div class="masthead__meta">
        <a class="source-link" href="#/learn/trigrams">跟着画八卦 →</a>
        <span>先天次序　乾一 兑二 离三 震四 巽五 坎六 艮七 坤八</span>
      </div>
    </header>

    <section class="jing-practice">
      <h2 class="jing-pair__title">试试把坎放在上面，离放在下面</h2>
      <p>下卦从最底下读起。互换上下，观察水火既济如何变成火水未济。</p>
      ${trigramPickerHTML()}
    </section>
    <p class="jing-evidence">
      卦德与家人取象参照《说卦》，五行配属沿用传统图式。短解和配色由本站编制。
    </p>
    <div class="jing-legend">
      <span data-tri="乾"><i></i>金 · 乾 兑</span>
      <span data-tri="震"><i></i>木 · 震 巽</span>
      <span data-tri="坎"><i></i>水 · 坎</span>
      <span data-tri="离"><i></i>火 · 离</span>
      <span data-tri="艮"><i></i>土 · 坤 艮</span>
    </div>

    <div class="jing-grid">${cards}</div>

    <section class="jing-pair">
      <h2 class="jing-pair__title">先后天方位</h2>
      <p class="jing-evidence">两图按通行方位重绘。“伏羲”“文王”为传统称谓。</p>
      <div class="diagram">
        <figure>
          ${baguaSVG('hou')}
          <figcaption>后天八卦图，传统又称文王八卦图。图中南在上、东在左，坎北离南，震东兑西。参读《说卦》“帝出乎震”段。</figcaption>
        </figure>
        <figure>
          ${baguaSVG('xian')}
          <figcaption>先天八卦图，传统又称伏羲八卦图。乾南坤北，离东坎西。相对的两卦，三爻阴阳逐位相反。参读《说卦》“天地定位”段。</figcaption>
        </figure>
      </div>
    </section>

    <section class="jing-pair">
      <h2 class="jing-pair__title">八德相重</h2>
      <p class="guide" style="max-width:40em;font-size:14.5px;line-height:2;color:var(--ink-soft)">
        上卦又叫外卦，下卦又叫内卦。把乾放在下面，坤放在上面，读<a href="#/gua/11">地天泰</a>。互换上下，再读<a href="#/gua/12">天地否</a>，看看两卦的《彖传》如何解释天地交与不交。
      </p>
    </section>
  </div>`;
}

export function wireJing() {
  wireTrigramPicker(document.querySelector('.jing-practice .tri-picker'));
}

function baguaSVG(kind) {
  const size = 320, cx = size / 2, cy = size / 2;
  const R = size * 0.315;
  // 顺时针，自正南（上方）起：南 0°、西 90°、北 180°、东 270°。
  const xianPos = { '乾': 0, '巽': 45, '坎': 90, '艮': 135, '坤': 180, '震': 225, '离': 270, '兑': 315 };
  const houPos  = { '离': 0, '坤': 45, '兑': 90, '乾': 135, '坎': 180, '艮': 225, '震': 270, '巽': 315 };
  const pos = kind === 'xian' ? xianPos : houPos;

  let out = `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="${kind === 'xian' ? '先天' : '后天'}八卦方位图">
    <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="var(--rule)"/>
    <circle cx="${cx}" cy="${cy}" r="${R * 0.34}" fill="none" stroke="var(--rule-faint)" stroke-dasharray="1 5"/>
    <circle cx="${cx}" cy="${cy}" r="1.5" fill="var(--cin)"/>`;

  for (const t of TRIGRAMS) {
    const deg = pos[t.name] ?? 0;
    const rad = (deg - 90) * Math.PI / 180;
    const x = cx + Math.cos(rad) * R;
    const y = cy + Math.sin(rad) * R;
    // 卦符正立于圆周之上，向外再放标签
    const lx = cx + Math.cos(rad) * R * 1.29;
    const ly = cy + Math.sin(rad) * R * 1.29;
    const anchor = lx < cx - 2 ? 'end' : (lx > cx + 2 ? 'start' : 'middle');
    out += `<g transform="translate(${(x - 15).toFixed(2)} ${(y - 13).toFixed(2)})" data-tri="${t.name}">${triPath(t.bits, 30)}</g>
      <text x="${lx.toFixed(1)}" y="${(ly + 1).toFixed(1)}" text-anchor="${anchor}" dominant-baseline="middle"
        style="font-family:var(--serif);font-size:14px;fill:var(--ink);letter-spacing:.12em">${t.name}</text>
      <text x="${lx.toFixed(1)}" y="${(ly + 17).toFixed(1)}" text-anchor="${anchor}" dominant-baseline="middle"
        style="font-family:var(--sans);font-size:11px;fill:var(--ink-soft);letter-spacing:.1em">${t.nature}</text>`;
  }
  return out + '</svg>';
}

function triPath(bits, w) {
  const h = 22, lh = 4, gap = (h - 3 * lh) / 2;
  const half = w * 0.16;
  let s = '';
  for (let i = 2; i >= 0; i--) {
    const y = (2 - i) * (lh + gap);
    if (bits[i] === '1') {
      s += `<rect width="${w}" y="${y}" height="${lh}" fill="var(--c)"/>`;
    } else {
      s += `<rect width="${w / 2 - half / 2}" y="${y}" height="${lh}" fill="var(--c)"/>`;
      s += `<rect x="${w / 2 + half / 2}" width="${w / 2 - half / 2}" y="${y}" height="${lh}" fill="var(--c)"/>`;
    }
  }
  return s;
}

