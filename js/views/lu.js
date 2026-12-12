import { gongLabel, hexSvg, pad2 } from '../engine.js';
import { allHex, getHex } from '../corpus.js';
import { learningCounts, lessons, resumeLearning, studyHref } from '../learn.js';
import { firstReading, lessonHref } from '../reading.js';
import { comparisons, comparisonById, comparisonHref } from '../comparisons.js';
import { wheelSVG } from '../wheel.js';
import { showToast } from '../app.js';

/* ==========================================================================
   研习录
   ========================================================================== */
function selectedLines(Store) {
  return Store.get().excerpts.map(key => {
    const [num, idx] = key.split(':').map(Number);
    const hex = getHex(num);
    return { hex, line: hex.lines[idx] };
  });
}

function reviewTime(timestamp) {
  return new Date(timestamp).toLocaleString('zh-CN', {
    year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  });
}

function positionName(last) {
  if (!last) return '—';
  const h = getHex(last.num);
  return h.name + h.lines[last.pos - 1].title;
}

function lessonBlock(Store, due) {
  const { lesson: { last }, comparisonReviews, readLines, learning } = Store.get();
  const done = learningCounts(learning);
  const resume = resumeLearning(learning);
  const target = lessons.find(item => item.id === resume);
  const { num, pos } = last || firstReading;
  const count = Object.keys(readLines).length;
  const comparisonItems = comparisons.map(course => {
    const review = comparisonReviews[course.id];
    const ready = due.comparisons.includes(course.id);
    const names = course.sides.map(positionName).join('、');
    const message = review ? `上次${review.correct ? '答对' : '答错'} · ${ready ? '已到期' : '下次 ' + reviewTime(review.next)}` : names;
    return `<li>
      <div><a href="${comparisonHref(course.id)}" class="ledger-course">${course.name} <span>· ${course.hook}</span></a>
        <p>${message}</p></div>
      <a class="ledger-quiz${ready ? ' is-due' : ''}" href="${comparisonHref(course.id, true)}"
        aria-label="${ready ? '复习' : '回忆'}${course.name}">${ready ? '复习' : '回忆'} →</a>
    </li>`;
  }).join('');
  return `<section class="ledger-lesson" aria-label="研读足迹与同句对读">
    <div class="ledger-row">
      <div><h2>逐爻研读</h2><p>${count ? `已读 ${count} / 384 爻 · 上次读到${positionName(last)}` : '从初爻读起，点卦画切换爻位。'}</p></div>
      <div class="ledger-lesson__actions">
        <a class="btn" href="${lessonHref(num, pos)}">${last ? '续读' + positionName(last) : '开始研读'}</a>
      </div>
    </div>
    <div class="ledger-row ledger-learn">
      <div><h2>学易入门</h2><p>${learning.last ? `已完成 ${done.lessons} / 6 课 · 已练 ${done.practice} / 64 卦` : '从一根爻开始，自己画出第一卦。'}</p></div>
      <div class="ledger-lesson__actions">
        <a class="btn" href="${studyHref(resume)}">${!learning.last ? '从阴阳学起' : target ? '继续学' + target.name : resume === 'practice' ? '六十四卦实练' : '继续实练'}</a>
      </div>
    </div>
    <div class="ledger-courses">
      <h2>同句对读</h2>
      <ul>${comparisonItems}</ul>
    </div>
  </section>`;
}

function reviewLink(due) {
  const link = document.getElementById('reviewJump');
  link.removeAttribute('aria-label');
  if (!due.total) {
    link.removeAttribute('href');
    link.textContent = '当前待复习';
  } else {
    link.href = due.cards.length ? '#/lu/review' : comparisonHref(due.comparisons[0], true);
    const parts = [due.cards.length && `卦卡 ${due.cards.length}`, due.comparisons.length && `对读 ${due.comparisons.length}`].filter(Boolean);
    link.textContent = '待复习 · ' + parts.join(' / ') + ' →';
    link.setAttribute('aria-label', `待复习 ${due.total} 张，${parts.join('，')}，开始复习`);
  }
}

