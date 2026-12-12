/* =============================================================================
   易象 · 卦象引擎
   六爻以「自下而上」六位字符串表示：'1' 阳爻，'0' 阴爻。
   索引 0 为初爻，5 为上爻。所有拓扑关系皆由此推导，不重复存储。
   ========================================================================== */

import { referenceFor } from './sources.js';

export const TRIGRAMS = [
  { id: 1, name: '乾', nature: '天', element: '金', bits: '111', symbol: '☰',
    family: '父', direction: '西北', xian: 1, hou: 6,
    image: '刚健不息，纯阳至健',
    body: '天行健。三爻皆阳，其德为健，为创始、为统摄。',
    quality: '健' },
  { id: 2, name: '兑', nature: '泽', element: '金', bits: '110', symbol: '☱',
    family: '少女', direction: '西', xian: 2, hou: 7,
    image: '泽润万物，和悦相通',
    body: '一阴在上，二阳在下，柔顺外显而刚实在内，故为悦。',
    quality: '悦' },
  { id: 3, name: '离', nature: '火', element: '火', bits: '101', symbol: '☲',
    family: '中女', direction: '南', xian: 3, hou: 9,
    image: '明两作离，附丽而生',
    body: '阳包于外而阴居其中，火无自体，必附于物而明，故为丽。',
    quality: '丽' },
  { id: 4, name: '震', nature: '雷', element: '木', bits: '100', symbol: '☳',
    family: '长男', direction: '东', xian: 4, hou: 3,
    image: '雷出地奋，动而惊物',
    body: '一阳在下，二阴在上，阳自下奋起，故为动。',
    quality: '动' },
  { id: 5, name: '巽', nature: '风', element: '木', bits: '011', symbol: '☴',
    family: '长女', direction: '东南', xian: 5, hou: 4,
    image: '风行无阻，入而渐进',
    body: '一阴在下，二阳在上，柔顺以入，无孔不入，故为入。',
    quality: '入' },
  { id: 6, name: '坎', nature: '水', element: '水', bits: '010', symbol: '☵',
    family: '中男', direction: '北', xian: 6, hou: 1,
    image: '水流不盈，行险不失',
    body: '阳陷于二阴之中，外柔而内实，故为陷；然流而不止，故为险。',
    quality: '陷' },
  { id: 7, name: '艮', nature: '山', element: '土', bits: '001', symbol: '☶',
    family: '少男', direction: '东北', xian: 7, hou: 8,
    image: '兼山而上，止而不行',
    body: '一阳在上，二阴在下，阳止于上，故为止。',
    quality: '止' },
  { id: 8, name: '坤', nature: '地', element: '土', bits: '000', symbol: '☷',
    family: '母', direction: '西南', xian: 8, hou: 2,
    image: '地势厚载，含容光大',
    body: '三爻皆阴，其德为顺，为承载、为成就。',
    quality: '顺' },
];

export const TRIGRAM_BY_BITS = Object.fromEntries(TRIGRAMS.map(t => [t.bits, t]));

/* ---------- 六十四卦结构索引 ------------------------------------------------
   [卦序, 卦名, 全称, 拼音, 二进制(初→上), 京房宫, 世次键]
   -------------------------------------------------------------------------- */
