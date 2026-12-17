'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createHandler,TEST_PROJECT,TEST_DATABASE}=require('./handler.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture(){
 const state={value:{id:'t',createdByUid:'owner',managerUids:{manager:true},name:'Original',future:{keep:[0,false,null]},groups:[{id:'A',unknown:'keep',matches:[{id:'m',score1:0,score2:0,future:{keep:42}}]}]},revision:1,mode:'',allowed:true,calls:[],verified:[]};
 const identity={uid:'owner',email_verified:true,aud:TEST_PROJECT,iss:'https://securetoken.google.com/'+TEST_PROJECT};
 const options={enabled:true,projectId:TEST_PROJECT,databaseURL:TEST_DATABASE,
  verifyIdToken:async(token,revoked)=>{state.verified.push({token,revoked});if(state.mode==='auth')throw Object.assign(Error('must not leak auth details'),{code:'auth/id-token-revoked'});return identity;},
  fetch:async(url,request)=>{
   state.calls.push({url,request});const parsed=new URL(url);assert.equal(parsed.origin,TEST_DATABASE);assert.equal(parsed.pathname,'/tournaments/t.json');assert.equal(parsed.searchParams.get('auth'),'SYNTHETIC_ID_TOKEN');assert.equal(request.redirect,'error');
   if(request.method==='GET'){
    if(state.mode==='read-error')throw Error('private token URL must not leak');
    const value=copy(state.value),etag='"v'+state.revision+'"';
    return {ok:state.mode!=='read-denied',status:state.mode==='read-denied'?403:200,headers:{get:()=>state.mode==='no-etag'?null:etag},json:async()=>{if(state.mode==='decode')throw SyntaxError('private data');if(state.mode==='race'){state.value.future.external=true;state.revision++;}if(state.mode==='revoke')state.allowed=false;return value;}};
   }
   assert.equal(request.method,'PUT');assert.ok(request.headers['if-match']);
   if(state.mode==='network')throw Error('private URL with token');
   if(!state.allowed||state.mode==='denied')return {ok:false,status:403};
   if(request.headers['if-match']!=='"v'+state.revision+'"')return {ok:false,status:412};
   if(state.mode==='server-error')return {ok:false,status:500};
   state.value=JSON.parse(request.body);state.revision++;
   if(state.mode==='lost-ack')throw Error('lost ACK with private token');
   return {ok:true,status:200,json:async()=>{throw Error('ACK body must not change success');}};
  }};
 async function run(changes={name:'Updated'},overrides={}){
  const headers={Authorization:'Bearer SYNTHETIC_ID_TOKEN','If-Match':'"v1"',...overrides.headers};let result;
  const req={method:'PUT',path:'/tournaments/t',originalUrl:'/tournaments/t',body:{changes},get:k=>headers[k],...overrides};
  const res={set(){},status(status){this.statusCode=status;return this;},json(body){result={status:this.statusCode,...body};return result;}};
  await createHandler(options)(req,res);return result;
 }
 return {state,identity,options,run};
}
test('successful conditional update preserves all omitted unknown fields and user Rules credentials',async()=>{
 const h=fixture(),before=copy(h.state.value);const r=await h.run({name:'Updated',groups:[{matches:[{score1:5}]}]});assert.equal(r.outcome,'COMMITTED');
 assert.deepEqual(h.state.calls.map(c=>c.request.method),['GET','PUT']);assert.equal(h.state.calls[1].request.headers['if-match'],'"v1"');assert.deepEqual(h.state.verified,[{token:'SYNTHETIC_ID_TOKEN',revoked:true}]);
 assert.deepEqual(h.state.value.future,before.future);assert.equal(h.state.value.groups[0].unknown,'keep');assert.deepEqual(h.state.value.groups[0].matches[0].future,{keep:42});assert.equal(h.state.value.groups[0].matches[0].score1,5);assert.equal(h.state.value.createdByUid,'owner');assert.deepEqual(h.state.value.managerUids,{manager:true});
});
for(const mode of ['auth','unverified','cross-project'])test(mode+' identity cannot dispatch database requests',async()=>{const h=fixture();h.state.mode=mode;if(mode==='unverified')h.identity.email_verified=false;if(mode==='cross-project')h.identity.aud='wrong';const r=await h.run();assert.ok([401,403].includes(r.status));assert.equal(h.state.calls.length,0);});
for(const mode of ['read-denied','denied','revoke'])test('server Rules '+mode+' cannot be bypassed by a claimed client role',async()=>{
 const h=fixture(),before=copy(h.state.value);h.state.mode=mode;h.identity.role='system_admin';const r=await h.run();assert.equal(r.status,403);assert.deepEqual(h.state.value,before);assert.ok(h.state.calls.length<=2);
});
for(const field of ['id','createdByUid','managerUids','ownerUid','acl'])test('protected '+field+' change is rejected before PUT',async()=>{const h=fixture(),before=copy(h.state.value);const r=await h.run({[field]:field==='managerUids'?{attacker:true}:'attacker'});assert.equal(r.status,403);assert.equal(h.state.calls.length,1);assert.deepEqual(h.state.value,before);});
for(const mode of ['race','old-etag'])test(mode+' yields conflict, never an unconditional fallback or retry',async()=>{const h=fixture();h.state.mode=mode;if(mode==='old-etag')h.state.revision=2;const r=await h.run();assert.equal(r.status,412);assert.equal(r.outcome,'CONFLICT');assert.ok(h.state.calls.filter(c=>c.request.method==='PUT').length<=1);if(mode==='race')assert.equal(h.state.value.future.external,true);assert.equal(h.state.value.name,'Original');});
for(const mode of ['read-error','decode','no-etag'])test(mode+' prevents every PUT',async()=>{const h=fixture();h.state.mode=mode;const r=await h.run();assert.equal(r.outcome,'NOT_COMMITTED');assert.equal(h.state.calls.filter(c=>c.request.method==='PUT').length,0);assert.doesNotMatch(JSON.stringify(r),/private|SYNTHETIC_ID_TOKEN/);});
for(const mode of ['network','lost-ack','server-error'])test(mode+' is UNKNOWN with exactly one conditional attempt',async()=>{const h=fixture();h.state.mode=mode;const r=await h.run();assert.equal(r.outcome,'UNKNOWN');assert.equal(h.state.calls.filter(c=>c.request.method==='PUT').length,1);assert.doesNotMatch(JSON.stringify(r),/private|SYNTHETIC_ID_TOKEN/);if(mode==='lost-ack')assert.equal(h.state.value.name,'Updated');});
test('existing-only endpoint denies missing target, structural destruction and prototype injection',async()=>{
 const missing=fixture();missing.state.value=null;assert.equal((await missing.run()).status,404);assert.equal(missing.state.calls.length,1);
 for(const changes of [{groups:[]},{groups:null},{groups:[{id:'different'}]},JSON.parse('{"__proto__":{"polluted":true}}')]){const h=fixture(),before=copy(h.state.value);assert.equal((await h.run(changes)).status,400);assert.equal(h.state.calls.length,1);assert.deepEqual(h.state.value,before);}assert.equal({}.polluted,undefined);
});
test('disabled/wrong-project/wrong-database binding cannot call Auth or RTDB',async()=>{for(const adjust of [o=>o.enabled=false,o=>o.projectId='bc-rybarna-scrbrd',o=>o.databaseURL='https://invalid.example']){const h=fixture();adjust(h.options);assert.equal((await h.run()).status,503);assert.equal(h.state.verified.length,0);assert.equal(h.state.calls.length,0);}});
test('DELETE, collection/root paths, query overrides, wildcard CAS and claimed role inputs fail closed',async()=>{
 for(const options of [{method:'DELETE'},{path:'/tournaments'},{path:'/'},{originalUrl:'/tournaments/t?auth=other'},{headers:{'If-Match':'*'}},{headers:{'If-Match':'null_etag'}},{headers:{'If-Match':''}},{body:{changes:{name:'Updated'},role:'system_admin'}}]){const h=fixture();assert.ok((await h.run(undefined,options)).status>=400);assert.equal(h.state.calls.length,0);}
});
test('known HTTP ACK cannot become UNKNOWN because response-body cleanup failed',async()=>{
 const h=fixture(),fetch=h.options.fetch;h.options.fetch=async(...args)=>{const response=await fetch(...args);if(args[1].method==='PUT')response.body={cancel(){throw Error('cleanup');}};return response;};assert.equal((await h.run()).outcome,'COMMITTED');assert.equal(h.state.calls.filter(c=>c.request.method==='PUT').length,1);
});
