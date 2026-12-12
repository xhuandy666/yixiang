// 课号写入网址和 v1 备份，改题名、调顺序时保留 id。爻位从 1 起，与研读地址一致。
// 这里只存圈点、问题与本站导读。经文、小象、白话、各家选注由视图按卦号和爻位读取。
export const comparisons = [
  {
    id: 'wheel', name: '曳轮', title: '同是曳轮，何以不同？', hook: '两句怎样收尾？',
    common: '曳其輪',
    sides: [
      { num: 63, pos: 1, words: ['无咎'], image: '義「无咎」' },
      { num: 64, pos: 2, words: ['貞吉'], image: '中以行直' },
    ],
    scene: '岸边的木轮与涉水的狐狸。狐见于未济卦辞及朱熹的既济初九注。',
    reading: '先看结尾。既济初九多了「濡其尾」，落在「无咎」。未济九二直接接「貞吉」。再看爻位，初九在最下，九二在下卦的中间。未济的小象怎样说这个「中」？',
    quiz: { question: '哪一爻以「貞吉」收尾？', field: 'text', cue: '貞吉', answer: '64:2' },
  },
  {
    id: 'dragon', name: '见龙', title: '同说「利見大人」，龙在哪里？', hook: '龙在哪里？',
    common: '利見大人',
    sides: [
      { num: 1, pos: 2, words: ['在田'], image: '德施普' },
      { num: 1, pos: 5, words: ['在天'], image: '「大人」造' },
    ],
    scene: '左边的龙现身于田间，右边的龙腾入云中。',
    reading: '两句的后半相同。九二在下卦正中，龙在田间。九五在上卦正中，龙已在天。点卦画在两爻间换读，留意小象如何从「德施普」说到「大人」。',
    quiz: { question: '「飛龍在天」出自哪一爻？', field: 'text', cue: '飛龍在天', answer: '1:5' },
  },
  {
    id: 'gates', name: '不出', title: '同样不出，为何一爻言凶？', hook: '为何一爻言凶？',
    common: '不出',
    sides: [
      { num: 60, pos: 1, words: ['戶庭', '无咎'], image: '知通塞' },
      { num: 60, pos: 2, words: ['門庭', '凶'], image: '失時極' },
    ],
    scene: '左为屋前小庭，右为通往山路的院门。',
    reading: '从「戶庭」到「門庭」，两爻都写停步。初九的小象说「知通塞」，九二却说「失時極」。如果把时机也读进来，什么时候宜止，什么时候再等就迟了？',
    quiz: { question: '哪一爻的小象说「知通塞」？', field: 'xiang', cue: '知通塞', answer: '60:1' },
  },
  {
    id: 'roots', name: '拔茅', title: '两处拔茅，「彙」后接哪一字？', hook: '「彙」后接哪一字？',
    common: '拔茅茹',
    sides: [
      { num: 11, pos: 1, words: ['征'], image: '志在外' },
      { num: 12, pos: 1, words: ['貞'], image: '志在君' },
    ],
    scene: '数丛茅草以横向的根茎相连，拔起一丛，牵动其余。',
    reading: '按本站所用经文，泰初九接「征吉」，否初六接「貞吉亨」。两卦都从最下一爻说起。交换乾、坤的位置，再读小象，找出两句中的「志」各指向哪里。',
    // 否初六在不同电子本中有「貞／征」的录文差异，回忆只考两条小象。
    quiz: { question: '哪一爻的小象说「志在外」？', field: 'xiang', cue: '志在外', answer: '11:1' },
  },
];

export const lineId = ({ num, pos }) => `${num}:${pos}`;
export const comparisonById = id => comparisons.find(course => course.id === id);
export const forLine = (num, pos) => comparisons.find(course =>
  course.sides.some(side => side.num === num && side.pos === pos));
export const forHex = num => comparisons.find(course => course.sides.some(side => side.num === num));

export function comparisonHref(id, quiz = false, card = null) {
  const from = card ? `?from=gua-${card.num}-${card.pos}` : '';
  return '#/compare' + (id === 'wheel' ? '' : '/' + id) + (quiz ? '/quiz' : '') + from;
}

export function resolveComparison(path) {
  // 曳轮的两个公开链接沿用 #/compare、#/compare/quiz。
  const match = /^compare(?:\/([a-z]+))?(\/quiz)?\/?(?:\?from=gua-(\d{1,2})-([1-6]))?$/.exec(path);
  if (!match) return null;
  const [, slug, quiz] = match;
  if (slug === 'quiz' && quiz) return null;
  const course = comparisonById(!slug || slug === 'quiz' ? 'wheel' : slug);
  if (!course) return null;
  // 从全卦的爻卡进入时，返回到该卡。只接受本课的两个来源，不接受任意返回地址。
  const card = course.sides.find(s => s.num === Number(match[3]) && s.pos === Number(match[4]));
  if (match[3] && !card) return null;
  return { course, quiz: Boolean(quiz) || slug === 'quiz', card };
}
