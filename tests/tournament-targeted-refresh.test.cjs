'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {topFunction}=require('./helpers/source-functions.cjs'),source=fs.readFileSync('index.html','utf8');
const clone=x=>JSON.parse(JSON.stringify(x));
function harness(){
 let server={id:'t',createdByUid:'A',format:'groups',groups:[{matches:[{id:'one',status:'pending'},{id:'other',status:'done',score1:5,score2:4}]}],unknown:{keep:42}},revision=1,deny=false,hold=null,heldMethod=null;
 const archive={saved:{id:'saved',tournamentLink:{tournamentId:'t',tournamentMatchId:'one'},endedAt:'2026-12-01',winner:0,playerIds:['a','b'],scores:[5,3]}};
 const calls=[],messages=[],elements=new Map(),disk=new Map();const $=id=>{if(!elements.has(id))elements.set(id,{classList:{remove(){}},disabled:false});return elements.get(id)};
 const c={cloudAuthenticated:true,cloudUid:'A',generation:0,currentUserRole:'player',DB_KEY:'db',SERIES_AUTHORITY_ENABLED:true,
 data:{tournaments:[clone(server)],matches:[]},match:null,selectedTournamentId:'t',console:{error(){},warn(){}},
 secureSeriesIdentity:()=>({uid:c.cloudUid,generation:c.generation,authenticated:c.cloudAuthenticated,emailVerified:true,profileId:'',role:c.currentUserRole}),ensureCloudToken:async()=>true,cloudUrl:p=>'/'+p,
 localStorage:{key:i=>[...disk.keys()][i]??null,get length(){return disk.size;},getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)},window:{},$,document:{querySelector:()=>({id:'screen-tournament-detail'})},toast:s=>messages.push(s),
 renderHistory(){},renderStats(){},renderPlayers(){},renderTournament(){},renderTournamentDetail(){},renderResultsTournaments(){},
 findTournamentMatch:(t,id)=>t.groups[0].matches.find(m=>m.id===id),tournamentHasGroups:()=>true,forceFinalizeTournamentIfResolved:()=>false,
 assignTournamentTables(){},repairDKOInvalidFutureMatches(){},rebuildSKOStateFromFinishedMatches:()=>false,canManageTournament:t=>t?.createdByUid===c.cloudUid,
 loadSecureMatches:async()=>{calls.push({path:'/matches',method:'GET'});c.data.matches=[{id:'saved',tournamentLink:{tournamentId:'t',tournamentMatchId:'one'},endedAt:'2026-12-01',winner:0,playerIds:['a','b'],scores:[5,3]}]},
 loadSecureTournaments:async()=>{calls.push({path:'/tournaments',method:'GET'});c.data.tournaments=[clone(server)]},confirm:()=>true,
 matchConfirmationUids:()=>[],currentUserIsSystemAdmin:()=>false,processTournamentResult(m){const t=c.data.tournaments[0],tm=t.groups[0].matches[0];Object.assign(tm,{status:'done',score1:m.scores[0],score2:m.scores[1]});return t},
 saveSecureMatch:async (m,operation)=>{await operation.completion.prepare(m);await operation.writeEvidence.sending();calls.push({path:'/matches/'+m.id,method:'PUT'});if(deny==='match'){await operation.writeEvidence.responded(403);throw Error('MATCH_SECURE_403');}await operation.writeEvidence.responded(200);c.data.matches.push(clone(m));},
 removeDeviceActiveMatch(){},saveDeviceActiveMatch(){},stopLiveHeartbeat(){},removeLiveMatch:async()=>{},saveData(){},
 fetch:async(path,o)=>{const route=path.split('?')[0],method=o.method||'GET';calls.push({path:route,method,headers:clone(o.headers||{})});if(hold&&(!heldMethod||heldMethod===method||heldMethod===route))await hold;if(method==='PUT'){if(deny==='network')throw TypeError('OFFLINE');if(deny&&deny!=='lost-ack')return {ok:false,status:deny===412?412:403,text:async()=>''};if(o.headers['if-match']!=='"v'+revision+'"')return {ok:false,status:412,text:async()=>''};server=JSON.parse(o.body);revision++;if(deny==='lost-ack')throw TypeError('LOST_ACK');}const value=clone(route==='/matches'?archive:server);return {ok:true,headers:{get:()=> '"v'+revision+'"'},json:async()=>clone(value)};}
 };
 vm.createContext(c);require('./helpers/tournament-reader.cjs').install(c,source);const functions=['secureTournamentRequest','readSecureTournament','loadSecureTournament','saveSecureTournament','refreshTournamentScreenData','reconcileTournamentResultsFromMatches','refreshTournamentFromCloud','persistFinishedMatch'];
 c.secureMatchesReader=require('../assets/js/matches-read-repository.js').create({authorize:context=>c.ensureCloudToken(context),authenticated:()=>c.cloudAuthenticated,url:p=>'/'+p+'?',now:()=>1,fetch:(...args)=>c.fetch(...args)});
 vm.runInContext('const tournamentReads=new Map();const tournamentCloudModels=new WeakSet();\n'+functions.map(n=>topFunction(source,n)).join('\n'),c);
 return {c,calls,messages,archive,disk,get server(){return server},set deny(x){deny=x},set hold(x){hold=x},set heldMethod(x){heldMethod=x},change(fn){fn(server);revision++}};
}
test('targeted single-flight, new-device result survives stale local archive reconciliation',async()=>{
 const h=harness();h.change(t=>t.groups[0].matches[1].score2=1);await Promise.all([h.c.loadSecureTournament('t'),h.c.loadSecureTournament('t')]);assert.equal(h.calls.length,1);h.c.data.matches=[{id:'old',endedAt:'2020',winner:0,playerIds:['a','b'],scores:[5,4],tournamentLink:{tournamentId:'t',tournamentMatchId:'other'}}];h.c.reconcileTournamentResultsFromMatches('t');assert.equal(h.c.data.tournaments[0].groups[0].matches[1].score2,1);assert.equal(h.calls.filter(x=>x.path==='/matches').length,0);
});
test('late response after account switch or local edit cannot replace the model',async()=>{
 for(const change of [h=>{h.c.cloudUid='B';h.c.generation++},h=>{h.c.data.tournaments[0].name='local draft'}]){const h=harness();let release;h.hold=new Promise(r=>release=r);const p=h.c.loadSecureTournament('t');await new Promise(setImmediate);change(h);release();await assert.rejects(p,/TOURNAMENT_SESSION_CHANGED|TOURNAMENT_READ_SUPERSEDED/);assert.notEqual(h.c.data.tournaments[0],h.server);}
});
function finished(){return {id:'saved',createdByUid:'A',status:'complete',winner:0,scores:[5,3],playerIds:['a','b'],endedAt:'2026-12-01',tournamentLink:{tournamentId:'t',tournamentMatchId:'one'}}}
test('confirmed result uses one fresh tournament + conditional PUT and no archive; preserves sibling/unknown fields',async()=>{
 const h=harness();h.change(t=>t.groups[0].matches[1].score2=2);h.c.match=finished();assert.equal((await h.c.persistFinishedMatch()).done,true);assert.equal(h.server.groups[0].matches[0].score1,5);assert.equal(h.server.groups[0].matches[1].score2,2);assert.deepEqual(h.server.unknown,{keep:42});assert.equal(h.calls.filter(x=>x.path==='/matches').length,0);assert.ok(h.calls.some(x=>x.path==='/tournaments/t'&&x.method==='PUT'&&x.headers['if-match']));
});
test('write rejection and simultaneous ETag conflict never confirm or overwrite remote data',async()=>{
 for(const mode of ['match','tournament','conflict']){const h=harness();h.c.match=finished();if(mode==='conflict'){const read=h.c.readSecureTournament;h.c.readSecureTournament=async tid=>{const r=await read(tid);h.change(t=>t.newDevice='preserved');return r;};}else h.deny=mode;assert.equal((await h.c.persistFinishedMatch()).done,false);assert.equal(h.server.groups[0].matches[0].status,'pending');if(mode==='conflict')assert.equal(h.server.newDevice,'preserved');assert.equal(h.calls.filter(x=>x.path==='/matches').length,0);}
});
test('manual target refresh avoids archive; explicit reconstruction uses only raw GET and one CAS tournament PUT',async()=>{
 const h=harness();await h.c.refreshTournamentFromCloud('t');assert.equal(h.calls.filter(x=>x.path==='/matches').length,0);
 h.change(t=>{t.playoffRevisionHistory=[{untouched:{keep:['past']}}];t.groups[0].matches[1].scoreCorrection={at:'manual'};});
 h.archive.corrected={...clone(h.archive.saved),id:'old-score',scores:[5,99],tournamentLink:{tournamentId:'t',tournamentMatchId:'other'}};
 const historical=clone(h.server.playoffRevisionHistory),untouched=clone(h.server.groups[0].matches[1]);await h.c.refreshTournamentFromCloud('t',true);
 assert.equal(h.calls.filter(x=>x.path==='/matches').length,1);const writes=h.calls.filter(x=>x.method!=='GET');assert.equal(writes.length,1);assert.equal(writes[0].path,'/tournaments/t');assert.equal(writes[0].headers['if-match'],'"v2"');
 assert.equal(h.server.groups[0].matches[0].score1,5);assert.equal(h.server.groups[0].matches[0].score2,3);assert.equal(h.server.groups[0].matches[0].winnerId,'a');
 assert.deepEqual(h.server.playoffRevisionHistory,historical);assert.deepEqual(h.server.groups[0].matches[1],untouched);assert.deepEqual(h.server.unknown,{keep:42});assert.deepEqual(clone(h.c.data.tournaments[0]),h.server);assert.deepEqual(h.c.data.matches,[],'raw archive never replaces local active/recovery data');
});

