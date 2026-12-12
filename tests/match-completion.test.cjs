'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {harness,source,game,deferred,tick}=require('./helpers/match-write-state.cjs');
const original=require('./fixtures/match-finish-main-7015cb4.json'),{create}=require('../assets/js/match-completion.js');
const clone=x=>JSON.parse(JSON.stringify(x));
function setup(baseline=false){const h=harness();if(baseline)vm.runInContext(Object.values(original.functions).join('\n'),h.c);h.c.match=game({tournamentLink:{tournamentId:'t',tournamentMatchId:'tm'}});return h;}
function records(h){return [...h.store].filter(([k])=>k.startsWith('completion:')).map(([,v])=>JSON.parse(v));}
function receipt(h){return records(h)[0];}
function transport(disk){return {ids:()=>[...disk.keys()].filter(k=>k.startsWith('completion:')).map(k=>k.slice(11)),read:id=>disk.get('completion:'+id)??null,write:(id,v)=>disk.set('completion:'+id,v),remove:id=>disk.delete('completion:'+id),uuid:()=>require('node:crypto').randomUUID()};}
for(const failure of ['tournament412','league','cleanup','lostACK','decode'])test('M8/M9 exact main baseline FAIL → candidate PASS '+failure,async()=>{
 for(const old of [true,false]){const h=setup(old);let server;
  h.response=async(u,o)=>{server=JSON.parse(o.body);if(failure==='lostACK')throw Error('ACK_LOST');return {ok:true,status:200,json:async()=>{if(failure==='decode')throw SyntaxError('INVALID_JSON');return clone(server);}};};
  if(failure==='tournament412')h.c.saveSecureTournament=async()=>{throw Error('TOURNAMENT_SECURE_412');};
  if(failure==='league'){h.c.match.tournamentLink=null;h.c.match.leagueLink={leagueId:'l'};h.c.processLeagueResult=async()=>{throw Error('LEAGUE_SAVE_FAILED');};}
  if(failure==='cleanup'){h.c.match.streamEnabled=true;h.c.clearStreamState=async()=>{throw Error('STREAM_CLEANUP_FAILED');};}
  if(['tournament412','lostACK','decode'].includes(failure)){
   await h.c.autoFinalizeTournamentMatch();assert.equal(server.status,'complete');assert.equal(h.c.match?.status??null,old||failure==='decode'?null:'complete');assert.equal(h.ui.some(x=>x[0]==='autosaveCurrent'),old);assert.equal(h.ui.some(x=>x[0]==='startLiveHeartbeat'),old);
   if(!old){if(failure==='decode')assert.equal(h.c.match,null);else{const r=h.c.completionOutcomes.at(-1);assert.equal(r.entry.primary.state,failure==='lostACK'?'UNKNOWN':'COMMITTED');}}
  }else{const outcome=await h.c.persistFinishedMatch().catch(e=>e);assert.equal(server.status,'complete');if(old)assert.ok(outcome===false||outcome instanceof Error||outcome.message);else{assert.equal(outcome.entry.primary.state,'COMMITTED');assert.equal(outcome.done,false);assert.equal(h.c.match.endedAt,game().endedAt);}}
  assert.equal(h.calls.filter(c=>c.method==='PUT').length,1);
 }
});
for(const fault of ['ok',401,403,412,500,'auth-denied','auth-network','network','decode'])test('primary evidence / exact one PUT '+fault,async()=>{
 const h=setup();if(fault==='auth-denied')h.c.ensureCloudToken=async()=>false;if(fault==='auth-network')h.c.ensureCloudToken=async()=>{throw Error('NETWORK');};
 h.response=async()=>{if(fault==='network')throw TypeError('fetch failed');return {ok:typeof fault!=='number'||fault===200,status:typeof fault==='number'?fault:200,json:async()=>{if(fault==='decode')throw SyntaxError('INVALID_JSON');return null;}};};
 const r=await h.c.persistFinishedMatch(),expected=['ok','decode'].includes(fault)?'COMMITTED':[500,'network'].includes(fault)?'UNKNOWN':'NOT_COMMITTED';
 assert.equal(r.entry.primary.state,expected);assert.equal(r.done,['ok','decode'].includes(fault));assert.equal(r.entry.primary.sendStarted,!String(fault).startsWith('auth-'));assert.equal(h.calls.length,String(fault).startsWith('auth-')?0:1);assert.equal(h.ui.some(x=>x[0]==='autosaveCurrent'),false);
 if(!r.done)assert.deepEqual(receipt(h).snapshot.future,{zero:0,nil:null});
});
for(const phase of ['read','write','readback'])test('unavailable/quota local storage stops before any match request '+phase,async()=>{
 const h=setup(),get=h.c.localStorage.getItem,set=h.c.localStorage.setItem;let stored=false;
 h.c.localStorage.getItem=k=>{if(k.startsWith('completion:')&&(phase==='read'||phase==='readback'&&stored))throw Error('SecurityError');return get(k);};
 h.c.localStorage.setItem=(k,v)=>{if(k.startsWith('completion:')&&phase==='write')throw Error('QuotaExceededError');set(k,v);if(k.startsWith('completion:'))stored=true;};
 const r=await h.c.persistFinishedMatch();assert.equal(h.calls.length,0);assert.equal(r.entry.primary.state,'NOT_COMMITTED');assert.equal(r.done,false);assert.ok(r.persistenceError);assert.equal(h.c.match.status,'complete');assert.ok(h.c.match);
});
test('successful HTTP ACK survives later local receipt storage failure',async()=>{
 const h=setup(),set=h.c.localStorage.setItem;let fail=false;
 h.response=async()=>{fail=true;return {ok:true,status:200,json:async()=>{throw SyntaxError('decode');}};};h.c.localStorage.setItem=(k,v)=>{if(k.startsWith('completion:')&&fail)throw Error('QuotaExceededError');set(k,v);};
 const r=await h.c.persistFinishedMatch();assert.equal(r.entry.primary.state,'COMMITTED');assert.equal(r.done,false);assert.equal(receipt(h).primary.state,'UNKNOWN');assert.equal(h.c.data.matches[0].status,'complete');assert.equal(h.calls.length,1);
});
for(const change of ['B','ABA','logout','role','profile','generation'])for(const phase of ['auth','ACK','JSON','tournament'])test('generation '+change+' during '+phase+' cannot publish or continue into another session',async()=>{
 const h=setup(),gate=deferred();
 if(phase==='auth')h.c.ensureCloudToken=()=>gate.promise;
 else if(phase==='tournament')h.c.saveSecureTournament=()=>gate.promise;
 else h.response=async()=>phase==='ACK'?gate.promise:{ok:true,status:200,json:()=>gate.promise};
 const task=h.c.persistFinishedMatch();await tick();
 if(change==='B'||change==='ABA'){h.change();if(change==='ABA')h.change('A');}else if(change==='logout')h.change('',{cloudAuthenticated:false});else if(change==='role')h.c.currentUserRole='player';else if(change==='profile')h.c.currentUserPlayerId='changed';else h.change('A');
 h.c.match=game({id:'B-new',status:'B-original'});h.ui.length=0;const local=[...h.store],dataBefore=JSON.stringify(h.c.data);
 gate.resolve(phase==='auth'?true:phase==='ACK'?{ok:true,status:200,json:async()=>null}:{});await task;
 assert.equal(h.c.match.status,'B-original');assert.deepEqual(h.ui,[]);assert.deepEqual([...h.store],local);assert.equal(JSON.stringify(h.c.data),dataBefore);assert.equal(h.calls.length,phase==='auth'?0:1);
});
test('20 simultaneous completion callbacks share one promise and one PUT, settled callback cannot resend',async()=>{
 const h=setup(),gate=deferred();h.response=()=>gate.promise;const tasks=Array.from({length:20},()=>h.c.persistFinishedMatch());assert.ok(tasks.every(p=>p===tasks[0]));await tick();assert.equal(h.calls.length,1);gate.resolve({ok:true,status:200,json:async()=>null});const r=await tasks[0];assert.equal(r.done,true);assert.equal((await h.c.persistFinishedMatch()).done,true);assert.equal(h.calls.length,1);
});
test('receipt reload retains UNKNOWN, full snapshot and owner isolation; no automatic replay',async()=>{
 const h=setup();h.response=async()=>{throw Error('ACK_LOST');};const r=await h.c.persistFinishedMatch(),before=JSON.stringify(records(h));let who={uid:'B',profileId:'p1',authenticated:true,emailVerified:true};
 const reloaded=create({...transport(h.store),identity:()=>who,now:()=>1});assert.equal(reloaded.list().length,0);who={...who,uid:'A'};assert.equal(reloaded.list()[0].primary.state,'UNKNOWN');assert.deepEqual(reloaded.list()[0].snapshot,r.entry.snapshot);let writes=0;const resumed=await reloaded.run(r.entry.snapshot,{current:()=>true,check(){}},async()=>writes++);assert.equal(writes,0);assert.equal(resumed.done,false);assert.equal(JSON.stringify(records(h)),before);
});
test('explicit NOT_COMMITTED release preserves unrelated receipts; UNKNOWN cannot be released',async()=>{
 const h=setup();h.response=async()=>({ok:false,status:403});let r=await h.c.persistFinishedMatch();h.c.releaseEntry=r.entry;await vm.runInContext('matchCompletion.release(releaseEntry,matchWriteOperation())',h.c);assert.equal(records(h).length,0);
 const other=setup();other.response=async()=>{throw Error('ACK_LOST');};r=await other.c.persistFinishedMatch();other.c.releaseEntry=r.entry;await assert.rejects(vm.runInContext('matchCompletion.release(releaseEntry,matchWriteOperation())',other.c),/COMPLETION_RELEASE_FORBIDDEN/);assert.equal(receipt(other).primary.state,'UNKNOWN');
});
test('a pending or stale NOT_COMMITTED view cannot release a live/committed attempt',async()=>{
 const h=setup(),gate=deferred();h.c.ensureCloudToken=()=>gate.promise;const task=h.c.persistFinishedMatch();await tick();h.c.releaseEntry=receipt(h);
 await assert.rejects(vm.runInContext('matchCompletion.release(releaseEntry,matchWriteOperation())',h.c),/COMPLETION_RELEASE_FORBIDDEN/);
 h.c.saveSecureTournament=async()=>{throw Error('TOURNAMENT_SECURE_412');};gate.resolve(true);const result=await task;assert.equal(result.entry.primary.state,'COMMITTED');
 await assert.rejects(vm.runInContext('matchCompletion.release(releaseEntry,matchWriteOperation())',h.c),/COMPLETION_RELEASE_FORBIDDEN/);assert.equal(receipt(h).primary.state,'COMMITTED');
});
test('a backup waiting on GET cannot later PUT playing over the completed match',async()=>{
 const h=setup(),gate=deferred();h.c.match.endedAt=null;h.c.match.status='playing';h.response=async(u,o)=>(o.method||'GET')==='GET'?gate.promise:{ok:true,status:200,json:async()=>null};
 const background=h.c.saveActiveMatchCloudBackupNow(h.c.match);await tick();h.c.match.endedAt=game().endedAt;h.c.match.status='complete';const done=h.c.persistFinishedMatch();await tick();assert.equal(h.calls.filter(c=>c.method==='PUT').length,0);
 gate.resolve({ok:true,status:200,json:async()=>null});assert.equal(await background,false);assert.equal((await done).done,true);assert.equal(h.calls.filter(c=>c.method==='PUT').length,1);assert.equal(h.calls.find(c=>c.method==='PUT').body.status,'complete');
});
test('already sent local backup drains before final PUT; a lost ACK stops final PUT',async()=>{
 for(const kind of ['ack','lost','500']){const unknown=kind!=='ack',h=setup(),gate=deferred();h.c.match.endedAt=null;h.c.match.status='playing';h.response=async(u,o)=>(o.method||'GET')==='GET'?{ok:true,status:200,json:async()=>null}:o.body.includes('activeResumeBackup')?gate.promise:{ok:true,status:200,json:async()=>null};
  const background=h.c.saveActiveMatchCloudBackupNow(h.c.match);await tick();h.c.match.status='complete';h.c.match.endedAt=game().endedAt;const task=h.c.persistFinishedMatch();await tick();assert.equal(h.calls.filter(c=>c.method==='PUT').length,1);
  if(kind==='lost')gate.reject(Error('ACK_LOST'));else gate.resolve({ok:kind==='ack',status:kind==='500'?500:200,json:async()=>null});await background;const r=await task;
  assert.equal(h.calls.filter(c=>c.method==='PUT').length,unknown?1:2);assert.equal(r.entry.primary.state,unknown?'NOT_COMMITTED':'COMMITTED');if(unknown)assert.equal(r.entry.diagnostics.backup,'BACKUP_WRITE_UNCERTAIN');
 }
});
test('reload blocks actual active-match recovery for every unresolved receipt without changing server schema',async()=>{
 const h=setup();h.response=async()=>{throw Error('ACK_LOST');};const r=await h.c.persistFinishedMatch();
 const recovery=require('./helpers/production-recovery.cjs'),saved={...r.entry.snapshot,id:'audit-match',createdByUid:'owner'};
 const reload=recovery.harness({saved,authenticated:true});const entry=clone(receipt(h));entry.owner.uid='owner';entry.owner.profileId='';entry.snapshot=saved;reload.store.set('completion:'+entry.attemptId,JSON.stringify(entry));
 assert.equal(reload.c.resumableMatchState(saved.id),null);await reload.c.window.resumeLocalMatch(saved.id);assert.equal(reload.c.match.status,'complete');assert.equal(reload.calls.heartbeats,0);assert.equal(reload.calls.saves.length,0);assert.ok(reload.c.completionOutcomes[0]);
 assert.equal(h.calls[0].body.primary,undefined);assert.equal(h.calls[0].body.owner,undefined);assert.equal(h.calls[0].body.attemptId,undefined);assert.equal(h.calls[0].body.completion,undefined);
});
test('UNKNOWN account A neither blocks account B nor loses its receipt when B completes',async()=>{
 const h=setup();h.response=async()=>{throw Error('ACK_LOST');};await h.c.persistFinishedMatch();const a=clone(receipt(h));h.change('B');h.c.match=game({id:'B-new',createdByUid:'B'});h.response=async()=>({ok:true,status:200,json:async()=>null});const result=await h.c.persistFinishedMatch();assert.equal(result.done,true);assert.equal(h.c.data.matches[0].createdByUid,'B');assert.deepEqual(receipt(h),a);assert.equal(records(h).length,1);
});
test('healthy receipt lifecycle releases runtime snapshots without timers or unresolved record deletion',async()=>{
 const disk=new Map();const who={uid:'A',profileId:'p1',authenticated:true,emailVerified:true},repo=create({...transport(disk),identity:()=>who,now:()=>1}),op=()=>({current:()=>true,check(){}});
 for(let i=0;i<30;i++){const r=await repo.run(game({id:'m'+i}),op(),async job=>{await repo.prepare(job,game({id:'m'+i}));await repo.sending(job);await repo.responded(job,200);await repo.finish(job);});assert.equal(r.done,true);repo.forgetDone(r.entry);assert.equal(repo.diagnostics().jobs,0);assert.equal(disk.size,0);}
 const pending=await repo.run(game({id:'unknown'}),op(),async job=>repo.sending(job));repo.forgetDone(pending.entry);assert.equal(repo.diagnostics().jobs,1);assert.equal(repo.list()[0].primary.state,'UNKNOWN');
});
test('a different profile of the same account cannot bypass an UNKNOWN match receipt',async()=>{
 const h=setup();h.response=async()=>{throw Error('ACK_LOST');};await h.c.persistFinishedMatch();h.c.currentUserPlayerId='p2';const n=h.calls.length;const r=await h.c.persistFinishedMatch();assert.equal(h.calls.length,n);assert.equal(r.entry.primary.state,'UNKNOWN');
 let who={uid:'A',profileId:'p2',authenticated:true,emailVerified:true};const fresh=create({...transport(h.store),identity:()=>who,now:()=>1});assert.equal(fresh.list().length,1);let writes=0;await fresh.run(game(),{current:()=>true,check(){}},async()=>writes++);assert.equal(writes,0);
});
test('switching account cannot blindly resend the same pending global match ID',async()=>{
 const h=setup();h.response=async()=>{throw Error('ACK_LOST');};await h.c.persistFinishedMatch();const stored=JSON.stringify(records(h));h.change('B');h.c.match=game({createdByUid:'B'});const n=h.calls.length,r=await h.c.persistFinishedMatch();assert.equal(h.calls.length,n);assert.equal(r.entry.primary.sendStarted,false);assert.equal(r.entry.primary.state,'NOT_COMMITTED');assert.equal(r.entry.diagnostics.workflow,'COMPLETION_OTHER_OWNER_PENDING');assert.equal(JSON.stringify(records(h)),stored);
});
test('one production completion store before bootstrap, separate raw key, no server transport or credentials in its module',()=>{
 const fs=require('node:fs');assert.equal((source.match(/MatchCompletion.create\(/g)||[]).length,1);assert.ok(source.indexOf('assets/js/match-completion.js')<source.indexOf('const matchCompletion='));assert.ok(source.indexOf('const matchCompletion=')<source.indexOf('let data = loadData()'));
 assert.match(source,/COMPLETION_MODULE_UNAVAILABLE/);assert.match(source,/read:id=>localPersistence.readCompletionRaw\(id\),remove:id=>localPersistence.removeCompletion\(id\)/);assert.doesNotMatch(fs.readFileSync('assets/js/match-completion.js','utf8'),/fetch\(|localStorage\.|cloudIdToken|cloudRefreshToken|setInterval|setTimeout/);
});
for(const status of ['complete','incomplete'])test('old completion cannot remove the next match pointer or heartbeat in the same account '+status,async()=>{
 const h=setup(),gate=deferred();h.c.match.status=status;h.response=()=>gate.promise;const task=h.c.autoFinalizeTournamentMatch();await tick();
 const next=game({id:'next',status:'playing',endedAt:null,streamEnabled:true});h.c.match=clone(next);h.store.set('pointer',JSON.stringify(next));h.store.set('active',JSON.stringify({next}));h.c.postMatchReturnScreen='next-screen';h.c.postMatchTournamentId='next-tournament';h.ui.length=0;
 gate.resolve({ok:true,status:200,json:async()=>null});await task;assert.deepEqual(clone(h.c.match),next);assert.equal(h.store.get('pointer'),JSON.stringify(next));assert.deepEqual(JSON.parse(h.store.get('active')).next,next);assert.equal(h.c.postMatchReturnScreen,'next-screen');assert.equal(h.ui.some(x=>x[0]==='stopLiveHeartbeat'),false);assert.equal(h.ui.some(x=>x[0]==='autosaveCurrent'),false);
 if(status==='incomplete')assert.equal(JSON.parse(h.store.get('active'))['audit-match'].status,'playing');
});
test('delayed return-to-tournament navigation respects its finishing view context',async()=>{
 const h=setup(),gate=deferred();let active=true;h.c.updateCurrentTournamentShortcut=()=>{};h.c.loadSecureTournaments=()=>gate.promise;h.c.data.tournaments=[];vm.runInContext(require('./helpers/source-functions.cjs').topFunction(source,'returnToTournamentDetail'),h.c);const task=h.c.returnToTournamentDetail('old',{current:()=>active});active=false;h.c.selectedTournamentId='new';h.ui.length=0;gate.resolve();await task;assert.equal(h.c.selectedTournamentId,'new');assert.deepEqual(h.ui,[]);
});
test('independent app instances never overwrite or delete another attempt copy, even with a stale initial inventory',async()=>{
 const disk=new Map(),who={uid:'A',profileId:'p1',authenticated:true,emailVerified:true},op=()=>({current:()=>true,check(){}});
 const first=create({...transport(disk),ids:()=>[],identity:()=>who,now:()=>1}),second=create({...transport(disk),ids:()=>[],identity:()=>who,now:()=>1});
 const a=await first.run(game(),op(),async job=>{await first.prepare(job,game());await first.sending(job);});const key='completion:'+a.entry.attemptId,before=disk.get(key);
 const b=await second.run(game({scores:[7,4]}),op(),async job=>{await second.prepare(job,game({scores:[7,4]}));await second.sending(job);await second.responded(job,200);await second.finish(job);});assert.equal(b.done,true);assert.equal(disk.get(key),before);assert.equal(disk.size,1);assert.equal(JSON.parse(before).primary.state,'UNKNOWN');
});
test('unavailable UUID source fails before PUT and keeps an exportable in-memory snapshot',async()=>{
 const disk=new Map(),repo=create({...transport(disk),uuid:()=>{throw Error('unavailable');},identity:()=>({uid:'A',authenticated:true,emailVerified:true}),now:()=>1});let writes=0;const r=await repo.run(game(),{current:()=>true,check(){}},async()=>writes++);assert.equal(writes,0);assert.equal(r.entry.primary.state,'NOT_COMMITTED');assert.ok(r.persistenceError);assert.deepEqual(r.entry.snapshot,game());assert.equal(disk.size,0);
});
test('a legacy match without createdByUid remains frozen under its global ID after UNKNOWN',async()=>{
 const h=setup();delete h.c.match.createdByUid;h.response=async()=>{throw Error('ACK_LOST');};const r=await h.c.persistFinishedMatch();assert.equal(r.entry.snapshot.createdByUid,'A');assert.equal(r.entry.primary.state,'UNKNOWN');assert.equal(vm.runInContext('matchCompletionBlocks(match)',h.c),true);assert.equal(h.calls.length,1);
});
test('a committed incomplete archive can resume explicitly after a receipt-removal failure',async()=>{
 const h=setup();h.c.match.status='incomplete';h.c.match.winner=null;const remove=h.c.localStorage.removeItem;h.c.localStorage.removeItem=k=>{if(k.startsWith('completion:'))throw Error('SecurityError');remove(k);};const r=await h.c.persistFinishedMatch();assert.equal(r.entry.primary.state,'COMMITTED');assert.equal(r.done,false);assert.equal(r.entry.stages.cleanup,'OK');assert.equal(JSON.parse(h.store.get('active'))['audit-match'].status,'playing');
 h.c.localStorage.removeItem=remove;h.c.releaseEntry=r.entry;await vm.runInContext('matchCompletion.release(releaseEntry,matchWriteOperation())',h.c);assert.equal(records(h).length,0);assert.equal(h.calls.length,1);
});

test('unreadable completion inventory cannot authorize playing recovery or autosave',()=>{
 const h=setup();h.c.match.status='playing';h.c.match.endedAt=null;h.c.localStorage.key=()=>{throw Error('SecurityError');};h.store.set('completion:unreadable','{}');assert.equal(vm.runInContext('matchCompletionBlocks(match)',h.c),true);
});
