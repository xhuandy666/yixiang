#!/usr/bin/env python3
"""易象 · 数据契约校验
用法：
    python3 -I docs/verify.py            # 校验当前发布语料
    python3 -I docs/verify.py data.json  # 校验外部数据（数组或 {hexagrams:[...]}）
"""
import json
import re
import sys
from urllib.parse import urlsplit
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

EXPECT = [
    (1, '乾', '111111'), (2, '坤', '000000'), (3, '屯', '100010'), (4, '蒙', '010001'),
    (5, '需', '111010'), (6, '讼', '010111'), (7, '师', '010000'), (8, '比', '000010'),
    (9, '小畜', '111011'), (10, '履', '110111'), (11, '泰', '111000'), (12, '否', '000111'),
    (13, '同人', '101111'), (14, '大有', '111101'), (15, '谦', '001000'), (16, '豫', '000100'),
    (17, '随', '100110'), (18, '蛊', '011001'), (19, '临', '110000'), (20, '观', '000011'),
    (21, '噬嗑', '100101'), (22, '贲', '101001'), (23, '剥', '000001'), (24, '复', '100000'),
    (25, '无妄', '100111'), (26, '大畜', '111001'), (27, '颐', '100001'), (28, '大过', '011110'),
    (29, '坎', '010010'), (30, '离', '101101'), (31, '咸', '001110'), (32, '恒', '011100'),
    (33, '遁', '001111'), (34, '大壮', '111100'), (35, '晋', '000101'), (36, '明夷', '101000'),
    (37, '家人', '101011'), (38, '睽', '110101'), (39, '蹇', '001010'), (40, '解', '010100'),
    (41, '损', '110001'), (42, '益', '100011'), (43, '夬', '111110'), (44, '姤', '011111'),
    (45, '萃', '000110'), (46, '升', '011000'), (47, '困', '010110'), (48, '井', '011010'),
    (49, '革', '101110'), (50, '鼎', '011101'), (51, '震', '100100'), (52, '艮', '001001'),
    (53, '渐', '001011'), (54, '归妹', '110100'), (55, '丰', '101100'), (56, '旅', '001101'),
    (57, '巽', '011011'), (58, '兑', '110110'), (59, '涣', '010011'), (60, '节', '110010'),
    (61, '中孚', '110011'), (62, '小过', '001100'), (63, '既济', '101010'), (64, '未济', '010101'),
]
BY_NUM = {n: (name, bits) for n, name, bits in EXPECT}


def validate(items):
    if not isinstance(items, list):
        raise ValueError('语料必须是数组')
    errors = []
    seen = set()

    def fields(obj, required, label):
        if not isinstance(obj, dict):
            errors.append(f'{label} 应为对象')
            return
        for key in required.split():
            value = obj.get(key)
            if not isinstance(value, str) or not value.strip():
                errors.append(f'{label}.{key} 缺少正文')

    for i, h in enumerate(items):
        if not isinstance(h, dict) or type(h.get('num')) is not int or h['num'] not in BY_NUM:
            errors.append(f'记录 {i + 1} 卦号无效')
            continue
        n = h['num']
        tag = f'第 {n} 卦'
        if n in seen:
            errors.append(f'{tag} 重复')
        seen.add(n)
        if (h.get('name'), h.get('bits')) != BY_NUM[n]:
            errors.append(f'{tag} 卦名或编码不符')
        fields(h, 'full theme', tag)
        fields(h.get('text'), 'gua xiang tuan xu za', tag)
        fields(h.get('read'), 'gua tuan daXiang', tag)
        for key in ['tags', 'idioms']:
            arr = h.get(key)
            if not isinstance(arr, list) or any(not isinstance(v, str) for v in arr):
                errors.append(f'{tag}.{key} 应为文本数组')
        lines = h.get('lines')
        if not isinstance(lines, list) or len(lines) != 6:
            errors.append(f'{tag} 应有六爻')
        else:
            for index, line in enumerate(lines):
                fields(line, 'text xiang plain apply', f'{tag} 第 {index + 1} 爻')
                if not isinstance(line, dict) or line.get('index') != index:
                    errors.append(f'{tag} 爻序错误')
        if n <= 2:
            fields(h.get('text'), 'wenyan', tag)
            fields(h.get('extra'), 'title xiang plain apply', f'{tag} 用九或用六')
            if isinstance(h.get('extra'), dict) and not str(h['extra'].get('title')).startswith(('用九', '用六')[n-1]):
                errors.append(f'{tag} 附辞爻题错误')
        elif h.get('extra') is not None:
            errors.append(f'{tag} 用九、用六仅限乾坤')
        entries = h.get('commentary', [])
        if not isinstance(entries, list):
            errors.append(f'{tag} 注疏应为数组')
        else:
            for entry in entries:
                fields(entry, 'school work text', f'{tag} 注疏')
                if isinstance(entry, dict) and 'lineIndex' in entry:
                    idx = entry['lineIndex']
                    if type(idx) is not int or not 0 <= idx <= 5:
                        errors.append(f'{tag} 注疏爻位应为 0 至 5')
                if isinstance(entry, dict) and 'source' in entry:
                    url = entry['source']
                    if not isinstance(url, str) or not url.startswith('https://') or not urlsplit(url).netloc or re.search(r"""[\s"'<>]""", url):
                        errors.append(f'{tag} 注疏来源链接无效')
        if '<' in json.dumps(h, ensure_ascii=False):
            errors.append(f'{tag} 语料仅接受纯文本')
    if len(seen) != 64:
        errors.append(f'缺卦 {sorted(set(BY_NUM) - seen)}')
    if errors:
        raise ValueError('\n'.join(errors))
    return len(items)


if __name__ == '__main__':
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'data/hexagrams.json'
    try:
        raw = json.loads(path.read_text(encoding='utf-8'))
        items = raw.get('hexagrams', raw.get('data')) if isinstance(raw, dict) else raw
        count = validate(items)
    except (ValueError, OSError) as error:
        sys.exit(f'校验失败\n{error}')
    print(f'通过 · {count} 卦 · {count * 6} 爻 · 用九、用六')
