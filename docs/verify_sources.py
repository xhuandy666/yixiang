"""对照固定版本的 Kanripo 源码和网页行号。用法见校读记录。"""
import argparse
import json
import re
from functools import lru_cache
from pathlib import Path

REVISIONS = {
    'KR1a0001': '8284adbf9e3435d713180e24f05bf75f8b7d1d96',
    'KR1a0006': '8356c5f570d989f8f204408be3693628b0cced7f',
    'KR1a0016': '6caf488397a8175e80757ec186e410a0160e7f67',
    'KR1a0031': 'd495f4f3d0acd7f093e656591c104c1b990a8eb8',
}
WORKS = {
    '王弼': ('KR1a0006', '周易注'),
    '程颐': ('KR1a0016', '伊川易传'),
    '朱熹': ('KR1a0031', '原本周易本义'),
}
ROOT = Path(__file__).resolve().parents[1]


def clean(text):
    return re.sub(r'[\s¶]', '', re.sub(r'<pb:[^>]+>|^#.*$', '', text, flags=re.M))


def quote_text(text):
    return re.sub(r'[。、，；：「」！？（）()/]', '', clean(text))


def line_title(h, i):
    polarity = '九' if h['bits'][i] == '1' else '六'
    return ('初' + polarity if i == 0 else '上' + polarity if i == 5
            else polarity + '二三四五'[i-1])


def fields(h):
    """每项给出字段路径、分卷、底本中的匹配式。爻辞的定位范围含爻题。"""
    for key, value in h['text'].items():
        volume = {'xu': 68, 'za': 69}.get(key, h['num'])
        yield f'text.{key}', volume, re.escape(value)
    for i, line in enumerate(h['lines']):
        yield f'lines.{i}.text', h['num'], line_title(h, i) + '[、：，。]*' + re.escape(line['text'])
        yield f'lines.{i}.xiang', h['num'], re.escape(line['xiang'])
    if h.get('extra'):
        for key in ('title', 'xiang'):
            yield f'extra.{key}', h['num'], re.escape(h['extra'][key])


def verify(folder):
    # 索引用 JSON 字面量保存在静态模块中，核对时不依赖浏览器或网络。
    module = (ROOT / 'js/sources.js').read_text(encoding='utf-8')

    def table(name):
        start = module.index('const ' + name + ' = ') + len('const ' + name + ' = ')
        return json.JSONDecoder().raw_decode(module, start)[0]

    if table('REVISIONS') != REVISIONS:
        raise ValueError('网页底本版本与校验版本不一致')
    columns, index = table('FIELDS'), table('RANGES')
    refs = table('REFERENCES')

    @lru_cache(None)
    def lines(book, num):
        path = folder / (book + '-' + REVISIONS[book]) / f'{book}_{num:03}.txt'
        return path.read_text(encoding='utf-8').splitlines()

    @lru_cache(None)
    def volume(book, num):
        # 每个留存字符都映射回原文件的行号，跨换行、分页也能定位。
        normalize = clean if book == 'KR1a0001' else quote_text
        rows = [normalize(row) for row in lines(book, num)]
        return ''.join(rows), [i for i, row in enumerate(rows, 1) for _ in row]

    def locate(book, num, pattern, label):
        src, numbers = volume(book, num)
        matches = list(re.finditer(pattern, src))
        if len(matches) != 1 or not matches[0][0]:
            raise ValueError(f'{label} 在 {book} 第 {num} 分卷中未能唯一定位')
        match = matches[0]
        start, end = numbers[match.start()], numbers[match.end() - 1]
        return f'{num:03}:{start}' + (f'-{end}' if start != end else '')

    records = json.loads((ROOT / 'data/hexagrams.json').read_text(encoding='utf-8'))
    if set(index) != {str(n) for n in range(1, 65)} or len(records) != 64:
        raise ValueError('底本索引和语料需覆盖六十四卦')
    total = sections = 0
    for h in records:
        n = h['num']
        expected = {key: locate('KR1a0001', num, pattern, f'{n} {key}')
                    for key, num, pattern in fields(h)}
        row = index[str(n)]
        if len(row) != len(expected) or set(columns[:len(row)]) != set(expected):
            raise ValueError(f'{n} 卦经传字段数量或名称不合')
        for key, position in zip(columns, row):
            if expected[key] != position:
                raise ValueError(f'{n} {key} 的底本定位应为 {expected[key]}，实际为 {position}')
            sections += 1
        for entry in h['commentary']:
            label = f'{n} {entry["school"]} {entry["location"]}'
            book, name = WORKS[entry['school']]
            location = re.fullmatch(r'卷([一二三四五六]) · (.+)', entry['location'])
            if name != entry['work'] or not location:
                raise ValueError(f'{label} 署名或卷次不合')
            num = '一二三四五六'.index(location[1]) + 1
            position = line_title(h, entry['lineIndex']) if 'lineIndex' in entry else '卦辞'
            if location[2] != position:
                raise ValueError(f'{label} 爻位索引不合，应为 {position}')
            span = locate(book, num, re.escape(quote_text(entry['text'])), label).split(':')[1]
            filename = f'{book}_{num:03}.txt'
            url = f'https://github.com/kanripo/{book}/blob/{REVISIONS[book]}/{filename}#L' + span.replace('-', '-L')
            if entry['source'] != url:
                raise ValueError(f'{label} 注疏来源应为 {url}')
            total += 1

    for key, (book, position, phrase) in refs.items():
        num, span = position.split(':')
        start, end = map(int, span.split('-'))
        rows = lines(book, int(num))
        if not 1 <= start <= end <= len(rows) or phrase not in quote_text(''.join(rows[start-1:end])):
            raise ValueError(f'释义或异文「{key}」在 {book} {position} 未找到依据')
    lessons = (ROOT / 'js/learn.js').read_text(encoding='utf-8')
    sources = json.JSONDecoder().raw_decode(lessons.split('const learningSources = ', 1)[1])[0]
    if set(sources) != {'yin-yang', 'trigrams', 'combine', 'positions', 'change'}:
        raise ValueError('入门课程短引索引缺失')
    for key, (title, position, phrase) in sources.items():
        num, span = position.split(':')
        start, end = map(int, span.split('-'))
        rows = lines('KR1a0001', int(num))
        if ({'066': '系辞下', '067': '说卦'}.get(num) != title or
                not 1 <= start <= end <= len(rows) or
                clean(''.join(rows[start-1:end])) != phrase):
            raise ValueError(f'入门课 {key} 的《{title}》短引与 {position} 不符')
    print(f'底本比对通过 · {len(records)} 卦 · 384 爻 · 用九用六 · {sections} 段经传 · '
          f'{total} 条注疏 · {len(refs)} 处释义及异文依据 · {len(sources)} 处入门短引')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('archives', type=Path, help='放置四套固定版本底本解压目录的位置')
    verify(parser.parse_args().archives)
