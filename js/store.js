/* =============================================================================
   易象 · 本地持久化
   localStorage 命名空间化。未来接后端时，只需替换 `Store.flush()` 的实现。
   ============================================================================= */

import { isHexNumber, isLineNumber } from './reading.js';
import { newLearning, validLearning, validPage, mergeLearning, learningCounts } from './learn.js';
import { comparisonById, comparisons, lineId } from './comparisons.js';

const KEY = 'yixiang.v1';
const BEFORE_IMPORT = KEY + '.before-import';
const BEFORE_READING = KEY + '.before-reading';
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const timestamp = value => Number.isSafeInteger(value) && value >= 0 && value <= 8640000000000000;

const BLANK = () => ({
  version: 1,
  theme: null,              // 旧版遗留：'day' | 'night' | null
  sky: null,                // 'dawn' | 'noon' | 'dusk' | 'night' | 'auto' | null（null 即随时间）
  calm: false,              // 静：关闭氛围层与动效
  sound: false,             // 声音：默认关闭，由用户主动开启
  dailyOff: false,          // 每日一读：记住读者收起或展开的选择
  progress: {},             // { [num]: 'none'|'seen'|'reading'|'mastered' }
  notes: {},                // { [num]: string }
  lineNotes: {},            // { `num:idx`: string }
  cards: {},                // { [num]: { last, next, step, reps, lapses, paused?, updated? } }
  explicitCards: true,      // 旧版按掌握程度隐式加入卦卡，新版由读者自己选择
  lesson: { last: null, review: null },   // review 仅镜像曳轮，供上一版回退时读取
  comparisonReviews: {},                 // 课号 → { at, next, correct, answer? }
  learning: newLearning(),   // 入门六课及六十四卦实练，独立于爻位批注和自评
  readLines: {},             // 卦号:爻索引 → { at, school? }，只记阅读足迹
  collected: [],            // [num]
  excerpts: [],             // 爻辞摘录，键为 num:idx
  lastVisit: null,
  visited: [],              // 最近浏览
  sessions: [],             // 起卦记录
  createdAt: null,
});

let state = null;
let diskSnapshot;

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    diskSnapshot = raw;
    if (!raw) return BLANK();
    const parsed = JSON.parse(raw);
    const data = { ...BLANK(), ...parsed };
    if (!record(data.lesson)) data.lesson = BLANK().lesson;
    if (!validLast(data.lesson.last)) data.lesson.last = null;
    if (!validLearning(data.learning)) data.learning = newLearning();
    restoreReviews(data);
    if (!validReadLines(data.readLines)) data.readLines = {};
    restorePosition(data);
    if (!parsed.explicitCards) migrateCards(data);
    return data;
  } catch {
    return BLANK();
  }
}

// 第一次从试读版升级，保留其原始 JSON，不占用「上次导入」的恢复位置。
export function upgradeBackup() {
  try { return localStorage.getItem(BEFORE_READING); }
  catch { return null; }
}

export function init() {
  state = read();
  if (diskSnapshot && !upgradeBackup()) {
    try {
      const raw = JSON.parse(diskSnapshot);
      if (record(raw) && !raw.explicitCards && !raw.readLines) {
        localStorage.setItem(BEFORE_READING, diskSnapshot);
      }
    } catch { /* 存储不可用时仍可阅读，写入结果由相应控件提示。 */ }
  }
  /* 旧档案只有 day/night。迁移成明确的天色，
     否则老用户显式选过的「夜」会被「随时间流转」悄悄改掉。 */
  if (state.sky === null && state.theme) {
    state.sky = state.theme === 'night' ? 'night' : 'noon';
    persist();
  }
  if (!state.createdAt) { state.createdAt = Date.now(); persist(); }
  return state;
}

// 试读版遇到 63、64 以外的 lesson.last 会清空整条课程记录（含对读复习）。
// 仅在写回共享的 v1 缓存时将其他卦的位置改存为 resume。导出 JSON 仍统一使用 last。
function diskRecord(data) {
  const last = data.lesson.last;
  if (!last || last.num >= 63) return JSON.stringify(data);
  return JSON.stringify({ ...data, lesson: { ...data.lesson, last: null, resume: last } });
}

