"""对照固定版本的 Kanripo 源码目录。用法见校读记录。"""
import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlparse

REVISIONS = {
    'KR1a0001': '8284adbf9e3435d713180e24f05bf75f8b7d1d96',
    'KR1a0006': '8356c5f570d989f8f204408be3693628b0cced7f',
    'KR1a0016': '6caf488397a8175e80757ec186e410a0160e7f67',
    'KR1a0031': 'd495f4f3d0acd7f093e656591c104c1b990a8eb8',
}
ROOT = Path(__file__).resolve().parents[1]


def clean(text):
    return re.sub(r'[\s¶]', '', re.sub(r'<pb:[^>]+>|^#.*$', '', text, flags=re.M))


def quote_text(text):
    return re.sub(r'[。、，；：「」！？（）()/]', '', clean(text))


def verify(folder):
    def volume(book, num):
        path = folder / (book + '-' + REVISIONS[book]) / f'{book}_{num:03}.txt'
        return clean(path.read_text(encoding='utf-8'))

    records = json.loads((ROOT / 'data/hexagrams.json').read_text())
    xu, za = volume('KR1a0001', 68), volume('KR1a0001', 69)
    total = 0
    for h in records:
        n = h['num']
        src = volume('KR1a0001', n)
        for k, value in h['text'].items():
            corpus = {'xu': xu, 'za': za}.get(k, src)
            if value not in corpus:
                raise ValueError(f'{n} {k} 与底本不合')
        offset = 0
        image_offset = 0
        for i, line in enumerate(h['lines']):
            polarity = '九' if h['bits'][i] == '1' else '六'
            title = ('初' + polarity if i == 0 else '上' + polarity if i == 5
                     else polarity + '二三四五'[i-1])
            match = re.search(title + '[、：，。]*' + re.escape(line['text']), src[offset:])
            image_at = src.find(line['xiang'], image_offset)
            if not match or image_at < 0:
                raise ValueError(f'{n} {title} 与底本不合')
            offset += match.end()
            image_offset = image_at + len(line['xiang'])
        if h.get('extra'):
            for k in ('title', 'xiang'):
                if h['extra'][k] not in src:
                    raise ValueError(f'{n} 附辞 {k} 与底本不合')
        for entry in h['commentary']:
            _, owner, book, _, rev, filename = urlparse(entry['source']).path.split('/')
            number = int(filename[-7:-4])
            if owner != 'kanripo' or rev != REVISIONS[book]:
                raise ValueError(f'{n} 注疏版本不合')
            if quote_text(entry['text']) not in quote_text(volume(book, number)):
                raise ValueError(f'{n} {entry["school"]} 与底本不合')
            total += 1
    print(f'底本比对通过 · {len(records)} 卦 · 384 爻 · 用九用六 · {total} 条注疏')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('archives', type=Path, help='放置四套固定版本底本解压目录的位置')
    verify(parser.parse_args().archives)
