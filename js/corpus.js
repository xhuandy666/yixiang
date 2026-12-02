/* 文本来自本地语料，卦位与爻位关系由引擎补全。 */
import { HEX_BY_NUM, TRIGRAMS, lineTitle, lineFacts, cuoHex, zongHex, huHex,
  bianHex, isDangWei, isZhong } from './engine.js';

function compose(record) {
  const hex = HEX_BY_NUM[record.num];
  if (!hex || record.bits !== hex.bits || record.name !== hex.name || record.lines.length !== 6) {
    throw new Error(`语料与卦序不一致：${record.num}`);
  }
  const lines = record.lines.map((row, i) => ({
    ...row, index: i, title: lineTitle(hex.bits, i), yang: hex.bits[i] === '1',
    facts: lineFacts(hex, i), dangwei: isDangWei(hex.bits, i), zhong: isZhong(i),
    ying: hex.bits[i] !== hex.bits[(i + 3) % 6], bian: bianHex(hex, i).num,
  }));
  return {
    ...record, ...hex, lines, commentary: record.commentary || [],
    topology: { cuo: cuoHex(hex).num, zong: zongHex(hex).num, hu: huHex(hex).num },
  };
}

let VIEWS = [];
let VIEW_BY_NUM = {};

/** 语义化 URL 片段：63-jiji */
export function slugOf(num) {
  const h = VIEW_BY_NUM[num];
  if (!h) return String(num);
  const py = h.pinyin.split(' ').pop().replace(/[^a-z]/g, '');
  return `${h.slug}-${py}`;
}

export function numFromSlug(slug) {
  if (!slug) return null;
  const n = parseInt(slug, 10);
  return VIEW_BY_NUM[n] ? n : null;
}

/* ---------- 对外 API（未来替换为 fetch 即可） ---------- */
export async function loadCorpus() {
  if (VIEWS.length) return VIEWS;
  const response = await fetch(new URL('../data/hexagrams.json', import.meta.url));
  if (!response.ok) throw new Error(`经传载入失败（${response.status}）`);
  const records = await response.json();
  const views = records.map(compose).sort((a, b) => a.num - b.num);
  if (views.length !== 64 || views.some((h, i) => h.num !== i + 1)) {
    throw new Error('语料应含六十四个独立卦号');
  }
  VIEW_BY_NUM = Object.fromEntries(views.map(h => [h.num, h]));
  VIEWS = views;
  return VIEWS;
}
export function getHex(num) { return VIEW_BY_NUM[num] || null; }
export function allHex() { return VIEWS; }
export function getTrigrams() { return TRIGRAMS; }

/** 检索：卦名、全称、拼音、标签、成语、主题 */
function plainPinyin(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, '');
}

export function searchHex(q) {
  const key = q.trim().toLowerCase();
  if (!key) return VIEWS;
  return VIEWS.filter(h =>
    h.name.includes(key) ||
    h.full.includes(key) ||
    (plainPinyin(key) && plainPinyin(h.pinyin).includes(plainPinyin(key))) ||
    String(h.num) === key ||
    h.theme.includes(key) ||
    h.tags.some(t => t.includes(key)) ||
    h.idioms.some(i => i.includes(key))
  );
}

/** 按宫分组 */
export function groupByGong() {
  const map = new Map();
  for (const h of VIEWS) {
    if (!map.has(h.gong)) map.set(h.gong, []);
    map.get(h.gong).push(h);
  }
  const order = ['本宫', '一世', '二世', '三世', '四世', '五世', '游魂', '归魂'];
  for (const group of map.values()) group.sort((a, b) => order.indexOf(a.shi) - order.indexOf(b.shi));
  return map;
}

/** 错卦直径对：A 的错卦是 B，则 B 的错卦是 A */
export function cuoPairs() {
  const seen = new Set();
  const pairs = [];
  for (const h of VIEWS) {
    const c = VIEW_BY_NUM[h.topology.cuo];
    if (!c || seen.has(h.num) || seen.has(c.num)) continue;
    seen.add(h.num); seen.add(c.num);
    pairs.push([h, c]);
  }
  return pairs;
}

export { TRIGRAMS };
