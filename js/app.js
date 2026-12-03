/* =============================================================================
   易象 · 应用外壳
   hash 路由 + 全局状态 + 主题 + 伴读浮层 + 印章动效
   路由：#/   #/gua/:num   #/bian   #/jing   #/lu
   ============================================================================= */

import * as Store from './store.js';
import { loadCorpus, allHex } from './corpus.js';
import { GLOSSARY, pad2 } from './engine.js';

import renderAtlas, { wireAtlas } from './views/atlas.js';
import renderHex from './views/hex.js';
import renderBian from './views/bian.js';
import renderJing from './views/jing.js';
import renderLu from './views/lu.js';
import renderGuide from './views/guide.js';

const NAV = [
  { key: 'atlas', label: '万象星图', hash: '#/' },
  { key: 'jing', label: '八经卦', hash: '#/jing' },
  { key: 'bian', label: '变易实验室', hash: '#/bian' },
  { key: 'lu', label: '研习录', hash: '#/lu' },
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

/* ---------- 主题 ---------- */
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');

function resolveTheme() {
  const stored = Store.storedTheme();
  if (stored) return stored;
  return prefersDark.matches ? 'night' : 'day';
}
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', t === 'night' ? '#131311' : '#F6F3EB');
  const btn = document.querySelector('[data-act="theme"]');
  if (btn) {
    btn.innerHTML = t === 'night' ? ICONS.sun : ICONS.moon;
    btn.setAttribute('aria-label', t === 'night' ? '切换到日间宣纸模式' : '切换到夜间秉烛模式');
    btn.title = t === 'night' ? '秉烛夜研 → 宣纸晨读' : '宣纸晨读 → 秉烛夜研';
  }
}

/* ---------- 外壳 ---------- */
function shellHTML() {
  return `
  <div class="grain"></div>
  <header class="rail">
    <a class="brand" href="#/" aria-label="易象 首页">
      <span class="brand__seal" aria-hidden="true">易</span>
      <span class="brand__name">易象</span>
      <span class="brand__latin">Yi Xiang</span>
    </a>
    <nav class="rail__nav" aria-label="主导航">
      ${NAV.map(n => `<a class="navlink" href="${n.hash}" data-nav="${n.key}">${n.label}</a>`).join('')}
    </nav>
    <div class="rail__tools">
      <button class="iconbtn" data-act="theme" type="button"></button>
    </div>
  </header>
  <main id="stage" tabindex="-1"></main>
  <div class="gloss-pop" id="glossPop" role="dialog" aria-live="polite" hidden></div>
  <div class="toast" id="toast" role="status" aria-live="polite" hidden></div>
  `;
}

/* ---------- 路由 ---------- */
function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  if (!h) return { view: 'atlas', arg: null };
  const [seg, arg] = h.split('/');
  return { view: seg || 'atlas', arg: arg || null };
}

let current = { view: null, arg: null };

async function route() {
  const { view, arg } = parseHash();
  const stage = document.getElementById('stage');
  if (!stage) return;

  // 高亮导航
  document.querySelectorAll('[data-nav]').forEach(a => {
    const key = a.dataset.nav;
    const on = (view === 'gua' && key === 'atlas') || key === view;
    a.classList.toggle('is-on', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });

  let html = '';
  let after = () => {};
  try {
    switch (view) {
      case 'atlas':
        html = renderAtlas({ Store });
        after = () => wireAtlas({ Store });
        break;
      case 'gua': {
        const num = parseInt(arg, 10);
        const r = renderHex({ num, Store });
        html = r.html; after = r.after;
        break;
      }
      case 'bian': {
        const r = renderBian({ Store });
        html = r.html; after = r.after;
        break;
      }
      case 'jing':
        html = renderJing({ Store });
        after = () => {};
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
      <p class="masthead__sub">渲染时遇到问题。请返回星图重试。</p>
      <p style="margin-top:24px"><a class="btn" href="#/">返回万象星图</a></p></div>`;
    after = () => {};
  }

  stage.innerHTML = html;
  /* 入场动效按页分化：只有星图与卦页有自己的开场，
     工具页（实验室、研习录、八经卦）直接呈现，不摆姿态。 */
  markEntrance(stage.firstElementChild, view);

  // 顶部 tabindex 聚焦管理：仅在视图切换（非首次）时
  if (current.view && (current.view !== view || current.arg !== arg)) window.scrollTo({ top: 0, behavior: 'auto' });
  if (current.view !== view || current.arg !== arg) {
    current = { view, arg };
  }

  after();
  wireStage();
  const lineLink = location.hash.match(/^#\/gua\/\d+\/([1-6])$/);
  if (lineLink) {
    const card = document.getElementById('li-' + (Number(lineLink[1]) - 1));
    card?.scrollIntoView({ block: 'center' });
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
  if (view === 'atlas') {
    root.classList.add('enter-atlas');
  } else if (view === 'gua') {
    root.classList.add('enter-gua');
    const rows = root.querySelectorAll('.lrow');
    rows.forEach((row, i) => {
      /* 行是从上爻（上六）排到初爻的，所以倒着给延迟：
         最下面的初爻先画出来。 */
      row.style.animationDelay = `${(rows.length - 1 - i) * 55}ms`;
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
    // 朱砂印章：标记融会贯通
    const seal = e.target.closest('[data-seal]');
    if (seal) {
      const num = Number(seal.dataset.seal);
      const next = !Store.isCollected(num);
      if (next) Store.toggleCollected(num); else Store.toggleCollected(num);
      seal.classList.toggle('is-pressed', next);
      seal.classList.remove('is-stamp');
      void seal.offsetWidth;
      seal.classList.add('is-stamp');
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
    const g = GLOSSARY[ch];
    if (!g) return;
    active?.classList.remove('is-open');
    active = target;
    const paragraph = target.closest('.li__text, .li__xiang, .classic, .plain');
    const phrase = paragraph?.textContent.split(/[。；！？]/).find(part => part.includes(ch))?.trim();
    const example = g.seal && phrase ? '本卦用例　' + phrase : '例　' + g.use;
    pop.innerHTML = `
      <div class="gloss-pop__head">
        <span class="gloss-pop__char">${ch}</span>
        <span class="gloss-pop__py">${g.py}</span>
        ${g.seal ? `<img class="seal-glyph" src="${new URL('../assets/seals/' + g.seal.file + '.svg', import.meta.url)}" alt="${g.seal.char}的小篆字形">` : ''}
      </div>
      <p class="gloss-pop__body">${g.gloss}</p>
      <p class="gloss-pop__use"></p>
      ${g.seal ? `<p class="gloss-pop__use">《说文解字》小篆 · <a href="https://commons.wikimedia.org/wiki/File:${g.seal.char}-seal.svg" target="_blank" rel="noopener noreferrer">字形出处 ↗</a> · CC0</p>` : ''}`;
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
  applyTheme(resolveTheme());

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act="theme"]');
    if (!t) return;
    const next = document.documentElement.dataset.theme === 'night' ? 'day' : 'night';
    Store.setTheme(next);
    applyTheme(next);
  });

  prefersDark.addEventListener('change', () => {
    if (!Store.storedTheme()) applyTheme(resolveTheme());
  });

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

  const themeBtn = document.querySelector('[data-act="theme"]');
  applyTheme(document.documentElement.dataset.theme);

  initGloss();

  window.addEventListener('hashchange', route);
  await route();
}

export { allHex, pad2 };
