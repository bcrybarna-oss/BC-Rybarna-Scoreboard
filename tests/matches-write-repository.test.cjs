'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {harness,source,game}=require('./helpers/match-write-state.cjs'),{topFunction}=require('./helpers/source-functions.cjs');
const baseline=require('./fixtures/matches-write-main-5dfffe5.json'),moduleSource=fs.readFileSync('assets/js/matches-write-repository.js','utf8'),clone=x=>JSON.parse(JSON.stringify(x));
const body=fn=>fn.slice(fn.indexOf('{')+1,fn.lastIndexOf('}')).trim();
test('exact merged-main transport bodies moved once with explicit dependency substitution only',()=>{
 let actual=body(topFunction(moduleSource,'write')).replaceAll('o.operation(readContext)','matchWriteOperation(readContext)').replaceAll('o.authorize(operation)','ensureCloudToken(operation)').replaceAll("o.fetch(o.url('matches/'+matchId),opts)","fetch(cloudUrl('matches/'+matchId),opts)").replaceAll('o.invalidate()','secureMatchesLoader.invalidate()');
 actual=actual.replace('await readContext?.writeEvidence?.sending();\n    operation.check();','readContext?.writeEvidence?.sending();').replace("const evidence=readContext?.writeEvidence?.responded(r.status||(r.ok?200:0));\n    try{\n      if(!r.ok)throw new Error('MATCH_SECURE_'+r.status);\n      operation.check(true);\n      if(!readContext?.readRepair)secureMatchesLoader.invalidate();\n    }finally{await evidence;}\n    operation.check(true);","readContext?.writeEvidence?.responded(r.status||(r.ok?200:0));\n    if(!r.ok)throw new Error('MATCH_SECURE_'+r.status);\n    operation.check(true);\n    if(!readContext?.readRepair)secureMatchesLoader.invalidate();");
 assert.equal(actual,body(baseline.functions.secureMatchRequest).replace("if(method==='GET')return secureMatchesReader.readById(matchId,body,readContext);\n    ",'').trim());
 actual=body(topFunction(moduleSource,'confirm')).replaceAll('o.refreshToken(true,operation)','currentIdToken(true,operation)').replaceAll('o.lookup(operation)','firebaseAccountLookup(operation)').replaceAll('o.uid()','cloudUid').replaceAll('o.currentToken()','cloudIdToken').replaceAll('o.databaseUrl()','FIREBASE_DB_URL').replaceAll('o.fetch(url,','fetch(url,').replaceAll('o.invalidate()','secureMatchesLoader.invalidate()');assert.equal(actual,body(baseline.functions.secureMatchConfirmationRequest));
 assert.equal((source.match(/MatchesWriteRepository\.create\(/g)||[]).length,1);assert.ok(source.indexOf('assets/js/matches-write-repository.js')<source.indexOf('  const secureMatchesWriter='));
 assert.match(source,/MATCHES_WRITE_REPOSITORY_MODULE_UNAVAILABLE/);assert.doesNotMatch(topFunction(source,'secureMatchRequest'),/fetch\(|ensureCloudToken|JSON.stringify/);assert.doesNotMatch(topFunction(source,'secureMatchConfirmationRequest'),/fetch\(|currentIdToken|firebaseAccountLookup/);
 assert.doesNotMatch(moduleSource,/localStorage|document\.|setInterval|setTimeout|data\.matches|renderHistory/);
});
for(const action of ['PUT','DELETE','confirm'])for(const fault of ['ok',401,403,412,'network','decode','no-auth','mismatch'])test('merged main/candidate HTTP and ordered ACK parity '+action+' '+fault,async()=>{
 const results=[];for(const old of [true,false]){const h=harness(),events=[];if(old)vm.runInContext(Object.values(baseline.functions).join('\n'),h.c);
  h.c.ensureCloudToken=async()=>{events.push('authorize');return fault!=='no-auth';};h.c.currentIdToken=async()=>{events.push('refresh');return fault==='no-auth'?null:'synthetic';};h.c.firebaseAccountLookup=async()=>{events.push('lookup');return {localId:fault==='mismatch'?'other':'A'};};
  h.response=async()=>{events.push('fetch');if(fault==='network')throw TypeError('OFFLINE');return {ok:typeof fault!=='number',status:typeof fault==='number'?fault:200,json:async()=>{events.push('json');if(fault==='decode')throw SyntaxError('INVALID_JSON');return {future:{keep:[0,null,false]}};},text:async()=>{events.push('text');return 'safe synthetic response';}};};
  const context={current:()=>true,withEtag:true,expectedEtag:'"opaque"',writeEvidence:{sending:()=>events.push('sending'),responded:s=>events.push('ACK:'+s)}};
  let value,error;try{value=action==='confirm'?await h.c.secureMatchConfirmationRequest('id /?', 'A','confirmed'):await h.c.secureMatchRequest('id /?',action,action==='PUT'?game():null,context);}catch(e){error={message:e.message,confirmed:e.serverWriteConfirmed};}
  results.push(clone({value,error,events,calls:h.calls,...h.report()}));
 }
 assert.deepEqual(results[1],results[0]);
});
