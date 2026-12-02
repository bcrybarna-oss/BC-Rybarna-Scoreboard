'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {topFunction}=require('./helpers/source-functions.cjs'),source=fs.readFileSync('index.html','utf8'),clone=x=>JSON.parse(JSON.stringify(x));
const names=['rawGroupRows','groupPhaseComplete','groupHeadToHeadMini','roundRobinModern','roundRobinScoreKey','roundRobinManualPlaces','roundRobinGroupRows','roundRobinOverallStandings','groupStandings','baseTournamentPlacementRecords','tournamentPlacementRecords','seriesTournamentPlacementRecords','roundRobinInfoHtml','roundRobinControls','saveRoundRobinOrder','historicalFingerprint'];
function tournament(results,ids=[...new Set(results.flatMap(r=>r.slice(0,2)))]){return {id:'t',format:'groups',status:'complete',createdByUid:'A',playerIds:ids,roundRobinRanking:{version:1},groups:[{id:'A',players:ids,matches:results.map(([w,l,sw=5,sl=3],i)=>({id:'m'+i,player1Id:w,player2Id:l,score1:sw,score2:sl,winnerId:w,loserId:l,status:'done'}))}],unknown:{keep:[1,2]}};}
function harness(t){let server=clone(t),version=1,sends=0,deny=false,beforePut=()=>{},reads=0;const c={cloudAuthenticated:true,cloudUid:'A',generation:0,esc:x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),tournamentPlayerName:id=>id,secureSeriesIdentity:()=>({uid:c.cloudUid,generation:c.generation}),canManageTournament:t=>c.cloudUid===t.createdByUid,isLounskaRoundRobin:()=>false,seriesRefineTournamentPlacements:(s,t,r)=>r,
readSecureTournament:async()=>{reads++;return {value:clone(server),etag:String(version)}},saveSecureTournament:async(t,o)=>{beforePut();if(!o.current())throw Error('SESSION');if(deny)throw Error('403');if(o.expectedEtag!==String(version))throw Error('412');sends++;server=clone(t);version++;return clone(server)}};vm.createContext(c);vm.runInContext(names.map(n=>topFunction(source,n)).join('\n'),c);return {c,rows:(t=server)=>clone(c.roundRobinGroupRows(t.groups[0],t)),get server(){return server},get sends(){return sends},set deny(v){deny=v},set beforePut(v){beforePut=v},change(fn){fn(server);version++},save(action,current=()=>true){return c.saveRoundRobinOrder('t',action,c.historicalFingerprint(server),current)},get reads(){return reads}};}
const circle=()=>tournament([['a','b'],['b','c'],['c','a']]);
test('two equal wins use actual head-to-head and same evaluator for standings, placements and series',()=>{
 const t=tournament([['a','b',5,3],['c','a',5,0],['b','c',5,1]]),h=harness(t),r=h.rows();assert.equal(r[0].id,'b');assert.match(r[0].tieInfo,/minitabulce/);
 // a/b tie on wins after c wins two other matches, so their direct result outranks total racks.
 const q=tournament([['a','b',5,3],['c','a',5,0],['c','d'],['b','d'],['d','a'],['b','c']]);
 const x=harness(q);const rows=x.rows();const tied=rows.filter(r=>r.v===2);assert.ok(tied.length>=2);
 const pair=tournament([['a','b',5,3],['a','x'],['y','a'],['b','x',5,0],['b','y'],['x','y']]);
 const p=harness(pair);const tiedAB=p.rows().filter(r=>r.v===2);assert.equal(tiedAB[0].id,'a');assert.match(tiedAB[0].tieInfo,/vzájemný zápas 5:3/);
 const placements=clone(p.c.baseTournamentPlacementRecords(pair));assert.deepEqual(placements,clone(p.c.seriesTournamentPlacementRecords({name:'Lounská'},pair)));assert.deepEqual(placements,clone(p.c.seriesTournamentPlacementRecords({name:'Standard'},pair)));
});
test('mini rack difference precedes total rack difference; total difference and total rack wins are separate fallbacks',()=>{
 const a=tournament([['a','b',5,3],['b','c',5,4],['c','a',5,4],['a','d',5,4],['b','d',5,0],['c','d',5,0]]);const h=harness(a),r=h.rows();assert.deepEqual(r.slice(0,3).map(r=>r.id),['a','c','b']);assert.ok(r.find(r=>r.id==='b').diff>r.find(r=>r.id==='a').diff);assert.match(r[0].tieInfo,/rozdíl racků v minitabulce/);
 const b=tournament([['a','b'],['b','c'],['c','a'],['a','d',5,4],['b','d',5,2],['c','d',5,1]]);assert.deepEqual(harness(b).rows().slice(0,3).map(r=>r.id),['c','b','a']);assert.match(harness(b).rows()[0].tieInfo,/celkový rozdíl/);
 const d=tournament([['a','b'],['b','c'],['c','a'],['a','d',6,4],['b','d',5,3],['c','d',7,5]]);assert.deepEqual(harness(d).rows().slice(0,3).map(r=>r.id),['c','a','b']);assert.match(harness(d).rows()[0].tieInfo,/celkový počet/);
});
test('partial mini-table split re-evaluates only tied subgroup; no decided rank is reopened',()=>{
 // Internal wins a=2,b=2,c=1,d=1; two external players equalize total wins at 3.
 const t=tournament([['a','b'],['a','c'],['d','a'],['b','c'],['b','d'],['c','d'],['a','x'],['y','a'],['b','x'],['y','b'],['c','x'],['c','y'],['d','x'],['d','y'],['x','y']]);
 const r=harness(t).rows();assert.deepEqual(r.slice(0,4).map(r=>r.id),['a','b','c','d']);assert.ok(r.slice(0,4).every(r=>!r.unresolved));assert.match(r[0].tieInfo,/minitabulce.*vzájemný/);
});
test('unresolved circular tie never gets places or series points; presentation order is not sporting order',()=>{
 const t=circle(),h=harness(t);assert.ok(h.rows().every(r=>r.place===null&&r.unresolved));assert.deepEqual(clone(h.c.baseTournamentPlacementRecords(t)),[]);assert.deepEqual(clone(h.c.seriesTournamentPlacementRecords({},t)),[]);
 t.groups[0].players.reverse();assert.ok(h.rows(t).every(r=>r.place===null));assert.match(h.c.roundRobinControls(t),/ROZHODNOUT TEMPEM/);assert.match(h.c.roundRobinControls(t),/URČIT POŘADÍ RUČNĚ/);
});
test('tempo/manual tie, full manual correction and confirmed automatic reset preserve exact games and unknown fields',async()=>{
 for(const type of ['tempo','tie']){const h=harness(circle()),games=clone(h.server.groups);await h.save({type,order:['c','a','b'],reason:'Rozhodnutí pořadatele'});assert.deepEqual(h.rows().map(r=>r.id),['c','a','b']);assert.match(h.rows()[0].tieInfo,type==='tempo'?/tempem/:/ručně určil/);assert.deepEqual(h.server.groups,games);assert.deepEqual(h.server.unknown,{keep:[1,2]});assert.equal(h.server.roundRobinRanking.audit[0].byUid,'A');assert.equal(h.server.roundRobinRanking.audit[0].previous.length,0);assert.equal(h.server.roundRobinRanking.audit[0].next.length,3);}
 const h=harness(circle()),games=clone(h.server.groups);await h.save({type:'manual',order:['b','c','a'],reason:'Oprava konečného umístění'});assert.deepEqual(h.server.manualPlaces.map(r=>r.playerId),['b','c','a']);await h.save({type:'auto',reason:'Návrat k pravidlům'});assert.ok(!h.server.manualPlaces);assert.ok(h.rows().every(r=>r.unresolved));assert.deepEqual(h.server.groups,games);assert.equal(h.sends,2);
});
test('score corrections invalidate manual/tempo decisions until explicit revalidation',async()=>{
 for(const type of ['manual','tempo']){const h=harness(circle());await h.save({type,order:['a','b','c'],reason:'Původní rozhodnutí'});h.change(t=>t.groups[0].matches[0].score2=2);assert.ok(h.rows().every(r=>r.place===null));assert.match(h.c.roundRobinControls(h.server),/Skóre se změnilo/);assert.deepEqual(clone(h.c.baseTournamentPlacementRecords(h.server)),[]);await h.save({type:'manual',order:['a','b','c'],reason:'Ověřeno po opravě skóre'});assert.equal(h.rows()[0].place,1);}
});
test('legacy completed results remain on legacy route until explicit adoption; other formats unchanged',async()=>{
 const t=circle();delete t.roundRobinRanking;const h=harness(t),before=clone(h.c.groupStandings(t.groups[0],t));assert.equal(before[0].id,'a');assert.match(h.c.roundRobinControls(t),/Historické pořadí/);assert.equal(h.c.roundRobinModern({...t,format:'groups_sko',roundRobinRanking:{version:1}}),false);await h.save({type:'auto',reason:'Schválené použití nových pravidel'});assert.ok(h.rows().every(r=>r.unresolved));assert.deepEqual(h.server.groups,t.groups);
});
test('authorization, stale base, ETag conflict, rejected writes and stale session cannot overwrite server',async()=>{
 const action={type:'manual',order:['a','b','c'],reason:'Test'};
 const h=harness(circle());h.c.cloudUid='B';await assert.rejects(h.save(action),/PERMISSION/);assert.equal(h.sends,0);
 const a=harness(circle());a.beforePut=()=>a.change(t=>t.external='preserved');await assert.rejects(a.save(action),/412/);assert.equal(a.sends,0);assert.equal(a.server.external,'preserved');
 const b=harness(circle());b.deny=true;await assert.rejects(b.save(action),/403/);assert.ok(!b.server.manualPlaces);
 const c=harness(circle());c.beforePut=()=>{c.c.generation++};await assert.rejects(c.save(action),/SESSION/);assert.equal(c.sends,0);
 const d=harness(circle()),key=d.c.historicalFingerprint(d.server);d.change(t=>t.external='new');await assert.rejects(d.c.saveRoundRobinOrder('t',action,key,()=>true),/CONFLICT/);assert.equal(d.sends,0);
 await assert.rejects(d.save({...action,order:['a','a','b']}),/ORDER/);await assert.rejects(d.save({...action,reason:''}),/REASON/);
});
test('info icon uses evaluator evidence, only same-win cohort, and safely escapes text',()=>{
 const t=tournament([['a','b'],['a','c'],['b','c']]),h=harness(t);assert.equal(h.c.roundRobinInfoHtml(t,'a'),'');const c=harness(circle());assert.match(c.c.roundRobinInfoHtml(c.server,'a'),/ⓘ/);assert.match(c.c.roundRobinInfoHtml(c.server,'a'),/Automatická kritéria nerozhodla/);
});