const RAW = [
  [1,  '乾',   '乾为天',     'qián',             '111111', '乾宫', '本宫'],
  [2,  '坤',   '坤为地',     'kūn',              '000000', '坤宫', '本宫'],
  [3,  '屯',   '水雷屯',     'zhūn',             '100010', '坎宫', '二世'],
  [4,  '蒙',   '山水蒙',     'méng',             '010001', '离宫', '四世'],
  [5,  '需',   '水天需',     'xū',               '111010', '坤宫', '游魂'],
  [6,  '讼',   '天水讼',     'sòng',             '010111', '离宫', '游魂'],
  [7,  '师',   '地水师',     'shī',              '010000', '坎宫', '归魂'],
  [8,  '比',   '水地比',     'bǐ',               '000010', '坤宫', '归魂'],
  [9,  '小畜', '风天小畜',   'xiǎo xù',         '111011', '巽宫', '一世'],
  [10, '履',   '天泽履',     'lǚ',               '110111', '艮宫', '五世'],
  [11, '泰',   '地天泰',     'tài',              '111000', '坤宫', '三世'],
  [12, '否',   '天地否',     'pǐ',               '000111', '乾宫', '三世'],
  [13, '同人', '天火同人',   'tóng rén',         '101111', '离宫', '归魂'],
  [14, '大有', '火天大有',   'dà yǒu',           '111101', '乾宫', '归魂'],
  [15, '谦',   '地山谦',     'qiān',             '001000', '兑宫', '五世'],
  [16, '豫',   '雷地豫',     'yù',               '000100', '震宫', '一世'],
  [17, '随',   '泽雷随',     'suí',              '100110', '震宫', '归魂'],
  [18, '蛊',   '山风蛊',     'gǔ',               '011001', '巽宫', '归魂'],
  [19, '临',   '地泽临',     'lín',              '110000', '坤宫', '二世'],
  [20, '观',   '风地观',     'guān',             '000011', '乾宫', '四世'],
  [21, '噬嗑', '火雷噬嗑',   'shì kè',           '100101', '巽宫', '五世'],
  [22, '贲',   '山火贲',     'bì',               '101001', '艮宫', '一世'],
  [23, '剥',   '山地剥',     'bō',               '000001', '乾宫', '五世'],
  [24, '复',   '地雷复',     'fù',               '100000', '坤宫', '一世'],
  [25, '无妄', '天雷无妄',   'wú wàng',          '100111', '巽宫', '四世'],
  [26, '大畜', '山天大畜',   'dà xù',            '111001', '艮宫', '二世'],
  [27, '颐',   '山雷颐',     'yí',               '100001', '巽宫', '游魂'],
  [28, '大过', '泽风大过',   'dà guò',           '011110', '震宫', '游魂'],
  [29, '坎',   '坎为水',     'kǎn',              '010010', '坎宫', '本宫'],
  [30, '离',   '离为火',     'lí',               '101101', '离宫', '本宫'],
  [31, '咸',   '泽山咸',     'xián',             '001110', '兑宫', '三世'],
  [32, '恒',   '雷风恒',     'héng',             '011100', '震宫', '三世'],
  [33, '遁',   '天山遁',     'dùn',              '001111', '乾宫', '二世'],
  [34, '大壮', '雷天大壮',   'dà zhuàng',        '111100', '坤宫', '四世'],
  [35, '晋',   '火地晋',     'jìn',              '000101', '乾宫', '游魂'],
  [36, '明夷', '地火明夷',   'míng yí',          '101000', '坎宫', '游魂'],
  [37, '家人', '风火家人',   'jiā rén',          '101011', '巽宫', '二世'],
  [38, '睽',   '火泽睽',     'kuí',              '110101', '艮宫', '四世'],
  [39, '蹇',   '水山蹇',     'jiǎn',             '001010', '兑宫', '四世'],
  [40, '解',   '雷水解',     'xiè',              '010100', '震宫', '二世'],
  [41, '损',   '山泽损',     'sǔn',              '110001', '艮宫', '三世'],
  [42, '益',   '风雷益',     'yì',               '100011', '巽宫', '三世'],
  [43, '夬',   '泽天夬',     'guài',             '111110', '坤宫', '五世'],
  [44, '姤',   '天风姤',     'gòu',              '011111', '乾宫', '一世'],
  [45, '萃',   '泽地萃',     'cuì',              '000110', '兑宫', '二世'],
  [46, '升',   '地风升',     'shēng',            '011000', '震宫', '四世'],
  [47, '困',   '泽水困',     'kùn',              '010110', '兑宫', '一世'],
  [48, '井',   '水风井',     'jǐng',             '011010', '震宫', '五世'],
  [49, '革',   '泽火革',     'gé',               '101110', '坎宫', '四世'],
  [50, '鼎',   '火风鼎',     'dǐng',             '011101', '离宫', '二世'],
  [51, '震',   '震为雷',     'zhèn',             '100100', '震宫', '本宫'],
  [52, '艮',   '艮为山',     'gèn',              '001001', '艮宫', '本宫'],
  [53, '渐',   '风山渐',     'jiàn',             '001011', '艮宫', '归魂'],
  [54, '归妹', '雷泽归妹',   'guī mèi',          '110100', '兑宫', '归魂'],
  [55, '丰',   '雷火丰',     'fēng',             '101100', '坎宫', '五世'],
  [56, '旅',   '火山旅',     'lǚ',               '001101', '离宫', '一世'],
  [57, '巽',   '巽为风',     'xùn',              '011011', '巽宫', '本宫'],
  [58, '兑',   '兑为泽',     'duì',              '110110', '兑宫', '本宫'],
  [59, '涣',   '风水涣',     'huàn',             '010011', '离宫', '五世'],
  [60, '节',   '水泽节',     'jié',              '110010', '坎宫', '一世'],
  [61, '中孚', '风泽中孚',   'zhōng fú',         '110011', '艮宫', '游魂'],
  [62, '小过', '雷山小过',   'xiǎo guò',         '001100', '兑宫', '游魂'],
  [63, '既济', '水火既济',   'shuǐ huǒ jì jì',   '101010', '坎宫', '三世'],
  [64, '未济', '火水未济',   'huǒ shuǐ wèi jì',  '010101', '离宫', '三世'],
];