for(const deny of [403,412,'network','lost-ack'])test('reconstruction '+deny+' preserves confirmed model/proposal with no automatic replay',async()=>{
 const h=harness(),before=clone(h.c.data.tournaments);h.deny=deny;await h.c.refreshTournamentFromCloud('t',true);assert.deepEqual(clone(h.c.data.tournaments),before);assert.equal(h.disk.size,0);
 assert.equal(vm.runInContext('tournamentMutationDrafts.size',h.c),1);assert.equal(h.calls.filter(x=>x.method==='PUT').length,1);
 if(typeof deny==='string'){const count=h.calls.length;await h.c.refreshTournamentFromCloud('t',true);assert.equal(h.calls.length,count);assert.equal(vm.runInContext('tournamentMutationJobs.size',h.c),1);}
 else assert.equal(h.server.groups[0].matches[0].status,'pending');
});
test('reconstruction respects an existing mutation and rejects delayed archive GET after another confirmed write',async()=>{
 const busy=harness();let release;busy.hold=new Promise(r=>release=r);busy.heldMethod='PUT';const draft=busy.c.tournamentEditableCopy(busy.c.data.tournaments[0]);draft.name='new';const write=busy.c.saveSecureTournament(draft);await new Promise(setImmediate);const before=busy.calls.length;await busy.c.refreshTournamentFromCloud('t',true);assert.equal(busy.calls.length,before);release();await write;
 const h=harness();let resume;h.hold=new Promise(r=>resume=r);h.heldMethod='/matches';const reconstruction=h.c.refreshTournamentFromCloud('t',true);await new Promise(setImmediate);
 const next=h.c.tournamentEditableCopy(h.c.data.tournaments[0]);next.name='confirmed elsewhere in this tab';await h.c.saveSecureTournament(next);resume();await reconstruction;
 assert.equal(h.c.data.tournaments[0].name,next.name);assert.equal(h.server.groups[0].matches[0].status,'pending');assert.equal(h.calls.filter(x=>x.method==='PUT').length,1);
});
for(const phase of ['GET','PUT'])test('reconstruction rejects old '+phase+' after identity A→B→A without cache/UI publication',async()=>{
 const h=harness(),before=clone(h.c.data.tournaments);let release;h.hold=new Promise(r=>release=r);h.heldMethod=phase;const pending=h.c.refreshTournamentFromCloud('t',true);await new Promise(setImmediate);
 h.c.cloudUid='B';h.c.generation++;h.c.cloudUid='A';h.c.generation++;release();await pending;assert.deepEqual(clone(h.c.data.tournaments),before);assert.equal(h.disk.size,0);assert.equal(h.messages.length,0);if(phase==='GET')assert.equal(h.calls.filter(x=>x.path==='/matches').length,0);
});
test('reconstruction cancellation/permissions and multi-write historical editor stay fail-closed',async()=>{
 const declined=harness();declined.c.confirm=()=>false;await declined.c.refreshTournamentFromCloud('t',true);assert.equal(declined.calls.length,0);
 for(const adjust of [h=>{h.c.cloudUid='not-owner';},h=>h.change(t=>t.historicalStructure={creationKey:'original'})]){
  const h=harness();adjust(h);await h.c.refreshTournamentFromCloud('t',true);assert.equal(h.calls.filter(x=>x.path==='/matches'||x.method!=='GET').length,0);
 }
});
test('unchanged reconstruction refreshes confirmed server fields with no PUT; a newer GET during archive read wins',async()=>{
 const h=harness();await h.c.refreshTournamentFromCloud('t',true);h.change(t=>t.unknown.fresh=true);const writes=h.calls.filter(x=>x.method==='PUT').length;await h.c.refreshTournamentFromCloud('t',true);
 assert.equal(h.calls.filter(x=>x.method==='PUT').length,writes);assert.equal(h.c.data.tournaments[0].unknown.fresh,true);
 const delayed=harness();let release;delayed.hold=new Promise(r=>release=r);delayed.heldMethod='/matches';const pending=delayed.c.refreshTournamentFromCloud('t',true);await new Promise(setImmediate);delayed.change(t=>t.unknown.newerGET=true);await delayed.c.loadSecureTournament('t');release();await pending;
 assert.equal(delayed.c.data.tournaments[0].unknown.newerGET,true);assert.equal(delayed.calls.filter(x=>x.method==='PUT').length,0);
});
test('already recorded identical result is not reapplied; conflicting completed result/correction is not overwritten',async()=>{
 for(const conflict of [false,true]){const h=harness();h.change(t=>Object.assign(t.groups[0].matches[0],{status:'done',scoreboardMatchId:'saved',score1:5,score2:conflict?1:3}));let applied=0;h.c.processTournamentResult=()=>{applied++;throw Error('must not reapply')};h.c.match=finished();assert.equal((await h.c.persistFinishedMatch()).done,!conflict);assert.equal(applied,0);assert.equal(h.calls.filter(x=>x.path==='/tournaments/t'&&x.method==='PUT').length,0);assert.equal(h.server.groups[0].matches[0].score2,conflict?1:3);}
});
test('archive result/history/FC readers and active backup stay present; new foreground gate only reads archive for archive screens',()=>{
 for(const n of ['loadSecureMatches','openResultsSection','saveActiveMatchCloudBackupNow'])assert.ok(topFunction(source,n));assert.match(source,/const reads=archiveNeeded\?\[loadSecureMatches\(\),loadSecureTournaments\(\)\]/);assert.match(source,/visible:\(\)=>!document.hidden,intervalMs:25000/);assert.match(source,/function renderTournamentStats\(\)/);
});
