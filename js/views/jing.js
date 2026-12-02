import { TRIGRAMS, pad2, trigramSvg } from '../engine.js';
import { allHex } from '../corpus.js';

/* ==========================================================================
   八经卦
   ========================================================================== */
export default function renderJing({ Store }) {
  const usedIn = (tri) => allHex().filter(h => h.upper.name === tri.name || h.lower.name === tri.name).length;

  const cards = TRIGRAMS.map((t, idx) => `
    <article class="tri" data-tri="${t.name}">
      <span class="tri__el">${t.element}</span>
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
        <div class="tri__row"><span>所领卦数</span><b>${usedIn(t)}</b></div>
      </div>
    </article>`).join('');

  return `
  <div class="sheet sheet--palette">
    <nav class="crumb"><a href="#/">万象星图</a><span class="crumb__sep">/</span><span>八经卦基石</span></nav>

    <header class="masthead">
      <h1 class="masthead__title">八经卦基石</h1>
      <p class="masthead__sub">六十四卦由此八卦相重而成。八者各具一德：健、悦、丽、动、入、陷、止、顺。把八德记熟，重卦的意象便能自己读出来。</p>
      <div class="masthead__meta">
        <span>先天次序：乾一 兑二 离三 震四 巽五 坎六 艮七 坤八</span>
      </div>
    </header>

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
      <div class="diagram">
        <figure>
          ${baguaSVG('hou')}
          <figcaption>后天八卦（文王）。以坎离定南北、震兑定东西，为方位与纳甲之本。读《说卦》"帝出乎震"一章即此。</figcaption>
        </figure>
        <figure>
          ${baguaSVG('xian')}
          <figcaption>先天八卦（伏羲）。乾南坤北、离东坎西，两两相对而卦爻尽反，故相对者即为「错卦」。天地定位，山泽通气，雷风相薄，水火不相射。</figcaption>
        </figure>
      </div>
    </section>

    <section class="jing-pair">
      <h2 class="jing-pair__title">八德相重</h2>
      <p class="guide" style="max-width:40em;font-size:14.5px;line-height:2;color:var(--ink-soft)">
        重卦之法，上卦为外、为表、为他，下卦为内、为里、为己。同一卦象，上下互换则义全变：<b>地天泰</b>是地在天上而气交，<b>天地否</b>是天在地上而气不交。读卦先读上下二象，再看其交与不交，大义已得一半。
      </p>
    </section>
  </div>`;
}

function baguaSVG(kind) {
  const size = 320, cx = size / 2, cy = size / 2;
  const R = size * 0.315;
  // 顺时针自正上方（南）起算。古图以南为上。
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
        style="font-family:var(--sans);font-size:9px;fill:var(--ink-3);letter-spacing:.1em">${t.nature}</text>`;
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