function noteItem(hex, text, line) {
  if (!text) return '';
  const snippet = text.replace(/\s+/g, ' ').trim();
  return `<a class="noteitem" href="${line ? lessonHref(hex.num, line.index + 1) : '#/gua/' + hex.num}">
    <span class="noteitem__n">${pad2(hex.num)}</span>
    <span class="noteitem__t">${hex.name}${line ? ' · ' + line.title : ' · 札记'}</span>
    <span class="noteitem__x">${snippet.slice(0, 34).replace(/&/g, '&amp;').replace(/</g, '&lt;')}${snippet.length > 34 ? '…' : ''}</span>
  </a>`;
}

export default function renderLu({ Store }) {
  const st = Store.stats();
  const levels = Store.counts();
  const due = Store.dueSummary();
  const notes = Store.notesIndex();
  const collected = Store.get().collected;
  const excerpts = selectedLines(Store);

  /* 档案可能被外部编辑或来自更早的版本，遇到未知的 level 值按「未自评」处理，
     不能让一个坏字段把整页打死。 */
  const levelOf = (n) => {
    const l = Store.levelOf(n);
    return Store.LEVELS.some(x => x.key === l) ? l : 'none';
  };
  const labelOf = (key) => Store.LEVELS.find(x => x.key === key).label;

  /* 你的星图：与万象星图同一套先天圆图，把「掌握度」映射成星光。
     数据一个字节没变，只换表达——进度第一次变成一片可以仰望的星空。 */
  const starmap = wheelSVG({
    levelOf,
    interactive: true,
    tooltip: (h, lv) => `第${h.num}卦 ${h.full} · ${labelOf(lv)}`,
    ariaLabel: '你的星图：已自评的卦在先天圆图上点亮，点击星点可进入该卦',
  });

  const selected = getHex(Store.get().lastVisit?.num)?.num || 1;
  const options = allHex().map(h => `<option value="${h.num}" ${h.num === selected ? 'selected' : ''}>
    ${pad2(h.num)} ${h.full} · ${labelOf(levelOf(h.num))}</option>`).join('');

  const noteList = notes.length ? notes.map(n => {
    const h = getHex(n);
    if (!h) return '';
    return noteItem(h, Store.noteOf(n))
      + h.lines.map(line => noteItem(h, Store.lineNoteOf(n, line.index), line)).join('');
  }).join('') : '<p class="empty">还没有写下札记。进入任一卦的「研习札记」，写下你与它的关联——哪怕一句。</p>';

  const colList = collected.length ? [...collected].sort((a, b) => a - b).map(n => {
    const h = getHex(n);
    return `<a class="noteitem" href="#/gua/${n}">
      <span class="noteitem__n">${pad2(n)}</span>
      <span class="noteitem__t">${h.name}</span>
      <span class="noteitem__x">${h.theme}</span>
    </a>`;
  }).join('') : '<p class="empty">尚未盖印。在卦页右上角按下朱红方印，可将其收入此处长期留意。</p>';

  const html = `
  <div class="sheet sheet--ledger">
    <nav class="crumb"><a href="#/atlas">六十四卦图谱</a><span class="crumb__sep">/</span><span>个人研习录</span></nav>

    <header class="lu-head">
      <h1 class="masthead__title">研习录</h1>
      <p class="masthead__sub">此处记录你的进度、批注与复习节律。所有数据保存在本机浏览器，可随时导出为一份完整的 JSON 备份。</p>
    </header>

    <div class="lu-stats">
      <div class="lu-stat">
        <div class="lu-stat__n" data-count="${Store.readingCount()}"><span class="lu-stat__v">0</span><small>/ 64</small></div>
        <div class="lu-stat__k">研读过的卦</div>
      </div>
      <div class="lu-stat">
        <div class="lu-stat__n" data-count="${levels.mastered}"><span class="lu-stat__v">0</span></div>
        <div class="lu-stat__k">自评融会贯通</div>
      </div>
      <div class="lu-stat">
        <div class="lu-stat__n" data-count="${due.total}"><span class="lu-stat__v" id="dueCount">0</span><small>张</small></div>
        <div class="lu-stat__k"><a id="reviewJump" aria-label="当前待复习">当前待复习</a></div>
      </div>
      <div class="lu-stat">
        <div class="lu-stat__n" data-count="${st.days}"><span class="lu-stat__v">0</span><small>天</small></div>
        <div class="lu-stat__k">建档天数</div>
      </div>
    </div>

    ${lessonBlock(Store, due)}
    <section class="heat">
      <div class="heat__head">
        <h2 class="heat__title">掌握程度 · 已自评 ${64 - levels.none} 卦</h2>
        <div class="heat__legend">
          <span><i class="starmap__key starmap__key--none"></i>未自评</span>
          <span><i class="starmap__key starmap__key--seen"></i>初识</span>
          <span><i class="starmap__key starmap__key--reading"></i>精读</span>
          <span><i class="starmap__key starmap__key--mastered"></i>贯通</span>
        </div>
      </div>
      <div class="starmap" id="starmap">${starmap}</div>
      <div class="ledger-jump">
        <select id="ledgerChoice" aria-label="按卦序查看掌握程度">${options}</select>
        <a id="ledgerGo" class="btn" href="#/gua/${selected}">打开此卦</a>
      </div>
      <p class="heat__note">点星图中的卦直接阅读，或用方向键选择、回车打开。贯通的卦带有光晕。</p>
    </section>

    <div class="lu-cols">
      <section class="lu-block">
        <h2 class="lu-block__title">观象识卦</h2>
        <p class="lu-block__sub">按上次回忆的难易程度安排复习</p>
        <div class="flash" id="flash" tabindex="-1">
          <div class="flash__name" id="flashName"></div>
          <div class="flash__qa" id="flashQA" aria-live="polite"></div>
          <div class="flash__btns" id="flashBtns">
            <button class="btn btn--seal" type="button" data-flash="flip">翻面</button>
          </div>
        </div>
      </section>

      <section class="lu-block">
        <h2 class="lu-block__title">朱砂印记</h2>
        <p class="lu-block__sub">${collected.length} 卦已盖印</p>
        ${colList}
      </section>

      <section class="lu-block">
        <h2 class="lu-block__title">札记索引</h2>
        <p class="lu-block__sub">${notes.length} 卦有笔记 · ${st.lineNotes} 条爻注</p>
        ${noteList}
      </section>

      ${excerpts.length ? `<section class="lu-block">
        <h2 class="lu-block__title">爻辞摘录</h2>
        ${excerpts.map(({ hex, line }) => `<a class="noteitem" href="${lessonHref(hex.num, line.index + 1)}">
          <span class="noteitem__n">${pad2(hex.num)}</span><span class="noteitem__t">${hex.name} · ${line.title}</span>
          <span class="ledger-excerpt">${line.text}</span></a>`).join('')}
      </section>` : ''}

      <section class="lu-block">
        <h2 class="lu-block__title">档案</h2>
        <p class="lu-block__sub">本地优先 · 免登录</p>
        <div class="databox">
          <p class="databox__title">数据管理</p>
          <div class="databox__row">
            <button class="btn" type="button" data-act="export">导出 JSON 备份</button>
            <button class="btn" type="button" data-act="exportmd">导出 Markdown</button>
            <button class="btn" type="button" data-act="import">导入备份</button>
          </div>
          ${Store.previousBackup() ? '<button class="btn" type="button" data-act="recover">查看上次导入前的档案</button>' : ''}
          ${Store.upgradeBackup() ? '<button class="btn" type="button" data-act="before-reading">查看升级前的档案</button>' : ''}
          <p class="databox__note">
            JSON 可在换设备时恢复进度、笔记、摘录与复习卡。导入前可预览和合并，最近一次导入前的副本留在本机。
          </p>
          <div class="databox__row" style="margin-top:10px">
            <button class="btn danger" type="button" data-act="reset">清空所有数据</button>
          </div>
          <input type="file" id="importFile" accept="application/json,.json" hidden>
        </div>
      </section>
    </div>
  </div>`;

  return { html, after: () => wireLu(Store, due) };
}

