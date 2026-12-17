'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const {topFunction}=require('./helpers/source-functions.cjs'),source=fs.readFileSync('index.html','utf8');
const copy=x=>JSON.parse(JSON.stringify(x)),deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
function harness(storage){
 let server={id:'t',createdByUid:'A',managerUids:{},value:0,unknown:{keep:[0,false,'future']}},version=1,mode='',hold=null;
 const calls=[],toasts=[],disk=[],cacheDisk=new Map();
 const c={window:{TournamentReadRepository:require('../assets/js/tournament-read-repository.js'),TournamentWriteRepository:require('../assets/js/tournament-write-repository.js'),TournamentSeriesRepository:require('../assets/js/tournament-series-repository.js')},
  uid:'A',profileId:'p',generation:1,role:'player',data:{tournaments:[copy(server)]},cloudUid:'A',
  secureSeriesIdentity:()=>({uid:c.uid,authenticated:c.cloudAuthenticated!==false,profileId:c.profileId,generation:c.generation,role:c.role}),
  canManageTournament:t=>t?.createdByUid===c.uid,toast:m=>toasts.push(m),
  esc:x=>String(x).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k])),
  ensureCloudToken:async context=>{if(hold?.phase==='auth')await hold.promise;return !context||context.current();},cloudUrl:p=>'/'+p,
  localStorage:{getItem:k=>cacheDisk.get(k)??null,setItem:(k,v)=>{cacheDisk.set(k,v);disk.push(v);},removeItem:k=>cacheDisk.delete(k)},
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
 const persistence=require('./helpers/tournament-persistence.cjs').install(c,storage);
 vm.createContext(c);require('./helpers/local-persistence.cjs').install(c,source);
 const start=source.indexOf('  const secureTournamentReader='),end=source.indexOf('  async function loadSecureTournament(',start);
 vm.runInContext(source.slice(start,end)+'\n'+topFunction(source,'loadSecureTournament')+'\n'+topFunction(source,'saveSecureTournament')+'\n'+topFunction(source,'deleteSecureTournament')+'\n'+topFunction(source,'window.poolTournamentCalendarSnapshot')+'\n'+topFunction(source,'window.registerForTournament'),c);
 return {c,calls,toasts,disk,cacheDisk,persistence,ready:()=>vm.runInContext('tournamentMutationReady',c),get server(){return copy(server)},change(fn){fn(server);version++;},set mode(v){mode=v},hold(phase){hold={phase,...deferred()};return hold;},draft:()=>c.tournamentEditableCopy(c.data.tournaments[0]),write:(t,ctx)=>c.saveSecureTournament(t,ctx),state:()=>vm.runInContext('({revision:tournamentWriteRevision,jobs:tournamentMutationJobs.size,drafts:tournamentMutationDrafts.size})',c)};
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
test('proposal export action safely preserves an untrusted ID without executing it',async()=>{
 const h=harness(),id="t');throw Error('injected');('";h.c.syntheticId=id;vm.runInContext("tournamentMutationDrafts.set(tournamentOwnerKey(syntheticId),{state:'UNKNOWN'})",h.c);
 await h.ready();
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

function registrant(){
 const h=harness();h.change(t=>{t.createdByUid='organizer';t.registrations=[];t.publicInfo={capacity:2};});
 h.c.cloudAuthenticated=true;h.c.data.players={p:{id:'p',ownerUid:'A',name:'Synthetic participant'}};h.c.data.tournaments=[h.server];
 h.c.window.renderTournamentCalendar=()=>{h.c.calendarRenders=(h.c.calendarRenders||0)+1;};
 h.register=()=>h.c.window.registerForTournament('t');return h;
}
test('calendar participant registers with source CAS, full unknown fields and no manager privilege',async()=>{
 const h=registrant(),before=h.server,gate=h.hold('PUT'),pending=h.register();await new Promise(r=>setImmediate(r));
 assert.deepEqual(h.c.data.tournaments[0],before);assert.equal(h.c.canManageTournament(before),false);
 gate.resolve();assert.equal(await pending,true);assert.equal(h.calls[1].headers['if-match'],'"v2"');
 assert.deepEqual(h.calls.map(c=>c.method),['GET','PUT']);assert.deepEqual(h.server.unknown,before.unknown);
 assert.equal(h.server.createdByUid,'organizer');assert.equal(h.server.registrations.length,1);assert.equal(h.server.registrations[0].playerId,'p');assert.equal(h.server.registrations[0].uid,'A');
 assert.deepEqual(copy(h.c.data.tournaments[0]),h.server);assert.equal(h.c.calendarRenders,1);assert.equal(h.disk.length,1);
 assert.equal(await h.register(),false);assert.equal(h.calls.length,2,'already registered does not send anything');
});
test('calendar preserves linked-player and capacity validation with no cloud mutation',async()=>{
 const h=registrant();h.c.cloudUid='';assert.equal(await h.register(),false);assert.equal(h.calls.length,0);
 h.c.cloudUid='A';h.c.data.players={};assert.equal(await h.register(),false);assert.equal(h.calls.length,0);
 h.c.data.players={p:{id:'p',ownerUid:'A'}};h.change(t=>t.publicInfo.capacity=1);h.change(t=>t.registrations=[{playerId:'other'}]);h.c.data.tournaments=[h.server];
 assert.equal(await h.register(),false);assert.equal(h.calls.length,0);assert.match(h.toasts.at(-1),/Kapacita/);
});
test('calendar cannot claim ownership of a legacy record or authorize a stale logged-out UID',async()=>{
 const h=registrant();h.change(t=>delete t.createdByUid);h.c.data.tournaments=[h.server];assert.equal(await h.register(),true);assert.equal('createdByUid' in h.server,false);
 const loggedOut=registrant();loggedOut.c.cloudAuthenticated=false;assert.equal(await loggedOut.register(),false);assert.equal(loggedOut.calls.filter(c=>c.method==='PUT').length,0);
 const detached=registrant(),gate=detached.hold('GET'),pending=detached.register();await new Promise(r=>setImmediate(r));detached.c.data.players.p.ownerUid='B';gate.resolve();assert.equal(await pending,false);assert.equal(detached.calls.filter(c=>c.method==='PUT').length,0);
});
for(const mode of ['403','412','network','lost-ack'])test('calendar '+mode+' keeps confirmed data/proposal and never retries automatically',async()=>{
 const h=registrant(),before=h.server;h.mode=mode;assert.equal(await h.register(),false);
 assert.deepEqual(h.c.data.tournaments[0],before);assert.equal(h.disk.length,0);assert.equal(h.state().drafts,1);assert.equal(h.c.calendarRenders||0,0);
 if(['network','lost-ack'].includes(mode)){assert.equal(await h.register(),false);assert.equal(h.state().jobs,1);assert.match(h.toasts.join(' '),/neznám|nejasn/);}
 assert.equal(h.calls.filter(c=>c.method==='PUT').length,1);assert.ok(h.calls.every(c=>c.method==='GET'||c.headers['if-match']));
});
test('calendar does not overwrite a changed source or start a parallel registration/manager write',async()=>{
 const stale=registrant();stale.change(t=>t.unknown.concurrent=true);assert.equal(await stale.register(),false);assert.equal(stale.calls.filter(c=>c.method==='PUT').length,0);assert.equal(stale.server.unknown.concurrent,true);
 const h=registrant(),draft=h.draft(),gate=h.hold('PUT'),pending=h.register();await new Promise(r=>setImmediate(r));
 assert.equal(await h.register(),false);await assert.rejects(h.write(draft),/BUSY/);gate.resolve();assert.equal(await pending,true);assert.equal(h.calls.filter(c=>c.method==='PUT').length,1);
});
for(const phase of ['auth','PUT'])test('calendar A→B→A during '+phase+' has no stale publication, cache or success UI',async()=>{
 const h=registrant(),before=h.server,gate=h.hold(phase),pending=h.register();await new Promise(r=>setImmediate(r));
 h.c.uid='B';h.c.cloudUid='B';h.c.generation++;h.c.uid='A';h.c.cloudUid='A';h.c.generation++;
 gate.resolve();assert.equal(await pending,false);assert.deepEqual(h.c.data.tournaments[0],before);assert.equal(h.disk.length,0);assert.equal(h.c.calendarRenders||0,0);
 assert.equal(h.toasts.some(t=>t==='Na turnaj jsi byl zaregistrován.'),false);if(phase==='auth')assert.equal(h.calls.length,0);
});
test('own-registration allowance cannot change owner/results, delete, register another profile or replace manager authorization',async()=>{
 for(const change of [t=>t.createdByUid='A',t=>t.value=123,t=>t.registrations[0].playerId='other']){
  const h=registrant(),draft=h.draft();const registration={playerId:'p',name:'Synthetic participant',uid:'A',registeredAt:'synthetic'};
  draft.registrations.push({...registration});h.c.draft=draft;h.c.registration=registration;vm.runInContext('tournamentDraftBases.get(draft).registration=registration',h.c);change(draft);
  await assert.rejects(h.write(draft),/PERMISSION/);assert.equal(h.calls.filter(c=>c.method!=='GET').length,0);
 }
 const h=registrant();await assert.rejects(h.write(h.draft()),/PERMISSION/);await assert.rejects(h.c.deleteSecureTournament('t'),/PERMISSION/);assert.equal(h.calls.filter(c=>c.method!=='GET').length,0);
});
test('calendar script uses the app-owned bridge, not inaccessible private app globals',async()=>{
 const h=registrant(),up={innerHTML:''},past={innerHTML:''},button={getAttribute:()=> 't'};
 h.c.document={getElementById:id=>id==='tournamentUpcomingList'?up:id==='tournamentPastList'?past:null,querySelectorAll:s=>s==='.tournament-register-btn'?[button]:[],addEventListener(){}};
 const start=source.indexOf('<script id="tournament-community-hub-script">')+'<script id="tournament-community-hub-script">'.length;
 vm.runInContext(source.slice(start,source.indexOf('</script>',start)),h.c);h.c.window.renderTournamentCalendar();
 assert.match(up.innerHTML,/REGISTROVAT SE/);assert.equal(await button.onclick(),true);assert.match(up.innerHTML,/REGISTROVÁN/);assert.equal(h.server.registrations.length,1);
});

test('UNKNOWN reload restores the block and owner-only proposal without GET reconciliation or replay',async()=>{
 const h=harness(),draft=h.draft();draft.value=42;h.mode='lost-ack';await assert.rejects(h.write(draft));assert.equal(h.persistence.rows.size,1);
 const reload=harness(h.persistence);await reload.ready();assert.equal(reload.c.tournamentMutationBusy('t'),true);assert.equal(reload.c.tournamentMutationEntry('t').draft.value,42);assert.equal(reload.calls.length,0);
 reload.c.uid='B';reload.c.generation++;assert.equal(reload.c.tournamentMutationEntry('t'),null);assert.equal(reload.c.tournamentMutationBusy('t'),true);
 await assert.rejects(reload.write({id:'t'}),/BUSY/);reload.c.uid='A';reload.c.generation++;assert.equal(reload.c.tournamentMutationEntry('t').draft.value,42);assert.equal(reload.calls.length,0);
 reload.c.cloudAuthenticated=false;assert.equal(reload.c.tournamentMutationEntry('t'),null,'stale logged-out UID cannot export');reload.c.cloudAuthenticated=true;reload.c.profileId='other';assert.equal(reload.c.tournamentMutationEntry('t'),null,'another profile cannot export');
});
for(const mode of ['', 'decode','403','412'])test('durable receipt closes only after known '+(mode||'ACK'),async()=>{
 const h=harness(),draft=h.draft();draft.value=1;h.mode=mode;const promise=h.write(draft);if(['403','412'].includes(mode))await assert.rejects(promise);else await promise;
 assert.equal(h.persistence.rows.size,0);const reloaded=harness(h.persistence);await reloaded.ready();assert.equal(reloaded.c.tournamentMutationBusy('t'),false);
});
for(const fault of ['open','write','readback'])test('durable '+fault+' failure cannot send a PUT or update confirmed state',async()=>{
 const storage=require('./helpers/tournament-persistence.cjs').memory();storage.fault=fault;const h=harness(storage),draft=h.draft();draft.value=1;await assert.rejects(h.write(draft),/DURABLE/);
 assert.equal(h.calls.filter(c=>c.method!=='GET').length,0);assert.equal(h.c.data.tournaments[0].value,0);assert.equal(h.disk.length,0);await assert.rejects(h.write(draft),/DURABLE|BUSY/);assert.equal(h.calls.filter(c=>c.method!=='GET').length,0);
});
test('durable reservation serializes two tabs and failed closing does not turn an ACK into failure',async()=>{
 const storage=require('./helpers/tournament-persistence.cjs').memory(),a=harness(storage),b=harness(storage);await Promise.all([a.ready(),b.ready()]);const draft=a.draft(),other=b.draft(),gate=a.hold('PUT');draft.value=1;
 const pending=a.write(draft);await new Promise(r=>setImmediate(r));await assert.rejects(b.write(other),/DURABLE_PENDING/);assert.equal(b.calls.filter(c=>c.method==='PUT').length,0);gate.resolve();await pending;
 const c=harness();c.persistence.fault='finish';const next=c.draft();next.value=2;await c.write(next);assert.equal(c.c.data.tournaments[0].value,2);assert.equal(c.c.tournamentMutationEntry('t').state,'COMMITTED');assert.equal(c.c.tournamentMutationBusy('t'),true);
});
test('known ACK closes durability before delayed JSON; no credentials enter the receipt',async()=>{
 const h=harness(),draft=h.draft(),gate=h.hold('write-json');draft.value=1;h.c.cloudIdToken='SECRET_ID_TOKEN';h.c.cloudRefreshToken='SECRET_REFRESH_TOKEN';const pending=h.write(draft);await new Promise(r=>setImmediate(r));
 assert.equal(h.persistence.rows.size,0,'ACK closes before response JSON');assert.equal(h.state().jobs,1);gate.resolve();await pending;
 const unknown=harness(),proposal=unknown.draft();unknown.mode='network';unknown.c.cloudIdToken='SECRET_ID_TOKEN';unknown.c.cloudRefreshToken='SECRET_REFRESH_TOKEN';await assert.rejects(unknown.write(proposal));assert.doesNotMatch(JSON.stringify([...unknown.persistence.rows.values()]),/SECRET_ID_TOKEN|SECRET_REFRESH_TOKEN|cloudIdToken|cloudRefreshToken/);
});
async function unknownReview(storage){
 const h=harness(storage);await h.ready();vm.runInContext('renderTournamentUnknown=()=>{}',h.c);
 if(!h.persistence.rows.size){const draft=h.draft();draft.value=42;h.mode='network';await assert.rejects(h.write(draft));h.mode='';}
 await h.c.window.openTournamentUnknown('t');h.review=()=>vm.runInContext('tournamentUnknownReview',h.c);return h;
}
test('UNKNOWN review reload, difference and export never confirm or unlock the operation',async()=>{
 const h=await unknownReview(),r=h.review();await h.c.compareTournamentUnknown(r);assert.equal(r.comparison.value.value,0);assert.ok(h.c.tournamentUnknownDiff(r.receipt.draft,r.comparison.value).some(d=>d.path.includes('value')));
 assert.equal(h.c.tournamentUnknownDiff({missing:null},{}).length,1);assert.equal(h.c.tournamentMutationBusy('t'),true);assert.equal(h.persistence.rows.size,1);
 let exported;h.c.Blob=class{constructor(parts){exported=JSON.parse(parts[0]);}};h.c.URL={createObjectURL:()=>'/synthetic',revokeObjectURL(){}};h.c.setTimeout=()=>{};h.c.document={createElement:()=>({click(){},remove(){}}),body:{appendChild(){}}};h.c.window.exportTournamentMutationDraft('t');
 assert.equal(exported.operation.operationId,r.receipt.operationId);assert.equal(exported.comparison.value.value,0);assert.equal(exported.tournament.value,42);assert.equal(h.c.tournamentMutationBusy('t'),true);
 const reload=await unknownReview(h.persistence);assert.equal(reload.review().receipt.operationId,r.receipt.operationId);assert.equal(reload.calls.length,0);
 const match=await unknownReview();match.change(t=>Object.assign(t,match.review().receipt.draft));await match.c.compareTournamentUnknown(match.review());assert.equal(match.c.tournamentUnknownDiff(match.review().receipt.draft,match.review().comparison.value).length,0);assert.equal(match.persistence.rows.get('t').state,'UNRESOLVED');assert.equal(match.c.tournamentMutationBusy('t'),true,'GET match is never operation proof');
});
test('explicit resolution keeps a persistent fresh-load gate and never replays the proposal',async()=>{
 const h=await unknownReview(),r=h.review(),putCount=h.calls.filter(c=>c.method==='PUT').length;h.c.persistTournamentCache();const confirmedCache=h.cacheDisk.get('db_tournaments_v1');await h.c.compareTournamentUnknown(r);assert.equal(h.cacheDisk.get('db_tournaments_v1'),confirmedCache,'comparison never caches the UNKNOWN proposal');await h.c.resolveTournamentUnknown(r,false);assert.equal(h.persistence.rows.get('t').state,'UNRESOLVED');
 await h.c.resolveTournamentUnknown(r,true);assert.equal(h.persistence.rows.get('t').state,'RELOAD_REQUIRED');assert.equal(h.c.tournamentMutationBusy('t'),true);await assert.rejects(h.write({id:'t'}),/BUSY/);
 assert.equal(h.cacheDisk.get('db_tournaments_v1'),confirmedCache,'manual close alone never publishes the proposal');const reloaded=harness(h.persistence);for(const [k,v]of h.cacheDisk)reloaded.cacheDisk.set(k,v);reloaded.change(t=>t.value=7);await reloaded.ready();assert.equal(reloaded.c.tournamentMutationBusy('t'),true);await reloaded.c.loadSecureTournament('t');assert.equal(JSON.parse(reloaded.cacheDisk.get('db_tournaments_v1')).tournaments[0].value,7,'required fresh GET supersedes the old cache, never proposal42');assert.equal(h.persistence.rows.size,0);assert.equal(reloaded.c.tournamentMutationBusy('t'),false);assert.equal(reloaded.calls.every(c=>c.method==='GET'),true);
 assert.equal(h.calls.filter(c=>c.method==='PUT').length,putCount);assert.equal(reloaded.c.data.tournaments[0].value,7,'fresh server state, never replay42');
});
test('two cards can resolve an operation only once; IDB/permission/state conflicts remain blocked',async()=>{
 const a=await unknownReview(),b=await unknownReview(a.persistence);await a.c.compareTournamentUnknown(a.review());await b.c.compareTournamentUnknown(b.review());await Promise.all([a.c.resolveTournamentUnknown(a.review(),true),b.c.resolveTournamentUnknown(b.review(),true)]);
 assert.equal(a.persistence.rows.get('t').state,'RELOAD_REQUIRED');assert.equal([a.review(),b.review()].filter(r=>r.receipt.state==='RELOAD_REQUIRED').length,1);
 for(const fault of ['resolve','permission','source','record']){const h=await unknownReview(),r=h.review();await h.c.compareTournamentUnknown(r);if(fault==='resolve')h.persistence.fault='resolve';if(fault==='permission')h.c.canManageTournament=()=>false;if(fault==='source')h.change(t=>t.value=7);if(fault==='record')h.persistence.rows.get('t').operationId='different';await h.c.resolveTournamentUnknown(r,true);assert.equal(h.c.tournamentMutationBusy('t'),true);assert.equal(h.persistence.rows.get('t').state,'UNRESOLVED');assert.equal(r.comparison,null);}
});
test('review A→B→A and delayed authorization cannot close or expose the old operation',async()=>{
 const h=await unknownReview(),r=h.review();await h.c.compareTournamentUnknown(r);const gate=h.hold('GET'),pending=h.c.resolveTournamentUnknown(r,true);await new Promise(r=>setImmediate(r));h.c.uid='B';h.c.generation++;h.c.uid='A';h.c.generation++;gate.resolve();await pending;
 assert.equal(h.persistence.rows.get('t').state,'UNRESOLVED');h.c.document={getElementById:()=>({classList:{remove(){}}})};h.c.syncTournamentUnknownIdentity();assert.equal(h.review(),null);assert.equal(h.c.tournamentUnknownCurrent(r),false);
});
test('late ACK after manual close cannot delete the refresh gate or publish an old draft',async()=>{
 const h=harness(),draft=h.draft(),gate=h.hold('PUT');draft.value=9;const write=h.write(draft).catch(e=>e);await new Promise(r=>setImmediate(r));
 const other=await unknownReview(h.persistence),r=other.review();await other.c.compareTournamentUnknown(r);await other.c.resolveTournamentUnknown(r,true);assert.equal(h.persistence.rows.get('t').state,'RELOAD_REQUIRED');gate.resolve();const error=await write;
 assert.match(error.message,/SUPERSEDED/);assert.equal(h.c.data.tournaments[0].value,0);assert.equal(h.disk.length,0);assert.equal(h.persistence.rows.get('t').state,'RELOAD_REQUIRED');
});
test('old GET cannot satisfy reload gate; a failed refresh keeps the gate and CAS intact',async()=>{
 const h=await unknownReview(),r=h.review();await h.c.compareTournamentUnknown(r);let release;const original=h.c.fetch;h.c.fetch=async(...args)=>{if((args[1]?.method||'GET')==='GET')await new Promise(resolve=>{release=resolve;});return original(...args);};const old=h.c.loadSecureTournament('t').catch(e=>e);await new Promise(r=>setImmediate(r));h.c.fetch=original;
 await h.c.resolveTournamentUnknown(r,true);release();assert.match((await old).message,/SESSION|SUPERSEDED/);assert.equal(h.persistence.rows.get('t').state,'RELOAD_REQUIRED');h.persistence.fault='refresh';await assert.rejects(h.c.loadSecureTournament('t'));assert.equal(h.c.tournamentMutationBusy('t'),true);
});
