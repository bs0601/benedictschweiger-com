import {verify,randomBytes,publicEncrypt,createCipheriv,createHash} from 'node:crypto';
import keys from './junto-public.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const choices={
  role:['owner','executive','manager','other'],
  company:['1-9','10-49','50-249','250+'],
  team:['0','1-5','6-15','16+','6-10','11-20','21+'],
  leadership:['yes','no'],
  experience:['<1','1-3','4-8','8+'],
  problem:['marketing','responsibility','performance','freedom','other'],
  payer:['self','company','unknown']
};
const legal='j27-interest-v1';
const listName='Junto 27 | Workshop-Interesse | v1';
const origin='https://benedictschweiger.com';
const result=(code,payload={})=>Response.json(payload,{status:code,headers:{'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff'}});
const fail=()=>result(400,{ok:false});
function seal(record,pub) {
  const key=randomBytes(32),iv=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',key,iv);
  const encrypted=Buffer.concat([cipher.update(JSON.stringify(record),'utf8'),cipher.final(),cipher.getAuthTag()]);
  const wrap=publicEncrypt({key:pub,oaepHash:'sha256'},key);
  return {v:1,wrapped:wrap.toString('base64'),iv:iv.toString('base64'),data:encrypted.toString('base64')};
}
const read=(store,key)=>store.get(key,{type:'json',consistency:'strong'});
function lead(body){
  if(!body || body.consent!==legal || typeof body.email!=='string')return;
  const email=body.email.trim().toLowerCase();
  if(email.length>254||!/^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,63}$/.test(email))return;
  const profile={};
  for(const [field,options] of Object.entries(choices)){
    if(body[field]===undefined || body[field]==='')continue;
    if(!options.includes(body[field]))return;
    profile[field]=body[field];
  }
  if(profile.leadership==='yes'){
    if(!['1-5','6-10','11-20','21+'].includes(profile.team)||!profile.experience)return;
  }else if(profile.experience || (profile.leadership==='no' && profile.team)
           || ['6-10','11-20','21+'].includes(profile.team))return;
  const source={};
  if(body.measurement===true){
    if(['eigenverantwortung','team-performance','freiheit'].includes(body.source?.lane))source.lane=body.source.lane;
    for (const field of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id','ad_id']){
      const v=body.source?.[field];
      if(typeof v==='string' && /^[a-zA-Z0-9._-]{1,100}$/.test(v))source[field]=v;
    }
  }
  return {email,profile,source,measurement:body.measurement===true,consent:legal,offer:'workshop-v1',created:new Date().toISOString()};
}
async function brevo(path,body) {
  const apiKey=process.env.JUNTO27_BREVO_API_KEY?.trim();
  if(!apiKey)return {status:0};
  const res=await fetch('https://api.brevo.com/v3/'+path,{method:body?'POST':'GET',redirect:'error',
    headers:{'api-key':apiKey,'content-type':'application/json',accept:'application/json'},
    body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(4500)});
  return {status:res.status,body:await res.json().catch(()=>({}))};
}
async function attach(store,id,email,list){
  if(!Number.isSafeInteger(list?.id)||[8,9,10,11].includes(list.id))return false;
  const check=await brevo('contacts/lists/'+list.id);
  if(check.status!==200||check.body?.name!==listName||check.body.id!==list.id)return false;
  const res=await brevo('contacts',{email,listIds:[list.id],updateEnabled:true});
  if(![201,204].includes(res.status))return false;
  await store.setJSON('synced/'+id,{at:new Date().toISOString()});
  return true;
}
async function operator(request,body,store,pub){
  const stamp=request.headers.get('x-j27-time'), sig=request.headers.get('x-j27-signature');
  if(!sig||!/^\d{10}$/.test(stamp)||Math.abs(Date.now()/1000-Number(stamp))>90 ||
    !verify(null,Buffer.from('junto27:v1:'+stamp+':'+body),pub.sign,Buffer.from(sig,'base64')))return result(403);
  const cmd=JSON.parse(body);
  const list=await read(store,'config/list');
  if(cmd.op==='directory'){
    const [folders,lists]=await Promise.all([brevo('contacts/folders?limit=50'),brevo('contacts/lists?limit=50')]);
    return result(200,{folders:folders.status,ids:folders.body?.folders?.map(f=>f.id),
      known:lists.body?.lists?.filter(l=>[8,9,10,11].includes(l.id)).map(l=>[l.id,l.folderId])});
  }
  if(cmd.op==='status'||cmd.op==='setup'){
    const info=await brevo('contacts/lists?limit=50');
    const status={storage:true,integration:'junto27-v1',brevo:info.status};
    if(info.status!==200){
      const message=String(info.body?.message||'');
      const reason=!info.status?'missing':/ip address|unauthori.ed ip/i.test(message)?'ip':/key not found/i.test(message)?'key':'access';
      return result(200,{...status,reason});
    }
    const candidates=info.body.lists.filter(x=>x.name===listName);
    if(cmd.op==='status')return result(200,{...status,list:list?.id||null,verified:!!list && candidates.some(x=>x.id===list.id),
      knownLists:info.body.lists.filter(x=>[8,9,10,11].includes(x.id)).map(x=>x.id),matches:candidates.length,
      count:info.body.count});
    if(list||candidates.length>1||info.body.count>50)return result(409);
    let id=candidates[0]?.id;
    if(!id){
      let folderId=info.body.lists.find(x=>x.id===8)?.folderId;
      if(!Number.isSafeInteger(folderId)){
        const reference=await brevo('contacts/lists/8');
        if(reference.status===200 && reference.body.id===8)folderId=reference.body.folderId;
      }
      const folders=await brevo('contacts/folders?limit=50');
      if(folders.status===200){
        const ids=folders.body.folders.map(f=>f.id);
        if(!ids.includes(folderId)){
          const known=info.body.lists.filter(l=>[9,10,11].includes(l.id)).map(l=>l.folderId);
          folderId=ids.find(id=>known.includes(id))??(ids.length===1?ids[0]:undefined);
        }
        if(cmd.folderId && ids.includes(cmd.folderId))folderId=cmd.folderId;
      }
      if(!Number.isSafeInteger(folderId)||folderId<1)return result(409,{reason:'folder'});
      const created=await brevo('contacts/lists',{folderId,name:listName});
      if(created.status!==201){
        const detail=String(created.body?.message||'');
        const reason=/folder/i.test(detail)?'folder':/permission|scope|authoriz/i.test(detail)?'permission':/list name/i.test(detail)?'name':'other';
        return result(502,{status:created.status,code:String(created.body?.code||'').replace(/[^a-z_]/gi,'').slice(0,50),reason});
      }
      id=created.body.id;
    }
    if(!Number.isSafeInteger(id)||[8,9,10,11].includes(id))return result(409);
    const check=await brevo('contacts/lists/'+id);
    if(check.status!==200||check.body?.name!==listName||check.body.id!==id)return result(409);
    await store.setJSON('config/list',{id},{onlyIfNew:true});
    return result(200,{id});
  }
  if(cmd.op==='export'){
    const {blobs}=await store.list({prefix:'lead/'});
    const page=blobs.map(b=>b.key).sort().filter(k=>k>(cmd.after||'')).slice(0,41);
    const rows=await Promise.all(page.slice(0,40).map(async key=>({id:key.slice(5),sealed:await read(store,key),synced:!!await read(store,'synced/'+key.slice(5))})));
    return result(200,{rows,after:page.length>40?page[39]:null});
  }
  if(cmd.op==='retry' && list && typeof cmd.email==='string'){
    const id=hash('workshop-v1:'+cmd.email);
    if(!await read(store,'lead/'+id)||await read(store,'synced/'+id))return result(409);
    return result(200,{synced:await attach(store,id,cmd.email,list)});
  }
  return fail();
}
export async function handle(req,context,store,pub=keys){
  if(req.method!=='POST')return result(405);
  if(!req.headers.get('content-type')?.startsWith('application/json'))return fail();
  const raw=await req.text();
  if(raw.length>3500)return fail();
  try{
    if(req.headers.has('x-j27-signature'))return await operator(req,raw,store,pub);
    if(req.headers.get('origin')!==origin)return result(403);
    const input=JSON.parse(raw);
    if(input.website)return result(200,{ok:true,created:false});
    if(req.headers.get('sec-gpc')==='1')input.measurement=false;
    const entry=lead(input);
    if(!entry)return fail();
    const id=hash(entry.offer+':'+entry.email);
    const key='lead/'+id;
    const write=await store.setJSON(key,seal(entry,pub.box),{onlyIfNew:true});
    if(write.modified){
      try{await attach(store,id,entry.email,await read(store,'config/list'));}catch{ /* retry from the encrypted entry */ }
    }
    return result(200,{ok:true,created:write.modified});
  }catch{return result(503,{ok:false});}
}