function persist() {
  try {
    if (localStorage.getItem(KEY) !== diskSnapshot) return false;
    const raw = diskRecord(state);
    localStorage.setItem(KEY, raw);
    diskSnapshot = raw;
    return true;
  } catch (e) {
    console.warn('[易象] 本地存储写入失败，可能已满', e);
    return false;
  }
}

export function get() { return state || (state = read()); }

// 另一个标签可能已经导入、清空或保存了新笔记。局部编辑应以磁盘上的最新档案为起点。
export function latest() {
  try {
    if (localStorage.getItem(KEY) !== diskSnapshot) state = read();
  } catch { /* 禁用本地存储时，仍允许查看和导出内存中的笔记。 */ }
  return get();
}

/* ---------- 主题 ---------- */
export function setTheme(t) {
  latest().theme = t;
  persist();
}
export function storedTheme() { return get().theme; }

/* ---------- 天色 ---------- */
export const SKIES = ['dawn', 'noon', 'dusk', 'night'];
export function setSky(s) {
  latest().sky = s;
  persist();
}
export function storedSky() { return get().sky; }
export function setCalm(v) {
  latest().calm = Boolean(v);
  persist();
}
export function storedCalm() { return Boolean(get().calm); }
export function setSound(v) {
  latest().sound = Boolean(v);
  persist();
}
export function storedSound() { return Boolean(get().sound); }
export function setDailyOff(v) {
  latest().dailyOff = Boolean(v);
  persist();
}
export function storedDailyOff() { return Boolean(get().dailyOff); }

/* ---------- 掌握状态 ---------- */
export const LEVELS = [
  { key: 'none', label: '未自评' },
  { key: 'seen', label: '初识' },
  { key: 'reading', label: '精读' },
  { key: 'mastered', label: '融会贯通' },
];
export const LEVEL_VALUE = { none: 0, seen: 1, reading: 2, mastered: 3 };

export function levelOf(num) { return get().progress[num] || 'none'; }
export function setLevel(num, level) {
  if (!isHexNumber(num) || !Object.hasOwn(LEVEL_VALUE, level)) return false;
  const { progress } = latest();
  const previous = progress[num];
  progress[num] = level;
  if (persist()) return true;
  if (previous) progress[num] = previous; else delete progress[num];
  return false;
}
export function counts() {
  const c = { none: 0, seen: 0, reading: 0, mastered: 0 };
  for (let i = 1; i <= 64; i++) c[levelOf(i)]++;
  return c;
}

/* ---------- 笔记 ---------- */
export function noteOf(num) { return get().notes[num] || ''; }
export function setNote(num, text) {
  if (text && text.trim()) latest().notes[num] = text;
  else delete latest().notes[num];
  return persist();
}
export function lineNoteOf(num, idx) { return get().lineNotes[`${num}:${idx}`] || ''; }
export function setLineNote(num, idx, text) {
  const k = `${num}:${idx}`;
  if (text && text.trim()) latest().lineNotes[k] = text;
  else delete latest().lineNotes[k];
  return persist();
}
export function notesIndex() {
  const s = get();
  const nums = [...Object.keys(s.notes), ...Object.keys(s.lineNotes).map(key => key.split(':')[0])];
  return [...new Set(nums.map(Number))].sort((a, b) => a - b);
}
export function lineNotesOf(num) {
  const s = get();
  return [0, 1, 2, 3, 4, 5].map(i => s.lineNotes[`${num}:${i}`] || '').filter(Boolean);
}

/* ---------- 收藏（朱砂印） ---------- */
export function isCollected(num) { return get().collected.includes(num); }
export function toggleExcerpt(num, idx) {
  const key = `${num}:${idx}`;
  const s = latest();
  const previous = s.excerpts;
  s.excerpts = previous.includes(key) ? previous.filter(item => item !== key) : [...previous, key];
  if (persist()) return true;
  s.excerpts = previous;
  return false;
}
export function toggleCollected(num) {
  const s = latest();
  const previous = s.collected;
  const next = !previous.includes(num);
  s.collected = next ? [...previous, num] : previous.filter(id => id !== num);
  if (persist()) return next;
  s.collected = previous;
  return null;
}