const SHI_POS = { 本宫: 6, 一世: 1, 二世: 2, 三世: 3, 四世: 4, 五世: 5, 游魂: 4, 归魂: 3 };
const SHI_ORDER = ['本宫', '一世', '二世', '三世', '四世', '五世', '游魂', '归魂'];

/* 爻题：阳称九、阴称六；初、上为位名在前 */
const POS_NAME = ['初', '二', '三', '四', '五', '上'];
export function lineTitle(bits, i) {
  const yang = bits[i] === '1';
  const numeral = yang ? '九' : '六';
  const pos = POS_NAME[i];
  if (i === 0) return '初' + numeral;
  if (i === 5) return '上' + numeral;
  return numeral + pos;
}

export function buildHex(raw) {
  const [num, name, full, pinyin, bits, gong, shi] = raw;
  const lower = TRIGRAM_BY_BITS[bits.slice(0, 3)];
  const upper = TRIGRAM_BY_BITS[bits.slice(3, 6)];
  const shiPos = SHI_POS[shi];
  const yingPos = ((shiPos + 2) % 6) + 1;
  return {
    num, name, full, pinyin, bits, gong, shi, shiPos, yingPos,
    lower, upper,
    key: num,
    slug: String(num).padStart(2, '0'),
    words: [upper.nature, lower.nature],   // 上卦之象 + 下卦之象 → 全称
  };
}

export const HEXAGRAMS = RAW.map(buildHex);
export const HEX_BY_NUM = Object.fromEntries(HEXAGRAMS.map(h => [h.num, h]));
export const HEX_BY_BITS = Object.fromEntries(HEXAGRAMS.map(h => [h.bits, h]));

/* ---------- 拓扑运算 -------------------------------------------------------- */

/** 某一爻动 → 之卦 */
export function changeLine(bits, index) {
  const arr = bits.split('');
  arr[index] = arr[index] === '1' ? '0' : '1';
  return arr.join('');
}

/** 错卦：六爻尽变 */
export function cuoOf(bits) {
  return bits.split('').map(b => (b === '1' ? '0' : '1')).join('');
}

/** 综卦：上下颠倒（180° 翻转 → 六爻逆序） */
export const SOURCE_LINES = { zong: [5, 4, 3, 2, 1, 0], hu: [1, 2, 3, 2, 3, 4] };
export function zongOf(bits) {
  return SOURCE_LINES.zong.map(i => bits[i]).join('');
}

/** 互卦：二三四爻为下卦，三四五爻为上卦 */
export function huOf(bits) {
  return SOURCE_LINES.hu.map(i => bits[i]).join('');
}

/** 错、综之后取卦对象；对称卦返回自身（综卦与本身相同） */
export const cuoHex = h => HEX_BY_BITS[cuoOf(h.bits)];
export const zongHex = h => HEX_BY_BITS[zongOf(h.bits)];
export const huHex = h => HEX_BY_BITS[huOf(h.bits)];
export const bianHex = (h, i) => HEX_BY_BITS[changeLine(h.bits, i)];

/* 先天方图坐标（邵雍）：阳仪在左，乾居西北角。上卦→列，下卦→行 */
const XIANTIAN_INDEX = ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'];
export function xianCoords(h) {
  const ci = XIANTIAN_INDEX.indexOf(h.upper.name);
  const ri = XIANTIAN_INDEX.indexOf(h.lower.name);
  return { col: ci, row: ri };
}
export const XIAN_ORDER = XIANTIAN_INDEX;

/* ---------- 数理判断 -------------------------------------------------------- */

