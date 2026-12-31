// Offline integration against the assembled site's actual MP4, VTT, scripts and CSP.
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,join,sep,dirname,basename} from 'node:path';
import assert from 'node:assert/strict';
const {chromium,expect}=createRequire(new URL('../../../landing/package.json', import.meta.url))('@playwright/test');
const dir=resolve(process.argv[2]), site='https://premiere.example.test';
const dest=join(dirname(dir),'qa-'+basename(dir));
await mkdir(dest,{recursive:true});
const headers=(await readFile(join(dir,'_headers'),'utf8')).split(/\n(?=\/)/);
const bytes=await readFile(join(dir,'tour/film.mp4'));
const b=await chromium.launch(process.env.MW_CHROMIUM_EXECUTABLE ?
  {executablePath:process.env.MW_CHROMIUM_EXECUTABLE} : {channel:'chrome'});
try {
for(const [width,height,lang,entry,reduce] of [
  [1366,768,'th','/',false],[390,844,'en','/app/',false],
  [1920,1080,'en','/',true],[390,844,'th','/',false],
  [1366,768,'th','/app/',true],[667,375,'en','/app/',false],[320,640,'th','/',false],
]) {
  const ctx=await b.newContext({viewport:{width,height},locale:lang==='th'?'en-US':'th-TH',
    serviceWorkers:'block',reducedMotion:reduce?'reduce':'no-preference'});
  const p=await ctx.newPage();
  p.setDefaultTimeout(18000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&/Content Security Policy/i.test(m.text())) errors.push(m.text().slice(0,150));});
  await p.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.origin!==site) {
      if(u.pathname==='/api/monitor/watch') return r.fulfill({headers:{'Access-Control-Allow-Origin':site},json:{
        source:'Market Window monitor',url:u.href,fetchedAt:'2026-12-21T01:00:00Z',data:{items:[]}}});
      return r.abort();
    }
    if(u.pathname==='/tour/film.mp4') {
      const range=r.request().headers.range?.match(/^bytes=(\d+)-(\d*)$/);
      const start=Number(range?.[1]||0),end=Math.min(bytes.length-1,Number(range?.[2]||bytes.length-1));
      return r.fulfill({status:range?206:200,contentType:'video/mp4',headers:{
        'Accept-Ranges':'bytes',...(range?{'Content-Range':'bytes '+start+'-'+end+'/'+bytes.length}:{})
      },body:bytes.subarray(start,end+1)});
    }
    const path=resolve(dir,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
    assert(path.startsWith(dir+sep));
    const scope=u.pathname.startsWith('/app/')?'/app/*':'/';
    const csp=headers.find(h=>h.startsWith(scope+'\n')).match(/Content-Security-Policy: (.+)/)[1];
    try{await r.fulfill({path,headers:{'Content-Security-Policy':csp}});}catch{await r.abort();}
  });
  try {
    await p.goto(site+entry+(lang==='en'?'':'?lang=th'));
    const dialog=p.locator('dialog.mw-premiere'),v=dialog.locator('video');
    await expect(dialog).toBeVisible({timeout:15000});
    await expect(dialog).toHaveAttribute('lang',lang);
    await expect(p.locator('html')).toHaveAttribute('lang',lang);
    await expect(dialog.locator('.mw-premiere-close')).toBeFocused();
    if(reduce) {
      assert(await v.evaluate(el=>el.paused));
      await dialog.locator('.mw-premiere-play').click();
    }
    await p.waitForFunction(()=>document.querySelector('.mw-premiere video')?.currentTime>1.5);
    const info=await v.evaluate(el=>({duration:el.duration,w:el.videoWidth,muted:el.muted,tracks:[...el.textTracks].map(t=>[t.language,t.mode,t.cues?.length])}));
    console.log(width,height,lang,entry,info);
    assert.equal(info.w,1280);
    assert(Math.abs(info.duration-88)<.2 && info.muted);
    assert(info.tracks.some(([key,mode,count])=>key===lang && mode==='hidden' && count===18));
    assert.equal(info.tracks.filter(t=>t[1]!=='disabled').length,1);
    await expect(dialog.locator('.mw-premiere-caption')).not.toBeEmpty();
    assert(await dialog.evaluate(el=>{
      const bounds=el.getBoundingClientRect(), film=el.querySelector('video').getBoundingClientRect();
      return ['left','right','top','bottom'].every(edge=>Math.abs(bounds[edge]-film[edge])<1);
    }), 'The picture must reach all four dialog edges');
    if(width<=540) {
      assert(await dialog.evaluate(el=>[...el.querySelectorAll('.mw-steps,.mw-premiere-close,.mw-premiere-skip')].every(ctrl=>{
        const rect=ctrl.getBoundingClientRect();
        return rect.top>=0 && rect.bottom<=el.querySelector('video').getBoundingClientRect().top;
      })), 'Mobile actions must clear the film');
    }
    if(width===1920 || width===390) {
      await v.hover();
      await expect(dialog).toHaveAttribute('data-idle','',{timeout:6000});
      await expect(dialog.locator('.mw-transport')).toHaveCSS('opacity','0');
      await p.screenshot({path:join(dest,'idle-'+lang+'-'+width+'.png')});
      await p.mouse.move(width / 2 + 12, height / 2);
      await expect(dialog.locator('.mw-transport')).toHaveCSS('opacity','1');
    }
    assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().bottom<=innerHeight+1));
    await p.screenshot({path:join(dest,'premiere-'+(entry==='/'?'home-':'app-')+lang+'-'+width+'.png')});
    if(width >= 1366) {
      const range=dialog.locator('input[type=range]');
      const bounds=await range.boundingBox();
      await range.hover({position:{x:bounds.width*0.58,y:20}});
      await expect(dialog.locator('.mw-preview')).toHaveAttribute('data-shot','5');
      await p.screenshot({path:join(dest,'seek-'+lang+'-'+width+'.png')});
      await p.mouse.move(2,2);
    }
    await dialog.locator('.mw-premiere-sound').click();
    assert(await v.evaluate(el=>!el.muted && el.currentTime<1.5 && !el.paused));
    await dialog.locator('.mw-premiere-play').click();
    assert(await v.evaluate(el=>el.paused));
    if(width===1920 || width===390) {
      await dialog.locator('.mw-forward').click();
      await expect(dialog.locator('.mw-position')).toHaveText('02 / 09');
      assert(await v.evaluate(el=>el.currentTime>=9 && el.currentTime<18 && el.paused));
      await dialog.locator('.mw-back').click();
      await expect(dialog.locator('.mw-position')).toHaveText('01 / 09');
    }
    if(width===1920) {
      await dialog.locator('.mw-expand').click();
      await p.waitForFunction(()=>document.fullscreenElement?.tagName==='VIDEO');
      await p.evaluate(()=>document.exitFullscreen());
      await expect(dialog).toBeVisible();
    }
    await dialog.locator('input[type=range]').press('End');
    await p.waitForFunction(()=>document.querySelector('.mw-premiere video')?.currentTime>87);
    await dialog.locator('.mw-cc').click();
    assert(await v.evaluate(el=>[...el.textTracks].every(t=>t.mode==='disabled')));
    await dialog.locator('.mw-cc').click();
    assert.equal(await v.evaluate(el=>[...el.textTracks].filter(t=>t.mode!=='disabled').length),1);
    await p.keyboard.press('Escape');
    await expect(v).toHaveCount(0);
    const replay=p.locator('[data-mw-tour-open]').first();
    await replay.click();
    await expect(dialog).toBeVisible();
    await dialog.locator('.mw-premiere-skip').click();
    if(entry==='/') await p.waitForURL(site+'/app/');
    await p.locator('#home-q').waitFor();
    await expect(dialog).toBeHidden();
    await expect(p.locator('html')).toHaveAttribute('lang',lang);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(width===1920 || width===320) {
      const next = lang==='en'?'th':'en';
      await p.goto(site+'/app/?lang='+next);
      await p.locator('#home-q').waitFor();
      await expect(p.locator('html')).toHaveAttribute('lang',next);
      await p.goto(site+'/');
      await p.locator('.lang-toggle button').first().waitFor();
      await expect(p.locator('html')).toHaveAttribute('lang',next);
      await expect(dialog).toBeHidden();
      await p.goto(site+'/manual/');
      await p.locator('#manual-root.manual-ready').waitFor();
      await expect(p.locator('html')).toHaveAttribute('lang',next);
      await p.goto(site+'/app/?lang=unknown');
      await p.locator('#home-q').waitFor();
      await expect(p.locator('html')).toHaveAttribute('lang',next);
      await p.goto(site+'/app/');
      await p.locator('#home-q').waitFor();
      await expect(p.locator('html')).toHaveAttribute('lang',next);
      await expect(dialog).toBeHidden();
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',entry,width,lang,reduce);
  } catch(e) {
    console.log('FAIL',width,lang,errors,await p.locator('video').evaluateAll(v=>v.map(x=>[x.currentTime,x.error?.message,x.readyState])));
    await p.screenshot({path:join(dest,'failure-'+width+'.png')});
    throw e;
  } finally {await ctx.close();}
}
} finally {await b.close();}
