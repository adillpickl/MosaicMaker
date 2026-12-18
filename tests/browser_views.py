import asyncio,base64,zipfile,io,re,pathlib
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
M=str(ROOT/'node_modules')+'/'
MAP={'clipper-lib@6.4.2/clipper.js':M+'clipper-lib/clipper.js','d3-delaunay.min.js':M+'d3-delaunay/dist/d3-delaunay.min.js','earcut.min.js':M+'earcut/dist/earcut.min.js','jszip.min.js':M+'jszip/dist/jszip.min.js','three.min.js':M+'three/build/three.min.js','OrbitControls.js':M+'three/examples/js/controls/OrbitControls.js'}
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
    pg=await b.new_page(viewport={'width':1300,'height':950})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)+' '+(e.stack or '')[:600]));pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
    async def route(r):
      u=r.request.url
      for k,v in MAP.items():
        if k in u: return await r.fulfill(path=v,content_type='application/javascript')
      if 'fonts' in u: return await r.abort()
      await r.continue_()
    await pg.route('**/*',route)
    await pg.goto((ROOT/'index.html').as_uri());await pg.wait_for_timeout(1500)
    await pg.screenshot(path='/tmp/mm_s1.png')
    for g in ['rose','floral','geometric']:
      await pg.select_option('#gen',g);await pg.wait_for_timeout(900);await pg.screenshot(path=f'/tmp/mm_s_{g}.png')
    await pg.click('#t3d');await pg.wait_for_timeout(2500);await pg.screenshot(path='/tmp/mm_s3d.png')
    await pg.click('#tpl');await pg.wait_for_timeout(1500);await pg.screenshot(path='/tmp/mm_spl.png')
    # export test without downloads capability: build files directly
    n=await pg.evaluate('''()=>{return 1}''')
    print('errors',errs[:10])
    await b.close()
asyncio.run(main())
