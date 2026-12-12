/* =============================================================================
   变易实验室 · 视图
   ============================================================================= */

import { wireYarrow } from '../yarrow.js';
import { getHex } from '../corpus.js';
import {
  HEX_BY_BITS, hexSvg, hexDom, lineTitle, gongLabel, pad2,
  cuoOf, zongOf, huOf, isDangWei, changeLine,
} from '../engine.js';

/* 结构用 engine，文本用 corpus —— 两者以卦号对接 */
const rich = (bits) => getHex(HEX_BY_BITS[bits].num);



/* 三钱：真 3D 铜钱。正面（字面）计三，背面（纹面）计二。
   初始停在背面，读作「尚未起卦」。 */
const coinHTML = (i) => `
  <div class="coin" data-c="${i}" data-spin="180">
    <div class="coin__body" style="transform:rotateY(180deg)">
      <span class="coin__face coin__face--front">
        ${['易', '象', '通', '宝'].map((c, k) => `<b class="coin__ch coin__ch--${'trbl'[k]}">${c}</b>`).join('')}
        <i class="coin__hole"></i>
      </span>
      <span class="coin__face coin__face--back"><i class="coin__ring"></i><i class="coin__hole"></i></span>
      <span class="coin__rim"></span>
    </div>
  </div>`;

// 大衍之数参见同版《系辞上》KR1a0001_065 第 389 行起。
export default function renderBian({ Store, num, changes }) {
  const base = getHex(num) || getHex(63);
  const moving = getHex(num) && /^[1-6]{1,6}$/.test(changes) ? [...new Set(changes)] : [];
  const bits = moving.reduce((b,pos) => changeLine(b, Number(pos)-1),base.bits);
  const S = { bits, last: moving.length ? base.bits : null };
  const html = `
  <div class="sheet sheet--bench">
    <nav class="crumb"><a href="#/atlas">六十四卦图谱</a><span class="crumb__sep">/</span><span>变易实验室</span></nav>

    <header class="masthead masthead--bench">
      <h1 class="masthead__title">变易实验室</h1>
      <p class="masthead__sub">六爻可自由点选。一爻动则卦变，本卦、之卦、错、综、互皆随之而生。这里是《易》最直接的动手处——不必占断，先把结构玩熟。</p>
    </header>

    <div class="lab">
      <section class="lab__stage">
        <div class="lab__hint">
          <span>点击爻线以翻阴阳</span>
          <span id="labCount">本卦无变</span>
        </div>
        <div class="biglines" id="biglines"></div>
        <div class="lab__actions">
          <button class="btn" type="button" data-act="rand">随机一卦</button>
          <button class="btn" type="button" data-act="undo" disabled>撤一步</button>
          <button class="btn" type="button" data-act="clear">复位</button>
          <button class="btn btn--quiet" type="button" data-act="copy">复制编码</button>
        </div>

        <div class="cast">
          <div class="cast__head">
            <h2 class="cast__title">三钱起卦</h2>
            <span class="sec__meta" style="margin-left:auto">自下而上，六掷成卦</span>
          </div>
          <p class="cast__sub">三枚铜钱同掷。本站正面计三、背面计二。合计六为老阴、七为少阳、八为少阴、九为老阳。六掷之后，老阳老阴自动转为变爻。</p>
          <div class="cast__coins" id="coins">${[0, 1, 2].map(coinHTML).join('')}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn--seal" type="button" data-act="toss">掷 一 次</button>
            <button class="btn" type="button" data-act="castall">六掷成卦</button>
          </div>
          <pre class="cast__log" id="castLog">尚未起卦。</pre>
        </div>

        <div class="daYan">
          <h2 class="cast__title">大衍之数</h2>
          <p class="cast__sub">据《系辞上》，大衍之数五十，用四十九策。三变成爻，十八变成卦。下例固定每次分堆的数目，可逐步手算核对。</p>
          <div class="yarrow-example" id="yarrowExample">
            <label>练习爻位 <select aria-label="练习爻位"></select></label>
            <div class="yarrow-viz" aria-hidden="true">
              <div class="yarrow-viz__row">
                <div class="yarrow-viz__pile" data-pile="left"></div>
                <div class="yarrow-viz__pile" data-pile="right"></div>
                <div class="yarrow-viz__pile yarrow-viz__pile--rest" data-pile="rest"></div>
              </div>
              <div class="yarrow-viz__legend">
                <span><b data-n="left">0</b>左余</span>
                <span><b data-n="right">0</b>右余</span>
                <span><b data-n="rest">0</b>归奇</span>
              </div>
            </div>
            <output aria-live="polite"></output>
            <div class="lab__actions"><button class="btn" data-step="-1" type="button">上一变</button>
              <button class="btn" data-step="1" type="button">下一变</button></div>
          </div>
        </div>
      </section>

      <section class="result" id="result"></section>
    </div>
  </div>`;

  return {
    html,
    after: () => wire(S, base),
  };
}

