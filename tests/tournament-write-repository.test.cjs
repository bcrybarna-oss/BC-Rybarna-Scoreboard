'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {topFunction}=require('./helpers/source-functions.cjs'),source=fs.readFileSync('index.html','utf8'),baseline=require('./fixtures/tournament-write-main-e30f806.json'),copy=x=>JSON.parse(JSON.stringify(x));
test('HTTP ACK hook finishes before JSON without delaying the acknowledgement evidence itself',async()=>{
 let release;const gate=new Promise(r=>release=r),events=[];
 const writer=require('../assets/js/tournament-write-repository.js').create({authorize:async()=>true,url:()=>'/synthetic',fetch:async()=>({ok:true,json:async()=>{events.push('json');return {};}})});
 const pending=writer.write('t','PUT',{}, {current:()=>true,acknowledged:()=>{events.push('ack');return gate;}});await new Promise(setImmediate);assert.deepEqual(events,['ack']);release();await pending;assert.deepEqual(events,['ack','json']);
});
function harness(old=false,mode='ok'){
 const calls=[],events=[];let valid=true,token='before',remote=null,written=null;
 const c={window:{},SERIES_AUTHORITY_ENABLED:mode==='blocked',Date:class extends Date{constructor(){super('2026-12-09T12:00:00Z');}},
  ensureCloudToken:async()=>{events.push('authorize');token='authorized';return mode!=='no-auth';},cloudUrl:p=>'/'+p+'?auth='+token,
  historicalCanManage:t=>mode!=='permission'&&!(mode==='permission-remote'&&t?.remote),historicalFingerprint:JSON.stringify,historicalRemember:t=>{events.push('remember');return t;},
  fetch:async(url,o={})=>{calls.push(copy({url,o}));const write=o.method==='PUT'||o.method==='PATCH'||o.method==='DELETE';events.push(write?'write':'read');if(mode==='network'||mode==='readback-network'&&written||mode==='lost-ACK'&&write)throw TypeError('OFFLINE');if(write){written=JSON.parse(o.body||'null');if(mode==='historical-ok'||mode==='token-between')remote=copy(written);}const status=mode==='GET403'&&!write?403:typeof mode==='number'?mode:mode==='412'&&write?412:mode==='PUT503'&&write?503:200;
   return {ok:status<400,status,headers:{get:()=>mode==='missing-etag'?null:'"opaque"'},text:async()=>mode==='text-fails'?Promise.reject(Error('NO_TEXT')):'x'.repeat(200),json:async()=>{events.push('json');if(mode==='decode')throw SyntaxError('INVALID_JSON');if(mode==='session-JSON')valid=false;if(mode==='token-between'&&!write)token='refreshed';return copy(remote);}};}
 };
 vm.createContext(c);require('./helpers/tournament-reader.cjs').install(c,source);vm.runInContext((old?baseline.functions.secureTournamentRequest:"  async function secureTournamentRequest(...args){return secureTournamentWriter.write(...args);}")+'\n'+(old?baseline.functions.historicalPersist:topFunction(source,'historicalPersist')),c);
 return {c,calls,events,context:{current:()=>valid,withEtag:true,expectedEtag:'"opaque"'},set remote(v){remote=copy(v);},report:()=>copy({calls,events,written,remote})};
}
for(const method of ['PUT','PATCH','DELETE'])for(const mode of ['ok',401,403,412,'network','decode','no-auth','session-JSON'])test('main/candidate tournament '+method+' transport parity '+mode,async()=>{
 const results=[];for(const old of [true,false]){const h=harness(old,mode);let value,error;try{value=await h.c.secureTournamentRequest('id /?',method,method==='DELETE'?null:{'groups/0/matches/2':{score:5,future:{nil:null,zero:0}}},h.context);}catch(e){error=e.message;}results.push(copy({value,error,...h.report()}));if(mode==='no-auth')assert.equal(h.calls.length,0);else assert.equal(h.calls.length,1);if(mode==='ok'){assert.equal(h.calls[0].o.headers['if-match'],'"opaque"');assert.equal(h.calls[0].o.headers['X-Firebase-ETag'],'true');assert.equal(value.etag,'"opaque"');}}assert.deepEqual(results[1],results[0]);
});
test('legacy historical baseline remains reference; uncoordinated historical writer is explicitly read-only in G1A',async()=>{
 for(const mode of ['blocked','permission','no-auth','GET403','network','decode','missing-etag','changed','retry','permission-remote','412','PUT503','lost-ACK','readback-network','readback-mismatch','historical-ok','token-between']){
  const results=[];for(const old of [true,false]){const h=harness(old,mode),next={id:'h',createdByUid:'owner',historicalStructure:{creationKey:'key',revision:0},future:{keep:[0,null,false]}};
   if(['changed','retry','permission-remote'].includes(mode))h.remote={...copy(next),remote:true,...(mode==='retry'?{}:{historicalStructure:{creationKey:'different'}})};
   let value,error;try{value=await h.c.historicalPersist(next,mode==='permission-remote'?{...copy(next),remote:true,historicalStructure:{creationKey:'different'}}:null);}catch(e){error=e.message;}results.push(copy({value,error,next,...h.report()}));
   if(!old){assert.ok(error);assert.equal(h.calls.length,0);continue;}
   if(['blocked','permission','no-auth'].includes(mode))assert.equal(h.calls.length,0);
   if(['historical-ok','token-between'].includes(mode)){assert.equal(error,undefined);assert.equal(h.calls.length,3);assert.equal(h.calls[0].url,h.calls[1].url);assert.equal(h.calls[1].o.headers['if-match'],'"opaque"');assert.deepEqual(next.future,{keep:[0,null,false]});assert.equal(next.historicalStructure.revision,1);}
   if(mode==='permission-remote')assert.match(error,/Oprávnění k turnaji se změnilo/);
   if(mode==='retry'){assert.equal(error,undefined);assert.equal(h.calls.length,1);}
   if(['412','PUT503','lost-ACK'].includes(mode)){assert.ok(error);assert.equal(h.calls.length,2);assert.equal(h.events.includes('remember'),false);}
  }assert.equal(results[1].calls.length,0,mode);
 }
});
test('one production writer, thin adapters and identical historical domain orchestration',()=>{
 assert.equal((source.match(/TournamentWriteRepository\.create\(/g)||[]).length,1);assert.ok(source.indexOf('assets/js/tournament-write-repository.js')<source.indexOf('  const secureTournamentWriter='));assert.match(source,/TOURNAMENT_WRITE_REPOSITORY_MODULE_UNAVAILABLE/);
 assert.doesNotMatch(topFunction(source,'secureTournamentRequest'),/fetch\(|ensureCloudToken|JSON.stringify/);assert.doesNotMatch(topFunction(source,'historicalPersist'),/fetch\(/);
 const original=baseline.functions.historicalPersist;const a=original.indexOf("    const url=cloudUrl("),b=original.indexOf('    // Retry after'),c=original.indexOf('    const saved=await fetch(url,'),d=original.indexOf('    const verified=await secureTournamentRequest');const expected=original.slice(0,a)+"    const prepared=await secureTournamentWriter.readHistoricalForWrite(next.id),remote=prepared.value;\n"+original.slice(b,c)+"    await prepared.write(next);\n"+original.slice(d);assert.equal(topFunction(require('./helpers/tournament-mutation-source.cjs').restore(source),'historicalPersist'),expected);
 assert.match(topFunction(source,'historicalPersist'),/HISTORICAL_G1A_BLOCKED/);
 const fn=topFunction(fs.readFileSync('assets/js/tournament-write-repository.js','utf8'),'write').replace('async function write(','async function secureTournamentRequest(').replaceAll('o.authorize(requestContext)','ensureCloudToken(requestContext)').replaceAll("o.fetch(o.url('tournaments/'+tournamentId),opts)","fetch(cloudUrl('tournaments/'+tournamentId),opts)").replace('    requestContext?.sending?.();\n','').replace('    await requestContext?.acknowledged?.();\n','');assert.equal(fn,baseline.functions.secureTournamentRequest.replace("    if(method==='GET')return secureTournamentReader.readById(tournamentId,body,requestContext);\n",''));
 assert.doesNotMatch(fs.readFileSync('assets/js/tournament-write-repository.js','utf8'),/localStorage|document\.|setInterval|setTimeout|data\.tournaments|historicalRemember|historicalFingerprint/);
});
