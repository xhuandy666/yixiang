import { lessonHref } from '../reading.js';
import { allHex, getHex } from '../corpus.js';
import { hexSvg, pad2, SOURCE_LINES } from '../engine.js';

const modes = {
  cuo: {
    name: '错卦', title: '原位换阴阳', map: [0, 1, 2, 3, 4, 5],
    text: '每一爻都留在原位。阳爻从中间断开，阴爻从两边接合，六个位置的阴阳一起反转。',
  },
  zong: {
    name: '综卦', title: '把卦倒过来', map: SOURCE_LINES.zong,
    text: '原来的上爻落到最下，初爻升到最上。二与五、三与四也互换位置，每一爻的阴阳都保留。',
  },
  hu: {
    name: '互卦', title: '取中间四爻', map: SOURCE_LINES.hu,
    text: '取二、三、四爻作下卦，再取三、四、五爻作上卦。三、四爻各用两次。点选其中一爻，另一处会以青色标出。',
  },
};
const examples = [63, 11, 3];
const order = [5, 4, 3, 2, 1, 0];
const width = 168, lineH = 10, gap = 30, step = lineH + gap;
const ease = 'cubic-bezier(.24,.68,.29,1)';

function question(h) {
  if (h.num === 63) return '为什么三条路都到未济？';
  if (h.num === 64) return '为什么三条路都到既济？';
  if (h.num === 11) return '泰卦的错、综为何都得否卦？';
  if (h.num === 3) return '屯卦走三条路，各到哪里？';
  if (h.topology.zong === h.num) return `${h.name}卦倒过来，为何还是${h.name}？`;
  return `${h.name}卦的错、综、互各是什么？`;
}

function compare(h) {
  const { cuo, zong, hu } = h.topology;
  const results = `错得${getHex(cuo).name}，综得${getHex(zong).name}，互得${getHex(hu).name}。`;
  if (cuo === zong && zong === hu) {
    return results + '本卦阴阳交替。六爻倒序、从第二爻起取互，恰好都与逐爻反转相同。';
  }
  if (cuo === zong) return results + '上下相对的三对爻，阴阳恰好相反，所以倒序和全反得到同一卦。';
  if (h.num === zong) return results + '上下相对的三对爻阴阳相同，所以倒序后卦画不变。';
  return results + (new Set([cuo, zong, hu]).size === 3 ? '三种做法得到三幅不同的卦画。' : '');
}

function trace(h, result, mode, i) {
  const { map } = modes[mode];
  const origin = map[i];
  const other = map.findIndex((position, k) => origin === position && k !== i);
  const verb = { cuo: '反转为', zong: '倒序移至', hu: '取作' }[mode];
  const second = other >= 0 ? `，也取作${result.lines[other].title}` : '';
  const note = `${h.name}·${h.lines[origin].title}${verb}${result.name}·${result.lines[i].title}${second}。`;
  return { origin, other, note };
}

function diagram(h, side, label) {
  return `<div id="${side}" class="tf-hex">
    <p class="tf-caption"><span>${label} · ${pad2(h.num)}</span><a href="#/gua/${h.num}">${h.full}</a></p>
    ${hexSvg(h.bits, { width, lineH, gap })}
    <code aria-label="从下往上，${[...h.bits].map(b => b === '1' ? '阳' : '阴').join('、')}">${h.bits}</code>
  </div>`;
}

function study(h, mode) {
  const op = modes[mode], result = getHex(h.topology[mode]);
  return `<div class="tf-spread">
    <figure class="tf-plate">
      <div class="tf-map">
        ${diagram(h, 'from', '本卦')}
        <div id="maprows" role="group" aria-label="选中结果爻，追溯本卦来源。可用上下方向键切换">
          ${order.map(i => {
            const j = op.map[i], from = h.lines[j].title, to = result.lines[i].title;
            return `<button type="button" data-transform-row="${i}" data-source-row="${j}"
              aria-label="本卦${from}到${op.name}${to}" aria-pressed="false">
              <span>${from}</span><span aria-hidden="true">→</span><span>${to}</span>
            </button>`;
          }).join('')}
        </div>
        ${diagram(result, 'to', op.name)}
      </div>
      <figcaption>点中间任意一行追溯来源。初爻在最下，编码从下往上读，阳为 1，阴为 0。</figcaption>
    </figure>
    <section class="tf-reading" aria-label="本次变化">
      <p class="tf-rubric">${op.name} · 第${pad2(result.num)}卦</p>
      <h2 id="opname">${op.title}</h2>
      <p>${op.text}</p>
      <p id="trace" role="status" aria-atomic="true"></p>
      <p id="compare">${compare(h)}</p>
      <a class="tf-open" href="#/gua/${result.num}">读${result.full} →</a>
    </section>
  </div>`;
}

