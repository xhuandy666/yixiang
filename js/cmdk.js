/* =============================================================================
   命令面板 · ⌘K
   搜卦名、全称、拼音、处境、成语；也认「水火」这样的上下卦组合。
   与星图页自带的检索框并存：那个是页内筛选，这个是全站直达。
   ============================================================================= */

import { allHex, searchHex } from './corpus.js';
import { TRIGRAMS } from './engine.js';

const MAX = 8;

/* 「水火」= 上水下火 = 既济；「火水」= 上火下水 = 未济。
   单字「水」则列出上卦或下卦为坎的全部卦，上卦者在前。 */
function byTrigrams(q) {
  const chars = [...q.replace(/[\s·、,，]/g, '')];
  if (chars.length < 1 || chars.length > 2) return null;
  const tris = chars.map(c => TRIGRAMS.find(t => t.name === c));
  if (tris.some(t => !t)) return null;
  if (chars.length === 2) {
    const [up, low] = tris;
    const hit = allHex().find(h => h.upper.name === up.name && h.lower.name === low.name);
    return hit ? [hit] : [];
  }
  const t = tris[0];
  const upper = allHex().filter(h => h.upper.name === t.name);
  const lower = allHex().filter(h => h.lower.name === t.name && h.upper.name !== t.name);
  return [...upper, ...lower];
}

export function wireCmdk() {
  const root = document.getElementById('cmdk');
  if (!root) return;
  const input = root.querySelector('#cmdkInput');
  const list = root.querySelector('#cmdkList');
  let results = [];
  let cursor = 0;
  let restore = null;

  function render() {
    if (!results.length) {
      list.innerHTML = '<li class="cmdk__empty">没有匹配的卦。试试卦名、拼音、成语，或「水火」这样的上下卦。</li>';
      return;
    }
    list.innerHTML = results.map((h, i) => `
      <li class="cmdk__item${i === cursor ? ' is-on' : ''}" role="option" aria-selected="${i === cursor}" data-num="${h.num}">
        <span class="cmdk__num">${String(h.num).padStart(2, '0')}</span>
        <span class="cmdk__name">${h.full}</span>
        <span class="cmdk__meta">${h.upper.name}${h.upper.nature}上 · ${h.lower.name}${h.lower.nature}下</span>
        <span class="cmdk__theme">${h.theme}</span>
      </li>`).join('');
    list.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' });
  }

  function search() {
    const q = input.value.trim();
    const tri = q ? byTrigrams(q) : null;
    results = (tri ?? searchHex(q)).slice(0, MAX);
    cursor = 0;
    render();
  }

  function open() {
    restore = document.activeElement;
    root.hidden = false;
    input.value = '';
    search();
    input.focus();
  }
  function close() {
    if (root.hidden) return;
    root.hidden = true;
    restore?.focus?.();
  }
  function go() {
    const h = results[cursor];
    if (!h) return;
    close();
    location.hash = `#/gua/${h.num}`;
  }

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (root.hidden) open(); else close();
      return;
    }
    if (root.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (results.length) cursor = (cursor + 1) % results.length;
      render();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (results.length) cursor = (cursor - 1 + results.length) % results.length;
      render();
    } else if (e.key === 'Enter') { e.preventDefault(); go(); }
  });

  input.addEventListener('input', search);
  list.addEventListener('click', (e) => {
    const item = e.target.closest('[data-num]');
    if (!item) return;
    const i = results.findIndex(h => String(h.num) === item.dataset.num);
    if (i < 0) return;
    cursor = i;
    go();
  });
  root.addEventListener('click', (e) => { if (e.target.closest('[data-cmdk-close]')) close(); });
  document.querySelector('[data-act="cmdk"]')?.addEventListener('click', open);
  window.addEventListener('hashchange', close);
}
