import asyncio, sys, pathlib
from playwright.async_api import async_playwright

FONTS = (pathlib.Path(__file__).resolve().parents[2] / 'node_modules' / '@fontsource').as_uri()

async def main(src, out, w, h, sel):
    html = pathlib.Path(src).read_text(encoding='utf-8').replace('FONTS', FONTS)
    tmp = pathlib.Path(src).with_suffix('.render.html')
    tmp.write_text(html, encoding='utf-8')
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await (await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1)).new_page()
        await pg.goto(tmp.as_uri())
        await pg.evaluate('document.fonts.ready')
        await pg.wait_for_timeout(300)
        await pg.locator(sel).screenshot(path=out)
        await b.close()

asyncio.run(main(sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]))
