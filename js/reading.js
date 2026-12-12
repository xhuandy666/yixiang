/* 地址和续读位置都从 1 数起。只有取语料、批注和摘录时才减 1。 */
export const firstReading = { num: 63, pos: 1 };
export const lessonHref = (num, pos = 1) => `#/lesson/${num}/${pos}`;
export const isHexNumber = num => Number.isInteger(num) && num >= 1 && num <= 64;
export const isLineNumber = pos => Number.isInteger(pos) && pos >= 1 && pos <= 6;

// 只有不指定卦号时才续读。保留试读版 /lesson/64 指向未济九二的约定。
export function resolveLesson(path, last) {
  if (path === 'lesson' || path === 'lesson/') return last || firstReading;
  const match = /^lesson\/(\d{1,2})(?:\/([1-6]))?\/?$/.exec(path);
  if (!match || !isHexNumber(Number(match[1]))) return null;
  const num = Number(match[1]);
  return { num, pos: match[2] ? Number(match[2]) : num === 64 ? 2 : 1 };
}

// 文王序，初爻至上爻。用九、用六仅收在全卦的附辞中。
export function adjacentLine(num, pos, offset) {
  const index = (num - 1) * 6 + pos - 1 + offset;
  if (index < 0 || index >= 64 * 6) return null;
  return { num: Math.floor(index / 6) + 1, pos: index % 6 + 1 };
}

export function ordinal(num) {
  const digits = '一二三四五六七八九';
  const tens = Math.floor(num / 10);
  const prefix = tens ? (tens === 1 ? '' : digits[tens - 1]) + '十' : '';
  return '第' + prefix + (digits[num % 10 - 1] || '') + '卦';
}