/** 当位：阳居奇位（初、三、五），阴居偶位（二、四、上） */
export function isDangWei(bits, i) {
  const yang = bits[i] === '1';
  const odd = i % 2 === 0;   // 索引 0,2,4 → 初、三、五
  return yang === odd;
}
/** 得中：二爻、五爻 */
export const isZhong = i => i === 1 || i === 4;
/** 有应：初四、二五、三上 阴阳相反 */
export function isYing(bits, i) {
  const pair = (i + 3) % 6;
  return bits[i] !== bits[pair];
}
export const isShi = (h, i) => h.shiPos === i + 1;
export const isYingPos = (h, i) => h.yingPos === i + 1;

/** 一爻的完整数理标签 */
export function lineFacts(h, i) {
  const facts = [];
  if (isShi(h, i)) facts.push({ t: '世爻', kind: 'seal' });
  if (isYingPos(h, i)) facts.push({ t: '应爻', kind: 'seal' });
  if (isZhong(i)) facts.push({ t: '得中', kind: 'good' });
  facts.push(isDangWei(h.bits, i) ? { t: '当位', kind: 'good' } : { t: '不当位', kind: 'bad' });
  facts.push(isYing(h.bits, i) ? { t: '有应', kind: 'good' } : { t: '无应', kind: 'bad' });
  return facts;
}

/* ---------- 卦象 SVG -------------------------------------------------------- */

/** 生成六爻图形。width 为总宽，lineH 为单爻高，gap 为爻间距 */
export function hexSvg(bits, opts = {}) {
  const { width = 120, lineH = 7, gap = 9, color = 'currentColor', radius = 0 } = opts;
  const totalH = 6 * lineH + 5 * gap;
  const halfGap = width * 0.16;
  let out = `<svg viewBox="0 0 ${width} ${totalH}" width="${width}" height="${totalH}"
    xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">`;
  for (let i = 5; i >= 0; i--) {
    const y = (5 - i) * (lineH + gap);
    const fill = `fill="${color}"`;
    if (bits[i] === '1') {
      out += `<rect x="0" y="${y}" width="${width}" height="${lineH}" rx="${radius}" ${fill}/>`;
    } else {
      out += `<rect x="0" y="${y}" width="${width / 2 - halfGap / 2}" height="${lineH}" rx="${radius}" ${fill}/>`;
      out += `<rect x="${width / 2 + halfGap / 2}" y="${y}" width="${width / 2 - halfGap / 2}" height="${lineH}" rx="${radius}" ${fill}/>`;
    }
  }
  return out + '</svg>';
}

/** 迷你卦象（用 div 线段，便于 CSS 动效） */
export function hexDom(bits, cls = '') {
  let html = `<div class="hexmini ${cls}" aria-hidden="true">`;
  for (let i = 5; i >= 0; i--) {
    html += bits[i] === '1'
      ? '<i class="hexmini__l hexmini__l--yang"></i>'
      : '<i class="hexmini__l hexmini__l--yin"><b></b><b></b></i>';
  }
  return html + '</div>';
}

/** 三爻卦符号 */
export function trigramSvg(bits, size = 26, color = 'currentColor') {
  const w = size, h = size * 0.78, lineH = size * 0.12, gap = (h - 3 * lineH) / 2;
  const halfGap = w * 0.16;
  let out = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">`;
  for (let i = 2; i >= 0; i--) {
    const y = (2 - i) * (lineH + gap);
    if (bits[i] === '1') {
      out += `<rect width="${w}" y="${y}" height="${lineH}" fill="${color}"/>`;
    } else {
      out += `<rect width="${w / 2 - halfGap / 2}" y="${y}" height="${lineH}" fill="${color}"/>`;
      out += `<rect x="${w / 2 + halfGap / 2}" width="${w / 2 - halfGap / 2}" y="${y}" height="${lineH}" fill="${color}"/>`;
    }
  }
  return out + '</svg>';
}

/* ---------- 文本工具 -------------------------------------------------------- */
export const CN_NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
export function gongLabel(h) {
  return `${h.gong.replace('宫', '')}宫 · ${h.shi}卦`;
}
export function pad2(n) { return String(n).padStart(2, '0'); }

/** 爻位序号的中文（一二三四五六） */
export const posCn = i => CN_NUM[i];