/* ---------- 入门课程 ---------- */
export function saveLearning(id, page) {
  if (!page) return false;
  const data = latest(), previous = data.learning;
  const next = { value:page.value, step:page.step, passed:page.passed, at:Date.now() };
  if (!validPage(id, next)) return false;
  // 多个窗口分别做不同课程时保留其他页。重做一课仍保留完成记录。
  next.passed ||= Boolean(previous.pages[id]?.passed);
  data.learning = { last:id, pages:{ ...previous.pages, [id]:next } };
  if (persist()) return true;
  data.learning = previous;
  return false;
}

/* ---------- 逐爻研读与同句对读 ---------- */
function validLast(last) {
  return last === null || (record(last) && isHexNumber(last.num)
    && isLineNumber(last.pos) && timestamp(last.at));
}
const lineKey = /^(?:[1-9]|[1-5][0-9]|6[0-4]):[0-5]$/;
const validEntry = entry => record(entry) && timestamp(entry.at)
  && (entry.school === undefined || ['王弼', '程颐', '朱熹'].includes(entry.school));
function validReadLines(lines) {
  return record(lines) && Object.entries(lines).every(([key, entry]) => lineKey.test(key) && validEntry(entry));
}

function restorePosition(data) {
  // 优先用确切的续读位置。设备时钟可能被校正，多次换爻的时间也可能相同。
  let last = data.lesson.last;
  if (!last && validLast(data.lesson.resume)) last = data.lesson.resume;
  delete data.lesson.resume;
  if (last) {
    const key = `${last.num}:${last.pos - 1}`;
    const old = data.readLines[key];
    if (!old || old.at < last.at) data.readLines[key] = { ...old, at: last.at };
    data.lesson.last = last;
    return;
  }
  // 只有足迹、没有明确续读位置的旧档案，以最新的一爻为准。
  for (const [key, entry] of Object.entries(data.readLines)) {
    if (last && last.at >= entry.at) continue;
    const [num, index] = key.split(':').map(Number);
    last = { num, pos: index + 1, at: entry.at };
  }
  data.lesson.last = last;
}

export function readingOf(num, index) {
  return get().readLines[`${num}:${index}`];
}
export function readingCount(data = get()) {
  return new Set(Object.keys(data.readLines).map(k => k.split(':')[0])).size;
}
export function saveLesson(last, school) {
  if (!last || !validLast(last)) return false;
  const data = latest();
  const key = `${last.num}:${last.pos - 1}`;
  const entry = { ...data.readLines[key], at: last.at };
  if (school !== undefined) entry.school = school;
  if (!validEntry(entry)) return false;
  // 续读、选注和足迹一次写入。阅读不改变整卦的自评或复习时间。
  const previous = { ...data };
  data.lesson = { ...data.lesson, last };
  data.readLines = { ...data.readLines, [key]: entry };
  recordVisit(data, last.num, last.at);
  if (persist()) return true;
  Object.assign(data, previous);
  return false;
}
function validReview(id, review) {
  const course = comparisonById(id);
  if (!course || !record(review) || !timestamp(review.at) || !timestamp(review.next)
    || typeof review.correct !== 'boolean') return false;
  // 早期记录只有正误和时间。新记录一旦带有答案，必须与本课的卦号、爻位及正误一致。
  return review.answer === undefined || (course.sides.some(side => lineId(side) === review.answer)
    && review.correct === (course.quiz.answer === review.answer));
}

function restoreReviews(data) {
  const entries = record(data.comparisonReviews) ? Object.entries(data.comparisonReviews) : [];
  const reviews = Object.fromEntries(entries.filter(([id, review]) => validReview(id, review)));
  const old = data.lesson.review;
  // 回退到上一版后，读者可能重新答过曳轮。按同一课的作答时间合并，绝不重复计数。
  if (validReview('wheel', old) && (!reviews.wheel || old.at > reviews.wheel.at)) reviews.wheel = old;
  data.comparisonReviews = reviews;
  data.lesson.review = reviews.wheel || null;
}

export function saveLessonReview(review, id = 'wheel') {
  if (!validReview(id, review)) return false;
  const data = latest();
  const previous = data.comparisonReviews;
  data.comparisonReviews = { ...previous, [id]: review };
  data.lesson.review = data.comparisonReviews.wheel || null;
  if (persist()) return true;
  data.comparisonReviews = previous;
  data.lesson.review = previous.wheel || null;
  return false;
}

