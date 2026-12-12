/* 文本来自本地语料，卦位与爻位关系由引擎补全。 */
import { lessonHref } from './reading.js';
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

/* 离线字形对照仅用于检索，展示与引用始终保留底本原字。
   按现有语料的繁简字对编排，保留「乾」与「干」的区别。 */
const forms = `
  並并亂乱來来係系備备傷伤傾倾僕仆儀仪億亿儉俭兌兑內内兩两則则剛刚剝剥動动勝胜勞劳勢势勸劝厲厉叢丛咷啕問问啞哑喪丧嚮向嚴严
  國国園园執执堅坚塗涂壯壮奮奋婦妇學学宮宫實实寧宁寬宽寵宠將将專专對对屨屦帥帅師师帶带幹干幾几廟庙廬庐弒弑張张強强彙汇後后
  從从復复恆恒悶闷惡恶惻恻愛爱慍愠慶庆憂忧憊惫應应懲惩懷怀懼惧戔戋戰战戶户揚扬揮挥損损撝㧑擊击據据攣挛敗败敵敌數数於于時时
  晉晋晝昼暉晖暢畅曠旷會会東东棄弃棟栋楊杨業业極极榮荣樂乐橈桡歲岁歸归殺杀氣气決决況况淵渊渙涣湯汤滅灭滿满漣涟漸渐潛潜澤泽
  濕湿濟济瀆渎災灾為为無无爛烂爾尔牽牵猶犹獄狱獨独獲获瑣琐甕瓮異异當当疇畴發发盡尽眾众碩硕確确祿禄禦御禮礼稱称穀谷積积穫获
  窮穷竄窜節节篤笃約约納纳純纯紛纷紱绂終终絕绝統统綆绠經经維维綸纶緩缓繫系繻𦈡繼继纆𬙊續续罰罚罷罢義义習习聖圣聞闻聰聪聲声
  聽听膚肤臨临與与興兴舊旧艱艰茲兹莧苋華华萬万著着蓋盖薦荐藥药蘇苏處处虛虚號号虧亏蠱蛊衛卫見见視视親亲覿觌觀观觸触記记訟讼
  設设試试詳详誅诛語语誠诚誡诫誥诰說说説说誰谁諸诸謀谋謂谓謙谦講讲謹谨識识議议譽誉變变豐丰豶豮貝贝貞贞負负財财貫贯貳贰貴贵
  賁贲資资賓宾賞赏賢贤賤贱踰逾躋跻躍跃躡蹑車车載载輔辅輕轻輪轮輻辐輿舆辭辞辯辩連连進进過过違违遠远遯遁遲迟遷迁遺遗邇迩鄰邻
  醜丑鉉铉錫锡錯错長长門门閉闭開开閑闲間间闃阒關关陰阴陸陆陽阳階阶隕陨際际隨随險险隱隐雖虽雜杂離离難难雲云電电靈灵靜静鞏巩
  頂顶順顺須须頤颐頰颊頻频顒颙願愿顛颠類类顧顾顯显風风飛飞飪饪飭饬飲饮飽饱飾饰養养餗𫗧餘余饋馈馬马馮冯馴驯驅驱驕骄驚惊體体
  魚鱼鮒鲋鳥鸟鳴鸣鴻鸿鶴鹤麗丽黃黄齎赍齧啮龍龙龜龟爲为衆众眞真羣群裏里隂阴旣既覩睹閒闲脩修
`.trim().split(/\s+/).flatMap(row => row.match(/../gu));
const simplified = new Map(forms.map(pair => [...pair]));
function fold(text) {
  const letters = text.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu, '');
  return Array.from(letters, ch => simplified.get(ch) ?? ch).join('');
}

function plainPinyin(value) {
  return fold(value).normalize('NFD').replace(/\p{M}/gu, '').replace(/v/g, 'u');
}

const TITLES = { gua: '卦辞', xiang: '大象', tuan: '彖传', xu: '序卦', za: '杂卦', wenyan: '文言' };
let searchIndex;
function indexHex(hex) {
  const passages = Object.entries(TITLES).map(([field, label]) => [label, hex.text[field]]);

  return {
    hex, pinyin: plainPinyin(hex.pinyin), full: fold(hex.full),
    tags: [hex.theme, ...hex.tags, ...hex.idioms].map(fold),
    passages: passages.filter(([, value]) => value).map(([label, value]) => ({ label, value, key: fold(value) })),
    lines: hex.lines.map(line => ({ line, text: fold(line.text), xiang: fold(line.xiang) })),
  };
}

