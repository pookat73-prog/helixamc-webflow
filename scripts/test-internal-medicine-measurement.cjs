const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require(process.env.HELIX_PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
const out = process.env.HELIX_IM_REPORT_DIR || '/tmp/helix-im-measurement';
fs.mkdirSync(out, {recursive:true});
// Public rendered HTML, with the two candidate scripts substituted in-memory.
// No production analytics, log writes, advertising pixels, booking or calls.
const contentHosts = new Set(['www.helix-amc.com','helix-amc.com',
 'helixanimalmedicalcenter.webflow.io','cdn.jsdelivr.net','cdn.prod.website-files.com',
 'ajax.googleapis.com','d3e54v103j8qbb.cloudfront.net','cdnjs.cloudflare.com',
 'use.typekit.net','p.typekit.net','fonts.gstatic.com','fonts.googleapis.com','s3.amazonaws.com']);
const scenarios = [];
(async()=>{
 const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  headless:true,args:['--no-sandbox','--disable-dev-shm-usage'],
  proxy:process.env.HTTPS_PROXY ? {server:process.env.HTTPS_PROXY} : undefined});
 try {
  async function fixture(width, {staging=false,excluded=false}={}) {
   const context=await browser.newContext({viewport:{width,height:900},ignoreHTTPSErrors:true});
   await context.addInitScript(({excluded})=>{
    sessionStorage.setItem('helix_sheetlog_internal','0');
    if(excluded)localStorage.setItem('helix_noga','1');
    document.addEventListener('click',event=>{if(event.target.closest('a[href]'))event.preventDefault();},true);
   },{excluded});
   const wire=[],blocked=[],assets=[],errors=[];
   await context.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.hostname==='script.google.com'&&request.method()==='POST'){
     wire.push(JSON.parse(request.postData()||'{}'));
     return route.fulfill({status:204,body:''});
    }
    if(request.method()!=='GET'||!contentHosts.has(url.hostname)){
     blocked.push({host:url.hostname,method:request.method()});return route.abort();
    }
    for(const file of ['internal-medicine/bootstrap.js','global/section-reach.js']) {
     if(url.pathname.endsWith('/'+file)){
      assets.push(file);
      const candidate=file==='internal-medicine/bootstrap.js'&&process.env.HELIX_IM_BOOTSTRAP || path.join(root,file);
      return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(candidate,'utf8')});
     }
    }
    if(request.isNavigationRequest()&&process.env.HELIX_IM_HTML)
     return route.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(process.env.HELIX_IM_HTML,'utf8')});
    return route.continue();
   });
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
   const host=staging?'helixanimalmedicalcenter.webflow.io':'www.helix-amc.com';
   await page.goto('https://'+host+'/internal-medicine',{waitUntil:'domcontentloaded',timeout:60000});
   await page.waitForFunction(()=>document.querySelectorAll('.hx-im-care-card').length===6);
   if(!staging&&!excluded)await page.waitForFunction(()=>window.__helixSectionReachInit===true);
   await page.waitForLoadState('load');
   await page.evaluate(()=>document.fonts.ready);
   await page.waitForTimeout(800);
   await page.clock.install();
   const events=()=>page.evaluate(()=>[...(window.dataLayer||[])].filter(e=>e[0]==='event').map(e=>({event:e[1],params:e[2]})));
   const scroll=async id=>{await page.locator('#hx-im-'+id).evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));await page.clock.runFor(80);await page.waitForTimeout(50);};
   const flush=async()=>{await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));await page.clock.runFor(20);await page.waitForTimeout(30);};
   return {page,context,wire,blocked,assets,errors,events,scroll,flush};
  }
  for(const width of [1440,390]){
   const f=await fixture(width);await f.scroll('areas');
   let events=await f.events();assert.equal(events.filter(e=>e.event==='internal_medicine_sec_areas').length,1);
   assert.equal(events.filter(e=>e.event==='internal_medicine_area_detail_open').length,0,'default cards are not manual opens');
   await f.page.clock.runFor(250);await f.flush();
   events=await f.events();assert.equal(events.filter(e=>e.event==='internal_medicine_dwell_areas').length,0,'pass-through below one second');
   assert.ok(f.wire.some(e=>e.event_name==='internal_medicine_sec_areas'),'reach reaches the log transport');
   scenarios.push({width,case:'reach-only',events:events.filter(e=>e.event.startsWith('internal_medicine_')),wire:f.wire});
   assert.deepEqual(f.errors,[]);await f.context.close();

   const g=await fixture(width);await g.scroll('areas');await g.page.clock.runFor(2100);
   const pcClickChecks=[];
   if(width===390){
    const button=g.page.locator('.hx-im-care-short').first();
    await button.click();await g.page.clock.runFor(80);await g.page.clock.runFor(8000);
    await g.page.screenshot({path:path.join(out,'mobile-detail.png')});
    await g.page.locator('.hx-im-care-close').click();await g.page.clock.runFor(80);
    await button.focus();await g.page.keyboard.press('Enter');await g.page.clock.runFor(80);
    await g.page.keyboard.press('Escape');await g.page.clock.runFor(80);
    for(let i=1;i<6;i++){
     await g.page.locator('.hx-im-care-short').nth(i).click();await g.page.clock.runFor(30);
     await g.page.keyboard.press('Escape');await g.page.clock.runFor(30);
    }
    const countBefore=(await g.events()).filter(e=>e.event==='internal_medicine_area_detail_open').length;
    await button.evaluate(el=>el.click());await g.page.clock.runFor(30);await g.page.keyboard.press('Escape');await g.page.clock.runFor(30);
    assert.equal((await g.events()).filter(e=>e.event==='internal_medicine_area_detail_open').length,countBefore,'untrusted programmatic opening is not a user action');
    await g.page.setViewportSize({width:1440,height:900});await g.page.clock.runFor(80);
    await g.page.setViewportSize({width:390,height:900});await g.page.clock.runFor(80);
   }else{
    assert.equal(await g.page.locator('.hx-im-care-short').first().isVisible(),false);
    assert.equal(await g.page.locator('.hx-im-care-full').first().isVisible(),true);
    const beforeUrl=g.page.url();
    for(let i=0;i<6;i++){
     await g.page.locator('.hx-im-care-title').nth(i).click();await g.page.clock.runFor(20);
     assert.equal(await g.page.locator('#hx-im-care-dialog').evaluate(el=>el.open),false);
     assert.equal(g.page.url(),beforeUrl);
     assert.equal((await g.events()).filter(e=>e.event==='internal_medicine_area_detail_open').length,0);
     pcClickChecks.push({card:i+1,action:'visible card body click',detailOpened:false});
    }
    const procedures=g.page.locator('.hx-im-care-grid .hx-im-care-procedure');
    assert.equal(await procedures.count(),5);
    for(let i=0;i<await procedures.count();i++){
     assert.equal(await procedures.nth(i).getAttribute('href'),'#');
     assert.equal(await procedures.nth(i).getAttribute('aria-disabled'),'true');
     await procedures.nth(i).click({force:true});await g.page.clock.runFor(20);
    }
    assert.equal(g.page.url(),beforeUrl);
    assert.equal((await g.events()).filter(e=>e.event==='internal_medicine_area_detail_open').length,0);
    pcClickChecks.push({action:'5 pending procedure links',detailOpened:false});
    await g.page.locator('.hx-im-care-center > a').click();await g.page.clock.runFor(20);
    assert.ok((await g.events()).some(e=>e.event==='internal_medicine_branch_click_desktop'&&e.params.cta_src==='internal_medicine_areas'));
    assert.equal((await g.events()).filter(e=>e.event==='internal_medicine_area_detail_open').length,0);
    pcClickChecks.push({action:'existing center link',branchClick:true,detailOpened:false});
    await g.page.locator('.hx-im-care-short').first().evaluate(el=>el.click());
    assert.equal(await g.page.locator('#hx-im-care-dialog').evaluate(el=>el.open),false);
    await g.page.screenshot({path:path.join(out,'desktop-inline.png')});
   }
   for(const key of ['hero','intro','insight','partnership','process','areas','outro'])await g.scroll(key);
   await g.scroll('areas');await g.page.clock.runFor(2100);await g.flush();
   events=await g.events();const reach=events.filter(e=>e.event==='internal_medicine_sec_areas'),dwell=events.filter(e=>e.event==='internal_medicine_dwell_areas'),opens=events.filter(e=>e.event==='internal_medicine_area_detail_open');
   for(const key of ['hero','intro','insight','partnership','process','areas','outro'])assert.equal(events.filter(e=>e.event==='internal_medicine_sec_'+key).length,1,'each real section has one reach: '+key);
   assert.equal(reach.length,1,'resize and return scrolling cannot duplicate reach');
   assert.ok(dwell.length>0);assert.ok(dwell.reduce((n,e)=>n+e.params.dwell_sec,0)<10,'modal reading is excluded from section dwell');
   assert.equal(opens.length,width===390?7:0);
   const expected=['respiratory-cardiology','kidney-urinary','digestive-hepatobiliary','neurology-immunology','endocrinology','oncology'].map(key=>'hx-im-area-'+key);
   assert.deepEqual(await g.page.locator('.hx-im-care-card').evaluateAll(nodes=>nodes.map(e=>e.id)),expected);
   if(width===390)assert.deepEqual([...new Set(opens.map(e=>e.params.content_id))],expected);
   for(const e of [...reach,...dwell,...opens]){
    assert.equal(e.params.device,width===390?'mobile':'desktop');assert.equal(e.params.content_view_id,reach[0].params.content_view_id);
    assert.ok(Object.keys(e.params).filter(key=>!['transport_type','event_callback','event_timeout','debug_mode','send_to'].includes(key)).length<=25);
    const raw=g.wire.find(r=>r.params?.event_id===e.params.event_id);assert.ok(raw,'same event ID on GA queue and raw transport');
    assert.equal(raw.params.content_id,e.params.content_id);assert.equal(raw.params.content_view_id,e.params.content_view_id);
    const anchor=g.wire.find(r=>r.event_name==='internal_medicine_page_view');
    assert.ok(anchor);assert.equal(raw.params.sid,anchor.params.sid);assert.equal(raw.params.step,anchor.params.step);
   }
   assert.equal(events.filter(e=>e.event==='internal_medicine_page_view').length,1,'existing page view retained');
   await g.page.locator('.hx-sg-cta-row a').first().evaluate(el=>el.click());await g.page.clock.runFor(20);
   assert.ok((await g.events()).some(e=>e.event==='internal_medicine_branch_click_'+(width===390?'mobile':'desktop')),'existing branch CTA retained');
   assert.deepEqual(g.errors,[]);
   scenarios.push({width,case:'stay-and-open',events:events.filter(e=>e.event.startsWith('internal_medicine_')),wire:g.wire,detailAction:width===390?'mobile user dialog':'desktop inline; outside mobile detail metric',pcClickChecks});
   await g.context.close();
  }
  for(const options of [{staging:true},{excluded:true}]){
   const f=await fixture(390,options);await f.scroll('areas');await f.page.locator('.hx-im-care-short').first().click();await f.page.clock.runFor(1200);await f.flush();
   assert.equal(f.wire.length,0);assert.equal((await f.events()).length,0);assert.equal(f.assets.filter(p=>p==='global/section-reach.js').length,0);
   scenarios.push({case:'exclusion',...options,events:[],wire:[]});await f.context.close();
  }
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({productionWrites:0,productionAnalytics:0,scenarios},null,2));
  console.log('PASS PC/mobile reach-only, dwell, manual detail, all 6 IDs, keyboard, repeat, resize, modal exclusion, raw transport, GA limit, existing page/CTA, staging/operator exclusions.');
  console.log('Evidence:',out);
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