export function dueSummary(now = Date.now()) {
  const reviews = get().comparisonReviews;
  const cards = dueCards(now);
  const due = comparisons.map(c => c.id).filter(id => reviews[id]?.next <= now)
    .sort((a, b) => reviews[a].next - reviews[b].next);
  return { cards, comparisons: due, total: cards.length + due.length };
}
export const dueCount = now => dueSummary(now).total;

/* ---------- 闪卡 · 间隔复习 ---------- */
const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;
const STEPS = [10 * MIN, 1 * DAY, 3 * DAY, 7 * DAY, 16 * DAY, 35 * DAY, 90 * DAY];

const emptyCard = () => ({ last: 0, next: 0, step: 0, reps: 0, lapses: 0 });

// 旧版中已经自评、还未翻过的卡当天就到期。只在升级时沿用这条规则。
function migrateCards(data) {
  data.cards = { ...data.cards };
  for (let num = 1; num <= 64; num++) {
    const card = data.cards[num], level = data.progress[num];
    if (card && level === 'none') data.cards[num] = { ...card, paused: true };
    if (!card && level && level !== 'none') data.cards[num] = emptyCard();
  }
  data.explicitCards = true;
}
export function cardOf(num) {
  return get().cards[num] || emptyCard();
}
export function hasCard(num) {
  const card = get().cards[num];
  return Boolean(card && !card.paused);
}
function saveCard(num, card) {
  const { cards } = get();
  const previous = cards[num];
  cards[num] = card;
  if (persist()) return true;
  if (previous) cards[num] = previous; else delete cards[num];
  return false;
}
export function setCardEnabled(num, enabled) {
  if (!isHexNumber(num) || typeof enabled !== 'boolean') return false;
  latest();
  if (hasCard(num) === enabled) return true;
  return saveCard(num, { ...cardOf(num), paused: !enabled, updated: Date.now() });
}
export function reviewCard(num, grade) {
  latest();
  if (!hasCard(num) || !['again', 'hard', 'good'].includes(grade)) return null;
  const c = { ...cardOf(num) };
  const now = Date.now();
  if (grade === 'again') {
    c.step = 0;
    c.lapses = (c.lapses || 0) + 1;
    c.next = now + STEPS[0];
  } else if (grade === 'hard') {
    c.next = now + Math.max(STEPS[Math.max(0, c.step - 1)], 10 * MIN);
  } else {
    c.step = Math.min(c.step + 1, STEPS.length - 1);
    c.next = now + STEPS[c.step];
  }
  c.last = now;
  c.reps = (c.reps || 0) + 1;
  c.updated = now;
  return saveCard(num, c) ? c : null;
}
export function dueCards(now = Date.now()) {
  const out = [];
  for (let i = 1; i <= 64; i++) {
    if (hasCard(i) && cardOf(i).next <= now) out.push(i);
  }
  return out.sort((a, b) => cardOf(a).next - cardOf(b).next);
}
export function cardStats() {
  const seen = Object.values(get().cards).filter(c => !c.paused).length;
  const due = dueCards().length;
  return { seen, due, upcoming: seen - due, total: 64 };
}

/* ---------- 访问记录 ---------- */
function recordVisit(s, num, at) {
  s.lastVisit = { num, at };
  s.visited = [num, ...s.visited.filter(n => n !== num)].slice(0, 12);
}
export function touch(num) {
  recordVisit(latest(), num, Date.now());
  persist();
}
export function recent() { return get().visited; }