/** 易经专字表 */
export const GLOSSARY = {
  '曳': { py: 'yè', gloss: '拖、牵引。「曳其輪」说拖住车轮，让车不向前走。', use: '既济初九、未济九二 · 曳其輪' },
  '元': { py: 'yuán', gloss: '创始、根本、至大。乾卦四德之首，指事物最初的生机与统领之力。', use: '元亨、元吉' },
  '亨': { py: 'hēng', gloss: '通。气机畅达、无所阻滞，是事态顺遂之象。', use: '元亨、小亨' },
  '利': { py: 'lì', gloss: '宜、顺于物性。非功利之利，而是"宜于此途"的合宜。', use: '利贞、利涉大川' },
  '贞': { py: 'zhēn', gloss: '正而固。守其本位、持正不移，为长久之基。', use: '利贞、贞吉' },
  '吝': { py: 'lìn', gloss: '艰难、羞吝。行事有所阻滞而心存憾惜，程度轻于"凶"。', use: '终吝、可吝' },
  '悔': { py: 'huǐ', gloss: '懊悔、可改之失。易经中"悔"多为转向之机，悔则能改，改则趋吉。', use: '无悔、悔亡' },
  '咎': { py: 'jiù', gloss: '过失、灾患。由自身作为招致的不善，重于"吝"而轻于"凶"。', use: '无咎、何咎' },
  '孚': { py: 'fú', gloss: '诚信。中心之实，可以感通天人，是易经最重视的德性之一。', use: '有孚、中孚' },
  '厉': { py: 'lì', gloss: '危。处危境而须戒惧，未至凶险，存警觉则可免。', use: '贞厉、有厉' },
  '吉': { py: 'jí', gloss: '善、得。合乎时位、顺于道理的结果。', use: '大吉、贞吉' },
  '凶': { py: 'xiōng', gloss: '恶、失。违时悖理、终致败亡之象。', use: '终凶、征凶' },
  '眚': { py: 'shěng', gloss: '目疾，引申为由己所致之灾、过失。', use: '有眚' },
  '遯': { py: 'dùn', gloss: '同"遁"，退避、隐去。非逃避，而是审时之退。', use: '遯世无闷' },
  '盥': { py: 'guàn', gloss: '洗手，祭祀前洁身之礼，引申为诚敬的起始。', use: '盥而不荐' },
  '荐': { py: 'jiàn', gloss: '献祭。盥而未荐，指诚意已具而仪节未毕之时。', use: '盥而不荐' },
  '邅': { py: 'zhān', gloss: '行进艰难、迟回的样子。', use: '屯如邅如' },
  '虩': { py: 'xì', gloss: '恐惧警觉的样子，多叠用。', use: '震來虩虩' },
  '鬯': { py: 'chàng', gloss: '祭祀所用的香酒。', use: '不喪匕鬯' },
  '牖': { py: 'yǒu', gloss: '窗户。', use: '納約自牖' },
  '茀': { py: 'fú', gloss: '这里通常解释为车上的遮蔽物。', use: '婦喪其茀' },
  '繘': { py: 'jú', gloss: '汲水用的绳子。井卦用取水的最后一步提醒人谨慎收尾。', use: '未繘井' },
  '汔': { py: 'qì', gloss: '几近、将近。', use: '汔至' },
  '羸': { py: 'léi', gloss: '有困住、瘦弱、破损等意思，须看所说的是羊角、猪还是汲水的瓶。', use: '羸其角、羸豕、羸其瓶' },
  '咥': { py: 'dié', gloss: '咬。履卦"不咥人"，虎不伤人，喻履险而安。', use: '不咥人' },
  '颙': { py: 'yóng', gloss: '肃敬、仰慕之貌。', use: '有孚颙若' },
  '妣': { py: 'bǐ', gloss: '已故之母。', use: '过其祖，遇其妣' },
  '禴': { py: 'yuè', gloss: '春祭，简薄之祭。既济"东邻杀牛，不如西邻之禴祭"，喻诚重于物。', use: '禴祭' },
  '繻': { py: 'rú', gloss: '有丝帛之义。既济六四另有读作「濡」的解释。', use: '繻有衣袽' },
  '袽': { py: 'rú', gloss: '破旧衣物，用以塞船漏。', use: '衣袽' },
  '馘': { py: 'guó', gloss: '割取所杀敌人的左耳以计功。', use: '获其丑虏' },
  '薠': { py: 'fán', gloss: '水草名。', use: '—' },
  '盱': { py: 'xū', gloss: '张目上视。', use: '盱豫' },
  '皤': { py: 'pó', gloss: '白。', use: '贲如皤如' },
  '愆': { py: 'qiān', gloss: '过失、延误。', use: '归妹愆期' },
  '腓': { py: 'féi', gloss: '小腿肚。', use: '咸其腓' },
  '臀': { py: 'tún', gloss: '臀部，居下而承重之位。', use: '臀困于株木' },
  '夤': { py: 'yín', gloss: '艮九三指脊背的肌肉。', use: '列其夤' },
};

