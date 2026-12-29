import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';
const engine=process.argv[2];
assert.ok(['chromium','webkit'].includes(engine));
const host='helixanimalmedicalcenter.webflow.io';
const slugs=['internal-medicine','surgery','diagnostic-imaging','ophthalmology','dentistry'];
const targeted=new Set(['ophthalmology','dentistry']);
const dir=new URL('.',import.meta.url);
const sha='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const cdn='https://cdn.jsdelivr.net/gh/pookat73-prog/helixamc-webflow@'+sha+'/services/department-preview/';
const out='department-smoke-'+engine;
await mkdir(out,{recursive:true});
const browser=await ({chromium,webkit}[engine]).launch({headless:true});
const results=[];
async function metrics(page) {
  return page.evaluate(()=>{
    const box=(el)=>{if(!el)return null;const r=el.getBoundingClientRect(),s=getComputedStyle(el);return {width:Math.round(r.width),height:Math.round(r.height),left:Math.round(r.left),padding:[s.paddingTop,s.paddingRight,s.paddingBottom,s.paddingLeft],font:s.fontFamily,size:s.fontSize,color:s.color,bg:s.backgroundColor,cls:el.className}};
    const main=document.querySelector('main'),hero=main?.querySelector('section')||document.querySelector('section'),footer=document.querySelector('.footer'),header=[...document.querySelectorAll('header')].find(el=>el.getBoundingClientRect().width>0);
    return {viewport:[innerWidth,innerHeight],width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,reviewed:main?.getAttribute('data-hx-reviewed-copy'),h1:document.querySelector('h1')?.textContent.trim(),hero:box(hero),shell:box(document.querySelector('.hx-sg-shell')),card:box(document.querySelector('.hx-sg-aftercare-card')),step:box(document.querySelector('.sj_di_step-card')),header:box(header),footer:box(footer),headerText:header?.textContent.trim(),footerText:footer?.textContent.trim(),anchors:[...(main?.querySelectorAll('nav a[href^="#"]')||[])].map(a=>({label:a.textContent.trim(),target:!!document.getElementById(a.hash.slice(1))})),hiddenHeadings:[...(main?.querySelectorAll('h1,h2,h3')||[])].filter(el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return !r.width||!r.height||s.visibility==='hidden'||Number(s.opacity)===0}).map(el=>el.textContent.trim())};
  });
}
let failures=[];
try{
  for(const [width,height] of [[1440,900],[390,844]]) {
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1});
    // Prevent measurement calls. Serve candidates from the exact checkout, not an external mutable branch.
    await context.route('**/*',async route=>{
      const u=new URL(route.request().url());
      if(u.href.startsWith(cdn)){
        const name=u.href.slice(cdn.length);
        if(!['bootstrap.js','ophthalmology.html','dentistry.html'].includes(name))return route.abort();
        return route.fulfill({status:200,contentType:name.endsWith('.js')?'application/javascript; charset=utf-8':'text/html; charset=utf-8',body:await readFile(new URL(name,dir),'utf8'),headers:{'access-control-allow-origin':'*'}});
      }
      if(/google-analytics|googletagmanager|doubleclick|facebook\.com|connect\.facebook|tiktok|firebaseio\.com|script\.google\.com|script\.googleusercontent\.com/.test(u.hostname))return route.abort();
      return route.continue();
    });
    for(const slug of slugs){
      let page=await context.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      try{
        const response=await page.goto('https://'+host+'/'+slug+'?helix-noga=1',{waitUntil:'domcontentloaded',timeout:60000});
        assert.ok(response&&response.ok(),slug+' response '+response?.status());
        await page.locator('h1').first().waitFor({state:'visible',timeout:15000});
        await page.evaluate(()=>document.fonts.ready);
        let before=await metrics(page);
        await page.screenshot({path:out+'/'+width+'-'+slug+'-before.jpg',type:'jpeg',quality:75,fullPage:true,timeout:60000});
        if(!targeted.has(slug)){results.push({slug,width,before,errors});continue;}
        await page.addScriptTag({url:cdn+'bootstrap.js'});
        await page.locator('main[data-hx-reviewed-copy="2026-12-18"]').waitFor({state:'attached',timeout:15000});
        let after=await metrics(page);
        await page.screenshot({path:out+'/'+width+'-'+slug+'-candidate.jpg',type:'jpeg',quality:75,fullPage:true,timeout:60000});
        results.push({slug,width,before,after,errors});
        assert.equal(after.viewport[0],width);
        assert.ok(after.scrollWidth<=after.width,slug+' overflow');
        assert.ok(after.anchors.length===(slug==='ophthalmology'?5:4)&&after.anchors.every(a=>a.target),slug+' anchors');
        assert.equal(after.hiddenHeadings.length,0,slug+' hidden headings');
        assert.equal(after.headerText,before.headerText);
        assert.equal(after.footerText,before.footerText);
        assert.deepEqual(after.header.padding,before.header.padding);
        assert.deepEqual(after.footer.padding,before.footer.padding);
        // Exact existing hero style at responsive breakpoints.
        const ref=results.find(r=>r.slug==='surgery'&&r.width===width)?.before;
        if(ref)assert.deepEqual(after.hero.padding,ref.hero.padding);
      }catch(e){failures.push({slug,width,error:String(e),errors});}
      finally{await page.close();}
    }
    await context.close();
  }
}finally{
  await browser.close();
  await writeFile(out+'/summary.json',JSON.stringify({engine,mode:'browser-only temporary preview; no Webflow write or publish',results,failures},null,2));
}
if(failures.length){console.error(JSON.stringify(failures,null,2));process.exitCode=1;}else console.log(engine+': smoke passed');
