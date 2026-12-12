/* =============================================================================
   易象 · 应用外壳
   hash 路由 + 全局状态 + 主题 + 伴读浮层 + 印章动效
   路由：#/   #/atlas/:view   #/learn/:unit   #/gua/:num   #/lesson/:num/:pos   #/compare   #/transform/:num/:mode
   ============================================================================= */

import * as Store from './store.js';
import { loadCorpus, allHex, getHex } from './corpus.js';
import { GLOSSARY, pad2 } from './engine.js';
import { resolveLearning, studyHref } from './learn.js';
import { renderLearning } from './views/learn.js';
import { lessonHref, resolveLesson } from './reading.js';
import { wireCmdk } from './cmdk.js';
import { setSound, play } from './sound.js';

import renderAtlas, { wireAtlas } from './views/atlas.js';
import renderHex from './views/hex.js';
import renderBian from './views/bian.js';
import renderJing, { wireJing } from './views/jing.js';
import renderLu from './views/lu.js';
import renderGuide from './views/guide.js';

import { renderLesson } from './views/lesson.js';
import { renderComparison } from './views/compare.js';
import { resolveComparison } from './comparisons.js';
import renderTransform from './views/transform.js';

const NAV = [
  { key: 'atlas', label: '图谱', hash: '#/atlas' },
  { key: 'learn', label: '入门', hash: '#/learn' },
  { key: 'lesson', label: '研读', hash: '#/lesson' },
  { key: 'bian', label: '推演', hash: '#/bian' },
  { key: 'lu', label: '研习录', hash: '#/lu' },
  { key: 'jing', label: '八经卦', hash: '#/jing' },
  { key: 'guide', label: '凡例', hash: '#/guide' },
];

const ICONS = {
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.6M12 18.8v2.6M2.6 12h2.6M18.8 12h2.6M5.4 5.4l1.8 1.8M16.8 16.8l1.8 1.8M18.6 5.4l-1.8 1.8M7.2 16.8l-1.8 1.8"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M20 15.2A8.4 8.4 0 1 1 9.4 4a6.9 6.9 0 0 0 10.6 11.2Z"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14.5 6 8.5 12l6 6"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="11" cy="11" r="6.2"/><path d="m15.6 15.6 4 4"/></svg>',
};

/* 首次下载完成与更新接管由浏览器管理；已激活的版本可立即离线使用。 */
async function prepareLibrary() {
  /* 打开时若已有旧版本在服务，说明这是更新后的接管：新的 Service Worker
     激活后页内资源全部作废，主动重载一次换成新文件，用户不必关标签页。
     首次安装没有 controller，此时不该重载（会白闪一下）。 */
  let reloading = false;
  const hadController = Boolean(navigator.serviceWorker?.controller);
  navigator.serviceWorker?.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    // 书库已切换，编辑中保留当前页面，避免中断输入法组词或恢复确认。
    if (document.activeElement?.matches('textarea,input') || document.querySelector('dialog[open]')) {
      showToast('离线书库已更新 · 完成编辑后刷新即可使用');
      return;
    }
    location.reload();
  });

  if (!window.isSecureContext || !('serviceWorker' in navigator)) {
    return '当前浏览器环境仅支持在线阅读。';
  }
  try {
    const registration = await navigator.serviceWorker.register('./sw.js');
    if (!registration.active && registration.installing) {
      const worker = registration.installing;
      await new Promise((resolve, reject) => {
        function check() {
          if (worker.state === 'activated') resolve();
          else if (worker.state === 'redundant') reject(new Error('离线资源下载未完成'));
          else return;
          worker.removeEventListener('statechange', check);
        }
        worker.addEventListener('statechange', check);
        check();
      });
    }
    await navigator.serviceWorker.ready;
    return '本机的离线书库已就绪。';
  } catch {
    return '离线书库暂未就绪，请联网刷新后再试。';
  }
}
let libraryStatus;

