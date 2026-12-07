"""Produce a single offline HTML file; no CDN and no server needed."""
from base64 import b64encode
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
repo = here.parent.parent
page = (here / 'index.html').read_text(encoding='utf-8')
css = (here / 'style.css').read_text(encoding='utf-8')
engine = (here / 'engine.js').read_text(encoding='utf-8')
game = (here / 'game.js').read_text(encoding='utf-8')
sprites = {'': ''}
for insect in ('fourmi', 'mouche', 'coccinelle', 'scarabee', 'araignee', 'reine_guepe'):
    name = insect + '_512'
    sprites[name] = 'data:image/webp;base64,' + b64encode((repo / (name + '.webp')).read_bytes()).decode('ascii')
page = page.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + css + '</style>')
for name in ('engine.js','game.js'):
    page = page.replace(f'<script defer src="{name}"></script>\n', '')
sprite_js = str(sprites)
game = game.replace("'../../' + files[n] + '.webp'", '(' + sprite_js + ')[files[n]]')
page = page.replace('</body>', '<script>\n' + engine + '\n' + game + '\n</script>\n</body>')
Path(sys.argv[1]).write_text(page, encoding='utf-8')
