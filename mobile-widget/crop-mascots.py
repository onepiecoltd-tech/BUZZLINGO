from pathlib import Path
from PIL import Image
import sys
src, dst = map(Path, sys.argv[1:])
for name in ('bap', 'blu'):
    with Image.open(src / 'assets' / 'rescue' / f'{name}-sprite.webp') as sheet:
        assert sheet.width == 3 * sheet.height
        frame = sheet.convert('RGBA').crop((0, 0, sheet.height, sheet.height))
        frame = frame.crop(frame.getbbox())
        frame.thumbnail((360, 360), Image.Resampling.LANCZOS)
        frame.save(dst / f'{name}.png')