/* ---------- 导入导出 ---------- */
export function exportAll() {
  return JSON.stringify({
    app: 'yixiang',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: latest(),
  }, null, 2);
}
function validateBackup(json) {
  const parsed = typeof json === 'string' ? JSON.parse(json) : json;
  const invalid = () => { throw new Error('备份字段或版本无效，原有档案已保留'); };
  if (!record(parsed)) invalid();
  if ('data' in parsed && (parsed.app !== 'yixiang' || parsed.version !== 1)) invalid();
  const payload = 'data' in parsed ? parsed.data : parsed;
  if (!record(payload) || (payload.version !== undefined && payload.version !== 1)) invalid();
  if (!['progress', 'notes', 'lineNotes', 'collected', 'excerpts', 'cards', 'lesson', 'readLines', 'comparisonReviews', 'learning'].some(k => k in payload)) invalid();
  const next = BLANK();
  for (const field of Object.keys(next)) if (field in payload) next[field] = payload[field];
  for (const field of ['progress', 'notes', 'lineNotes', 'cards']) {
    if (!record(next[field])) invalid();
    for (const [key, value] of Object.entries(next[field])) {
      const [id, idx, ...rest] = key.split(':');
      if (!isHexNumber(Number(id)) || String(Number(id)) !== id || rest.length) invalid();
      if (field === 'lineNotes' ? !/^[0-5]$/.test(idx ?? '') : idx !== undefined) invalid();
      if (field === 'progress' && !LEVELS.some(l => l.key === value)) invalid();
      if ((field === 'notes' || field === 'lineNotes') && typeof value !== 'string') invalid();
      if (field === 'cards') {
        if (!record(value) || !timestamp(value.next)) invalid();
        if (value.paused !== undefined && typeof value.paused !== 'boolean') invalid();
        if (value.updated !== undefined && !timestamp(value.updated)) invalid();
        const card = { ...emptyCard(), ...value };
        if (!['last', 'step', 'reps', 'lapses'].every(k => timestamp(card[k])) || card.step >= STEPS.length) invalid();
        next.cards = { ...next.cards, [id]: card };
      }
    }
  }
  for (const field of ['visited', 'collected']) {
    if (!Array.isArray(next[field]) || !next[field].every(isHexNumber)) invalid();
  }
  if (!Array.isArray(next.excerpts) || !next.excerpts.every(key =>
    typeof key === 'string' && lineKey.test(key)
  )) invalid();
  next.excerpts = [...new Set(next.excerpts)];
  if (![null, 'day', 'night'].includes(next.theme) || !Array.isArray(next.sessions)) invalid();
  if (![null, 'auto', ...SKIES].includes(next.sky) || typeof next.calm !== 'boolean') invalid();
  if (typeof next.sound !== 'boolean' || typeof next.dailyOff !== 'boolean') invalid();
  if (next.createdAt !== null && !timestamp(next.createdAt)) invalid();
  if (next.lastVisit !== null && (!record(next.lastVisit) || !isHexNumber(next.lastVisit.num) || !timestamp(next.lastVisit.at))) invalid();
  if (!record(next.lesson) || !validLast(next.lesson.last)
    || (next.lesson.review !== null && !validReview('wheel', next.lesson.review))) invalid();
  if (!validLearning(next.learning)) invalid();
  if (!record(next.comparisonReviews)
    || Object.entries(next.comparisonReviews).some(([id, review]) => !validReview(id, review))) invalid();
  if (typeof next.explicitCards !== 'boolean' || !validReadLines(next.readLines)) invalid();
  if (!payload.explicitCards) migrateCards(next);
  next.readLines = { ...next.readLines };
  next.lesson = { ...next.lesson };
  restorePosition(next);
  restoreReviews(next);
  next.collected = [...new Set(next.collected)];
  next.createdAt ||= Date.now();
  return next;
}

