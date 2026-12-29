/* Test actual desktop HTML, CSS and renderer entry using synthetic local IPC only.
   No Electron, native detector, real game/account data, provider or browser profile. */
const { chromium }=require(process.env.PULSE_PLAYWRIGHT_PATH||'playwright-core');
const http=require('node:http'); const fs=require('node:fs'); const path=require('node:path'); const assert=require('node:assert/strict');
const files=new Set(['index.html','index.css','renderer.js','pulse-ui.mjs','ui-consumer.mjs','brand-consumer.mjs','fonts/Jersey15-Regular.ttf']);
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.ttf':'font/ttf'};
const server=http.createServer((req,res)=>{const n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
  if(!files.has(n)){res.writeHead(404);return res.end()}
  res.writeHead(200,{'Content-Type':mime[path.extname(n)],'Cache-Control':'no-store'});
  res.end(fs.readFileSync(path.join(__dirname,n)));
});
(async()=>{
 await new Promise((ok,fail)=>server.listen(0,'127.0.0.1',ok).once('error',fail));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,...(process.env.PULSE_CHROME_PATH?{executablePath:process.env.PULSE_CHROME_PATH}:{}),args:['--disable-background-networking','--disable-component-update','--no-first-run']});
 try {
  const enums=await import('./ui-consumer.mjs');
  for(const [width,height] of [[700,500],[520,700],[320,700]]){
   const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
   await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
   const page=await ctx.newPage(); const errors=[]; page.on('pageerror',e=>errors.push(String(e)));
   await page.addInitScript(()=>{const handlers={};window.__pulseFixture={handlers,sends:[]};window.require=name=>{if(name!=='electron')throw Error('Unexpected module');return{ipcRenderer:{on:(name,fn)=>{handlers[name]=fn},send:(name)=>window.__pulseFixture.sends.push(name)}}};});
   await page.goto(origin+'/index.html');
   assert(await page.locator('#discord-login').isDisabled());
   assert.equal(await page.locator('#agent-status').textContent(),'Waiting for detector');
   await page.evaluate(()=>window.__pulseFixture.handlers['game-update']({},{
    game:'Synthetic fixture game',codes:[{code:'<img src=x onerror=alert(1)>',reward:'Synthetic reward',status:'Reported',source:'Synthetic source'}],
    agent_data:{confidence:99,logs:['This artificial score must stay hidden']}
   }));
   assert.equal(await page.locator('#game-title').textContent(),'Synthetic fixture game');
   assert.equal(await page.locator('.code-text').textContent(),'<img src=x onerror=alert(1)>');
   assert.equal(await page.locator('.code-item img').count(),0);
   assert(!(await page.locator('body').textContent()).includes('This artificial score'));
   for(const [key,selector,properties] of [
    ['cardStyle','.agent-status-card',['backgroundColor','borderStyle','borderWidth','borderColor','boxShadow','backdropFilter']],
    ['buttonStyle','.copy-btn',['backgroundColor','color','borderStyle','borderColor','borderLeftWidth','borderRadius','boxShadow']],
    ['chipStyle','.status-pill',['backgroundColor','color','borderStyle','fontFamily','borderRadius','fontWeight']]
   ]){
    const styles=new Set();
    for(const v of enums.UI_ENUMS[key]){
      await page.evaluate(async config=>await window.__pulseFixture.handlers['pulse-ui']({},config),{[key]:v});
      styles.add(JSON.stringify(await page.locator(selector).evaluate((e,props)=>{const css=getComputedStyle(e);return props.map(x=>css[x])},properties)));
    }
    assert.equal(styles.size,8,key+' CSS options should be visibly distinct');
   }
   for(const [density,gap] of [['compact','8px'],['comfortable','16px'],['spacious','22px']]){
    await page.evaluate(async config=>await window.__pulseFixture.handlers['pulse-ui']({},config),{density});
    assert.equal(await page.locator('.main-content').evaluate(e=>getComputedStyle(e).gap),gap);
   }
   await page.evaluate(async()=>await window.__pulseFixture.handlers['pulse-ui']({}, {radius:'square',motion:'standard',navigation:'mega'}));
   assert.equal(await page.locator('.agent-status-card').evaluate(e=>getComputedStyle(e).borderRadius),'2px');
   assert.equal(await page.locator('.orb').first().evaluate(e=>getComputedStyle(e).animationName),'none');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.querySelector('.main-content').scrollWidth<=document.querySelector('.main-content').clientWidth+1));
   assert(await page.locator('.codes-card').evaluate(e=>e.getBoundingClientRect().width<=window.innerWidth));
   if(width<=640){
     const a=await page.locator('.agent-status-card').boundingBox(), b=await page.locator('.codes-card').boundingBox();
     assert(b.y>=a.y+a.height,'native stacked cards must not overlap');
   }
   assert(!errors.length,errors);
   await page.screenshot({path:path.join(__dirname,'fixture-'+width+'.png')});
   console.log(width+'x'+height+': actual renderer entry, all 24 card/button/chip variants, density/radius, reduced motion, safe text, no horizontal overflow; no native detector');
   await ctx.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());