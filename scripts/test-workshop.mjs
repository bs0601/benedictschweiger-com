// Generated website and actual handler, with fake visitors, local keys and memory storage.
import fs from 'node:fs';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {generateKeyPairSync,privateDecrypt,createDecipheriv} from 'node:crypto';
import {handle} from '../netlify/lib/junto.mjs';
const {chromium,webkit}=createRequire(import.meta.url)('playwright');
const origin='https://benedictschweiger.com';
const rsa=generateKeyPairSync('rsa',{modulusLength:2048}), store=new Map();
function read(v) {
  const buf=k=>Buffer.from(v[k],'base64');
  const key=privateDecrypt({key:rsa.privateKey,oaepHash:'sha256'},buf('wrapped'));
  const d=createDecipheriv('aes-256-gcm',key,buf('iv'));
  d.setAuthTag(buf('data').subarray(-16));
  return JSON.parse(Buffer.concat([d.update(buf('data').subarray(0,-16)),d.final()]));
}
const lanes=['eigenverantwortung','team-performance','freiheit'];
const browser=process.env.TEST_WEBKIT ? await webkit.launch() :
  await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN});
try{
for (const width of [390,1440,320,850]){
  const ctx=await browser.newContext({viewport:{width,height:width>800?950:844},serviceWorkers:'block'});
  let count=0,created,record;
  const errors=[];
  await ctx.route('**/*',async route=>{
    const request=route.request(),u=new URL(request.url());
    if(u.hostname==='connect.facebook.net') return route.fulfill({contentType:'application/javascript',body:'/* offline */'});
    if(u.origin!==origin)return route.abort();
    if(['script','stylesheet'].includes(request.resourceType())){
      errors.push('Unexpected extra JS/CSS request before first render: '+u.pathname);
      return route.abort();
    }
    // With a blocked image, copy and form must still be usable.
    if(width===850 && request.resourceType()==='image')return route.abort();
    if(u.pathname==='/.netlify/functions/junto-interest'){
      count++;
      const res=await handle(new Request(u,{method:'POST',body:request.postData(),headers:request.headers()}),{},{
        get:()=>null,setJSON:(k,v,opt)=>{
          if(store.has(k)&&opt?.onlyIfNew)return {modified:false};
          store.set(k,v);record=read(v);return {modified:true};
        }
      },{box:rsa.publicKey});
      const json=await res.json();created=json.created;
      return route.fulfill({json,status:res.status});
    }
    if(u.pathname.includes('/.netlify/'))errors.push(u.pathname);
    const path=createRequire(import.meta.url)('./waitlist-test-path.cjs')(u.pathname);
    return fs.existsSync(path)?route.fulfill({path}):route.fulfill({status:404,body:''});
  });
  const p=await ctx.newPage();p.setDefaultTimeout(3500);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.text().includes('Content Security Policy'))errors.push(m.text())});
  const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width+' '+p.url());
  const events=()=>p.evaluate(()=>window.fbq?.queue.map(a=>Array.from(a)).filter(a=>a[0]==='trackSingle').map(a=>a[2])||[]);
  const consent=width===390||width===1440;
  for (const [i,lane] of [...lanes,lanes[0]].entries()){
    const ad=lanes[(i+1)%3];
    const query=i===2?'':'?utm_source=meta&utm_medium=paid_social&utm_campaign=j27_workshop_lanes_v1&utm_content='+ad+'&ad_id=4321';
    await p.goto(origin+'/workshop/'+lane+'/'+query);
    if(width!==850) {
      const img=p.locator('img.photo');
      await img.evaluate(el=>el.decode());
      assert.ok(await img.evaluate(el=>el.naturalWidth===1920));
    }
    if(!i && [1440,390].includes(width))await p.screenshot({path:'/tmp/j27-first-'+width+'.png',fullPage:true});
    if(!i)await p.click(consent?'#yes':'#no');
    await fits();
    assert.ok(await p.locator('footer .navitem').isVisible());
    assert.ok(!await p.locator('button.settings').isVisible());
    assert.equal(await p.locator('form').count(),1);
    assert.deepEqual(await events(),consent?['PageView','ViewContent']:[]);
    if(i<3&&[1440,390].includes(width))await p.screenshot({path:'/tmp/j27-'+lane+'-'+width+'.png',fullPage:true});
    const f=p.locator('form');
    await f.locator('[name=email]').fill('demo'+width+'-'+(i%3)+'@example.invalid');
    await f.locator('button').click();
    assert.equal(count,i);
    assert.equal(await f.locator('select').count(),0);
    await f.locator('[name=consent]').check();
    await f.locator('button').click();
    await p.waitForSelector('#j27-success');
    assert.equal(created,i<3);
    if(i<3){
      assert.equal(record.source.lane,consent?lane:undefined);
      assert.equal(record.source.utm_content,consent&&i!==2?ad:undefined);
      assert.deepEqual(record.profile,{});
      if(!consent)assert.deepEqual(record.source,{});
    }
    assert.equal((await events()).includes('Lead'),consent&&i===0);
    assert.ok(!await p.evaluate(()=>JSON.stringify(window.fbq?.queue||[]).includes('example.invalid')));
  }
  assert.deepEqual(errors,[]);
  await ctx.close();console.log('OK '+width+'px');
}
assert.equal(store.size,12);
}finally{await browser.close()}
