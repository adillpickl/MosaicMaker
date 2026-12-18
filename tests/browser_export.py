import asyncio,base64,zipfile,io,re
from playwright.async_api import async_playwright
exec(open(pathlib.Path(__file__).with_name('browser_views.py')).read().split('async def main')[0]) if False else None
import pathlib
ROOT=pathlib.Path(__file__).resolve().parents[1]
M=str(ROOT/'node_modules')+'/'
MAP={'clipper-lib@6.4.2/clipper.js':M+'clipper-lib/clipper.js','d3-delaunay.min.js':M+'d3-delaunay/dist/d3-delaunay.min.js','earcut.min.js':M+'earcut/dist/earcut.min.js','jszip.min.js':M+'jszip/dist/jszip.min.js','three.min.js':M+'three/build/three.min.js','OrbitControls.js':M+'three/examples/js/controls/OrbitControls.js'}
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg=await b.new_page(viewport={'width':1300,'height':950})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.add_init_script("window.claude={use:async(n)=>n==='downloads'?{save:async({filename,data})=>{const buf=new Uint8Array(await data.arrayBuffer());let s='';for(let i=0;i<buf.length;i+=32768)s+=String.fromCharCode.apply(null,buf.subarray(i,i+32768));window.__saved={filename,b64:btoa(s)};return{status:'saved'}}}:null}")
    async def route(r):
      u=r.request.url
      for k,v in MAP.items():
        if k in u: return await r.fulfill(path=v,content_type='application/javascript')
      if 'fonts' in u: return await r.abort()
      await r.continue_()
    await pg.route('**/*',route)
    await pg.goto((ROOT/'index.html').as_uri());await pg.wait_for_timeout(1500)
    await pg.select_option('#gen','rose');await pg.wait_for_timeout(500)
    await pg.click('#cv',position={'x':330,'y':400});await pg.wait_for_timeout(300)
    await pg.click('#exp3mf');await pg.wait_for_function('window.__saved',timeout=60000)
    s=await pg.evaluate('window.__saved');print(s['filename'],len(s['b64']));print('msg',await pg.inner_text('#msg'))
    z=zipfile.ZipFile(io.BytesIO(base64.b64decode(s['b64'])));print(z.namelist())
    cfg=z.read('Metadata/model_settings.config').decode();print('plates',re.findall(r'plater_name" value="([^"]+)',cfg));print('objects',cfg.count('<object id'))
    open('/tmp/mm_test_rose.3mf','wb').write(base64.b64decode(s['b64']))
    await pg.evaluate("window.__saved=null");await pg.click('#expKey');await pg.wait_for_function('window.__saved',timeout=30000)
    s=await pg.evaluate('window.__saved');open('/tmp/mm_key_test.png','wb').write(base64.b64decode(s['b64']));print(s['filename'])
    print('errors',errs);await b.close()
asyncio.run(main())
