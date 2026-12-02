"""Build an atomic, reproducible archive containing only static runtime resources."""
import argparse
import os
import re
import tempfile
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]


def build(root, target, revision=None):
    worker = (root / 'sw.js').read_text()
    items = re.search(r'const files = \[(.*?)\];', worker, re.S)
    files = re.findall(r"'([^']+)'", items[1])
    if not {'index.html', 'manifest.webmanifest', 'data/hexagrams.json'}.issubset(files):
        raise ValueError('缓存清单缺少入口、安装清单或语料')
    if revision:
        if not re.fullmatch(r'[a-zA-Z0-9.-]+', revision):
            raise ValueError('修订号只能包含字母、数字、点和短横线')
        worker, count = re.subn(r"(const version = prefix \+ ')[^']+(')", r'\g<1>' + revision + r'\2', worker)
        if count != 1:
            raise ValueError('找不到缓存修订号')
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as tmp:
        name = tmp.name
    try:
        with ZipFile(name, 'w') as archive:
            for path in sorted(set(files + ['sw.js'])):
                content = worker.encode() if path == 'sw.js' else (root / path).read_bytes()
                info = ZipInfo(path)
                info.external_attr = 0o100644 << 16
                archive.writestr(info, content, compress_type=ZIP_DEFLATED)
        os.replace(name, target)
        os.chmod(target, 0o644)
    finally:
        Path(name).unlink(missing_ok=True)
    print(f'{target.name} · {len(files)+1} 个静态文件')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=ROOT)
    parser.add_argument('--output', type=Path, default=ROOT/'release'/'yixiang-site.zip')
    parser.add_argument('--revision', help='回退时为旧内容分配新的缓存修订号')
    args = parser.parse_args()
    build(args.source, args.output, args.revision)