// 同一处的两版笔记并排保留。重复导入同一份备份不会再追加一次。
const NOTE_DIVIDER = '\n\n—— 导入版本 ——\n\n';
function combine(local, incoming) {
  const merged = { ...local, createdAt: Math.min(local.createdAt || Date.now(), incoming.createdAt) };
  const conflicts = [];
  for (const field of ['notes', 'lineNotes']) {
    merged[field] = { ...local[field] };
    for (const [key, value] of Object.entries(incoming[field])) {
      const text = local[field][key];
      if (!text) merged[field][key] = value;
      else if (value && text !== value) {
        const versions = new Set(text.split(NOTE_DIVIDER));
        const extra = value.split(NOTE_DIVIDER).filter(v => !versions.has(v));
        if (!extra.length) continue;
        conflicts.push(key);
        merged[field][key] = [text, ...extra].join(NOTE_DIVIDER);
      }
    }
  }
  merged.progress = { ...local.progress };
  for (const [key, level] of Object.entries(incoming.progress)) {
    if (!(key in local.progress) || LEVEL_VALUE[level] > LEVEL_VALUE[local.progress[key]]) {
      merged.progress[key] = level;
    }
  }
  for (const field of ['collected', 'excerpts', 'visited']) {
    merged[field] = [...new Set([...local[field], ...incoming[field]])];
  }
  const sessions = new Map([...local.sessions, ...incoming.sessions].map(row => [JSON.stringify(row), row]));
  merged.sessions = [...sessions.values()];
  const newer = (a, b, time = 'at') => (b?.[time] ?? -1) > (a?.[time] ?? -1) ? b : a;
  merged.lastVisit = newer(local.lastVisit, incoming.lastVisit);
  merged.visited = merged.visited.slice(0, 12);
  merged.learning = mergeLearning(local.learning, incoming.learning);
  merged.comparisonReviews = { ...local.comparisonReviews };
  for (const [id, review] of Object.entries(incoming.comparisonReviews)) {
    merged.comparisonReviews[id] = newer(local.comparisonReviews[id], review);
  }
  merged.lesson = {
    last: newer(local.lesson.last, incoming.lesson.last),
    review: merged.comparisonReviews.wheel || null,
  };
  merged.readLines = { ...local.readLines };
  for (const [key, entry] of Object.entries(incoming.readLines)) {
    merged.readLines[key] = newer(local.readLines[key], entry);
  }
  merged.cards = { ...local.cards };
  for (const [key, card] of Object.entries(incoming.cards)) {
    const current = local.cards[key];
    if (!current || (card.updated ?? card.last) > (current.updated ?? current.last)) merged.cards[key] = card;
  }
  return { merged, conflicts };
}

export function previewImport(json) {
  const incoming = validateBackup(json);
  const local = latest();
  const { merged, conflicts } = combine(local, incoming);
  const summary = data => ({
    learning:learningCounts(data.learning),
    last: data.lesson.last,
    readLines: Object.keys(data.readLines).length,
    progress: Object.values(data.progress).filter(level => level !== 'none').length,
    notes: Object.keys(data.notes).length,
    lineNotes: Object.keys(data.lineNotes).length,
    excerpts: data.excerpts.length,
    collected: data.collected.length,
    cards: Object.values(data.cards).filter(c => !c.paused).length + Object.keys(data.comparisonReviews).length,
    comparisons: Object.keys(data.comparisonReviews).length,
  });
  return { local: summary(local), incoming: summary(incoming), merged: summary(merged), conflicts };
}

export function previousBackup() {
  try { return localStorage.getItem(BEFORE_IMPORT); }
  catch { return null; }
}

// 兼容旧版的直接恢复 API。界面预览后显式选择 merge 或 replace。
export function importAll(json, mode = 'replace') {
  const incoming = validateBackup(json);
  if (!['merge', 'replace'].includes(mode)) throw new Error('请选择合并或替换');
  const current = get();
  const next = mode === 'merge' ? combine(current, incoming).merged : incoming;
  const raw = diskRecord(next);
  if (localStorage.getItem(KEY) !== diskSnapshot) {
    throw new Error('另一窗口已更新档案，请刷新后再导入');
  }
  const previous = previousBackup();
  // 先留一份可恢复副本。写入失败时保留原档案及上一次成功导入前的副本。
  localStorage.setItem(BEFORE_IMPORT, exportAll());
  try {
    localStorage.setItem(KEY, raw);
  } catch (err) {
    if (previous === null) localStorage.removeItem(BEFORE_IMPORT);
    else localStorage.setItem(BEFORE_IMPORT, previous);
    throw err;
  }
  diskSnapshot = raw;
  state = next;
  return state;
}
export function resetAll() {
  const next = { ...BLANK(), createdAt: Date.now() };
  const raw = diskRecord(next);
  localStorage.setItem(KEY, raw);
  localStorage.removeItem(BEFORE_IMPORT);
  localStorage.removeItem(BEFORE_READING);
  diskSnapshot = raw;
  state = next;
}
export function stats() {
  const s = get();
  const c = counts();
  const started = s.createdAt || Date.now();
  const dayNumber = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY;
  return {
    started,
    levels: c,
    notes: Object.keys(s.notes).length,
    lineNotes: Object.keys(s.lineNotes).length,
    collected: s.collected.length,
    cards: cardStats().seen,
    days: Math.max(1, dayNumber(new Date()) - dayNumber(new Date(started)) + 1),
  };
}
