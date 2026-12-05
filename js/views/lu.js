import { gongLabel, hexSvg, pad2 } from '../engine.js';
import { getHex } from '../corpus.js';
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

export default function renderLu({ Store }) {
  const st = Store.stats();
  const levels = Store.counts();
  const due = Store.dueCards();
  const notes = Store.notesIndex();
  const collected = Store.get().collected;
  const excerpts = selectedLines(Store);

  /* 档案可能被外部编辑或来自更早的版本，遇到未知的 level 值按「未开启」处理，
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
    ariaLabel: '你的星图：已研习的卦在先天圆图上点亮，点击星点可进入该卦',
  });

  const noteList = notes.length ? notes.map(n => {
    const h = getHex(n);
    const txt = (Store.noteOf(n) || Store.lineNotesOf(n)[0] || '').replace(/\s+/g, ' ').trim();
    return `<a class="noteitem" href="#/gua/${n}">
      <span class="noteitem__n">${pad2(n)}</span>
      <span class="noteitem__t">${h ? h.name : ''}</span>
      <span class="noteitem__x">${txt.slice(0, 34).replace(/&/g, '&amp;').replace(/</g, '&lt;')}${txt.length > 34 ? '…' : ''}</span>
    </a>`;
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
    <nav class="crumb"><a href="#/">万象星图</a><span class="crumb__sep">/</span><span>个人研习录</span></nav>

    <header class="lu-head">
      <h1 class="masthead__title">研习录</h1>
      <p class="masthead__sub">此处记录你的进度、批注与复习节律。所有数据保存在本机浏览器，可随时导出为一份完整的 JSON 备份。</p>
    </header>

    <div class="lu-stats">
      <div class="lu-stat">
        <div class="lu-stat__n" data-count="${64 - levels.none}"><span class="lu-stat__v">0</span><small>/ 64</small></div>
        <div class="lu-stat__k">已开启</div>
      </div>
      <div class="lu-stat">
        <div class="lu-stat__n" data-count="${levels.mastered}"><span class="lu-stat__v">0</span></div>
        <div class="lu-stat__k">融会贯通</div>
      </div>
      <div class="lu-stat">
        <div class="lu-stat__n" data-count="${due.length}"><span class="lu-stat__v" id="dueCount">0</span><small>张</small></div>
        <div class="lu-stat__k">今日待复习</div>
      </div>
      <div class="lu-stat">
        <div class="lu-stat__n" data-count="${st.days}"><span class="lu-stat__v">0</span><small>天</small></div>
        <div class="lu-stat__k">研习时长</div>
      </div>
    </div>

    <section class="heat">
      <div class="heat__head">
        <h2 class="heat__title">你的星图</h2>
        <div class="heat__legend">
          <span><i class="starmap__key starmap__key--none"></i>未开启</span>
          <span><i class="starmap__key starmap__key--seen"></i>初识</span>
          <span><i class="starmap__key starmap__key--reading"></i>精读</span>
          <span><i class="starmap__key starmap__key--mastered"></i>贯通</span>
        </div>
      </div>
      <div class="starmap" id="starmap">${starmap}</div>
      <p class="heat__note">已开启的卦在圆图上点亮，贯通者带光晕。点任意星点进入该卦。</p>
    </section>

    <div class="lu-cols">
      <section class="lu-block">
        <h2 class="lu-block__title">观象识卦</h2>
        <p class="lu-block__sub">按上次回忆的难易程度安排复习</p>
        <div class="flash" id="flash">
          <div class="flash__name" id="flashName"></div>
          <div class="flash__qa" id="flashQA"></div>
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
        ${excerpts.map(({ hex, line }) => `<a class="noteitem" href="#/gua/${hex.num}">
          <span class="noteitem__n">${pad2(hex.num)}</span><span class="noteitem__t">${hex.name} · ${line.title}</span>
          <span>${line.text}</span></a>`).join('')}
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
          <p class="databox__note" style="margin-top:12px;font-size:12.5px;line-height:1.9;color:var(--ink-3)">
            备份包含掌握状态、笔记、批注、摘录、收藏与复习进度。换设备时导入此文件即可续上。
          </p>
          <div class="databox__row" style="margin-top:10px">
            <button class="btn danger" type="button" data-act="reset">清空所有数据</button>
          </div>
          <input type="file" id="importFile" accept="application/json,.json" hidden>
        </div>
      </section>
    </div>
  </div>`;

  return { html, after: () => wireLu(Store) };
}

/* 读数从 0 计数上来。全站只有这一页有「仪表」性格，也只在这里保留一次计数。 */
function countUp() {
  const targets = document.querySelectorAll('.lu-stat [data-count]');
  if (!targets.length || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    targets.forEach(el => { el.querySelector('.lu-stat__v').textContent = el.dataset.count; });
    return;
  }
  const DURATION = 620;
  const start = performance.now();
  const items = [...targets].map(el => ({
    out: el.querySelector('.lu-stat__v'),
    to: Number(el.dataset.count) || 0,
  }));
  function frame(now) {
    const t = Math.min(1, (now - start) / DURATION);
    /* 缓出：前段快、后段稳，读数落定时不再跳动 */
    const e = 1 - Math.pow(1 - t, 3);
    items.forEach(({ out, to }) => { out.textContent = Math.round(to * e); });
    if (t < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function wireLu(Store) {
  countUp();

  /* 你的星图：星点即链接 */
  const starmap = document.getElementById('starmap');
  const goto = (e) => {
    const node = e.target.closest('.node');
    if (node) location.hash = `#/gua/${node.dataset.num}`;
  };
  starmap?.addEventListener('click', goto);
  starmap?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (!e.target.closest('.node')) return;
    e.preventDefault();
    goto(e);
  });

  /* 闪卡 */
  const flash = document.getElementById('flash');
  const nameEl = document.getElementById('flashName');
  const qaEl = document.getElementById('flashQA');
  const btns = document.getElementById('flashBtns');
  let queue = Store.dueCards();
  let cur = null;

  function next() {
    if (!queue.length) queue = Store.dueCards();
    cur = queue.shift() || null;
    if (!cur) {
      flash.classList.add('is-empty');
      nameEl.textContent = '今日无卡';
      qaEl.textContent = '在卦页把掌握度设为「初识」以上，或复习到期时，这里会出卡。';
      btns.innerHTML = '<a class="btn" href="#/">去星图选一卦</a>';
      return;
    }
    const h = getHex(cur);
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
    if (a === 'flip') { flip(); return; }
    if (cur) {
      Store.reviewCard(cur, a);
      document.getElementById('dueCount').textContent = Store.dueCards().length;
      showToast(a === 'again' ? '已记为忘记 · 十分钟后再来' : a === 'good' ? '已记 · 下次间隔延长' : '已记 · 间隔略增');
    }
    next();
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
    } else if (a === 'reset') {
      if (confirm('这会清空本机上的全部研习数据，且无法恢复。确定继续？')) {
        Store.resetAll();
        location.reload();
      }
    }
  });

  document.getElementById('importFile')?.addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const fr = new FileReader();
    fr.onload = () => {
      try {
        Store.importAll(String(fr.result));
        showToast('已导入');
        setTimeout(() => location.reload(), 700);
      } catch (err) {
        alert('导入失败：' + err.message);
      }
    };
    fr.readAsText(f);
  });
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

