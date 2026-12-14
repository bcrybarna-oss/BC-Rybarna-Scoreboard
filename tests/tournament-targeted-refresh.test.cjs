'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {topFunction}=require('./helpers/source-functions.cjs'),source=fs.readFileSync('index.html','utf8');
const clone=x=>JSON.parse(JSON.stringify(x));
function harness(){
 let server={id:'t',createdByUid:'A',format:'groups',groups:[{matches:[{id:'one',status:'pending'},{id:'other',status:'done',score1:5,score2:4}]}],unknown:{keep:42}},revision=1,deny=false,hold=null;
 const calls=[],messages=[],elements=new Map(),disk=new Map();const $=id=>{if(!elements.has(id))elements.set(id,{classList:{remove(){}},disabled:false});return elements.get(id)};
 const c={cloudAuthenticated:true,cloudUid:'A',generation:0,currentUserRole:'player',DB_KEY:'db',SERIES_AUTHORITY_ENABLED:true,
 data:{tournaments:[clone(server)],matches:[]},match:null,selectedTournamentId:'t',console:{error(){},warn(){}},
 secureSeriesIdentity:()=>({uid:c.cloudUid,generation:c.generation,authenticated:c.cloudAuthenticated,emailVerified:true,profileId:'',role:c.currentUserRole}),ensureCloudToken:async()=>true,cloudUrl:p=>'/'+p,
 localStorage:{key:i=>[...disk.keys()][i]??null,get length(){return disk.size;},getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)},window:{},$,document:{querySelector:()=>({id:'screen-tournament-detail'})},toast:s=>messages.push(s),
 renderHistory(){},renderStats(){},renderPlayers(){},renderTournament(){},renderTournamentDetail(){},renderResultsTournaments(){},
 findTournamentMatch:(t,id)=>t.groups[0].matches.find(m=>m.id===id),tournamentHasGroups:()=>true,forceFinalizeTournamentIfResolved:()=>false,
 assignTournamentTables(){},repairDKOInvalidFutureMatches(){},rebuildSKOStateFromFinishedMatches:()=>false,
 loadSecureMatches:async()=>{calls.push({path:'/matches',method:'GET'});c.data.matches=[{id:'saved',tournamentLink:{tournamentId:'t',tournamentMatchId:'one'},endedAt:'2026-12-01',winner:0,playerIds:['a','b'],scores:[5,3]}]},
 loadSecureTournaments:async()=>{calls.push({path:'/tournaments',method:'GET'});c.data.tournaments=[clone(server)]},confirm:()=>true,
 matchConfirmationUids:()=>[],currentUserIsSystemAdmin:()=>false,processTournamentResult(m){const t=c.data.tournaments[0],tm=t.groups[0].matches[0];Object.assign(tm,{status:'done',score1:m.scores[0],score2:m.scores[1]});return t},
 saveSecureMatch:async (m,operation)=>{await operation.completion.prepare(m);await operation.writeEvidence.sending();calls.push({path:'/matches/'+m.id,method:'PUT'});if(deny==='match'){await operation.writeEvidence.responded(403);throw Error('MATCH_SECURE_403');}await operation.writeEvidence.responded(200);c.data.matches.push(clone(m));},
 removeDeviceActiveMatch(){},saveDeviceActiveMatch(){},stopLiveHeartbeat(){},removeLiveMatch:async()=>{},saveData(){},
 fetch:async(path,o)=>{calls.push({path,method:o.method,headers:clone(o.headers)});if(hold)await hold;if(o.method==='PUT'){if(deny) return {ok:false,status:403,text:async()=>''};if(o.headers['if-match']!=='"v'+revision+'"')return {ok:false,status:412,text:async()=>''};server=JSON.parse(o.body);revision++;}const value=clone(server);return {ok:true,headers:{get:()=> '"v'+revision+'"'},json:async()=>clone(value)};}
 };
 vm.createContext(c);require('./helpers/tournament-reader.cjs').install(c,source);const functions=['secureTournamentRequest','readSecureTournament','loadSecureTournament','saveSecureTournament','refreshTournamentScreenData','reconcileTournamentResultsFromMatches','refreshTournamentFromCloud','persistFinishedMatch'];
 vm.runInContext('const tournamentReads=new Map();const tournamentCloudModels=new WeakSet();\n'+functions.map(n=>topFunction(source,n)).join('\n'),c);
 return {c,calls,messages,get server(){return server},set deny(x){deny=x},set hold(x){hold=x},change(fn){fn(server);revision++}};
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
test('manual target refresh avoids archive; unsafe legacy reconstruction is explicitly blocked',async()=>{
 const h=harness();await h.c.refreshTournamentFromCloud('t');assert.equal(h.calls.filter(x=>x.path==='/matches').length,0);const before=clone(h.c.data.tournaments);await h.c.refreshTournamentFromCloud('t',true);assert.equal(h.calls.filter(x=>x.path==='/matches').length,0);assert.deepEqual(clone(h.c.data.tournaments),before);assert.ok(h.messages.some(x=>x.includes('zablokovaná')));
});
test('already recorded identical result is not reapplied; conflicting completed result/correction is not overwritten',async()=>{
 for(const conflict of [false,true]){const h=harness();h.change(t=>Object.assign(t.groups[0].matches[0],{status:'done',scoreboardMatchId:'saved',score1:5,score2:conflict?1:3}));let applied=0;h.c.processTournamentResult=()=>{applied++;throw Error('must not reapply')};h.c.match=finished();assert.equal((await h.c.persistFinishedMatch()).done,!conflict);assert.equal(applied,0);assert.equal(h.calls.filter(x=>x.path==='/tournaments/t'&&x.method==='PUT').length,0);assert.equal(h.server.groups[0].matches[0].score2,conflict?1:3);}
});
test('archive result/history/FC readers and active backup stay present; new foreground gate only reads archive for archive screens',()=>{
 for(const n of ['loadSecureMatches','openResultsSection','saveActiveMatchCloudBackupNow'])assert.ok(topFunction(source,n));assert.match(source,/const reads=archiveNeeded\?\[loadSecureMatches\(\),loadSecureTournaments\(\)\]/);assert.match(source,/visible:\(\)=>!document.hidden,intervalMs:25000/);assert.match(source,/function renderTournamentStats\(\)/);
});