/* ---------- 天色 ----------
   四时天色：晨（卯辰）、昼（巳午未申）、暮（酉戌）、夜（亥子丑寅）。
   默认随本机时间流转，也可以手动锁定某一刻。数据层仍写 data-theme，
   让既有 [data-theme="night"] 规则继续生效；data-sky 负责晨暮的差异。 */
const SKY_CHAR = { dawn: '晨', noon: '昼', dusk: '暮', night: '夜' };
const SKY_NAME = {
  dawn: '晨 · 卯辰', noon: '昼 · 巳午未申', dusk: '暮 · 酉戌', night: '夜 · 亥子丑寅',
};
const SKY_META = { dawn: '#EEF0EC', noon: '#F6F3EB', dusk: '#F1E7D6', night: '#0E1116' };

function skyFromHour(h) {
  if (h >= 5 && h < 9) return 'dawn';
  if (h >= 9 && h < 17) return 'noon';
  if (h >= 17 && h < 21) return 'dusk';
  return 'night';
}
function resolveSky() {
  const stored = Store.storedSky();
  if (stored && stored !== 'auto') return stored;
  return skyFromHour(new Date().getHours());
}

let sweepTimer;
function runSweep(dir) {
  const sky = document.querySelector('.sky');
  if (!sky) return;
  if (document.documentElement.dataset.calm === '1'
    || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  sky.dataset.sweep = dir;
  sky.classList.remove('is-running');
  void sky.offsetWidth;
  sky.classList.add('is-running');
  clearTimeout(sweepTimer);
  sweepTimer = setTimeout(() => sky.classList.remove('is-running'), 1400);
}

function applySky(sky, { sweep = false } = {}) {
  const root = document.documentElement;
  const prev = root.dataset.sky;
  root.dataset.sky = sky;
  root.dataset.theme = sky === 'night' ? 'night' : 'day';
  root.style.colorScheme = root.dataset.theme === 'night' ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', SKY_META[sky]);
  const btn = document.querySelector('[data-act="sky"]');
  if (btn) {
    btn.innerHTML = (sky === 'night' ? ICONS.moon : ICONS.sun)
      + `<span class="skyctl__char">${SKY_CHAR[sky]}</span>`;
    btn.setAttribute('aria-label', `天色：${SKY_NAME[sky]}，点击切换`);
    btn.title = `天色 · ${SKY_NAME[sky]}`;
  }
  syncSkyMenu();
  if (sweep && prev && prev !== sky) runSweep(sky === 'night' ? 'to-night' : 'to-day');
}

function applyCalm(on) {
  /* 关闭时必须删掉属性：留一个空的 data-calm 会让 [data-calm] 选择器继续命中 */
  if (on) document.documentElement.dataset.calm = '1';
  else delete document.documentElement.dataset.calm;
}

function syncSkyMenu() {
  const picked = Store.storedSky() || 'auto';
  document.querySelectorAll('[data-pick]').forEach(el => {
    el.setAttribute('aria-checked', String(el.dataset.pick === picked));
  });
  const calm = document.querySelector('[data-calm-toggle]');
  if (calm) calm.setAttribute('aria-checked', String(Store.storedCalm()));
  const sound = document.querySelector('[data-sound-toggle]');
  if (sound) sound.setAttribute('aria-checked', String(Store.storedSound()));
}

/* 星野瓦片：一次性生成 460px 的随机星图，交给 --stars 供 .stars 三层复用 */
function installStars() {
  /* 三张互质尺寸的星图叠在一起，合并后的图案要十几万像素才重复一次，
     肉眼看不出瓦片边界。三层各自错峰呼吸。 */
  const tiles = [
    { size: 613, n: 34, seed: 20261205, bright: 6 },
    { size: 877, n: 30, seed: 77123, bright: 5 },
    { size: 1013, n: 26, seed: 4099, bright: 4 },
  ];
  tiles.forEach((tile, layer) => {
    let seed = tile.seed;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    let dots = '';
    for (let i = 0; i < tile.n; i++) {
      const big = i % tile.bright === 0;   // 亮星带一圈柔光
      const r = big ? 1.4 + rnd() * 0.9 : 0.55 + rnd() * 0.8;
      const x = (rnd() * tile.size).toFixed(1), y = (rnd() * tile.size).toFixed(1);
      const o = (big ? 0.7 + rnd() * 0.3 : 0.28 + rnd() * 0.55).toFixed(2);
      if (big) dots += `<circle cx="${x}" cy="${y}" r="${(r * 3).toFixed(2)}" fill="#9FB8E8" opacity="0.13"/>`;
      dots += `<circle cx="${x}" cy="${y}" r="${r.toFixed(2)}" fill="#EAF1FF" opacity="${o}"/>`;
    }
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${tile.size}' height='${tile.size}'>${dots}</svg>`;
    document.documentElement.style.setProperty(
      `--stars${layer}`, `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  });
}

function wireSkyControl() {
  const btn = document.querySelector('[data-act="sky"]');
  const menu = document.getElementById('skyMenu');
  if (!btn || !menu) return;
  /* 启动时第一次 applySky 发生在外壳挂载之前，按钮还不存在；
     挂载后必须再画一次，否则首次加载时按钮是空的。 */
  applySky(resolveSky());
  const close = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (menu.hidden) { syncSkyMenu(); menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); }
    else close();
  });
  menu.addEventListener('click', (e) => {
    const pick = e.target.closest('[data-pick]');
    if (pick) {
      Store.setSky(pick.dataset.pick);
      applySky(resolveSky(), { sweep: true });
      close();
      return;
    }
    if (e.target.closest('[data-calm-toggle]')) {
      Store.setCalm(!Store.storedCalm());
      applyCalm(Store.storedCalm());
      syncSkyMenu();
      return;
    }
    if (e.target.closest('[data-sound-toggle]')) {
      const next = !Store.storedSound();
      Store.setSound(next);
      setSound(next);          // 这一次点击就是用户手势，AudioContext 可以在这里创建
      syncSkyMenu();
      if (next) play('page');   // 立刻给一声反馈，让人知道它真的开了
    }
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.skyctl')) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  /* 随时间自动流转：每分钟看一眼，跨过时辰边界才换天色 */
  setInterval(() => {
    if (Store.storedSky() && Store.storedSky() !== 'auto') return;
    const next = resolveSky();
    if (next !== document.documentElement.dataset.sky) applySky(next, { sweep: true });
  }, 60000);
}

/* ---------- 外壳 ---------- */
function shellHTML() {
  return `
  <svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
    <defs>
      <!-- 印泥：位移滤镜让盖出来的朱砂边缘微微残破，不再是矢量直角 -->
      <filter id="seal-ink" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="11" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
    </defs>
  </svg>
  <div class="stars" aria-hidden="true"></div>
  <div class="sky" aria-hidden="true"><span class="sky__disc"></span></div>
  <div class="grain"></div>
  <header class="rail">
    <a class="brand" href="#/" aria-label="易象 首页">
      <span class="brand__seal" aria-hidden="true">易</span>
      <span class="brand__name">易象</span>
      <span class="brand__latin">Yi Xiang</span>
    </a>
    <a class="rail-learn" href="#/learn" data-nav="learn">入门</a>
    <button type="button" class="rail__menu" aria-controls="siteNav" aria-expanded="false">目录</button>
    <nav class="rail__nav" id="siteNav" aria-label="主导航">
      ${NAV.map(n => `<a class="navlink" href="${n.hash}" data-nav="${n.key}">${n.label}</a>`).join('')}
    </nav>
    <div class="rail__tools">
      <button class="iconbtn cmdk__trigger" data-act="cmdk" type="button" aria-label="检索卦象">
        ${ICONS.search}<span class="cmdk__key">⌘K</span>
      </button>
      <div class="skyctl">
        <button class="iconbtn skyctl__btn" data-act="sky" type="button"
          aria-haspopup="true" aria-expanded="false" aria-controls="skyMenu"></button>
        <div class="skyctl__menu" id="skyMenu" role="menu" hidden>
          <button class="skyctl__item" type="button" role="menuitemradio" data-pick="auto">
            <span class="skyctl__dot skyctl__dot--auto"></span>随时间流转
          </button>
          <button class="skyctl__item" type="button" role="menuitemradio" data-pick="dawn">
            <span class="skyctl__dot skyctl__dot--dawn"></span>晨<span class="skyctl__time">卯辰 · 5–9</span>
          </button>
          <button class="skyctl__item" type="button" role="menuitemradio" data-pick="noon">
            <span class="skyctl__dot skyctl__dot--noon"></span>昼<span class="skyctl__time">巳午未申 · 9–17</span>
          </button>
          <button class="skyctl__item" type="button" role="menuitemradio" data-pick="dusk">
            <span class="skyctl__dot skyctl__dot--dusk"></span>暮<span class="skyctl__time">酉戌 · 17–21</span>
          </button>
          <button class="skyctl__item" type="button" role="menuitemradio" data-pick="night">
            <span class="skyctl__dot skyctl__dot--night"></span>夜<span class="skyctl__time">亥子丑寅 · 21–5</span>
          </button>
          <div class="skyctl__sep" role="separator"></div>
          <button class="skyctl__item" type="button" role="menuitemcheckbox" data-calm-toggle>
            <span class="skyctl__dot" style="background:var(--paper-sunk)"></span>静 · 关闭氛围与动效
          </button>
          <button class="skyctl__item" type="button" role="menuitemcheckbox" data-sound-toggle>
            <span class="skyctl__dot" style="background:var(--paper-sunk)"></span>声 · 铜钱、落印、翻页
          </button>
        </div>
      </div>
    </div>
  </header>
  <main id="stage" tabindex="-1"></main>
  <div class="cmdk" id="cmdk" hidden>
    <div class="cmdk__backdrop" data-cmdk-close></div>
    <div class="cmdk__panel" role="dialog" aria-modal="true" aria-label="检索卦象">
      <div class="cmdk__input">
        ${ICONS.search}
        <input type="text" id="cmdkInput" autocomplete="off" spellcheck="false"
          placeholder="卦名、拼音、乾九二、曳其轮…" aria-label="检索卦象">
        <button class="cmdk__esc" type="button" data-cmdk-close aria-label="关闭检索">关闭</button>
      </div>
      <ul class="cmdk__list" id="cmdkList" role="listbox" aria-label="检索结果"></ul>
      <p class="cmdk__hint"><kbd>↑</kbd><kbd>↓</kbd> 选择　<kbd>Enter</kbd> 进入　<kbd>Esc</kbd> 关闭</p>
    </div>
  </div>
  <div class="gloss-pop" id="glossPop" role="dialog" aria-live="polite" hidden></div>
  <div class="toast" id="toast" role="status" aria-live="polite" hidden></div>
  `;
}

/* ---------- 路由 ---------- */
function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  if (!h) return { view: 'home', arg: null };
  const [seg, arg, detail] = h.split('?')[0].split('/');
  return { view: seg || 'atlas', arg: arg || null, detail, path: h };
}

let current = { view: null, arg: null };

function moveToAtlas(behavior = 'auto') {
  const heading = document.getElementById('atlasTitle');
  if (current.view) heading?.focus({ preventScroll: true });
  heading?.scrollIntoView({ block: 'start', behavior });
}

function focusReview() {
  const flash = document.getElementById('flash');
  flash?.scrollIntoView({ block: 'center', behavior: 'instant' });
  flash?.querySelector('button,a')?.focus({ preventScroll: true });
}

function wireNavigation() {
  const btn = document.querySelector('.rail__menu');
  const close = () => btn.setAttribute('aria-expanded', 'false');
  btn.addEventListener('click', () => btn.setAttribute('aria-expanded', String(btn.getAttribute('aria-expanded') !== 'true')));
  document.addEventListener('click', e => { if (!btn.contains(e.target)) close(); }, true);
  document.addEventListener('focusin', e => { if (!e.target.closest('#siteNav,.rail__menu')) close(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { close(); btn.focus(); }
  });
  // 重复点击同一地址时没有 hashchange，仍应能回到图谱或页首。
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest('a');
    if (!link || link.hash !== location.hash) return;
    if (link.hash === '#/atlas') moveToAtlas();
    if (link.hash === '#/lu/review') focusReview();
    if (link.hash === '#/') window.scrollTo({ top: 0 });
  });
  window.addEventListener('hashchange', close);
}

async function route() {
  const { view, arg, detail, path } = parseHash();
  Store.latest();
  const section = { home: 'atlas', gua: 'lesson', compare: 'lesson', transform: 'bian' }[view] || view;
  document.getElementById('glossPop').hidden = true;
  document.documentElement.dataset.page = view;
  const stage = document.getElementById('stage');
  if (!stage) return;

  // 高亮导航
  document.querySelectorAll('[data-nav]').forEach(a => {
    const key = a.dataset.nav;
    const on = key === section;
    a.classList.toggle('is-on', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });

  // 首页与图谱是同一张页面，页内定位不重建画布、筛选或已选卦。
  if ((view === 'home' || (view === 'atlas' && !arg)) && stage.querySelector('.atlas-home')) {
    current.view = view;
    current.arg = arg;
    if (view === 'atlas') moveToAtlas();
    else {
      stage.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    }
    return;
  }
  const lineLink = location.hash.match(/^#\/gua\/\d+\/([1-6]|extra)$/);
  let html = '';
  let after = () => {};
  try {
    switch (view) {
      case 'home':
      case 'atlas':
        html = renderAtlas({ Store });
        after = () => wireAtlas({ Store, view: view === 'home' ? 'order' : arg });
        break;
      case 'gua': {
        const num = parseInt(arg, 10);
        const r = renderHex({ num, Store });
        html = r.html; after = r.after;
        break;
      }
      case 'learn': {
        const id = resolveLearning(path, Store.get().learning);
        if (id && location.hash !== studyHref(id)) history.replaceState(history.state, '', studyHref(id));
        ({ html, after } = renderLearning({ Store, id }));
        break;
      }
      case 'lesson': {
        const address = resolveLesson(path, Store.get().lesson.last);
        if (!address) {
          html = `<section class="sheet reading-error"><h1 class="masthead__title">找不到这一爻</h1>
            <p>卦号从 1 到 64，每卦有六爻，从下往上数。请检查链接或重新选卦。</p>
            <a class="btn" href="#/atlas">返回图谱</a> <a class="btn" href="#/lesson">回到研读</a></section>`;
          break;
        }
        // 将续读入口落到确定的爻位，后退和分享链接时不会跟着最新记录跳走。
        const canonical = lessonHref(address.num, address.pos);
        if (location.hash !== canonical) history.replaceState(history.state, '', canonical);
        ({ html, after } = renderLesson({ num: address.num, pos: address.pos, Store, previous: current.reading }));
        break;
      }
      case 'compare': {
        const route = resolveComparison(path);
        if (!route) {
          html = `<section class="sheet reading-error"><h1 class="masthead__title">找不到这堂对读课</h1>
            <p>请检查课程名称与来源爻位。</p>
            <a class="btn" href="#/compare">从曳轮读起</a> <a class="btn" href="#/lu">查看四课</a></section>`;
          break;
        }
        ({ html, after } = renderComparison({ Store, ...route }));
        break;
      }
      case 'transform':
        ({ html, after } = renderTransform({ num: Number(arg), mode: detail }));
        break;
      case 'bian': {
        const r = renderBian({ Store, num: Number(arg), changes: detail });
        html = r.html; after = r.after;
        break;
      }
      case 'jing':
        html = renderJing({ Store });
        after = wireJing;
        break;
      case 'lu': {
        const r = renderLu({ Store });
        html = r.html; after = r.after;
        break;
      }
      case 'guide':
        html = renderGuide();
        after = () => {
          const label = document.getElementById('offlineStatus');
          label.textContent = '正在准备离线书库，请保持联网。';
          libraryStatus.then(message => { label.textContent = message; });
        };
        break;
      default:
        location.replace('#/');
        return;
    }
  } catch (err) {
    console.error('[易象] 渲染失败', err);
    html = `<div class="sheet" style="padding:80px 0"><h1 class="masthead__title">此页暂不可用</h1>
      <p class="masthead__sub">渲染时遇到问题。请返回首页重试。</p>
      <p style="margin-top:24px"><a class="btn" href="#/">返回首页</a></p></div>`;
    after = () => {};
  }

  // 只有显式选择的错、综、互才演示映射。普通跳转不根据目的卦反推操作。
  current.dispose?.();
  stage.innerHTML = html;
  markEntrance(stage.firstElementChild, view);
  const dispose = after();
  wireStage();
  const title = stage.querySelector('h1')?.textContent.trim();
  const reading = stage.querySelector('.folio')?.dataset;
  const line = stage.querySelector('.folio-line b')?.textContent;
  document.title = title ? [title, line, '易象'].filter(Boolean).join(' · ') : '易象 · 六十四卦数字研习馆';
  if (current.view && !lineLink) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    const focus = current.reading && reading
      ? stage.querySelector('[data-pick-line][aria-current]') : stage;
    focus?.focus({ preventScroll: true });
  }
  if (current.view && current.view !== view) play('page');
  if (view === 'atlas') moveToAtlas('instant');
  current = { view, arg, dispose, reading: reading && { num: +reading.num, pos: +reading.pos } };

  if (view === 'lu' && arg === 'review') focusReview();
  if (lineLink) {
    const card = document.getElementById(lineLink[1] === 'extra' ? 'li-extra' : 'li-' + (Number(lineLink[1]) - 1));
    card?.scrollIntoView({ block: 'center', behavior: 'instant' });
    card?.focus({ preventScroll: true });
  }
}

/* ---------- 入场动效 ----------
   全站原来只有一种 translateY(10px) 淡入，最模板化的一种。
   现在按页给不同的开场，且只在有理由的地方保留：
   星图整体转正（仰观），卦页六爻自初爻向上依次画出（卦自下生）。
   其余三页不动——工具不该有性格。 */
function markEntrance(root, view) {
  if (!root || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (document.documentElement.dataset.calm === '1') return;
  if (view === 'atlas' || view === 'home') {
    root.classList.add('enter-atlas');
  } else if (view === 'gua') {
    root.classList.add('enter-gua');
    const rows = root.querySelectorAll('.lrow');
    rows.forEach((row, i) => {
      /* 行是从上爻（上六）排到初爻的，所以倒着给延迟：
         最下面的初爻先落墨。 */
      row.style.setProperty('--ink-delay', `${(rows.length - 1 - i) * 90}ms`);
    });
  }
}

/* ---------- 事件委托 ---------- */
function wireStage() {
  const stage = document.getElementById('stage');
  if (!stage || stage.dataset.wired === '1') return;
  stage.dataset.wired = '1';

  stage.addEventListener('click', (e) => {
    const jump = e.target.closest('.readnav a[href^="#sec-"]');
    if (jump) {
      e.preventDefault();
      document.querySelector(jump.hash)?.scrollIntoView({ block: 'start' });
      return;
    }
    // 朱砂印章仅表示收藏。
    const seal = e.target.closest('[data-seal]');
    if (seal) {
      const num = Number(seal.dataset.seal);
      const next = Store.toggleCollected(num);
      if (next === null) { showToast('保存失败，请检查本机存储。'); return; }
      /* 每次落印角度都不同（±2.4°），免得像盖章机 */
      seal.style.setProperty('--seal-rot', `${(Math.random() * 4.8 - 2.4).toFixed(2)}deg`);
      seal.classList.toggle('is-pressed', next);
      seal.setAttribute('aria-pressed', String(next));
      seal.setAttribute('aria-label', next ? '撤下印章' : '盖上印章，收入研习录');
      seal.classList.remove('is-stamp');
      void seal.offsetWidth;
      seal.classList.add('is-stamp');
      if (next) play('stamp');
      showToast(next ? '已盖印 · 收入研习录' : '已撤印');
      return;
    }
  });
}

/* ---------- 专字伴读浮层 ---------- */
function initGloss() {
  const pop = document.getElementById('glossPop');
  let active = null;

  function place(target) {
    const r = target.getBoundingClientRect();
    pop.hidden = false;
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    let left = r.left + r.width / 2 - w / 2;
    left = Math.max(12, Math.min(left, window.innerWidth - w - 12));
    let top = r.top - h - 10;
    if (top < 8) top = r.bottom + 10;
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  function show(target) {
    const ch = target.dataset.gloss;
    const entry = GLOSSARY[ch];
    const g = entry?.contexts?.[target.dataset.reading] || entry;
    if (!g?.gloss) return;
    active?.classList.remove('is-open');
    active = target;
    // 取点中的这一次用字，避免一段中多次出现同字时总是展示第一句。
    const prefix = document.createRange();
    const paragraph = target.closest('.folio-words, .folio-image') || target.parentElement;
    prefix.selectNodeContents(paragraph);
    prefix.setEndBefore(target);
    const before = prefix.toString();
    const after = paragraph.textContent.slice(before.length);
    const phrase = (before.split(/[。；！？]/).pop() + after.split(/[。；！？]/)[0]).trim();
    const example = (g.seal || g.source) && phrase ? '本卦用例　' + phrase : '例　' + g.use;
    pop.innerHTML = `
      <div class="gloss-pop__head">
        <span class="gloss-pop__char">${ch}</span>
        <span class="gloss-pop__py">${g.py}</span>
        ${g.seal ? `<img class="seal-glyph" src="${new URL('../assets/seals/' + g.seal.file + '.svg', import.meta.url)}" alt="${g.seal.char}的小篆字形">` : ''}
      </div>
      <p class="gloss-pop__body">${g.gloss}</p>
      <p class="gloss-pop__use"></p>
      ${g.seal ? '<p class="gloss-pop__use">《说文解字》小篆 · CC0</p>' : ''}`;
    pop.querySelector('.gloss-pop__use').textContent = example;
    place(target);
    target.classList.add('is-open');
  }
  function hide() {
    pop.hidden = true;
    active?.classList.remove('is-open');
    active = null;
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-gloss]');
    if (t) { e.preventDefault(); show(t); return; }
    if (!e.target.closest('#glossPop')) hide();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
  window.addEventListener('scroll', () => { if (active) hide(); }, { passive: true });
}

/* ---------- Toast ---------- */
let toastTimer;
export function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  el.classList.remove('is-in');
  void el.offsetWidth;
  el.classList.add('is-in');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('is-in');
    setTimeout(() => { el.hidden = true; }, 260);
  }, 2200);
}

/* ---------- 启动 ---------- */
export async function boot() {
  libraryStatus = prepareLibrary();
  Store.init();
  installStars();
  applyCalm(Store.storedCalm());
  applySky(resolveSky());
  setSound(Store.storedSound());

  await loadCorpus();

  // 空壳先挂上，再路由
  const root = document.getElementById('root');
  const mount = document.createElement('div');
  mount.id = 'mount';
  mount.innerHTML = shellHTML();
  if (root) {
    root.replaceWith(mount);
  } else {
    document.body.appendChild(mount);
  }

  wireNavigation();
  wireSkyControl();
  wireCmdk();
  initGloss();

  window.addEventListener('hashchange', route);
  await route();
}

export { allHex, pad2 };
