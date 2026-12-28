// Run after Hugo, with Playwright available. No external requests or live submissions.
const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const url = 'https://benedictschweiger.com';
async function test() {
  const { handler } = require('../netlify/functions/subscribe');
  const original = global.fetch;
  const submit = async (status, extra={}) => {
    global.fetch = async () => ({status,json:async()=>({code:status===409?'duplicate_parameter':'bad'})});
    const res=await handler({httpMethod:'POST',headers:{'client-ip':String(status)},body:JSON.stringify({email:'example@example.org',source:'waitlist',...extra})});
    return JSON.parse(res.body).accepted;
  };
  assert.equal(await submit(201), true);
  assert.equal(await submit(204), true);
  assert.equal(await submit(409), false);
  assert.ok(!await submit(500));
  assert.ok(!await submit(201,{website:'bot'}));
  global.fetch=original;
  const browser=await chromium.launch({headless:true, executablePath:process.env.CHROME_BIN});
  try {
    const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
    const page=await ctx.newPage();
    page.setDefaultTimeout(3000);
    let body;let sdk=0,response={},google=0;
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.text().includes('Content Security Policy'))errors.push(m.text())});
    await ctx.route('**/*', route=>{
      const u=new URL(route.request().url());
      if(u.hostname==='connect.facebook.net'){
        sdk++;
        return route.fulfill({contentType:'application/javascript',body:'/* inspect queue */'});
      }
      if(u.hostname==='www.googletagmanager.com') google++;
      if(u.origin!==url)return route.abort();
      if(u.pathname==='/.netlify/functions/junto-interest'){body=route.request().postDataJSON();return route.fulfill({json:response,status:response.status||200});}
      if(u.pathname==='/.netlify/functions/subscribe')return route.fulfill({json:response,status:response.status||200});
      const path=require('./waitlist-test-path.cjs')(u.pathname);
      return fs.existsSync(path)?route.fulfill({path}):route.fulfill({status:404,body:''});
    });
    const visit=async p=>page.goto(url+p,{waitUntil:'load'});
    const calls=()=>page.evaluate(()=>window.fbq?.queue.map(a=>Array.from(a))||[]);
    const events=async()=> (await calls()).filter(a=>a[0].startsWith('track')).map(a=>a[2]);
    const press=async s=>page.locator(s).first().click();
    await visit('/');
    assert.equal(sdk,0);
    await press('#no');
    await visit('/junto27/');
    assert.equal(sdk,0);
    async function workshop(allowed, created, expectedId, expectLead=allowed && created) {
      const select=page.locator('#j27-form');
      await select.locator('input[type=email]').fill('test@example.org');
      assert.equal(await select.locator('select').count(),0);
      await select.locator('input[type=checkbox]').check();
      response={status:503};
      await select.locator('button').click();
      await page.waitForSelector('#j27-error');
      assert.ok(!(await events()).includes('Lead'));
      response={ok:true,created};
      await select.locator('button').click();
      await page.waitForSelector('#j27-success');
      assert.equal(body.measurement,allowed);
      assert.equal(body.source?.ad_id,expectedId);
      assert.equal(body.consent,'j27-interest-v1');
      assert.equal(body.problem,undefined);
      assert.equal((await events()).includes('Lead'),expectLead);
      assert.ok(!JSON.stringify(await calls()).includes('example.org'));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await workshop(false,true);

    await page.getByText('Cookie-Einstellungen',{exact:true}).first().click();
    await press('#yes');
    assert.deepEqual(await events(),['PageView','ViewContent']);
    assert.deepEqual((await calls()).find(a=>a[0]==='init'),['init','1031340199571007']);
    await visit('/?utm_source=meta&ad_id=12345');
    await visit('/junto27/#workshop');
    await workshop(true,false,'12345');
    await page.setViewportSize({width:1440,height:960});
    await visit('/junto27/#workshop');
    await page.reload();
    await workshop(true,true,'12345');
    await page.setViewportSize({width:390,height:844});
    await visit('/?email=secret%40example.org');assert.deepEqual(await events(),[]);
    await page.setViewportSize({width:1440,height:960});
    await visit('/?utm_source=meta&utm_content=motiv-a&fbclid=TEST_1');
    assert.deepEqual(await events(),['PageView','ViewContent']);
    await workshop(true,true,undefined,false);
    assert.equal(body.source.utm_content,'motiv-a');
    await ctx.addCookies([{name:'_fbp',value:'dummy',url}]);
    const second=await ctx.newPage();
    await second.goto(url+'/datenschutz/');
    await second.click('#messung-aendern');
    await second.locator('#no').click();
    await page.waitForFunction(()=>window.fbq.queue.some(a=>a[0]==='consent' && a[1]==='revoke'));
    assert.ok(!(await ctx.cookies()).some(c=>c.name==='_fbp'));
    const old=sdk;
    await visit('/');assert.equal(sdk,old);assert.equal(google,0);
    await page.getByText('Cookie-Einstellungen',{exact:true}).first().click();
    await press('#yes');
    assert.deepEqual(await events(),['PageView','ViewContent']);
    await page.evaluate(()=>localStorage.setItem('bs.measure.v1',JSON.stringify({at:1,meta:true})));
    await visit('/junto27/');
    assert.deepEqual(await events(),[]);
    assert.equal(await page.locator('#yes').isVisible(),true);
    assert.deepEqual(errors,[]);
    console.log('PASS: mock server, opt-in, decline, withdrawal, waitlist, rewrites, deduplication, URL filtering, desktop and mobile.');
  } finally { await browser.close(); }
}
test().catch(e=>{console.error(e);process.exitCode=1;});
