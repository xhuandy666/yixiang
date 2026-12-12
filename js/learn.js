// 入门进度与逐爻研读分开。页内的爻位索引沿用引擎的 0–5，初爻在最下。
import { changeLine, HEX_BY_NUM } from './engine.js';

export const lessons = [
  { id:'yin-yang', name:'阴阳', title:'一爻，两种画法', initial:'1', goals:['0','1'] },
  { id:'trigrams', name:'八卦', title:'三爻画出八卦', initial:'111', goals:['101','010'] },
  { id:'combine', name:'重卦', title:'上下相重，六十四卦', initial:'101101', goals:['101010','010101'] },
  { id:'positions', name:'爻位', title:'六爻，从下往上读', initial:'', goals:['0','1','4','5'] },
  { id:'texts', name:'经传', title:'谁在解释这一爻？', initial:'', goals:['gua','yao','xiang','plain'] },
  { id:'change', name:'变爻', title:'只变一爻，会得到哪一卦？', initial:'', goals:['0'] },
];

export const studyHref = id => `#/learn/${id}`;
export const newLearning = () => ({last:null, pages:{}});
const record = obj => obj !== null && typeof obj === 'object' && !Array.isArray(obj);

export function getUnit(id) {
  if (typeof id !== 'string') return null;
  const basic = lessons.find(x => x.id === id);
  if (basic) return basic;
  const num = Number(/^practice\/([1-9]\d?)$/.exec(id)?.[1]);
  const h = HEX_BY_NUM[num];
  if (!h) return null;
  // 练习沿文王序轮用六个爻位。第一道示例「渐」取初六。
  const index = (num + 1) % 6;
  return { id, num, index, initial:'', goals:[h.lower.bits, h.upper.bits, String(index)] };
}

export function initialPage(unit) {
  return { step:0, value:unit.initial, passed:false };
}

function validValue(unit, page) {
  const { step, value } = page;
  if (typeof value !== 'string') return false;
  if (unit.num && step < 2) return value === '' || /^[01]{3}$/.test(value);
  if (unit.id === 'texts') return (step === 0 && value === '') || unit.goals.includes(value);
  if ((unit.num && step === 3) || (unit.id === 'positions' && step > 0)) return /^[0-5]$/.test(value);
  if (unit.initial) return /^[01]+$/.test(value) && value.length === unit.initial.length;
  return value === '' || /^[0-5]$/.test(value);
}

export function validPage(id, page) {
  const unit = getUnit(id);
  return Boolean(unit && record(page) && Number.isInteger(page.step)
    && page.step >= 0 && page.step <= unit.goals.length && typeof page.passed === 'boolean'
    && (page.step < unit.goals.length || page.passed) && validValue(unit, page)
    && Number.isSafeInteger(page.at) && page.at >= 0 && page.at <= 8640000000000000);
}

export function validLearning(data) {
  return record(data) && record(data.pages)
    && Object.entries(data.pages).every(([id, page]) => validPage(id, page))
    && (data.last === null || (typeof data.last === 'string' && Object.hasOwn(data.pages, data.last)));
}

export function mergeLearning(local, incoming) {
  const pages = { ...local.pages };
  for (const [id, page] of Object.entries(incoming.pages)) {
    const old = pages[id];
    const chosen = !old || page.at > old.at ? page : old;
    pages[id] = { ...chosen, passed: Boolean(old?.passed || page.passed) };
  }
  const at = data => data.pages[data.last]?.at ?? -1;
  return { pages, last: at(incoming) > at(local) ? incoming.last : local.last };
}

export function learningCounts({ pages }) {
  const done = Object.keys(pages).filter(id => pages[id].passed);
  const practice = done.filter(id => id.startsWith('practice/')).length;
  return { lessons:done.length - practice, practice };
}

export function nextPractice(data, num = 0) {
  for (let k = 0; k < 64; k++) {
    const id = 'practice/' + ((num + k) % 64 + 1);
    if (!data.pages[id]?.passed) return id;
  }
  return 'practice';
}

// 默认从渐初六开始。若有实练中断，先接回那一卦。
export function suggestedPractice(data) {
  const recent = Object.keys(data.pages).filter(id => id.startsWith('practice/'))
    .sort((a,b) => data.pages[b].at - data.pages[a].at);
  if (!recent.length) return 'practice/53';
  const open = recent.find(id => data.pages[id].step < getUnit(id).goals.length);
  return open || nextPractice(data, getUnit(recent[0]).num);
}

export function resumeLearning(data) {
  const { last, pages } = data;
  if (!last) return lessons[0].id;
  const unit = getUnit(last);
  if (pages[last].step < unit.goals.length) return last;
  if (unit.num) return nextPractice(data, unit.num);
  // 跳课后先顺着目录学，再接回前面未完成的课。
  const from = lessons.indexOf(unit) + 1;
  const remaining = lessons.slice(from).concat(lessons.slice(0, from));
  return remaining.find(x => !pages[x.id]?.passed)?.id || suggestedPractice(data);
}

export function resolveLearning(path, data) {
  if (path === 'learn' || path === 'learn/') return resumeLearning(data);
  const key = /^learn\/(.+?)\/?$/.exec(path)?.[1];
  return key === 'practice' || getUnit(key) ? key : null;
}

// 所有操作都针对当前卦画。进错一步时保留所见的结果，方便对照、改画。
export function actOnPage(unit, page, action) {
  if (action === 'restart') return { ...initialPage(unit), passed:page.passed };
  const { id, goals } = unit;
  let { value, step } = page;
  const line = /^line-([0-5])$/.exec(action)?.[1];
  if (id === 'yin-yang' || id === 'trigrams') {
    if (line === undefined || +line >= value.length) return null;
    value = changeLine(value, Number(line));
  } else if (id === 'combine') {
    const lower = value.slice(0, 3), upper = value.slice(3);
    if (action === 'swap') value = upper + lower;
    else if (/^upper-[01]{3}$/.test(action)) value = lower + action.slice(-3);
    else if (/^lower-[01]{3}$/.test(action)) value = action.slice(-3) + upper;
    else return null;
  } else if (id === 'texts') {
    if (!goals.includes(action)) return null;
    value = action;
  } else if (unit.num && step < 2) {
    if (!/^tri-[01]{3}$/.test(action)) return null;
    value = action.slice(-3);
  } else {
    if (line === undefined) return null;
    value = id === 'change' && line === value ? '' : line;
  }
  if (step < goals.length && value === goals[step]) {
    step++;
    if (unit.num && step < 3) value = '';
  }
  return { value, step, passed:page.passed || step === goals.length };
}

// 新增经传短引与原文件行号。校验时按原字、原标点在固定版本 KR1a0001 中核对。
// 第五课直接使用既济卦的卦辞、初九爻辞和小象，已列入经传索引。
export const learningSources = {
  "yin-yang": ["系辞下", "066:460-461", "道有變動，故曰爻。"],
  "trigrams": ["系辞下", "066:11-12", "八卦成列，象在其中矣。"],
  "combine": ["系辞下", "066:13-14", "因而重之，爻在其中矣。"],
  "positions": ["说卦", "067:27-29", "分陰分陽，迭用柔剛，故《易》六位而成章。"],
  "change": ["系辞下", "066:15-16", "剛柔相推，變在其中矣。"]
};
