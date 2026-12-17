'use strict';
// Isolated phase1. RTDB evaluates the original user's Rules; no privileged database credential.
const TEST_PROJECT='poolcitadlo-test',TEST_DATABASE='https://poolcitadlo-test-default-rtdb.europe-west1.firebasedatabase.app';
const protectedFields=new Set(['id','createdByUid','managerUids','ownerUid','owner','acl','permissions','roles']);
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const clone=v=>JSON.parse(JSON.stringify(v));
function bad(code,status=400){return Object.assign(Error(code),{safeCode:code,status});}
function merge(current,changes){
  if(current!==null&&typeof current==='object'){
    if(changes===null||typeof changes!=='object'||Array.isArray(current)!==Array.isArray(changes))throw bad('STRUCTURAL_REPLACEMENT_NOT_SUPPORTED');
    if(Array.isArray(current)&&current.length!==changes.length)throw bad('STRUCTURAL_REPLACEMENT_NOT_SUPPORTED');
    if(plain(current)&&Object.hasOwn(current,'id')&&Object.hasOwn(changes,'id')&&current.id!==changes.id)throw bad('STRUCTURAL_REPLACEMENT_NOT_SUPPORTED');
    const result=clone(current);
    for(const key of Object.keys(changes)){
      if(['__proto__','constructor','prototype'].includes(key))throw bad('INVALID_CHANGES');
      result[key]=merge(current[key],changes[key]);
    }
    return result;
  }
  if(changes!==null&&typeof changes==='object'){
    const result=Array.isArray(changes)?[]:{};
    for(const key of Object.keys(changes)){if(['__proto__','constructor','prototype'].includes(key))throw bad('INVALID_CHANGES');result[key]=merge(undefined,changes[key]);}
    return result;
  }
  return changes;
}
function createHandler(o){
  return async function updateTournament(req,res){
    res.set('Cache-Control','no-store');
    const reply=(status,outcome,code)=>res.status(status).json({outcome,code});
    if(!o.enabled||o.projectId!==TEST_PROJECT||o.databaseURL!==TEST_DATABASE)return reply(503,'NOT_COMMITTED','ISOLATED_GATEWAY_DISABLED');
    if(req.method!=='PUT')return reply(405,'NOT_COMMITTED','METHOD_NOT_ALLOWED');
    const route=/^\/tournaments\/([A-Za-z0-9_-]{1,128})$/.exec(req.path||'');
    if(!route||req.originalUrl?.includes('?'))return reply(400,'NOT_COMMITTED','INVALID_PATH');
    const bearer=/^Bearer ([^\s]+)$/.exec(req.get('Authorization')||'');
    if(!bearer)return reply(401,'REJECTED','INVALID_IDENTITY');
    const expected=req.get('If-Match');
    if(typeof expected!=='string'||!expected||expected.length>256||/[\r\n,]/.test(expected)||expected!==expected.trim()||['*','null_etag'].includes(expected))return reply(428,'NOT_COMMITTED','EXACT_IF_MATCH_REQUIRED');
    if(!plain(req.body)||Object.keys(req.body).some(k=>k!=='changes')||!plain(req.body.changes)||!Object.keys(req.body.changes).length)return reply(400,'NOT_COMMITTED','INVALID_CHANGES');
    let identity;
    try{identity=await o.verifyIdToken(bearer[1],true);}
    catch(e){const invalid=['auth/argument-error','auth/invalid-id-token','auth/id-token-expired','auth/id-token-revoked','auth/user-disabled','auth/user-not-found'].includes(e?.code);return reply(invalid?401:503,'NOT_COMMITTED',invalid?'INVALID_IDENTITY':'AUTH_UNAVAILABLE');}
    if(!identity?.uid||identity.aud!==o.projectId||identity.iss!=='https://securetoken.google.com/'+o.projectId)return reply(401,'REJECTED','INVALID_IDENTITY');
    if(identity.email_verified!==true)return reply(403,'REJECTED','VERIFIED_EMAIL_REQUIRED');
    // The verified user token is used only in memory. Never log the URL, headers or SDK errors.
    const url=new URL('/tournaments/'+route[1]+'.json',o.databaseURL);url.searchParams.set('auth',bearer[1]);
    const request=(method,headers,body)=>o.fetch(url.toString(),{method,headers,body,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
    let sent=false;
    try{
      const read=await request('GET',{'X-Firebase-ETag':'true'});
      if(!read.ok)return reply(read.status===401||read.status===403?read.status:503,'NOT_COMMITTED',read.status===401||read.status===403?'READ_DENIED':'READ_FAILED');
      const current=await read.json(),etag=read.headers.get('ETag');
      if(current===null)return reply(404,'NOT_COMMITTED','TOURNAMENT_NOT_FOUND');
      if(!plain(current)||current.id!==route[1])return reply(409,'NOT_COMMITTED','INVALID_SERVER_MODEL');
      if(!etag)return reply(503,'NOT_COMMITTED','ETAG_UNAVAILABLE');
      if(etag!==expected)return reply(412,'CONFLICT','VERSION_CONFLICT');
      for(const field of protectedFields)if(Object.hasOwn(req.body.changes,field)&&JSON.stringify(req.body.changes[field])!==JSON.stringify(current[field]))throw bad('PROTECTED_FIELD',403);
      const next=merge(current,req.body.changes);
      sent=true;
      const written=await request('PUT',{'Content-Type':'application/json','if-match':etag},JSON.stringify(next));
      if(written.ok){try{written.body?.cancel().catch(()=>{});}catch(e){}return reply(200,'COMMITTED','HTTP_ACK');}
      if(written.status===412)return reply(412,'CONFLICT','VERSION_CONFLICT');
      if([400,401,403,404].includes(written.status))return reply(written.status,'REJECTED','WRITE_REJECTED');
      return reply(503,'UNKNOWN','WRITE_OUTCOME_UNKNOWN');
    }catch(e){if(e.safeCode&&!sent)return reply(e.status,'NOT_COMMITTED',e.safeCode);return reply(503,sent?'UNKNOWN':'NOT_COMMITTED',sent?'WRITE_OUTCOME_UNKNOWN':'READ_FAILED');}
  };
}
module.exports={createHandler,TEST_PROJECT,TEST_DATABASE};
