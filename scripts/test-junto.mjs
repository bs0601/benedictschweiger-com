import {handle} from '../netlify/lib/junto.mjs';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,privateDecrypt,createDecipheriv} from 'node:crypto';
const signers=generateKeyPairSync('ed25519'),rsa=generateKeyPairSync('rsa',{modulusLength:2048});
const keys={sign:signers.publicKey,box:rsa.publicKey};
const map=new Map(),store={
  get:k=>map.get(k),
  setJSON:(k,v,opt)=>{if(map.has(k)&&opt?.onlyIfNew)return {modified:false};map.set(k,v);return {modified:true}},
  list:({prefix})=>({blobs:[...map.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key}))})
};
const origin='https://benedictschweiger.com';
const req=(v,extra={})=>handle(new Request(origin,{method:'POST',headers:{origin,'content-type':'application/json',...extra},body:JSON.stringify(v)}),{},store,keys);
const op=v=>{
  const t=String(Math.floor(Date.now()/1000));
  return req(v,{'x-j27-time':t,'x-j27-signature':sign(null,Buffer.from('junto27:v1:'+t+':'+JSON.stringify(v)),signers.privateKey).toString('base64')});
};
let configured=false,calls=0,up=false;
process.env.BREVO_API_KEY='newsletter-only';
delete process.env.JUNTO27_BREVO_API_KEY;
const name='Junto 27 | Workshop-Interesse | v1';
global.fetch=async(url,{body,headers})=>{
  assert.equal(headers['api-key'],'mock-junto');
  if(url.endsWith('folders?limit=50'))return Response.json({folders:[{id:7}]});
  if(url.endsWith('lists?limit=50'))return Response.json({lists:[{id:8,folderId:0},...configured?[{id:99,name}]:[]],count:2});
  if(url.endsWith('contacts/lists')){assert.deepEqual(JSON.parse(body),{folderId:7,name});configured=true;return Response.json({id:99},{status:201});}
  if(url.endsWith('lists/99'))return Response.json({id:99,name});
  assert.equal(url,'https://api.brevo.com/v3/contacts');
  assert.deepEqual(JSON.parse(body).listIds,[99]);
  assert.deepEqual(Object.keys(JSON.parse(body)).sort(),['email','listIds','updateEnabled']);
  calls++;if(!up)throw Error(); return new Response(null,{status:204});
};
assert.equal((await req({op:'export'},{'x-j27-signature':'bad'})).status,403);
assert.equal((await req({email:'a@example.org'})).status,400);
assert.equal((await (await op({op:'status'})).json()).reason,'missing');
process.env.JUNTO27_BREVO_API_KEY=' mock-junto ';
assert.deepEqual((await (await op({op:'directory'})).json()).ids,[7]);
assert.equal((await (await op({op:'setup'})).json()).id,99);
assert.equal((await (await op({op:'status'})).json()).verified,true);
const email='test@example.org',lead={email,consent:'j27-interest-v1',source:{utm_content:'marketing'},role:'owner'};
assert.equal((await req({...lead,team:'bad'})).status,400);
assert.equal((await req(lead,{origin:'https://example.org'})).status,403);
assert.equal((await (await req(lead)).json()).created,true);
assert.equal((await (await req({...lead,email:email.toUpperCase()})).json()).created,false);
assert.equal(calls,1);
up=true;
assert.equal((await (await op({op:'retry',email})).json()).synced,true);
assert.equal((await op({op:'retry',email})).status,409);
const {rows}=await (await op({op:'export'})).json();
assert.equal(rows.length,1);assert.equal(rows[0].synced,true);
assert.ok(!JSON.stringify(rows).includes(email));
const buf=k=>Buffer.from(rows[0].sealed[k],'base64');
const key=privateDecrypt({key:rsa.privateKey,oaepHash:'sha256'},buf('wrapped'));
const d=createDecipheriv('aes-256-gcm',key,buf('iv'));
d.setAuthTag(buf('data').subarray(-16));
const record=JSON.parse(Buffer.concat([d.update(buf('data').subarray(0,-16)),d.final()]));
assert.equal(record.email,email);assert.deepEqual(record.source,{});
assert.equal(calls,2);
console.log('PASS Junto 27: isolated list, signature, encryption, consent, idempotency, Brevo outage and retry.');

for (const profile of [
  {leadership:'yes'}, {leadership:'yes',team:'11-20'}, {leadership:'no',team:'1-5'},
  {leadership:'no',experience:'8+'}, {experience:'1-3'}, {leadership:'wrong'},
  {leadership:'yes',team:'16+',experience:'1-3'}, {leadership:'yes',team:'1-5',experience:'bad'}
]) assert.equal((await req({...lead,...profile})).status,400);
for(const team of ['1-5','6-10','11-20','21+']){
  for(const experience of ['<1','1-3','4-8','8+']){
    const input={email:'quiz'+calls+'@example.invalid',consent:lead.consent,leadership:'yes',team,experience};
    assert.equal((await (await req(input)).json()).created,true);
  }
}
assert.equal((await (await req({email:'no@example.invalid',consent:lead.consent,leadership:'no'})).json()).created,true);
assert.equal(calls,19);
console.log('PASS: 16 profiles, non-leader and invalid combinations');
