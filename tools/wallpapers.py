"""Prepare the offline photography pack on macOS (sips) or with Pillow."""
import hashlib
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'ui/wallpapers'
SOURCES = {
    'moraine': 'The_Moraine_Lake_landscape_(Unsplash).jpg',
    'iceland': 'Waterfall_in_Iceland_(Unsplash).jpg',
    'newyork': 'The_New_York_City_Skyline_at_night.jpg',
    'tokyo': 'Tokyo_station_night.jpg',
    'carina': 'weic2205a',
    'quintet': 'weic2208a',
}
UHD = (3840, 2160)


def url(name):
    if name.startswith('weic'):
        return 'https://cdn.esawebb.org/archives/images/large/' + name + '.jpg'
    # Wikimedia's upload directory is sharded by the normalized filename.
    key = hashlib.md5(name.encode()).hexdigest()
    return f'https://upload.wikimedia.org/wikipedia/commons/{key[0]}/{key[:2]}/{quote(name)}'


def size(path):
    if sys.platform == 'darwin':
        data = subprocess.check_output(['sips', '-g', 'pixelWidth', '-g', 'pixelHeight', path], text=True)
        return tuple(map(int, re.findall(r'pixel(?:Width|Height): (\d+)', data)))
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = 160_000_000
    with Image.open(path) as image:
        return image.size


def crop(src, out):
    w, h = size(src)
    if w < 3840 or h < 2160:
        raise ValueError(f'{src}: {w} × {h} is too small for 4K')
    if sys.platform == 'darwin':
        unit = min(w // 16, h // 9)
        subprocess.run(['sips', '-c', str(unit*9), str(unit*16), src, '--out', out],
                       check=True, stdout=subprocess.DEVNULL)
        subprocess.run(['sips', '-z', '2160', '3840',
                        '-s', 'format', 'jpeg', '-s', 'formatOptions', '92', out],
                       check=True, stdout=subprocess.DEVNULL)
    else:
        from PIL import Image, ImageOps
        with Image.open(src) as image:
            ImageOps.fit(image.convert('RGB'), UHD, method=Image.Resampling.LANCZOS).save(
                out, quality=92, optimize=True)
    if size(out) != UHD:
        raise ValueError(f'Incorrect output dimensions for {out}')


def prepare():
    DEST.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=DEST) as tmp:
        for key, name in SOURCES.items():
            target = DEST / (key + '.jpg')
            if target.exists() and size(target) == UHD:
                continue
            print('Fetching', key, flush=True)
            original = Path(tmp) / 'source.jpg'
            subprocess.run(['curl', '-fsSL', '--retry', '2', '--max-time', '180',
                            '-A', 'HomebarWallpaperPack/1.0 (https://github.com/rennnss/webos-homebar)',
                            '-o', original, url(name)], check=True)
            result = Path(tmp) / target.name
            crop(original, result)
            result.replace(target)


if __name__ == '__main__':
    prepare()