// 直接使用引擎的爻画。上下各补半个间隔，使六个爻心与六个等高按钮的中心对齐。
function align(svg) {
  svg.setAttribute('viewBox', `0 ${-gap / 2} ${width} ${step * 6}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  for (const rect of svg.querySelectorAll('rect')) {
    rect.dataset.l = 5 - Number(rect.getAttribute('y')) / step;
  }
}

// 所有动画都运行于结果卦的原生 SVG 上。取消动画后立即回到已提交的终态。
function animate(from, to, mode) {
  const moving = [];
  const matrix = to.getScreenCTM();
  if (!matrix?.a || !to.animate) return moving;
  const dx = (from.getBoundingClientRect().left - to.getBoundingClientRect().left) / matrix.a;
  for (const rect of to.querySelectorAll('rect')) {
    const i = Number(rect.dataset.l);
    const j = modes[mode].map[i];
    const add = (frames, duration, delay) => moving.push(rect.animate(frames, {
      duration, delay, easing: ease, fill: 'backwards',
    }));
    if (mode === 'cuo') {
      const w = Number(rect.getAttribute('width'));
      if (w < width) {
        // 结果为阴。两个半爻从连接处开始，分别向外端收短。
        rect.style.transformOrigin = Number(rect.getAttribute('x')) ? 'right center' : 'left center';
        add([{ transform: `scaleX(${width / (2 * w)})` }, { transform: 'scaleX(1)' }], 320, 20 * i);
      } else {
        // 结果为阳。让单条阳爻中央的空隙由 16% 收至零。
        const cut = n => `polygon(0 0, ${n}% 0, ${n}% 100%, ${100-n}% 100%, ${100-n}% 0, 100% 0, 100% 100%, 0 100%)`;
        add([{ clipPath: cut(42) }, { clipPath: cut(50) }], 320, 20 * i);
      }
    } else {
      const copy = mode === 'hu';
      const y = (i - j) * step;
      const x = copy ? dx : 0;
      const delay = copy ? (i >= 3 ? 400 : 0) : Math.min(i, j) * 45;
      add([
        { transform: `translate(${x}px, ${y}px)`, opacity: copy ? 0 : .65 },
        { transform: `translate(${x * .5 + (i < 3 ? -10 : 10)}px, ${y * .5}px)`, opacity: .65 },
        { transform: 'translate(0, 0)', opacity: 1 },
      ], copy ? 380 : 480, delay);
    }
  }
  return moving;
}

export default function renderTransform({ num, mode } = {}) {
  let h = getHex(num) || getHex(63);
  if (!Object.hasOwn(modes, mode)) mode = 'cuo';
  const html = `<div class="sheet tf" id="transform">
    <nav class="crumb" aria-label="当前位置">
      <a href="#/atlas">六十四卦图谱</a><span class="crumb__sep">/</span>
      <a href="#/bian">变易实验室</a><span class="crumb__sep">/</span>错综互卦
    </nav>
    <header class="tf-head">
      <h1>${question(h)}</h1>
      <p>同一卦，试试换阴阳、倒过来、取中间四爻。</p>
    </header>
    <div class="tf-controls">
      <div class="tf-pick">
        <label for="origin">本卦</label>
        <select id="origin">${allHex().map(item =>
          `<option value="${item.num}" ${item === h ? 'selected' : ''}>${pad2(item.num)}　${item.full}</option>`).join('')}
        </select>
        <div class="tf-examples" role="group" aria-label="三个例卦">
          ${examples.map(n => `<button type="button" data-transform-num="${n}" aria-pressed="${n === h.num}">${getHex(n).name}</button>`).join('')}
        </div>
      </div>
      <div class="tf-tabs" id="ops" role="group" aria-label="选择变换">
        ${Object.entries(modes).map(([key, item]) => `<button type="button" data-transform-mode="${key}" aria-pressed="${key === mode}">${item.name}</button>`).join('')}
      </div>
    </div>
    <div class="tf-book">${study(h, mode)}</div>
    <div class="tf-foot">
      <div class="tf-playback">
        <button class="btn" id="replay" type="button">重播过程</button>
        <button class="btn btn--quiet" id="calm" aria-pressed="false" type="button">静态查看</button>
      </div>
      <div class="tf-nav">
        <a id="tf-read" href="${lessonHref(h.num)}">研读本卦</a>
        <a id="tf-lab" href="#/bian/${h.num}">带${h.name}卦去实验室 →</a>
      </div>
    </div>
  </div>`;

  function after() {
    const root = document.getElementById('transform');
    const $ = selector => root.querySelector(selector);
    const system = matchMedia('(prefers-reduced-motion: reduce)');
    const origin = $('#origin'), calm = $('#calm'), replay = $('#replay');
    let still = false, moving = [];
    const reduced = () => still || system.matches || document.documentElement.dataset.calm === '1';

    function cancel() {
      moving.forEach(a => a.cancel());
      moving = [];
    }

    function play() {
      cancel();
      if (!reduced() && !document.hidden) moving = animate($('#from svg'), $('#to svg'), mode);
    }

    function sync() {
      cancel();
      const site = document.documentElement.dataset.calm === '1';
      calm.disabled = system.matches || site;
      calm.textContent = system.matches ? '系统已减动' : site ? '全站已减动' : '静态查看';
      calm.setAttribute('aria-pressed', String(reduced()));
      replay.disabled = reduced();
    }

    function select(i) {
      cancel();
      const { origin, other, note } = trace(h, getHex(h.topology[mode]), mode, i);
      for (const el of root.querySelectorAll('[data-transform-row]')) {
        const k = Number(el.dataset.transformRow);
        el.setAttribute('aria-pressed', String(k === i));
        el.classList.toggle('is-copy', k === other);
      }
      for (const rect of root.querySelectorAll('[data-l]')) {
        const k = Number(rect.dataset.l), source = !!rect.closest('#from');
        rect.classList.toggle('is-active', k === (source ? origin : i));
        rect.classList.toggle('is-copy', !source && k === other);
      }
      $('#trace').textContent = note;
      $('#tf-read').href = lessonHref(h.num, origin + 1);
      $('#tf-read').textContent = '研读' + h.name + h.lines[origin].title;
    }

    function refresh() {
      align($('#from svg'));
      align($('#to svg'));
      select(mode === 'hu' ? 1 : 0);
      play();
    }

    function change(num, next) {
      cancel();
      h = getHex(num) || h;
      mode = next;
      history.replaceState(history.state, '', `#/transform/${h.num}/${mode}`);
      origin.value = h.num;
      $('h1').textContent = question(h);
      document.title = question(h) + ' · 易象';
      for (const el of root.querySelectorAll('[data-transform-num]')) {
        el.setAttribute('aria-pressed', String(Number(el.dataset.transformNum) === h.num));
      }
      for (const el of root.querySelectorAll('[data-transform-mode]')) {
        el.setAttribute('aria-pressed', String(el.dataset.transformMode === mode));
      }
      $('#tf-lab').href = `#/bian/${h.num}`;
      $('#tf-lab').textContent = `带${h.name}卦去实验室 →`;
      $('.tf-book').innerHTML = study(h, mode);
      refresh();
    }

    origin.addEventListener('change', () => change(Number(origin.value), mode));
    root.addEventListener('click', e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn === replay) play();
      if (btn === calm) { still = !still; sync(); }
      if (btn.dataset.transformNum) change(Number(btn.dataset.transformNum), mode);
      if (btn.dataset.transformMode) change(h.num, btn.dataset.transformMode);
      if (btn.dataset.transformRow) select(Number(btn.dataset.transformRow));
    });
    root.addEventListener('keydown', e => {
      const row = e.target.closest('[data-transform-row]');
      if (!row) return;
      const i = Number(row.dataset.transformRow);
      const to = { ArrowDown: (i + 5) % 6, ArrowUp: (i + 1) % 6, Home: 5, End: 0 }[e.key];
      if (to == null) return;
      e.preventDefault();
      select(to);
      $(`[data-transform-row="${to}"]`).focus();
    });

    // 单页应用在路由切换时替换 stage 子节点，一并释放页面级侦听器。
    const observer = new MutationObserver(() => {
      if (root.isConnected) { sync(); return; }
      observer.disconnect();
      system.removeEventListener('change', sync);
      window.removeEventListener('resize', cancel);
      document.removeEventListener('visibilitychange', cancel);
      cancel();
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-calm'] });
    observer.observe(root.parentNode, { childList: true });
    system.addEventListener('change', sync);
    window.addEventListener('resize', cancel);
    document.addEventListener('visibilitychange', cancel);
    sync();
    refresh();
  }
  return { html, after };
}