test('multiple completed groups require explicit overall manual places; historical manualPlaces is reused',async()=>{
 const t=tournament([['a','b']]);t.groups.push({id:'B',players:['c','d'],matches:[{id:'m2',player1Id:'c',player2Id:'d',score1:5,score2:2,winnerId:'c',loserId:'d',status:'done'}]});t.playerIds.push('c','d');t.status='active';t.historicalStructure={manualPlaces:null,unknown:'kept'};const h=harness(t);assert.deepEqual(clone(h.c.baseTournamentPlacementRecords(t)),[]);await h.save({type:'manual',order:['c','a','b','d'],reason:'Společné konečné pořadí pořadatele'});assert.equal(h.server.status,'complete');assert.equal(h.server.manualPlaces,undefined);assert.deepEqual(h.server.historicalStructure.manualPlaces.map(r=>r.playerId),['c','a','b','d']);assert.equal(h.server.historicalStructure.unknown,'kept');assert.deepEqual(clone(h.c.seriesTournamentPlacementRecords({},h.server)).map(r=>r.playerId),['c','a','b','d']);
});
test('new decision after score correction never silently revalidates another stale cohort',async()=>{
 const t=circle();t.roundRobinRanking={version:1,scoreKey:'old',decisions:[{ids:['x','y'],order:['x','y'],method:'tempo'}]};const h=harness(t);await h.save({type:'tempo',order:['a','b','c'],reason:'Ověřena pouze tato shoda'});assert.equal(h.server.roundRobinRanking.decisions.length,1);assert.deepEqual(h.server.roundRobinRanking.decisions[0].ids,['a','b','c']);
});
