/* 研读页与全卦页共用。自评属于整卦，与阅读足迹、卦卡排期独立。 */
const reviewLabel = on => on ? '移出卦卡复习' : '加入卦卡复习';

export function studyControls(h, Store) {
  const level = Store.levelOf(h.num), on = Store.hasCard(h.num);
  return `<div class="study-controls">
    <div class="study-heading">
      <span>${h.name}卦 · 自评掌握程度</span>
      <button type="button" data-review-card aria-pressed="${on}">${reviewLabel(on)}</button>
    </div>
    <div class="levelrow" id="levelrow" role="group" aria-label="${h.name}卦掌握程度">
      ${Store.LEVELS.map(l => `<button type="button" data-level="${l.key}" aria-pressed="${level === l.key}"
        class="${level === l.key ? 'is-on' : ''}">${l.label}</button>`).join('')}
    </div>
    <div class="study-message" role="status">自评不影响复习安排。卦卡用于看卦画、认卦名。</div>
  </div>`;
}

export function wireStudy(root, h, Store) {
  const controls = root.querySelector('.study-controls');
  const status = controls.querySelector('.study-message');
  const card = controls.querySelector('[data-review-card]');
  const failure = '保存失败，请检查本机存储后重试。';
  card.onclick = () => {
    const on = card.getAttribute('aria-pressed') !== 'true';
    if (!Store.setCardEnabled(h.num, on)) {
      status.textContent = failure;
      return;
    }
    card.setAttribute('aria-pressed', String(on));
    card.textContent = reviewLabel(on);
    status.textContent = on ? '已加入研习录的卦卡复习。' : '已移出卦卡复习，保留原有记录。';
  };
  controls.querySelector('#levelrow').onclick = e => {
    const button = e.target.closest('[data-level]');
    if (!button) return;
    if (!Store.setLevel(h.num, button.dataset.level)) {
      status.textContent = failure;
      return;
    }
    for (const item of controls.querySelectorAll('[data-level]')) {
      item.classList.toggle('is-on', item === button);
      item.setAttribute('aria-pressed', String(item === button));
    }
    status.textContent = '已保存自评，复习安排不变。';
  };
}