/* 读数从 0 计数上来。全站只有这一页有「仪表」性格，也只在这里保留一次计数。 */
function countUp() {
  const targets = document.querySelectorAll('.lu-stat [data-count]');
  if (!targets.length || document.documentElement.dataset.calm === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    targets.forEach(el => { el.querySelector('.lu-stat__v').textContent = el.dataset.count; });
    return;
  }
  const DURATION = 620;
  const start = performance.now();
  const items = [...targets].map(el => ({
    out: el.querySelector('.lu-stat__v'),
    counter: el,
  }));
  function frame(now) {
    const t = Math.min(1, (now - start) / DURATION);
    /* 缓出：前段快、后段稳，读数落定时不再跳动 */
    const e = 1 - Math.pow(1 - t, 3);
    items.forEach(({ out, counter }) => { out.textContent = Math.round(Number(counter.dataset.count) * e); });
    if (t < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function wireLu(Store, due) {
  countUp();
  reviewLink(due);

  /* 你的星图：星点即链接 */
  const starmap = document.getElementById('starmap');
  const choice = document.getElementById('ledgerChoice');
  const jump = document.getElementById('ledgerGo');
  const ring = [...starmap.querySelectorAll('.node')].sort((a, b) => +a.dataset.slot - +b.dataset.slot);
  for (const node of ring) node.setAttribute('aria-label', node.querySelector('title').textContent);
  function selectStar() {
    for (const node of ring) node.setAttribute('tabindex', node.dataset.num === choice.value ? '0' : '-1');
    jump.href = '#/gua/' + choice.value;
  }
  selectStar();
  choice.addEventListener('change', selectStar);
  const goto = (e) => {
    const node = e.target.closest('.node');
    if (node) location.hash = `#/gua/${node.dataset.num}`;
  };
  starmap?.addEventListener('click', goto);
  starmap?.addEventListener('keydown', (e) => {
    const node = e.target.closest('.node');
    if (!node) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      goto(e);
      return;
    }
    const delta = { ArrowLeft: 1, ArrowUp: 1, ArrowRight: -1, ArrowDown: -1 }[e.key];
    if (!delta) return;
    e.preventDefault();
    const next = ring[(+node.dataset.slot + delta + ring.length) % ring.length];
    choice.value = next.dataset.num;
    selectStar();
    next.focus();
  });

  /* 闪卡 */
  const flash = document.getElementById('flash');
  const nameEl = document.getElementById('flashName');
  const qaEl = document.getElementById('flashQA');
  const btns = document.getElementById('flashBtns');
  let queue = due.cards;
  let cur = null;

  function next() {
    if (!queue.length) queue = Store.dueCards();
    cur = queue.shift() || null;
    if (!cur) {
      flash.classList.add('is-empty');
      const nextAt = Math.min(...Object.entries(Store.get().cards)
        .filter(([, card]) => !card.paused).map(([, card]) => card.next));
      const course = comparisonById(Store.dueSummary().comparisons[0]);
      if (course) {
        nameEl.textContent = '对读卡 · ' + course.name;
        qaEl.textContent = course.quiz.question;
        btns.innerHTML = `<a class="btn btn--seal" href="${comparisonHref(course.id, true)}">复习对读卡 →</a>`;
        return;
      }
      nameEl.textContent = '暂无到期卦卡';
      qaEl.textContent = Number.isFinite(nextAt) ? '下次复习 ' + reviewTime(nextAt)
        : '可在研读页或全卦页点「加入卦卡复习」。';
      btns.innerHTML = '<a class="btn" href="#/atlas">去图谱选一卦</a>';
      return;
    }
    const h = getHex(cur);
    flash.classList.remove('is-empty');
    const description = [...h.bits].map(bit => bit === '1' ? '阳' : '阴').join('、');
    nameEl.innerHTML = `<span role="img" aria-label="六爻自下而上为${description}">${hexSvg(h.bits, { width: 64, lineH: 5, gap: 6 })}</span>`;
    qaEl.textContent = '认出上下卦，试着说出卦名。';
    btns.innerHTML = '<button class="btn btn--seal" type="button" data-flash="flip">翻面</button>';
  }

  function flip() {
    if (!cur) return;
    const h = getHex(cur);
    nameEl.innerHTML = `${h.full}<span style="display:block;font-family:var(--sans);font-size:11px;letter-spacing:.1em;color:var(--ink-3);margin-top:6px">上${h.upper.name} · 下${h.lower.name} · ${gongLabel(h)}</span>`;
    qaEl.innerHTML = `${h.theme}<br><span style="color:var(--ink-3);font-size:13px">${h.text.xiang}</span>`;
    btns.innerHTML = `
      <button class="btn" type="button" data-flash="again">忘了</button>
      <button class="btn" type="button" data-flash="hard">有点难</button>
      <button class="btn btn--seal" type="button" data-flash="good">记得</button>`;
  }

  flash?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-flash]');
    if (!b) return;
    const a = b.dataset.flash;
    if (a === 'flip') {
      flip();
      btns.querySelector('button').focus({ preventScroll: true });
      return;
    }
    if (cur) {
      const card = Store.reviewCard(cur, a);
      if (!card) {
        showToast('复习记录未能保存。请检查本机存储后重试。');
        return;
      }
      const count = document.getElementById('dueCount');
      const remaining = Store.dueSummary();
      count.textContent = remaining.total;
      count.parentElement.dataset.count = count.textContent;
      reviewLink(remaining);
      showToast(getHex(cur).name + '卦 · 下次复习 ' + reviewTime(card.next));
    }
    next();
    btns.querySelector('button, a').focus({ preventScroll: true });
  });
  next();

  /* 数据管理：绑定在视图根节点，随视图销毁 */
  const luRoot = document.querySelector('.lu-cols') || document.getElementById('stage');
  luRoot.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (!a) return;
    if (a === 'export') {
      download(`yixiang-backup-${new Date().toISOString().slice(0, 10)}.json`, Store.exportAll(), 'application/json');
      showToast('已导出备份');
    } else if (a === 'exportmd') {
      download(`yixiang-notes-${new Date().toISOString().slice(0, 10)}.md`, mdExport(Store), 'text/markdown');
      showToast('已导出 Markdown');
    } else if (a === 'import') {
      document.getElementById('importFile')?.click();
    } else if (a === 'recover') {
      openImport(Store, Store.previousBackup(), '上次导入前的档案');
    } else if (a === 'before-reading') {
      openImport(Store, Store.upgradeBackup(), '全书研读升级前的档案');
    } else if (a === 'reset') {
      if (confirm('这会清空本机研习数据以及升级前、导入前的副本，且无法恢复。确定继续？')) {
        try {
          Store.resetAll();
          location.reload();
        } catch { showToast('清空未完成，请检查浏览器存储权限。'); }
      }
    }
  });

  document.getElementById('importFile')?.addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    let text;
    try { text = await file.text(); }
    catch { showToast('未能读取文件，请重新选择。'); return; }
    if (luRoot.isConnected) openImport(Store, text, file.name);
  });
}

