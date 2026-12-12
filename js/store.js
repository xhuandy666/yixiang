/* =============================================================================
   易象 · 本地持久化
   localStorage 命名空间化。未来接后端时，只需替换 `Store.flush()` 的实现。
   ============================================================================= */

const KEY = 'yixiang.v1';
const BEFORE_IMPORT = KEY + '.before-import';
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
  cards: {},                // { [num]: { last, next, step, reps, lapses } }
  lesson: { last: null, review: null },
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
    if (!record(data.lesson) || !validLast(data.lesson.last) || !validReview(data.lesson.review)) {
      data.lesson = BLANK().lesson;
    }
    return data;
  } catch {
    return BLANK();
  }
}

export function init() {
  state = read();
  /* 旧档案只有 day/night。迁移成明确的天色，
     否则老用户显式选过的「夜」会被「随时间流转」悄悄改掉。 */
  if (state.sky === null && state.theme) {
    state.sky = state.theme === 'night' ? 'night' : 'noon';
    persist();
  }
  if (!state.createdAt) { state.createdAt = Date.now(); persist(); }
  return state;
}

function persist() {
  try {
    if (localStorage.getItem(KEY) !== diskSnapshot) return false;
    const raw = JSON.stringify(state);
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
function latest() {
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
  { key: 'none', label: '未开启' },
  { key: 'seen', label: '初识' },
  { key: 'reading', label: '精读' },
  { key: 'mastered', label: '融会贯通' },
];
export const LEVEL_VALUE = { none: 0, seen: 1, reading: 2, mastered: 3 };

export function levelOf(num) { return get().progress[num] || 'none'; }
export function setLevel(num, level) {
  latest().progress[num] = level;
  if (level !== 'none') touch(num);
  else persist();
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

/* ---------- 既济、未济对读课 ---------- */
function validLast(last) {
  return last === null || (record(last) && [63, 64].includes(last.num)
    && Number.isInteger(last.pos) && last.pos >= 1 && last.pos <= 6 && timestamp(last.at));
}
function validReview(review) {
  return review === null || (record(review) && timestamp(review.at)
    && timestamp(review.next) && typeof review.correct === 'boolean');
}
function saveLessonField(field, value) {
  const lesson = latest().lesson;
  const previous = lesson[field];
  lesson[field] = value;
  if (persist()) return true;
  lesson[field] = previous;
  return false;
}
export const saveLesson = last => validLast(last) && saveLessonField('last', last);
export const saveLessonReview = review => validReview(review) && saveLessonField('review', review);
export function dueCount(now = Date.now()) {
  const { review } = get().lesson;
  return dueCards(now).length + (review && review.next <= now ? 1 : 0);
}

/* ---------- 闪卡 · 间隔复习 ---------- */
const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;
const STEPS = [10 * MIN, 1 * DAY, 3 * DAY, 7 * DAY, 16 * DAY, 35 * DAY, 90 * DAY];

export function cardOf(num) {
  return get().cards[num] || { last: 0, next: 0, step: 0, reps: 0, lapses: 0 };
}
export function reviewCard(num, grade) {
  const s = latest();
  const previous = s.cards[num];
  const level = s.progress[num];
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
  s.cards[num] = c;
  if (levelOf(num) === 'none') s.progress[num] = 'seen';
  if (persist()) return c;
  if (previous) s.cards[num] = previous; else delete s.cards[num];
  if (level) s.progress[num] = level; else delete s.progress[num];
  return null;
}
export function dueCards(now = Date.now()) {
  const s = get();
  const out = [];
  for (let i = 1; i <= 64; i++) {
    if (s.progress[i] === 'none') continue;
    const c = s.cards[i];
    if (c && c.next <= now) out.push(i);
    else if (!c && s.progress[i] && s.progress[i] !== 'none') out.push(i);
  }
  return out.sort((a, b) => (cardOf(a).next || 0) - (cardOf(b).next || 0));
}
export function cardStats() {
  const s = get();
  let seen = 0, due = 0, upcoming = 0;
  for (let i = 1; i <= 64; i++) {
    if (s.progress[i] === 'none') continue;
    const c = s.cards[i];
    if (!c) continue;
    seen++;
    if (c.next <= Date.now()) due++; else upcoming++;
  }
  return { seen, due, upcoming, total: 64 };
}

/* ---------- 访问记录 ---------- */
export function touch(num) {
  const s = latest();
  s.lastVisit = { num, at: Date.now() };
  s.visited = [num, ...s.visited.filter(n => n !== num)].slice(0, 12);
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
  const validId = n => Number.isInteger(n) && n >= 1 && n <= 64;
  const invalid = () => { throw new Error('备份字段或版本无效，原有档案已保留'); };
  if (!record(parsed)) invalid();
  if ('data' in parsed && (parsed.app !== 'yixiang' || parsed.version !== 1)) invalid();
  const payload = 'data' in parsed ? parsed.data : parsed;
  if (!record(payload) || (payload.version !== undefined && payload.version !== 1)) invalid();
  if (!['progress', 'notes', 'lineNotes', 'collected', 'excerpts', 'cards', 'lesson'].some(k => k in payload)) invalid();
  const next = BLANK();
  for (const field of Object.keys(next)) if (field in payload) next[field] = payload[field];
  for (const field of ['progress', 'notes', 'lineNotes', 'cards']) {
    if (!record(next[field])) invalid();
    for (const [key, value] of Object.entries(next[field])) {
      const [id, idx, ...rest] = key.split(':');
      if (!validId(Number(id)) || String(Number(id)) !== id || rest.length) invalid();
      if (field === 'lineNotes' ? !/^[0-5]$/.test(idx ?? '') : idx !== undefined) invalid();
      if (field === 'progress' && !LEVELS.some(l => l.key === value)) invalid();
      if ((field === 'notes' || field === 'lineNotes') && typeof value !== 'string') invalid();
      if (field === 'cards') {
        if (!record(value) || !timestamp(value.next)) invalid();
        const card = { last: 0, step: 0, reps: 0, lapses: 0, ...value };
        if (!['last', 'step', 'reps', 'lapses'].every(k => timestamp(card[k])) || card.step >= STEPS.length) invalid();
        next.cards = { ...next.cards, [id]: card };
      }
    }
  }
  for (const field of ['visited', 'collected']) {
    if (!Array.isArray(next[field]) || !next[field].every(validId)) invalid();
  }
  if (!Array.isArray(next.excerpts) || !next.excerpts.every(key =>
    typeof key === 'string' && /^(?:[1-9]|[1-5][0-9]|6[0-4]):[0-5]$/.test(key)
  )) invalid();
  next.excerpts = [...new Set(next.excerpts)];
  if (![null, 'day', 'night'].includes(next.theme) || !Array.isArray(next.sessions)) invalid();
  if (![null, 'auto', ...SKIES].includes(next.sky) || typeof next.calm !== 'boolean') invalid();
  if (typeof next.sound !== 'boolean' || typeof next.dailyOff !== 'boolean') invalid();
  if (next.createdAt !== null && !timestamp(next.createdAt)) invalid();
  if (next.lastVisit !== null && (!record(next.lastVisit) || !validId(next.lastVisit.num) || !timestamp(next.lastVisit.at))) invalid();
  if (!record(next.lesson) || !validLast(next.lesson.last) || !validReview(next.lesson.review)) invalid();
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
  merged.lesson = {
    last: newer(local.lesson.last, incoming.lesson.last),
    review: newer(local.lesson.review, incoming.lesson.review),
  };
  merged.cards = { ...local.cards };
  for (const [key, card] of Object.entries(incoming.cards)) {
    merged.cards[key] = newer(local.cards[key], card, 'last');
  }
  return { merged, conflicts };
}

export function previewImport(json) {
  const incoming = validateBackup(json);
  const local = latest();
  const { merged, conflicts } = combine(local, incoming);
  const summary = data => ({
    progress: Object.values(data.progress).filter(level => level !== 'none').length,
    notes: Object.keys(data.notes).length,
    lineNotes: Object.keys(data.lineNotes).length,
    excerpts: data.excerpts.length,
    collected: data.collected.length,
    cards: Object.keys(data.cards).length + Number(Boolean(data.lesson.review)),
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
  const raw = JSON.stringify(next);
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
  const raw = JSON.stringify(next);
  localStorage.removeItem(BEFORE_IMPORT);
  localStorage.setItem(KEY, raw);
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
    cards: Object.keys(s.cards).length,
    days: Math.max(1, dayNumber(new Date()) - dayNumber(new Date(started)) + 1),
  };
}
