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
      const data=request.postDataJSON();
      assert.ok(Object.keys(data).every(k=>['email','website','consent','measurement','source','leadership','team','experience'].includes(k)));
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
    const pick=async (key,value)=>p.locator('[data-field="'+key+'"] button[value="'+value+'"]').click();
    let expected={};
    const before=await events();
    const profile=p.locator('#profile');
    if(i===0){
      await p.locator('.jump').click();
      assert.equal(new URL(p.url()).hash,'#check');
      for(let n=1;n<=5;n++){
        const option=p.locator('[aria-controls="lesson'+n+'"]');
        await option.click();
        assert.equal(await option.getAttribute('aria-expanded'),'true');
        assert.equal(await p.locator('.lesson:visible').count(),1);
        assert.ok(await p.locator('#lesson'+n+' blockquote').isVisible());
        await fits();
        if(n===5) await p.locator('#lesson5 a').click();
        else await p.locator('.again').click();
      }
      assert.equal(new URL(p.url()).hash,'#warteliste');
    }
    if(i!==2)await profile.locator('summary').click();
    if(i===0){
      await pick('leadership','yes');
      await pick('team','6-10');
      await pick('team','11-20');
      await p.locator('[name=consent]').check();
      await pick('experience','4-8');
      assert.equal(await p.locator('[name=consent]').isChecked(),false);
      expected={leadership:'yes',team:'11-20',experience:'4-8'};
    } else if(i===1){
      await pick('leadership','yes');
      await pick('team','6-10');
      await pick('leadership','no');
      assert.ok(!await p.locator('[data-field="team"]').isVisible());
      assert.equal(await profile.locator('[aria-pressed=true]').count(),1);
      expected={leadership:'no'};
    } else if(i===3){
      await pick('leadership','yes');
      await pick('team','21+');
      await pick('team','21+');
      assert.equal(await profile.locator('[aria-pressed=true]').count(),1);
      assert.ok(await p.locator('#partial').isVisible());
    }
    assert.equal(count,i);
    await fits();
    assert.deepEqual(await events(),before);
    assert.equal(await p.locator('#with-quiz').isVisible(),i<2);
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
      assert.deepEqual(record.profile,expected);
      assert.ok(!(await profile.isVisible()));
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