function openImport(Store, text, filename) {
  let preview;
  try { preview = Store.previewImport(text); }
  catch {
    alert('无法读取这个备份。请选择从易象导出的 JSON 文件。本机档案未变更。');
    return;
  }
  const names = { last: '续读', learning: '入门 / 实练', readLines: '读过的爻', progress: '自评', notes: '札记', lineNotes: '爻注', collected: '盖印', excerpts: '摘录', cards: '复习卡合计', comparisons: '其中对读卡' };
  const { local, incoming, merged, conflicts } = preview;
  const value = (summary, k) => {
    if (k === 'last') return positionName(summary.last);
    if (k === 'learning') return `${summary.learning.lessons}课 / ${summary.learning.practice}卦`;
    return summary[k];
  };
  const places = conflicts.slice(0, 4).map(key => {
    const [n, idx] = key.split(':');
    const h = getHex(n);
    return h.name + (idx === undefined ? '卦札记' : h.lines[idx].title);
  });
  const dialog = document.createElement('dialog');
  dialog.className = 'archive-preview';
  dialog.setAttribute('aria-labelledby', 'previewTitle');
  dialog.innerHTML = `
    <h2 id="previewTitle">预览研习档案</h2>
    <p class="archive-filename"></p>
    <table aria-label="导入前后记录数量">
      <thead><tr><th scope="col">记录</th><th scope="col">本机</th><th scope="col">备份</th><th scope="col">合并后</th></tr></thead>
      <tbody>${Object.entries(names).map(([k, label]) =>
        `<tr><th scope="row">${label}</th><td>${value(local,k)}</td><td>${value(incoming,k)}</td><td>${value(merged,k)}</td></tr>`).join('')}</tbody>
    </table>
    ${conflicts.length ? `<p>${places.join('、')}${conflicts.length > 4 ? '等' : ''}共 ${conflicts.length} 处笔记内容不同，合并时保留两版。</p>` : ''}
    <p>合并会保留本机偏好，取较高的自评、最近的续读位置和复习记录。替换会用备份覆盖本机全部档案。</p>
    <p>本机只保留最近一次导入前的副本。</p>
    <p role="alert"></p>
    <div class="databox__row">
      <button type="button" class="btn btn--seal" data-import="merge" autofocus>合并导入</button>
      <button type="button" class="btn danger" data-import="replace">替换本机档案</button>
      <button type="button" class="btn" data-import="cancel">取消</button>
    </div>`;
  dialog.querySelector('.archive-filename').textContent = filename;
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.addEventListener('click', e => {
    const mode = e.target.closest('[data-import]')?.dataset.import;
    if (!mode) return;
    if (mode === 'cancel') { dialog.close(); return; }
    if (mode === 'replace' && !confirm('确定用备份替换本机全部档案？备份里没有的记录将从当前档案移除。')) return;
    try { Store.importAll(text, mode); }
    catch (err) {
      dialog.querySelector('[role="alert"]').textContent = err.name === 'Error' ? err.message :
        '写入或保留副本失败。本机档案未替换，请检查可用空间和存储权限。';
      return;
    }
    dialog.close();
    location.reload();
  });
  document.querySelector('.sheet--ledger').append(dialog);
  dialog.showModal();
}

function download(name, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function mdExport(Store) {
  const notes = Store.notesIndex();
  const lines = ['# 易象 · 研习札记', '', `导出时间：${new Date().toLocaleString('zh-CN')}`, ''];
  for (const n of notes) {
    const h = getHex(n);
    lines.push(`## 第 ${n} 卦 · ${h.full}`, '', `> ${h.theme}`, '', Store.noteOf(n), '');
    const ln = Store.lineNotesOf(n);
    if (ln.length) {
      lines.push('**爻注**', '');
      h.lines.forEach((line, index) => {
        const note = Store.lineNoteOf(n, index);
        if (note) lines.push(`- ${line.title}　${note}`);
      });
      lines.push('');
    }
  }
  const col = Store.get().collected;
  const excerpts = selectedLines(Store);
  if (excerpts.length) {
    lines.push('## 爻辞摘录', '');
    for (const { hex, line } of excerpts) lines.push(`- ${hex.full} · ${line.title}　${line.text}`);
    lines.push('');
  }
  if (col.length) {
    lines.push('## 朱砂印记', '');
    [...col].sort((a, b) => a - b).forEach(n => lines.push(`- ${getHex(n).full}`));
  }
  return lines.join('\n');
}

