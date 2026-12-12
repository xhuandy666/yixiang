/* 扉页只呈现太极与先天八卦。查卦、选卦由下方图谱负责。 */
import { TRIGRAMS, trigramSvg } from './engine.js';
import { getHex } from './corpus.js';
import { firstReading, lessonHref } from './reading.js';

// 乾南在上，由南向西顺时针，初爻在内。卦位固定，仅鱼与流光在动。
const directions = [...'乾巽坎艮坤震离兑'];
export function homeHTML(Store) {
  const last = Store.get().lesson?.last;
  const { num, pos } = last || firstReading;
  const h = getHex(num);
  const lesson = last ? `续读${h.name} · ${h.lines[last.pos-1].title}` : '开始研读';
  const signs = directions.map((name, i) => {
    const { bits } = TRIGRAMS.find(t => t.name === name);
    return `<i style="--step:${i}">${trigramSvg(bits)}</i>`;
  }).join('');
  return `<section class="home-hero" aria-labelledby="homeTitle">
    <div class="home-sky" aria-hidden="true"></div>
    <div class="home-orbit" aria-hidden="true">
      <div class="home-fish"><img src="assets/taiji.webp" width="640" height="640" alt="" fetchpriority="high"></div>
      <canvas width="640" height="640"></canvas>
      ${signs}
    </div>
    <h1 id="homeTitle">易经研习馆</h1>
    <p>读卦爻辞，看阴阳流转，亲手推演六十四卦。</p>
    <div class="home-links">
      <a class="home-read" href="${lessonHref(num, pos)}">${lesson}<span aria-hidden="true">→</span></a>
      <a href="#/atlas">浏览六十四卦<span aria-hidden="true">↓</span></a>
    </div>
  </section>`;
}

// 两股金屑在八卦与太极之间回旋。按时间算轨迹，屏幕刷新率不影响速度。
function currents(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const tau = Math.PI * 2;
  const seeds = Array.from({ length: 280 }, (_, i) => ({
    step: i * 2.39996, side: i % 2 ? 1 : -1,
    speed: .15 + (i % 31) / 180,
    drift: Math.sin(i * 31.7) * Math.sin(i * 7.2),
    size: .55 + (i % 9) * .135
  }));
  ctx.translate(320,320);
  return (time, night) => {
    ctx.clearRect(-320,-320,640,640);
    const gold = night ? '#ffda91' : '#aa6c22';
    const ink = night ? '#fff9dc' : '#33281c';
    // 金弧错落分布，尖端亮于尾迹。
    for (let i = 0; i < 8; i++) {
      const angle = time * .48 + i * tau / 8;
      const radius = 193 + 10 * Math.sin(i * 3 + time * .6);
      ctx.beginPath();
      ctx.arc(0,0,radius,angle-.65,angle);
      ctx.strokeStyle = gold;
      ctx.lineWidth = i % 2 ? 1.25 : 2.1;
      ctx.globalAlpha = i % 2 ? .34 : .64;
      ctx.stroke();
      ctx.globalAlpha = .9;
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.arc(radius*Math.cos(angle),radius*Math.sin(angle),i % 2 ? 2 : 3.1,0,tau);
      ctx.fill();
    }
    for (const s of seeds) {
      const phase = (s.step + time * s.speed) % 1;
      const angle = time * .31 + s.side * Math.PI/2 + phase * 3.6 + s.drift * .36;
      const radius = 133 + phase * 92 + s.drift * (24 + 56 * phase);
      ctx.globalAlpha = Math.sin(phase * Math.PI) * .88;
      ctx.fillStyle = s.drift < -.55 ? ink : gold;
      const size = s.size * 2.2;
      ctx.fillRect(Math.cos(angle) * radius, Math.sin(angle) * radius, size, size);
    }
  };
}

export function wireHome(root) {
  const orbit = root.querySelector('.home-orbit');
  // 插图属于可选离线资源，未缓存时仍保留太极。
  const fish = orbit.querySelector('.home-fish');
  const art = fish.querySelector('img');
  const fallback = () => {
    fish.classList.add('is-missing');
    fish.textContent = '☯';
  };
  if (art.complete && !art.naturalWidth) fallback();
  else art.addEventListener('error', fallback, { once: true });
  const draw = currents(orbit.querySelector('canvas'));
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const doc = document.documentElement;
  let visible = false, frame = 0, last = 0, elapsed = 0;
  const render = () => draw(elapsed, doc.dataset.theme === 'night');
  function animate(now) {
    if (now - last >= 1000 / 30) {
      if (last) elapsed += Math.min(100, now - last) / 1000;
      last = now;
      render();
    }
    frame = requestAnimationFrame(animate);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    const running = visible && !document.hidden && !media.matches && !doc.dataset.calm;
    orbit.classList.toggle('is-moving', running);
    render();
    if (running) frame = requestAnimationFrame(animate);
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  const settings = new MutationObserver(sync);
  settings.observe(doc, { attributes: true, attributeFilter: ['data-theme', 'data-calm'] });
  media.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  observer.observe(orbit);
  sync();
  return () => {
    observer.disconnect();
    settings.disconnect();
    media.removeEventListener('change',sync);
    document.removeEventListener('visibilitychange',sync);
    cancelAnimationFrame(frame);
  };
}