function wire(S, base) {
  const undo = [];
  wireYarrow(document.getElementById('yarrowExample'));
  const host = document.getElementById('biglines');
  const res = document.getElementById('result');
  const count = document.getElementById('labCount');
  const coins = [...document.querySelectorAll('.coin')];
  const log = document.getElementById('castLog');

  function rowsHTML() {
    let out = '';
    for (let i = 5; i >= 0; i--) {
      const yang = S.bits[i] === '1';
      out += `
        <div class="bigrow">
          <span class="bigrow__lbl">${lineTitle(S.bits, i)}</span>
          <div class="bigbar ${yang ? 'yang' : 'yin'}" data-i="${i}" role="button" tabindex="0"
               aria-label="${lineTitle(S.bits, i)}，${yang ? '阳爻' : '阴爻'}，点击翻转">
            ${yang ? '<i></i>' : '<i></i><i></i>'}
          </div>
          <span class="bigrow__act">${yang ? '阳' : '阴'} · <span style="color:var(--ink-3)">${isDangWei(S.bits, i) ? '当位' : '不当位'}</span></span>
        </div>`;
    }
    return out;
  }

  function resultHTML() {
    const h = rich(S.last || S.bits);
    const target = rich(S.bits);
    const changedIdx = [...h.bits].map((bit, i) => bit !== target.bits[i] ? i : -1).filter(i => i >= 0);

    const cuo = rich(cuoOf(h.bits));
    const zong = rich(zongOf(h.bits));
    const hu = rich(huOf(h.bits));

    const bianBlock = changedIdx.length ? `
      <div class="rescard rescard--bian">
        <div class="rescard__k"><span>之卦 · 变</span><span>${changedIdx.map(i => lineTitle(h.bits, i)).join('、')} 动</span></div>
        <div class="rescard__body">
          <span>${hexSvg(target.bits, { width: 40, lineH: 4, gap: 5, color: 'var(--ink)' })}</span>
          <span>
            <a class="rescard__name" href="#/gua/${target.num}">${target.full}</a>
            <span class="rescard__meta">第 ${pad2(target.num)} 卦 · ${gongLabel(target)}</span>
          </span>
        </div>
        <p class="rescard__theme">${target.theme}</p>
      </div>` : '';

    return `
      <div class="rescard rescard--main">
        <div class="rescard__k"><span>本卦</span><span>${h.bits}</span></div>
        <div class="rescard__body">
          <span>${hexSvg(h.bits, { width: 40, lineH: 4, gap: 5 })}</span>
          <span>
            <a class="rescard__name" href="#/gua/${h.num}">${h.full}</a>
            <span class="rescard__meta">第 ${pad2(h.num)} 卦 · ${gongLabel(h)}</span>
          </span>
        </div>
        <p class="rescard__theme">${h.theme}</p>
        ${h.text.gua ? `<p class="rescard__gua">${h.text.gua}</p>` : ''}
      </div>
      ${bianBlock}
      <div class="relgrid">
        <a href="#/transform/${h.num}/cuo"><span class="relgrid__k">错卦</span><span class="relgrid__v">${cuo.name}</span>${hexDom(cuo.bits)}</a>
        <a href="#/transform/${h.num}/zong"><span class="relgrid__k">综卦</span><span class="relgrid__v">${zong.name}</span>${hexDom(zong.bits)}</a>
        <a href="#/transform/${h.num}/hu"><span class="relgrid__k">互卦</span><span class="relgrid__v">${hu.name}</span>${hexDom(hu.bits)}</a>
      </div>
      <p class="rescard__theme" style="padding-left:2px">${h.read.daXiang}</p>`;
  }

  function draw() {
    document.querySelector('[data-act="undo"]').disabled = !undo.length;
    host.innerHTML = rowsHTML();
    res.innerHTML = resultHTML();
    const diff = S.last ? [...S.bits].map((b, i) => b !== S.last[i] ? i : -1).filter(i => i >= 0) : [];
    count.textContent = diff.length ? `已变 ${diff.length} 爻` : '本卦无变';
    host.querySelectorAll('.bigbar').forEach(b => {
      const go = () => {
        undo.push({...S});
        if (!S.last) S.last = S.bits;
        const i = Number(b.dataset.i);
        const arr = S.bits.split('');
        arr[i] = arr[i] === '1' ? '0' : '1';
        S.bits = arr.join('');
        draw();
        host.querySelector(`[data-i="${i}"]`)?.focus({preventScroll:true});
      };
      b.addEventListener('click', go);
      b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
  }

  draw();

  // 只在本次视图的元素上监听，避免旧闭包残留在 document 上
  const root = host.closest('.sheet') || document.getElementById('stage');
  root.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]');
    if (!act) return;
    const a = act.dataset.act;
    if (a === 'undo' && undo.length) {
      Object.assign(S, undo.pop());
      draw();
    } else if (a === 'rand') {
      undo.length=0;
      S.last = null;
      S.bits = Array.from({ length: 6 }, () => Math.random() < 0.5 ? '1' : '0').join('');
      draw();
    } else if (a === 'clear') {
      S.bits = S.last || S.bits;
      S.last = null;
      castLines = [];
      log.textContent = '尚未起卦。';
      undo.length=0;
      draw();
    } else if (a === 'copy') {
      const h = rich(S.bits);
      navigator.clipboard?.writeText(`${h.full} ${S.bits}`).then(
        () => { count.textContent = '已复制'; setTimeout(() => draw(), 1400); },
        () => { count.textContent = '复制失败'; setTimeout(() => draw(), 1400); }
      );
    } else if (a === 'toss') {
      tossOnce();
    } else if (a === 'castall') {
      castLines = [];
      for (let i = 0; i < 6; i++) tossOnce();
    }
  });

  /* 三钱法 */
  let castLines = [];
  function tossOnce() {
    if (castLines.length === 6) castLines = [];
    const faces = [0, 1, 2].map(() => Math.random() < 0.5 ? 1 : 0);
    coins.forEach((c, i) => {
      const body = c.querySelector('.coin__body');
      /* 角度从 data-spin 累加，不引入新的随机数：三钱的随机序列必须只由三次投掷决定，
         否则「六掷成卦」的可复算性就没了。 */
      const base = Number(c.dataset.spin) || 0;
      const want = faces[i] === 1 ? 0 : 180;
      const delta = ((want - base) % 360 + 360) % 360;
      const next = base + 1080 + delta;      // 每次至少转三圈
      c.dataset.spin = String(next);
      body.style.transform = `rotateY(${next}deg)`;
      c.classList.toggle('is-yang', faces[i] === 1);
      c.classList.toggle('is-back', faces[i] === 0);
      c.classList.remove('is-toss');
      void c.offsetWidth;
      c.classList.add('is-toss');
      body.addEventListener('transitionend', () => {
        /* 落定后把角度折回 0–360，连掷几百次也不会把数值滚到几十万 */
        const final = next % 360;
        body.style.transition = 'none';
        body.style.transform = `rotateY(${final}deg)`;
        c.dataset.spin = String(final);
        void body.offsetWidth;
        body.style.transition = '';
      }, { once: true });
    });

    const sum = faces.reduce((a, b) => a + b, 0);
    // 三正=老阳(动)，三背=老阴(动)，两正=少阴，一正=少阳
    let val;
    if (sum === 3) val = 9;      // 老阳
    else if (sum === 2) val = 8; // 少阴
    else if (sum === 1) val = 7; // 少阳
    else val = 6;                // 老阴
    const yang = (val === 7 || val === 9) ? '1' : '0';
    const changing = (val === 9 || val === 6);

    castLines.push({ v: val, yang, changing });
    log.textContent = castLines.map((l, i) =>
      `${['初','二','三','四','五','上'][i]}　${l.v}　${l.yang === '1' ? '阳' : '阴'}${l.changing ? '（动）' : ''}`
    ).join('\n');
    if (castLines.length === 6) {
      undo.length=0;
      S.last = castLines.map(l => l.yang).join('');
      S.bits = castLines.map(l => l.changing ? (l.yang === '1' ? '0' : '1') : l.yang).join('');
      draw();
    }
  }
}
