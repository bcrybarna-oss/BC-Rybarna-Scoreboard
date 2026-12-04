'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),vm=require('node:vm');
const {create}=require('../assets/js/matches-read-repository.js'),{topFunction}=require('./helpers/source-functions.cjs');
// Immutable, test-only current-main excerpts; production never imports this baseline.
const fixture=require('./fixtures/matches-read-main-02a4944.json'),baseline=fixture.source,source=fs.readFileSync('index.html','utf8');
assert.equal(crypto.createHash('sha256').update(baseline).digest('hex'),fixture.sha256);
function harness(old=false){
 let valid=true,authenticated=true,authorized=true,authGate=null,jsonGate=null,response={future:{id:'m',unknown:{values:[0,null,false],newField:'kept'}}},status=200,failure=null,decodeFailure=null;const requests=[];
 const current=()=>valid,authorize=async()=>{if(authGate)await authGate;return authorized;},fetch=async(url,options)=>{requests.push({url,options});if(failure)throw Error(failure);return {ok:status<400,status,json:async()=>{if(jsonGate)await jsonGate;if(decodeFailure)throw SyntaxError(decodeFailure);return response;}};};
 let reader=create({authorize,authenticated:()=>authenticated,url:p=>'/'+p+'?auth=fixture-current',now:()=>123,fetch});
 if(old){const fn=topFunction(baseline,'readSecureMatches'),body=fn.slice(fn.indexOf('{')+1,fn.indexOf('    data.matches=Object.values(raw)'));const c={ensureCloudToken:authorize,cloudAuthenticated:true,cloudUrl:p=>'/'+p+'?auth=fixture-current',Date:{now:()=>123},fetch};Object.defineProperty(c,'cloudAuthenticated',{get:()=>authenticated});vm.createContext(c);vm.runInContext('async function rawCollection(current){'+body+'return raw;}\n'+topFunction(baseline,'secureMatchRequest'),c);reader={readCollection:ctx=>c.rawCollection(ctx.current),readById:(id,body,ctx)=>c.secureMatchRequest(id,'GET',body,ctx)};}
 return {reader,requests,current,set valid(v){valid=v},set authenticated(v){authenticated=v},set authorized(v){authorized=v},set response(v){response=v},set status(v){status=v},set failure(v){failure=v},set decodeFailure(v){decodeFailure=v},set authGate(v){authGate=v},set jsonGate(v){jsonGate=v}};
}
const tick=()=>new Promise(setImmediate);function deferred(){let release;const promise=new Promise(r=>release=r);return {promise,release};}
for(const byId of [false,true])test('baseline parity: '+(byId?'by-id':'collection')+' endpoint/options, raw fields, unusual JSON and exact error codes',async()=>{
 for(const value of [null,{},[],{m:{id:'m',future:{keep:[0,null,false]}}},[{id:'array',newField:true}],'unusual',12]){
  const before=harness(true),after=harness();before.response=value;after.response=value;const read=h=>byId?h.reader.readById('m',null,{current:h.current}):h.reader.readCollection({current:h.current});let a=await read(before),b=await read(after);if(!byId){a=a||{};b=b||{}}assert.deepEqual(JSON.parse(JSON.stringify(b)),JSON.parse(JSON.stringify(a)));assert.deepEqual(JSON.parse(JSON.stringify(after.requests)),JSON.parse(JSON.stringify(before.requests)));assert.equal(after.requests.length,1);assert.ok(after.requests.every(r=>(r.options.method||'GET')==='GET'));assert.equal(after.requests[0].options.cache,'no-store');
 }
 for(const fail of [401,403,'offline','invalid JSON']){const a=harness(true),b=harness();for(const h of [a,b]){if(typeof fail==='number')h.status=fail;else if(fail==='offline')h.failure=fail;else h.decodeFailure=fail;}const read=h=>byId?h.reader.readById('m'):h.reader.readCollection({current:h.current});let error;try{await read(a)}catch(e){error=e.message}await assert.rejects(read(b),e=>e.message===error);}
});
test('stale/unauthorized collection and by-id stop before GET; late JSON never returns another session collection',async()=>{
 for(const byId of [false,true]){for(const scenario of ['no-auth','stale-before','stale-after-auth']){const h=harness();if(scenario==='no-auth')h.authorized=false;if(scenario==='stale-before')h.valid=false;if(scenario==='stale-after-auth'){const wait=deferred();h.authGate=wait.promise;const read=byId?h.reader.readById('m',null,{current:h.current}):h.reader.readCollection({current:h.current});await tick();h.valid=false;wait.release();await assert.rejects(read,/MATCHES_IDENTITY_CHANGED/);assert.equal(h.requests.length,0);continue;}await assert.rejects(byId?h.reader.readById('m',null,{current:h.current}):h.reader.readCollection({current:h.current}),/NO_AUTH|MATCHES_IDENTITY_CHANGED/);assert.equal(h.requests.length,0);}}
 const h=harness(),wait=deferred();h.jsonGate=wait.promise;const read=h.reader.readCollection({current:h.current});await tick();h.valid=false;wait.release();await assert.rejects(read,/MATCHES_IDENTITY_CHANGED/);
});
test('production loads one app-owned instance and keeps normalization, write, confirmation domain functions in app',()=>{
 assert.equal((source.match(/MatchesReadRepository\.create\(/g)||[]).length,1);assert.ok(source.indexOf('assets/js/matches-read-repository.js')<source.indexOf('  const secureMatchesReader='));
 assert.match(topFunction(source,'secureMatchRequest'),/if\(method==='GET'\)return secureMatchesReader.readById/);assert.match(source,/readCollection:context=>secureMatchesReader.readCollection\(context\)/);
 for(const name of ['applyKnownHistoricalMatchMetadataRepairs','saveSecureMatch','deleteSecureMatch','secureMatchConfirmationRequest','applyEffectiveConfirmationStatus'])assert.equal(topFunction(source,name),require('./helpers/local-persistence.cjs').expectedTransport(topFunction(baseline,name)),name);
 const moduleSource=fs.readFileSync('assets/js/matches-read-repository.js','utf8');assert.doesNotMatch(moduleSource,/localStorage|setTimeout|setInterval|\bPUT\b|\bPATCH\b|\bDELETE\b/);assert.doesNotMatch(moduleSource,/data\.matches|render|applyKnownHistorical/);
});
