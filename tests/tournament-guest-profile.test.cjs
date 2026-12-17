'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {topFunction}=require('./helpers/source-functions.cjs'),source=fs.readFileSync('index.html','utf8'),clone=x=>JSON.parse(JSON.stringify(x));
function fixture(){const ids=['guest_k',...Array.from({length:11},(_,i)=>'p'+i)];const matches=Array.from({length:36},(_,i)=>({id:'m'+i,player1Id:ids[i%12],player2Id:ids[(i+1+Math.floor(i/12))%12],status:'done',score1:5,score2:i%5,winnerId:ids[i%12],loserId:ids[(i+1+Math.floor(i/12))%12],manualResult:true,scoreboardMatchId:null}));return {id:'t',createdByUid:'A',managerUids:{helper:true},status:'complete',format:'groups',playerIds:ids,guests:{guest_k:{name:'Kristýna Fořtová',preserveGuest:true}},groups:[{id:'A',players:ids,matches}],unknown:{keep:[1,2,3]}};}
function harness(initial=fixture()){
 let server=clone(initial),version=1,deny=false,hold=null,decodeHold=null,ackLost=false,verifyFail=false,puts=0;const archive={},calls=[],disk=new Map(),messages=[];
 const c={cloudAuthenticated:true,cloudUid:'A',generation:0,DB_KEY:'db',data:{tournaments:[clone(initial)],players:{profile:{id:'profile',name:'Kristýna Fořtová',club:'BC Louny'}},matches:[]},match:null,window:{},console,
 secureSeriesIdentity:()=>({uid:c.cloudUid,generation:c.generation}),canManageTournament:t=>c.cloudUid===t.createdByUid||t.managerUids?.[c.cloudUid]===true,
 ensureCloudToken:async()=>true,cloudUrl:p=>'/'+p,localStorage:{getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)},toast:m=>messages.push(m),loadDeviceActiveMatches:()=>({}),saveDeviceActiveMatch(){},
 tournamentHasGroups:t=>t.format.startsWith('groups'),playerDisplayName:p=>p.name,playerSelectionLabel:p=>p.name+' • '+p.club,
 securePlayerRequest:async(id,method)=>{calls.push({path:'/players/'+id,method});return clone(c.data.players[id]||null)},
 secureMatchRequest:async(id,method)=>{calls.push({path:'/matches/'+id,method});return clone(archive[id]||null)},
 fetch:async(path,o)=>{calls.push({path,method:o.method,headers:clone(o.headers)});if(hold)await hold;if(o.method==='PUT'){puts++;if(deny)return {ok:false,status:403,text:async()=>''};if(o.headers['if-match']!=='"v'+version+'"')return {ok:false,status:412,text:async()=>''};server=JSON.parse(o.body);version++;if(ackLost)throw Error('network lost');}else if(verifyFail&&puts)throw Error('verify offline');const value=clone(server);return {ok:true,headers:{get:()=> '"v'+version+'"'},json:async()=>{if(decodeHold)await decodeHold;return clone(value)}};}
 };
 vm.createContext(c);require('./helpers/tournament-reader.cjs').install(c,source);const names=['allTournamentMatches','secureTournamentRequest','readSecureTournament','saveSecureTournament','replaceTournamentParticipantId','relinkHistoricalGuestMatches','guestAssignmentReferences','historicalFingerprint','linkTournamentGuest','guestAssignmentError'];vm.runInContext('const tournamentReads=new Map();const tournamentCloudModels=new WeakSet();\n'+names.map(n=>topFunction(source,n)).join('\n'),c);
 return {c,calls,archive,disk,messages,get server(){return server},set deny(x){deny=x},set hold(x){hold=x},set decodeHold(x){decodeHold=x},set ackLost(x){ackLost=x},set verifyFail(x){verifyFail=x},change(fn){fn(server);version++},run(approve=()=>true,current=()=>true){return c.linkTournamentGuest('t','guest_k','profile',approve,current)}};
}
test('completed Gala model: all 36 scores, winners, ordering and unknown data survive verified conditional save; repeat is read-only',async()=>{
 const h=harness(),before=clone(h.server);const result=await h.run(plan=>{assert.equal(plan.matches,36);assert.equal(plan.guest,'Kristýna Fořtová');assert.match(plan.profile,/BC Louny/);return true});assert.equal(result.status,'saved');assert.deepEqual(h.messages,[]);assert.equal(JSON.parse(h.disk.get('db_tournaments_v1')).tournaments[0].guests?.guest_k,undefined,'actual production cache persisted the linked identity');assert.equal(h.server.groups[0].matches.length,36);assert.deepEqual(h.server.unknown,before.unknown);
 const revert=x=>JSON.parse(JSON.stringify(x).replaceAll('profile','guest_k'));assert.deepEqual(revert(h.server.groups),before.groups);assert.deepEqual(revert(h.server.playerIds),before.playerIds);assert.equal(h.server.guests?.guest_k,undefined);assert.equal(h.calls.filter(x=>x.method==='PUT').length,1);assert.equal(h.calls.find(x=>x.method==='PUT').headers['if-match'],'"v1"');assert.ok(h.calls.every(x=>x.path!=='/matches'&&x.path!=='/appData'));assert.equal((await h.run()).status,'not-present');assert.equal(h.calls.filter(x=>x.method==='PUT').length,1);
});
test('unauthorized, duplicate participant, revoked manager and cancelled approval never write',async()=>{
 const a=harness();a.c.cloudUid='other';await assert.rejects(a.run(),/PERMISSION/);assert.equal(a.calls.length,0);
 const b=harness();b.change(t=>t.playerIds.push('profile'));await assert.rejects(b.run(),/DUPLICATE/);
 const c=harness();c.c.cloudUid='helper';c.change(t=>t.managerUids={});await assert.rejects(c.run(),/PERMISSION/);
 const d=harness();assert.equal((await d.run(()=>false)).status,'cancelled');const e=harness();e.change(t=>t.groups[0].matches[1].player2Id='profile');await assert.rejects(e.run(),/DUPLICATE/);for(const h of [a,b,c,d,e])assert.equal(h.calls.filter(x=>x.method==='PUT').length,0);
});
test('ETag conflict, denied write, late identity and late local modification preserve remote identity',async()=>{
 const a=harness();await assert.rejects(a.run(()=>{a.change(t=>t.deviceB='preserved');return true}),/412/);assert.equal(a.server.deviceB,'preserved');assert.ok(a.server.guests.guest_k);
 const b=harness();b.deny=true;await assert.rejects(b.run(),e=>e.guestWriteState==='rejected');assert.ok(b.c.data.tournaments[0].guests.guest_k);
 for(const change of [h=>{h.c.cloudUid='B';h.c.generation++},h=>{h.c.data.tournaments[0].name='draft'}]){const h=harness();let release;h.decodeHold=new Promise(r=>release=r);const p=h.run();await new Promise(setImmediate);change(h);release();await assert.rejects(p,/SESSION|SUPERSEDED/);assert.equal(h.calls.filter(x=>x.method==='PUT').length,0);}
});
test('existing linked scoreboard record needing repair blocks all writes; null or already corrected target is read-only',async()=>{
 const t=fixture();t.groups[0].matches[0].scoreboardMatchId='saved';const a=harness(t);a.archive.saved={id:'saved',playerIds:['guest_k','p0'],tournamentLink:{tournamentId:'t',tournamentMatchId:'m0'}};await assert.rejects(a.run(),/LINKED_MATCH_REPAIR/);assert.equal(a.calls.filter(x=>x.method==='PUT').length,0);assert.ok(a.calls.some(x=>x.path==='/matches/saved'&&x.method==='GET'));
 const b=harness(t);assert.equal((await b.run()).status,'saved');assert.ok(b.calls.filter(x=>x.path.startsWith('/matches/')).every(x=>x.method==='GET'));
 const c=harness(t);c.archive.saved={id:'saved',playerIds:['profile','p0'],tournamentLink:{tournamentId:'t',tournamentMatchId:'m0'}};assert.equal((await c.run()).status,'saved');assert.equal(c.calls.filter(x=>x.path.startsWith('/matches/')&&x.method!=='GET').length,0);
});
test('SKO/DKO, Swiss, historical inputs, manual places and corrections retain numbers while remapping identity',()=>{
 const h=harness(),t=fixture();t.ko={participantIds:['guest_k','p0'],seedSlots:['guest_k',null,'p0'],eliminatedIds:['guest_k'],championId:'guest_k',rounds:[{byes:[{playerId:'guest_k'}],matches:[clone(t.groups[0].matches[0])]}]};t.dko={participantIds:['guest_k','p0'],losses:{guest_k:2},championId:'guest_k',rounds:[{matches:[clone(t.groups[0].matches[0])]}]};t.swiss={rounds:[{byePlayerId:'guest_k',matches:[clone(t.groups[0].matches[0])]}]};t.groupPenaltyWinners={A:['guest_k']};t.historicalStructure={initial:clone(fixture()),results:{m0:{winnerId:'guest_k',score1:5,score2:3}},manualPlaces:[{playerId:'guest_k',place:1}],playoffOrder:['guest_k','p0'],audit:[]};t.groups[0].matches[0].scoreCorrection={previous:{winnerId:'guest_k',score1:5,score2:2}};h.c.replaceTournamentParticipantId(t,'guest_k','profile');assert.equal(t.ko.seedSlots[0],'profile');assert.equal(t.dko.losses.profile,2);assert.equal(t.swiss.rounds[0].byePlayerId,'profile');assert.equal(t.historicalStructure.manualPlaces[0].playerId,'profile');assert.equal(t.historicalStructure.results.m0.score2,3);assert.equal(t.groups[0].matches[0].scoreCorrection.previous.score2,2);assert.equal(t.groups[0].matches[0].scoreCorrection.previous.winnerId,'profile');assert.equal(t.historicalStructure.audit.length,1);
});
test('uncertain ACK and failed readback are distinct; neither retries PUT nor claims rollback',async()=>{
 const a=harness();a.ackLost=true;await assert.rejects(a.run(),e=>e.guestWriteState==='unknown');assert.equal(a.calls.filter(x=>x.method==='PUT').length,1);assert.equal(a.server.guests?.guest_k,undefined);
 const b=harness();b.verifyFail=true;await assert.rejects(b.run(),e=>e.guestWriteState==='acknowledged');assert.equal(b.calls.filter(x=>x.method==='PUT').length,1);assert.equal(b.server.guests?.guest_k,undefined);
});
test('invalid selectors and an active local snapshot are blocked without writes',async()=>{
 const a=harness();await assert.rejects(a.c.linkTournamentGuest('t','guest_k','../matches',()=>true),/INVALID_ID/);assert.equal(a.calls.length,0);
 const b=harness();b.c.loadDeviceActiveMatches=()=>({active:{id:'active',playerIds:['guest_k','p0'],tournamentLink:{tournamentId:'t'},endedAt:null}});await assert.rejects(b.run(),/ACTIVE_MATCH/);assert.equal(b.calls.filter(x=>x.method==='PUT').length,0);
});
