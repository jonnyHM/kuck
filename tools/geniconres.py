# Renders the alternative launcher icons (night, retro, line) into Android resources: adaptive foreground PNGs and
# legacy round-square PNGs, at every density.
import asyncio, base64, os
from playwright.async_api import async_playwright
RES = 'android/app/src/main/res'
FG = {'mdpi': 108, 'hdpi': 162, 'xhdpi': 216, 'xxhdpi': 324, 'xxxhdpi': 432}
LG = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); pg = await b.new_page()
        await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith('http://localhost') else r.abort())
        await pg.goto('http://localhost:8123/index.html'); await pg.wait_for_selector('.cta')
        icons = await pg.evaluate("()=>__kuck.icons()")
        print(sorted(icons))
        for k in ['night', 'retro', 'line', 'winter', 'summer']:
            c = icons[k]
            for d, px in FG.items():      # foreground: the art at the scale of the standard icon (0.875 around the centre), no background
                svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108" width="{px}" height="{px}"><g transform="translate(54 54) scale(.875) translate(-54 -54)">{c["svg"]}</g></svg>'
                png = await pg.evaluate("""async ([s, px]) => { const im = new Image(); im.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(s))); await im.decode(); const cv = document.createElement('canvas'); cv.width = cv.height = px; cv.getContext('2d').drawImage(im, 0, 0, px, px); return cv.toDataURL('image/png'); }""", [svg, px])
                open(f'{RES}/mipmap-{d}/ic_launcher_{k}_foreground.png', 'wb').write(base64.b64decode(png.split(',')[1]))
            for d, px in LG.items():      # older Android (before 8): a finished round-square picture
                svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108" width="{px}" height="{px}"><defs><clipPath id="c"><rect x="4" y="4" width="100" height="100" rx="24"/></clipPath></defs><g clip-path="url(#c)"><rect width="108" height="108" fill="{c["bg"]}"/><g transform="translate(54 54) scale(.875) translate(-54 -54)">{c["svg"]}</g></g></svg>'
                png = await pg.evaluate("""async ([s, px]) => { const im = new Image(); im.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(s))); await im.decode(); const cv = document.createElement('canvas'); cv.width = cv.height = px; cv.getContext('2d').drawImage(im, 0, 0, px, px); return cv.toDataURL('image/png'); }""", [svg, px])
                open(f'{RES}/mipmap-{d}/ic_launcher_{k}.png', 'wb').write(base64.b64decode(png.split(',')[1]))
            open(f'{RES}/mipmap-anydpi-v26/ic_launcher_{k}.xml', 'w').write(f'<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_bg_{k}"/>\n    <foreground android:drawable="@mipmap/ic_launcher_{k}_foreground"/>\n</adaptive-icon>\n')
        cols = ''.join(f'    <color name="ic_bg_{k}">{icons[k]["bg"]}</color>\n' for k in ['night', 'retro', 'line', 'winter', 'summer'])
        open(f'{RES}/values/ic_launcher_alt.xml', 'w').write(f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n{cols}</resources>\n')
        await b.close()
asyncio.run(main())
