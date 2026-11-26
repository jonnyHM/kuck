# One-off: turns every colour in www/css/app.css into a variable with a light and a dark value.
# Greys are mirrored in lightness (white -> near black, #111 -> near white), so every contrast relation stays;
# the few real colours get hand-picked dark values. Run once; afterwards colours are edited in the two blocks on top.
import os, re, sys
p = os.path.join(os.path.dirname(__file__), '..', 'www/css/app.css'); s = open(p).read()
if '--c-FFFFFF' in s: sys.exit('already done')
norm = lambda h: (''.join(c * 2 for c in h) if len(h) == 3 else h).upper()
SPECIAL = {'2F5BEA': '7C9CFF', '2463EB': '7C9CFF', 'EAF0FF': '18233F', '8FB0FF': '2F5BEA', '9CC0FF': '2F5BEA', 'D93036': 'FF6B6B', 'E5484D': 'FF6B6B', 'B3261E': 'FF8A80', 'FDECEC': '3B1616'}
def dark(h):
    if h in SPECIAL: return SPECIAL[h]
    r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4)); L = (r + g + b) / 3
    v = round(10 + (255 - L) * 0.94); return '%02X%02X%02X' % (v, v, v)
seen = {}
def rep(m):
    h = norm(m.group(1)); seen[h] = dark(h); return f'var(--c-{h})'
s = re.sub(r'#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})\b', rep, s)
s = s.replace('rgba(247,247,245,0)', 'var(--bg0)')
light = ':root{' + ';'.join(f'--c-{h}:#{h}' for h in sorted(seen)) + ';--bg0:rgba(247,247,245,0)}'
dk = ':root.dk{' + ';'.join(f'--c-{h}:#{d}' for h, d in sorted(seen.items())) + ';--bg0:rgba(18,18,18,0);color-scheme:dark}'
head = '/* Colours: every colour is a variable. Light values first, dark values second (html.dk, set by the theme setting). */\n' + light + '\n' + dk + '\n'
open(p, 'w').write(head + s); print(len(seen), 'colours'); print({h: d for h, d in seen.items() if h in ('FFFFFF', 'F7F7F5', '111111', '5E5E5E', 'E2E2DE', 'ECECE8')})