for (const [key, char, file, example] of [
  ['贞', '貞', 'zhen', '未济九二 · 曳其輪，貞吉。'],
  ['孚', '孚', 'fu', '需卦辞 · 有孚，光亨。'],
  ['咎', '咎', 'jiu', '既济初九 · 曳其輪，濡其尾，无咎。'],
]) {
  Object.assign(GLOSSARY[key], { seal: { char, file }, use: example });
}
for (const [traditional, simplified] of Object.entries({ 貞: '贞', 厲: '厉', 薦: '荐', 顒: '颙', 無: '无' })) {
  if (GLOSSARY[simplified]) GLOSSARY[traditional] = GLOSSARY[simplified];
}

// 有些字必须连同所在的卦与句子解释。无对应语境时保留原有通释。
function reading(ch, py, fields, gloss, ref) {
  const entry = GLOSSARY[ch] ??= { py };
  const contexts = entry.contexts ??= {};
  for (const field of fields) {
    contexts[field] = { py, gloss, source: referenceFor(ref) };
  }
}

reading('羸', 'léi', ['34:lines.2.text'],
  '困住。公羊用角撞篱笆，角反被缠住。朱熹把这里的「羸」解作「困」。', '困');
reading('羸', 'léi', ['34:lines.3.text', '34:lines.3.xiang'],
  '受困。九四接着九三的羊角说，篱笆破开了，羊角便不再被缠住。', '不羸');
reading('羸', 'léi', ['44:lines.0.text'],
  '瘦弱。「羸豕」在程颐的解释里是瘦弱的猪，虽弱仍会躁动。', '羸豕');
reading('羸', 'léi', ['48:text.gua', '48:text.tuan'],
  '破损。水快提出井口时，汲水的瓶子却坏了。朱熹在这里把「羸」解作「敗」。', '羸瓶');
reading('繘', 'jú', ['48:text.gua', '48:text.tuan'],
  '汲水的绳子。按朱熹的解释，水快提出井口，却还没有把绳子收完。', '羸瓶');
reading('夤', 'yín', ['52:lines.2.text'],
  '脊背的肌肉。朱熹把这里的「夤」解作「膂」。', '夤');
reading('干', 'gān', ['53:lines.0.text'],
  '水边。朱熹把这里的「干」解作「水涯」，是鸿雁最初落脚的地方。', '水涯');
reading('陸', 'lù', ['53:lines.2.text'],
  '高而平的地方。程颐在九三用「平原」解释「陸」。', '平原');
reading('陸', 'lù', ['53:lines.5.text'],
  '经文仍作「陸」。朱熹引胡氏、程氏的说法，主张读作「逵」（kuí），即云路。', '云路');
reading('繻', 'rú', ['63:lines.3.text'],
  '经文作「繻」。本爻白话依朱熹所引程子的说法，读作「濡」，与船漏进水有关。', '衣袽');
reading('袽', 'rú', ['63:lines.3.text'],
  '旧衣絮。朱熹引程子的解释，船有缝隙时，可以拿旧衣絮来堵漏。', '衣袽');

/** 把正文里的专字包成可点击的伴读锚点。 */
export function annotate(text, num, path) {
  if (!text) return '';
  const context = `${num}:${path}`;
  let out = '';
  for (const ch of text) {
    const entry = GLOSSARY[ch];
    const local = entry?.contexts?.[context];
    if (local || entry?.gloss) {
      const attr = local ? ` data-reading="${context}"` : '';
      out += `<button class="gloss" data-gloss="${ch}"${attr} type="button" aria-label="${ch}，${local?.py || entry.py}，查看释义">${ch}</button>`;
    } else if (ch === '\n') {
      out += '<br>';
    } else {
      out += ch.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    }
  }
  return out;
}
