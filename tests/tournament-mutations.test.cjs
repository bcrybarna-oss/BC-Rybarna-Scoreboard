'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const {topFunction}=require('./helpers/source-functions.cjs'),source=fs.readFileSync('index.html','utf8');
const copy=x=>JSON.parse(JSON.stringify(x)),deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
function harness(){
 let server={id:'t',createdByUid:'A',managerUids:{},value:0,unknown:{keep:[0,false,'future']}},version=1,mode='',hold=null;
 const calls=[],toasts=[],disk=[];
 const c={window:{TournamentReadRepository:require('../assets/js/tournament-read-repository.js'),TournamentWriteRepository:require('../assets/js/tournament-write-repository.js'),TournamentSeriesRepository:require('../assets/js/tournament-series-repository.js')},
  uid:'A',profileId:'p',generation:1,role:'player',data:{tournaments:[copy(server)]},cloudUid:'A',
  secureSeriesIdentity:()=>({uid:c.uid,profileId:c.profileId,generation:c.generation,role:c.role}),
  canManageTournament:t=>t?.createdByUid===c.uid,toast:m=>toasts.push(m),
  esc:x=>String(x).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k])),
  ensureCloudToken:async context=>{if(hold?.phase==='auth')await hold.promise;return !context||context.current();},cloudUrl:p=>'/'+p,
  localPersistence:{writeDataRaw:v=>disk.push(v)},
  fetch:async(url,o={})=>{
   const method=o.method||'GET';calls.push({method,url,headers:o.headers,body:o.body});
   const snapshot=copy(server),etag='"v'+version+'"';
   if(hold?.phase===method)await hold.promise;
   if(method!=='GET'){
    if(mode==='network')throw TypeError('OFFLINE');
    if(mode==='403')return {ok:false,status:403,text:async()=>''};
    if(mode==='408')return {ok:false,status:408,text:async()=>''};
    if(mode==='412'||o.headers['if-match']!=='"v'+version+'"')return {ok:false,status:412,text:async()=>''};
    server=method==='DELETE'?null:JSON.parse(o.body);version++;
    if(mode==='lost-ack')throw TypeError('LOST_ACK');
   }
   return {ok:true,status:200,headers:{get:()=>etag},json:async()=>{if(hold?.phase==='json'||method!=='GET'&&hold?.phase==='write-json')await hold.promise;if(method!=='GET'&&mode==='decode')throw SyntaxError('INVALID_JSON');return method==='GET'?snapshot:copy(server);}};
  }
 };
 vm.createContext(c);
 const start=source.indexOf('  const secureTournamentReader='),end=source.indexOf('  async function loadSecureTournament(',start);
 vm.runInContext(source.slice(start,end)+'\n'+topFunction(source,'saveSecureTournament')+'\n'+topFunction(source,'deleteSecureTournament'),c);
 return {c,calls,toasts,disk,get server(){return copy(server)},change(fn){fn(server);version++;},set mode(v){mode=v},hold(phase){hold={phase,...deferred()};return hold;},draft:()=>c.tournamentEditableCopy(c.data.tournaments[0]),write:(t,ctx)=>c.saveSecureTournament(t,ctx),state:()=>vm.runInContext('({revision:tournamentWriteRevision,jobs:tournamentMutationJobs.size,drafts:tournamentMutationDrafts.size})',c)};
}
test('draft edits remain separate, CAS preserves all unknown fields and cache follows ACK',async()=>{
 const h=harness(),draft=h.draft();draft.value=1;assert.equal(h.c.data.tournaments[0].value,0);
 await h.write(draft);assert.equal(h.server.value,1);assert.equal(h.c.data.tournaments[0].value,1);assert.deepEqual(h.server.unknown,{keep:[0,false,'future']});assert.equal(h.calls[1].headers['if-match'],'"v1"');assert.equal(h.disk.length,1);
});
for(const mode of ['403','412'])test(mode+' preserves confirmed model and draft; explicit corrected attempt can succeed',async()=>{
 const h=harness(),draft=h.draft();draft.value=1;h.mode=mode;await assert.rejects(h.write(draft),new RegExp(mode));assert.equal(h.c.data.tournaments[0].value,0);assert.equal(h.server.value,0);assert.equal(draft.value,1);assert.equal(h.disk.length,0);assert.equal(h.state().drafts,1);h.mode='';await h.write(draft);assert.equal(h.server.value,1);
});
test('two simultaneous writes have one reservation; second cannot produce reversed ACK',async()=>{
 const h=harness(),a=h.draft(),b=h.draft(),gate=h.hold('PUT');a.value=1;b.value=2;const first=h.write(a);await new Promise(r=>setImmediate(r));await assert.rejects(h.write(b),/BUSY/);assert.equal(h.c.data.tournaments[0].value,0);gate.resolve();await first;assert.equal(h.server.value,1);assert.equal(h.calls.filter(c=>c.method==='PUT').length,1);
});
test('network uncertainty blocks subsequent writes, retains draft, no automatic retry',async()=>{
 const h=harness(),draft=h.draft();draft.value=1;h.mode='network';await assert.rejects(h.write(draft),/OFFLINE/);assert.equal(h.state().jobs,1);assert.equal(h.state().drafts,1);assert.equal(h.c.data.tournaments[0].value,0);await assert.rejects(h.write(draft),/BUSY/);assert.equal(h.calls.filter(c=>c.method==='PUT').length,1);
});
test('HTTP ACK remains committed even if response JSON fails',async()=>{
 const h=harness(),draft=h.draft();draft.value=1;h.mode='decode';await h.write(draft);assert.equal(h.server.value,1);assert.equal(h.c.data.tournaments[0].value,1);assert.equal(h.state().jobs,0);
});
for(const phase of ['auth','PUT'])test('A→B→A while '+phase+' cannot publish or continue under new generation',async()=>{
 const h=harness(),draft=h.draft(),gate=h.hold(phase);draft.value=1;const pending=h.write(draft);await new Promise(r=>setImmediate(r));h.c.uid='B';h.c.generation++;h.c.uid='A';h.c.generation++;gate.resolve();await assert.rejects(pending,/AUTH|SESSION/);assert.equal(h.c.data.tournaments[0].value,0);assert.equal(h.disk.length,0);if(phase==='auth')assert.equal(h.calls.length,0);
});
test('old targeted GET cannot survive a confirmed write',async()=>{
 const h=harness(),gate=h.hold('GET'),read=h.c.readSecureTournament('t');await new Promise(r=>setImmediate(r));gate.resolve();const fresh=await read;const draft=h.draft();draft.value=1;await h.write(draft);assert.equal(fresh.current(),false);
});
test('old collection GET is rejected after confirmed mutation; no stale publication',async()=>{
 const h=harness(),gate=deferred();let revision=0,published=false;
 const loader=require('../assets/js/tournament-load-controller.js').create({identity:()=>({uid:'A'}),revision:()=>revision,authorityEnabled:()=>false,readCollection:async context=>{await gate.promise;assert.equal(context.current(),false);return {t:{value:0}};},publish:()=>published=true});
 const read=loader.load();revision++;gate.resolve();await assert.rejects(read,/SESSION/);assert.equal(published,false);
});
test('raw mutation without the registered CAS operation is fail-closed',async()=>{
 const h=harness();for(const method of ['PUT','PATCH','DELETE'])await assert.rejects(h.c.secureTournamentRequest('t',method,{id:'t'},{current:()=>true,expectedEtag:'"v1"',mutation:{}}),/CONTEXT_REQUIRED/);assert.equal(h.calls.length,0);
});
test('ETag is tied to the actual base, never attached blindly to a stale payload',async()=>{
 const h=harness(),draft=h.draft();draft.value=1;h.change(s=>s.remoteOnly=42);await assert.rejects(h.write(draft),/CONFLICT/);assert.equal(h.calls.filter(c=>c.method==='PUT').length,0);assert.equal(h.server.remoteOnly,42);
});
test('another device changes after GET: conditional write receives 412 and keeps its new fields',async()=>{
 const h=harness(),draft=h.draft(),gate=h.hold('PUT');draft.value=1;const task=h.write(draft);await new Promise(r=>setImmediate(r));h.change(s=>s.remoteOnly=42);gate.resolve();await assert.rejects(task,/412/);assert.equal(h.server.value,0);assert.equal(h.server.remoteOnly,42);
});
test('lost acknowledgement after server commit remains UNKNOWN with zero replay',async()=>{
 const h=harness(),draft=h.draft();draft.value=1;h.mode='lost-ack';await assert.rejects(h.write(draft),/LOST_ACK/);assert.equal(h.server.value,1);assert.equal(h.c.data.tournaments[0].value,0);await assert.rejects(h.write(draft),/BUSY/);assert.equal(h.calls.filter(c=>c.method==='PUT').length,1);
});
test('HTTP 408 is not treated as proof of rejection and never permits a blind retry',async()=>{
 const h=harness(),draft=h.draft();h.mode='408';await assert.rejects(h.write(draft),e=>e.tournamentWriteState==='UNKNOWN');await assert.rejects(h.write(draft),/BUSY/);assert.equal(h.calls.filter(c=>c.method==='PUT').length,1);
});
for(const change of [h=>h.c.role='other',h=>h.c.profileId='other',h=>h.c.uid='',h=>h.c.generation++])test('same-owner permission/profile/logout/generation changes reject delayed JSON before sending',async()=>{
 const h=harness(),draft=h.draft(),gate=h.hold('json'),task=h.write(draft);await new Promise(r=>setImmediate(r));change(h);gate.resolve();await assert.rejects(task,/SESSION/);assert.equal(h.calls.filter(c=>c.method==='PUT').length,0);assert.equal(h.disk.length,0);
});
test('old HTTP ACK/JSON cannot publish into A after A→B→A even when the server write succeeded',async()=>{
 const h=harness(),draft=h.draft(),gate=h.hold('write-json');draft.value=1;const task=h.write(draft);await new Promise(r=>setImmediate(r));h.c.uid='B';h.c.generation++;h.c.uid='A';h.c.generation++;gate.resolve();await assert.rejects(task,/SESSION/);assert.equal(h.server.value,1);assert.equal(h.c.data.tournaments[0].value,0);assert.equal(h.disk.length,0);
});
test('switching owner cannot start a second request for the same tournament while the first is outstanding',async()=>{
 const h=harness(),draft=h.draft(),gate=h.hold('PUT');const first=h.write(draft);await new Promise(r=>setImmediate(r));h.c.uid='B';h.c.generation++;await assert.rejects(h.write({id:'t'}),/BUSY/);gate.resolve();await assert.rejects(first,/SESSION/);assert.equal(h.calls.filter(c=>c.method==='PUT').length,1);assert.equal(h.disk.length,0);
});
test('a post-write targeted read never joins the stale in-flight GET or its old finalizer',async()=>{
 const h=harness(),gate=h.hold('GET'),old=h.c.readSecureTournament('t').catch(e=>e);await new Promise(r=>setImmediate(r));const draft=h.draft();draft.value=1;await h.write(draft,{current:()=>true,expectedEtag:'"v1"'});h.hold('none');
 const fresh=h.c.readSecureTournament('t');await new Promise(r=>setImmediate(r));assert.equal(h.calls.filter(c=>c.method==='GET').length,2);gate.resolve();assert.match((await old).message,/SESSION/);assert.equal((await fresh).value.value,1);
});
test('unrelated tournament revisions do not invalidate a valid targeted read',async()=>{
 const h=harness(),fresh=await h.c.readSecureTournament('t');vm.runInContext("advanceTournamentWriteRevision('another')",h.c);assert.equal(fresh.current(),true);
});
test('proposal export action safely preserves an untrusted ID without executing it',()=>{
 const h=harness(),id="t');throw Error('injected');('";h.c.syntheticId=id;vm.runInContext("tournamentMutationDrafts.set(tournamentOwnerKey(syntheticId),{state:'UNKNOWN'})",h.c);
 const html=h.c.tournamentMutationNoticeHtml(id),action=html.match(/onclick="([^"]*)"/)[1].replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');let exported;
 vm.runInNewContext(action,{exportTournamentMutationDraft:value=>exported=value});assert.equal(exported,id);
});
test('delete keeps its public return contract and denied DELETE never removes local/server state',async()=>{
 for(const mode of ['','403','412']){const h=harness();h.mode=mode;if(mode){await assert.rejects(h.c.deleteSecureTournament('t'),new RegExp(mode));assert.equal(h.c.data.tournaments.length,1);assert.equal(h.server.id,'t');assert.equal(h.disk.length,0);}else{assert.equal(await h.c.deleteSecureTournament('t'),undefined);assert.equal(h.c.data.tournaments.length,0);assert.equal(h.server,null);assert.equal(h.calls[1].headers['if-match'],'"v1"');}}
});
test('a delayed real collection publication cannot resurrect a confirmed deletion',async()=>{
 const h=harness(),gate=deferred(),snapshot=h.server;let caches=0;
 const loader=require('../assets/js/tournament-load-controller.js').create({identity:h.c.secureSeriesIdentity,revision:()=>h.c.tournamentCollectionRevision(),authorityEnabled:()=>false,readCollection:async()=>{await gate.promise;return {t:snapshot};},publish:items=>h.c.data.tournaments=items,tournaments:()=>h.c.data.tournaments,normalize(){},repair:()=>false,cache:()=>caches++,render(){}});
 const read=loader.load();await h.c.deleteSecureTournament('t');gate.resolve();await assert.rejects(read,/SESSION/);assert.equal(h.c.data.tournaments.length,0);assert.equal(caches,0);
});
test('new HTML fails closed with a stale writer or loader module before any mutation',()=>{
 let writes=0;
 for(const [name,api,code] of [['secureTournamentWriter','TournamentWriteRepository','TOURNAMENT_WRITER_VERSION_MISMATCH'],['secureTournamentLoader','TournamentLoadController','TOURNAMENT_LOADER_VERSION_MISMATCH']]){
  const start=source.indexOf('  const '+name+'='),marker="throw Error('"+code+"');",end=source.indexOf(marker,start)+marker.length;
  const context={window:{[api]:{create:()=>({write(){writes++;},load(){}})}}};
  assert.ok(start>=0&&end>start);assert.throws(()=>vm.runInNewContext(source.slice(start,end),context),new RegExp(code));
 }
 assert.equal(writes,0);
});
test('old owner ACK cannot invalidate or fail the new account collection load',async()=>{
 const h=harness(),writeGate=h.hold('PUT'),oldWrite=h.write(h.draft()).catch(e=>e);await new Promise(r=>setImmediate(r));h.c.uid='B';h.c.generation++;
 const readGate=deferred();let cached=0;
 const loader=require('../assets/js/tournament-load-controller.js').create({identity:h.c.secureSeriesIdentity,revision:()=>h.c.tournamentCollectionRevision(),authorityEnabled:()=>false,readCollection:async()=>{await readGate.promise;return {b:{id:'b'}};},publish:items=>h.c.data.tournaments=items,tournaments:()=>h.c.data.tournaments,normalize(){},repair:()=>false,cache:()=>cached++,render(){}});
 const currentRead=loader.load();writeGate.resolve();assert.match((await oldWrite).message,/SESSION/);readGate.resolve();await currentRead;assert.equal(h.c.uid,'B');assert.equal(h.c.data.tournaments[0].id,'b');assert.equal(cached,1);
});
test('old owner finalizer does not invalidate a targeted read in the new session',async()=>{
 const h=harness(),gate=h.hold('PUT'),old=h.write(h.draft()).catch(e=>e);await new Promise(r=>setImmediate(r));h.c.uid='B';h.c.generation++;const fresh=await h.c.readSecureTournament('t');gate.resolve();await old;assert.equal(fresh.current(),true);
});