function trigram(ch) {
  return TRIGRAMS.find(t => t.name === ch || t.nature === ch);
}

function result(hex, rank, label, excerpt, lineIndex = null) {
  return {
    hex, rank, lineIndex,
    href: lineIndex === null ? '#/gua/' + hex.num : lessonHref(hex.num, lineIndex + 1),
    label: label || `${hex.upper.name}${hex.upper.nature}上 · ${hex.lower.name}${hex.lower.nature}下`,
    excerpt: excerpt || hex.theme,
  };
}

/** 两个入口共用排序。一个卦可以命中多爻，矩阵再按卦去重。 */
export function searchCorpus(query) {
  if (!VIEWS.length) return [];
  if (!query.trim()) return VIEWS.map(hex => result(hex, 0));
  const key = fold(query);
  if (!key) return [];
  const name = key.replace(/卦$/, '');
  const number = /^第?(\d{1,2})卦?$/.exec(key);
  const py = plainPinyin(key);
  const isPinyin = /^[a-z]+$/.test(py);
  const up = trigram(key[0]);
  const low = trigram(key[1]);
  const pair = key.length === 2 && up && low;
  const title = /^(.*?)(初[六九]|[六九][二三四五]|上[六九])$/.exec(key);
  const hits = [];
  searchIndex ??= VIEWS.map(indexHex);
  for (const entry of searchIndex) {
    const { hex, full, pinyin, lines, passages, tags } = entry;
    if (name === hex.name || name === full || Number(number?.[1]) === hex.num || key === hex.bits) {
      hits.push(result(hex, 0));
      continue;
    }
    if (key.length === 1 && up) {
      if (hex.upper === up || hex.lower === up) hits.push(result(hex, hex.upper === up ? 1 : 2));
      continue;
    }
    if (pair) {
      if (hex.upper === up && hex.lower === low) hits.push(result(hex, 1));
      continue;
    }
    if (isPinyin && pinyin.includes(py)) {
      hits.push(result(hex, py === pinyin ? 1 : 4, hex.pinyin));
      continue;
    }
    if (hex.extra && key.length >= 2) {
      const heading = hex.extra.title.split('：')[0];
      const named = [heading, hex.name + heading, hex.name + '卦' + heading, full + heading].includes(key);
      const text = [hex.extra.title, hex.extra.xiang].find(phrase => fold(phrase).includes(key));
      if (named || text) {
        hits.push({ ...result(hex, named ? 0 : 3, heading + ' · 附辞', text || hex.extra.title),
          href: `#/gua/${hex.num}/extra` });
        if (named) continue;
      }
    }
    if (title) {
      const prefix = title[1].replace(/卦$/, '');
      if (!prefix || [hex.name, full, String(hex.num), hex.slug].includes(prefix)) {
        const line = hex.lines.find(l => l.title === title[2]);
        if (line) hits.push(result(hex, 0, line.title, line.text, line.index));
        continue;
      }
    }
    if (full.includes(key)) {
      hits.push(result(hex, 3));
      continue;
    }
    // 同一爻的《小象》常重引爻辞，两者同时命中只列一次。
    if (key.length >= 2 && !isPinyin && !number) {
      let found = false;
      for (const { line, text, xiang } of lines) {
        if (text.includes(key)) hits.push(result(hex, 2, line.title, line.text, line.index));
        else if (xiang.includes(key)) hits.push(result(hex, 3, line.title + ' · 小象', line.xiang, line.index));
        else continue;
        found = true;
      }
      if (found) continue;
      const passage = passages.find(p => p.key.includes(key));
      if (passage) {
        hits.push(result(hex, 4, passage.label, passage.value));
        continue;
      }
    }
    if (tags.some(tag => tag.includes(key))) hits.push(result(hex, 5));
  }
  return hits.sort((a, b) => a.rank - b.rank || a.hex.num - b.hex.num);
}

export function searchHex(q) {
  return [...new Set(searchCorpus(q).map(hit => hit.hex))];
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
