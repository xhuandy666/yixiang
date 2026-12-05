/* =============================================================================
   易象 · 本地持久化
   localStorage 命名空间化。未来接后端时，只需替换 `Store.flush()` 的实现。
   ============================================================================= */

const KEY = 'yixiang.v1';

const BLANK = () => ({
  version: 1,
  theme: null,              // 旧版遗留：'day' | 'night' | null
  sky: null,                // 'dawn' | 'noon' | 'dusk' | 'night' | 'auto' | null（null 即随时间）
  calm: false,              // 静：关闭氛围层与动效
  sound: false,             // 声音：默认关闭，由用户主动开启
  dailyOff: false,          // 今日之象：用户主动收起后不再显示
  progress: {},             // { [num]: 'none'|'seen'|'reading'|'mastered' }
  notes: {},                // { [num]: string }
  lineNotes: {},            // { `num:idx`: string }
  cards: {},                // { [num]: { last, next, ease, reps } }
  collected: [],            // [num]
  excerpts: [],             // 爻辞摘录，键为 num:idx
  lastVisit: null,
  visited: [],              // 最近浏览
  sessions: [],             // 起卦记录
  createdAt: null,
});

let state = null;

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return BLANK();
    const parsed = JSON.parse(raw);
    return { ...BLANK(), ...parsed };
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
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    console.warn('[易象] 本地存储写入失败，可能已满', e);
    return false;
  }
}

export function get() { return state || (state = read()); }

/* ---------- 主题 ---------- */
export function setTheme(t) {
  get().theme = t;
  persist();
}
export function storedTheme() { return get().theme; }

/* ---------- 天色 ---------- */
export const SKIES = ['dawn', 'noon', 'dusk', 'night'];
export function setSky(s) {
  get().sky = s;
  persist();
}
export function storedSky() { return get().sky; }
export function setCalm(v) {
  get().calm = Boolean(v);
  persist();
}
export function storedCalm() { return Boolean(get().calm); }
export function setSound(v) {
  get().sound = Boolean(v);
  persist();
}
export function storedSound() { return Boolean(get().sound); }
export function setDailyOff(v) {
  get().dailyOff = Boolean(v);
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
  get().progress[num] = level;
  if (level !== 'none') touch(num);
  persist();
}
export function counts() {
  const c = { none: 0, seen: 0, reading: 0, mastered: 0 };
  for (let i = 1; i <= 64; i++) c[levelOf(i)]++;
  return c;
}

/* ---------- 笔记 ---------- */
export function noteOf(num) { return get().notes[num] || ''; }
export function setNote(num, text) {
  if (text && text.trim()) get().notes[num] = text;
  else delete get().notes[num];
  return persist();
}
export function lineNoteOf(num, idx) { return get().lineNotes[`${num}:${idx}`] || ''; }
export function setLineNote(num, idx, text) {
  const k = `${num}:${idx}`;
  if (text && text.trim()) get().lineNotes[k] = text;
  else delete get().lineNotes[k];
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
  const s = get();
  const previous = s.excerpts;
  s.excerpts = previous.includes(key) ? previous.filter(item => item !== key) : [...previous, key];
  if (persist()) return true;
  s.excerpts = previous;
  return false;
}
export function toggleCollected(num) {
  const s = get();
  const i = s.collected.indexOf(num);
  if (i >= 0) s.collected.splice(i, 1);
  else s.collected.push(num);
  persist();
  return i < 0;
}

/* ---------- 闪卡 · 艾宾浩斯 ---------- */
const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;
const STEPS = [10 * MIN, 1 * DAY, 3 * DAY, 7 * DAY, 16 * DAY, 35 * DAY, 90 * DAY];

export function cardOf(num) {
  return get().cards[num] || { last: 0, next: 0, step: 0, reps: 0, lapses: 0 };
}
export function reviewCard(num, grade) {
  const s = get();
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
  persist();
  return c;
}
export function dueCards(now = Date.now()) {
  const s = get();
  const out = [];
  for (let i = 1; i <= 64; i++) {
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
    const c = s.cards[i];
    if (!c) continue;
    seen++;
    if (c.next <= Date.now()) due++; else upcoming++;
  }
  return { seen, due, upcoming, total: 64 };
}

/* ---------- 访问记录 ---------- */
export function touch(num) {
  const s = get();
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
    data: get(),
  }, null, 2);
}
export function importAll(json) {
  const parsed = typeof json === 'string' ? JSON.parse(json) : json;
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const validId = n => Number.isInteger(n) && n >= 1 && n <= 64;
  const timestamp = value => Number.isSafeInteger(value) && value >= 0;
  const invalid = () => { throw new Error('备份字段或版本无效，原有档案已保留'); };
  if (!record(parsed)) invalid();
  if ('data' in parsed && (parsed.app !== 'yixiang' || parsed.version !== 1)) invalid();
  const payload = parsed.data ?? parsed;
  if (!record(payload) || (payload.version !== undefined && payload.version !== 1)) invalid();
  if (!['progress', 'notes', 'lineNotes', 'collected', 'excerpts', 'cards'].some(k => k in payload)) invalid();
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
  next.createdAt ||= Date.now();
  localStorage.setItem(KEY, JSON.stringify(next));
  state = next;
  return state;
}
export function resetAll() {
  state = BLANK();
  state.createdAt = Date.now();
  persist();
}
export function stats() {
  const s = get();
  const c = counts();
  const started = s.createdAt || Date.now();
  return {
    started,
    levels: c,
    notes: Object.keys(s.notes).length,
    lineNotes: Object.keys(s.lineNotes).length,
    collected: s.collected.length,
    cards: Object.keys(s.cards).length,
    days: Math.max(1, Math.ceil((Date.now() - started) / DAY)),
  };
}
