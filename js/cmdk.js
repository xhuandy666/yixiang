/* 全站检索沿用星图索引；按卦名打开全卦，按爻辞直接研读。 */
import { searchCorpus } from './corpus.js';

export function wireCmdk() {
  const root = document.getElementById('cmdk');
  if (!root) return;
  const input = root.querySelector('#cmdkInput');
  const list = root.querySelector('#cmdkList');
  const closeButton = root.querySelector('button[data-cmdk-close]');
  const status = document.createElement('p');
  status.className = 'cmdk__status';
  status.setAttribute('role', 'status');
  list.before(status);
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('enterkeyhint', 'go');
  let results = [];
  let cursor = 0;
  let restore = null;
  let siblings = [];
  let composing = false;

  function select(index) {
    const prev = list.children[cursor];
    prev?.classList.remove('is-on');
    prev?.setAttribute('aria-selected', 'false');
    cursor = index;
    const item = list.children[index];
    if (!item) {
      input.removeAttribute('aria-activedescendant');
      return;
    }
    item.classList.add('is-on');
    item.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', item.id);
    item.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }

  function search() {
    const q = input.value.trim();
    results = searchCorpus(q);
    if (!q) results = results.slice(0, 8);
    status.textContent = !q ? '试试「水火」「乾九二」或「曳其轮」' : results.length
      ? `找到 ${results.length} 条结果` : '未找到匹配内容。试试卦号、卦名、拼音或一句爻辞。';
    list.replaceChildren(...results.map(({ hex, label, excerpt, lineIndex }, i) => {
      const item = document.createElement('li');
      item.className = 'cmdk__item';
      item.id = 'cmdk-result-' + i;
      item.dataset.num = hex.num;
      item.dataset.index = i;
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', 'false');
      const parts = { num: hex.slug, name: hex.full, meta: lineIndex === null ? label : label + ' · 研读', theme: excerpt };
      for (const [part, text] of Object.entries(parts)) {
        const el = document.createElement('span');
        el.className = 'cmdk__' + part;
        el.textContent = text;
        item.append(el);
      }
      return item;
    }));
    list.hidden = !results.length;
    input.setAttribute('aria-expanded', String(!list.hidden));
    select(0);
  }

  function open(q = '') {
    if (!root.hidden || document.querySelector('dialog[open]')) return;
    restore = document.activeElement;
    siblings = [...root.parentElement.children].filter(el => el !== root && el instanceof HTMLElement && !el.inert);
    siblings.forEach(el => { el.inert = true; });
    root.hidden = false;
    input.value = q;
    input.focus();
    search();
  }

  function close() {
    if (root.hidden) return;
    root.hidden = true;
    composing = false;
    input.setAttribute('aria-expanded', 'false');
    siblings.forEach(el => { el.inert = false; });
    restore?.focus?.({ preventScroll: true });
  }

  function go(i) {
    const hit = results[i];
    if (!hit) return;
    close();
    if (location.hash !== hit.href) {
      location.hash = hit.href;
      return;
    }
    // 同一路由不会触发 hashchange，重选时仍要回到相应位置。
    const extra = hit.href.endsWith('/extra');
    const target = document.getElementById(extra ? 'li-extra' : 'stage');
    target?.scrollIntoView({ block: extra ? 'center' : 'start' });
    target?.focus({ preventScroll: true });
  }

  document.addEventListener('keydown', e => {
    // 中文候选词的方向键、回车及 Esc 交给输入法处理。
    if (composing || e.isComposing || e.keyCode === 229) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (root.hidden) open(); else close();
      return;
    }
    if (root.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      (e.target === input && closeButton ? closeButton : input).focus();
    } else if (e.target === input) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const n = results.length;
        if (n) select((cursor + (e.key === 'ArrowDown' ? 1 : -1) + n) % n);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        go(cursor);
      }
    }
  });

  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => { composing = false; search(); });
  input.addEventListener('input', e => { if (!composing && !e.isComposing) search(); });
  list.addEventListener('click', e => {
    const item = e.target.closest('[data-index]');
    if (item) go(Number(item.dataset.index));
  });
  root.addEventListener('click', e => { if (e.target.closest('[data-cmdk-close]')) close(); });
  document.addEventListener('click', e => {
    const trigger = e.target.closest('[data-act="cmdk"]');
    if (trigger) open(trigger.dataset.query);
  });
  window.addEventListener('hashchange', close);
}
