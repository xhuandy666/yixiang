import { HEX_BY_BITS } from './engine.js';

// 每行是一爻三次分二时左堆的策数，由初到上。固定输入便于复算。
const splits = [[24, 20, 16], [23, 20, 16], [23, 21, 16],
                [23, 21, 17], [24, 21, 17], [23, 20, 17]];
const positions = ['初', '二', '三', '四', '五', '上'];
const qualities = ['老阴', '少阳', '少阴', '老阳'];

export function countLine(leftPiles) {
  let total = 49;
  const changes = leftPiles.map(left => {
    const right = total - left;
    const leftRest = left % 4 || 4;
    const rightRest = (right - 1) % 4 || 4;
    const removed = 1 + leftRest + rightRest;
    const before = total;
    total -= removed;
    return { before, left, right, leftRest, rightRest, removed, after: total };
  });
  return { changes, value: total / 4 };
}

export function wireYarrow(host) {
  const example = splits.map(countLine);
  let step = 0;
  const select = host.querySelector('select');
  select.innerHTML = positions.map((pos, i) => `<option value="${i}">${pos}爻</option>`).join('');
  const output = host.querySelector('output');

  /* 蓍草：四十九根一次建好，之后每一变只改它们的归属，位置变化交给 FLIP 过渡。
     归奇的策移到右侧就不再回桌，下一爻开始时才重新归拢——这正是「归奇」的物理含义。 */
  const viz = host.querySelector('.yarrow-viz');
  const piles = viz ? {
    left: viz.querySelector('[data-pile=left]'),
    right: viz.querySelector('[data-pile=right]'),
    rest: viz.querySelector('[data-pile=rest]'),
  } : null;
  const stalks = piles
    ? Array.from({ length: 49 }, () => document.createElement('i'))
    : [];
  if (piles) piles.right.append(...stalks);

  const still = () => document.documentElement.dataset.calm === '1'
    || matchMedia('(prefers-reduced-motion: reduce)').matches;

  function layout(leftRemain, after) {
    if (!piles) return;
    const first = new Map(stalks.map(s => [s, s.getBoundingClientRect()]));
    stalks.forEach((s, i) => {
      const target = i < leftRemain ? piles.left : (i < after ? piles.right : piles.rest);
      target.appendChild(s);
    });
    viz.querySelector('[data-n=left]').textContent = leftRemain;
    viz.querySelector('[data-n=right]').textContent = after - leftRemain;
    viz.querySelector('[data-n=rest]').textContent = 49 - after;
    if (still()) return;
    stalks.forEach(s => {
      const a = first.get(s), b = s.getBoundingClientRect();
      if (!a || !b.width) return;
      const dx = a.x - b.x, dy = a.y - b.y;
      if (!dx && !dy) return;
      s.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
        { duration: 480, easing: 'cubic-bezier(0.16, 0.84, 0.28, 1)' },
      );
    });
  }

  function draw() {
    const line = Math.floor(step / 3);
    const change = step % 3;
    const { changes, value } = example[line];
    const c = changes[change];
    select.value = String(line);
    layout(c.left - c.leftRest, c.after);
    output.innerHTML = `<b>${positions[line]}爻 · 第${change + 1}变</b>
      <ol><li>分二　${c.before} 策分为左 ${c.left}、右 ${c.right}。</li>
      <li>挂一　从右取 1，右堆剩 ${c.right - 1}。</li>
      <li>揲四　两堆各以四策为组，整除时留最后四策。左留 ${c.leftRest}，右留 ${c.rightRest}。</li>
      <li>归奇　移出 1 + ${c.leftRest} + ${c.rightRest} = ${c.removed} 策，留下 ${c.before} − ${c.removed} = ${c.after} 策。</li></ol>
      ${change === 2 ? `<p>三变毕，${c.after} ÷ 4 = ${value}，得${qualities[value - 6]}。下一爻重新取四十九策。</p>` : ''}`;
    if (step === 17) {
      const values = example.map(l => l.value);
      const bits = values.map(v => v % 2).join('');
      const target = values.map(v => Number(v === 6 || v === 7)).join('');
      output.innerHTML += `<p>六爻自下而上为 ${values.join('、')}。六、九动，本卦
        <a href="#/gua/${HEX_BY_BITS[bits].num}">${HEX_BY_BITS[bits].full}</a>，之卦
        <a href="#/gua/${HEX_BY_BITS[target].num}">${HEX_BY_BITS[target].full}</a>。</p>`;
    }
    host.querySelector('[data-step="-1"]').disabled = step === 0;
    host.querySelector('[data-step="1"]').disabled = step === 17;
  }
  select.addEventListener('change', () => { step = 3 * Number(select.value); draw(); });
  host.addEventListener('click', e => {
    const btn = e.target.closest('[data-step]');
    if (btn) { step += Number(btn.dataset.step); draw(); }
  });
  draw();
}
