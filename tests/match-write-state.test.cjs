'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {harness,source,game,deferred,tick}=require('./helpers/match-write-state.cjs'),{topFunction}=require('./helpers/source-functions.cjs');
const baseline=require('./fixtures/match-write-main-dc4dc90.json'),clone=x=>JSON.parse(JSON.stringify(x));
const changes={B:h=>h.change(),ABA:h=>{h.change();h.change('A');},logout:h=>h.change('',{cloudAuthenticated:false}),generation:h=>h.change('A'),role:h=>{h.c.currentUserRole='player';},profile:h=>{h.c.currentUserPlayerId='changed';},verified:h=>{h.c.cloudEmailVerified=false;}};
for(const phase of ['auth','ACK','JSON'])for(const[name,change]of Object.entries(changes))test('M1/M2 baseline FAIL → candidate PASS '+phase+' '+name,async()=>{
 for(const old of [true,false]){const h=harness(old),gate=deferred();if(phase==='auth')h.c.ensureCloudToken=()=>gate.promise;else h.response=async()=>phase==='ACK'?gate.promise:{ok:true,json:()=>gate.promise};
  const task=h.c.saveSecureMatch(game()).catch(e=>e);await tick();change(h);gate.resolve(phase==='auth'?true:phase==='ACK'?{ok:true,json:async()=>null}:{});const result=await task;
  if(old){assert.equal(h.calls.length,1);assert.equal(h.c.data.matches[0].createdByUid,'A');assert.ok(h.store.get('db'));}
  else{assert.equal(result.message,'MATCHES_IDENTITY_CHANGED');assert.equal(result.serverWriteConfirmed,phase!=='auth');assert.equal(h.calls.length,phase==='auth'?0:1);assert.equal(h.c.data.matches.length,0);assert.equal(h.store.size,0);assert.deepEqual(h.ui,[]);}
 }
});
test('M3 delayed own confirmation never continues under B, or shows a failure in B UI',async()=>{
 for(const old of [true,false]){const h=harness(old),gate=deferred();h.c.currentUserRole='player';h.c.match=game();h.c.matchConfirmationUids=()=>['A','B'];h.c.showOwnResultConfirmation=()=>gate.promise;const task=h.c.persistFinishedMatch();await tick();h.change();h.ui.length=0;gate.resolve(true);const ok=await task;if(old){assert.equal(ok,true);assert.equal(h.calls[0].actor,'B');assert.equal(h.calls[0].body.confirmations.B,'confirmed');}else{assert.equal(ok.entry.primary.state,'NOT_COMMITTED');assert.equal(ok.current(),false);assert.equal(h.calls.length,0);assert.deepEqual(h.ui,[]);}}
});
for(const denied of [false,true])test('M4 inbox stale '+(denied?'403 catch':'ACK')+' keeps B dialog and confirmation identity',async()=>{
 for(const old of [true,false]){const h=harness(old),gate=deferred(),m=game({confirmationRequired:true,confirmationUids:['A','B']});h.c.data.matches=[m];h.response=()=>gate.promise;const task=h.c.respondToInboxMatchConfirmation('confirmed');await tick();h.change();h.c.pendingInboxConfirmationMatchId='B-pending';h.ui.length=0;gate.resolve({ok:!denied,status:403,text:async()=> 'synthetic denial'});await task;if(old){assert.ok(h.ui.length);if(!denied){assert.equal(m.confirmations.B,'confirmed');assert.equal(h.c.pendingInboxConfirmationMatchId,null);}}else{assert.equal(h.c.pendingInboxConfirmationMatchId,'B-pending');assert.deepEqual(h.ui,[]);assert.equal(m.confirmations,undefined);}}
});
test('M5 delete stale ACK cannot remove B records/cache/UI',async()=>{
 for(const old of [true,false]){const h=harness(old),gate=deferred();h.response=()=>gate.promise;const task=h.c.deleteSecureMatch('audit-match').catch(e=>e);await tick();h.change();h.c.data.matches=[game({createdByUid:'B'})];gate.resolve({ok:true,json:async()=>null});const result=await task;if(old)assert.equal(h.c.data.matches.length,0);else{assert.equal(result.serverWriteConfirmed,true);assert.equal(h.c.data.matches[0].createdByUid,'B');assert.equal(h.store.size,0);assert.deepEqual(h.ui,[]);}}
});
for(const mutation of ['save','delete','confirm'])test('M6 confirmed '+mutation+' invalidates old collection GET without new requests',async()=>{
 for(const old of [true,false]){const h=harness(old),gate=deferred();h.c.data.matches=[game()];h.response=async(u,opts)=>(opts.method||'GET')==='GET'?{ok:true,json:()=>gate.promise}:{ok:true,json:async()=>null};const read=h.c.loadSecureMatches().catch(e=>e);await tick();if(mutation==='save')await h.c.saveSecureMatch(game({scores:[9,7]}));else if(mutation==='delete')await h.c.deleteSecureMatch('audit-match');else await h.c.secureMatchConfirmationRequest('audit-match','A','confirmed');const before=JSON.stringify(h.c.data.matches),cache=h.store.get('db');gate.resolve({old:game()});const result=await read;if(old){assert.equal(result[0].scores[0],5);}else{assert.equal(result.message,'MATCHES_IDENTITY_CHANGED');assert.equal(JSON.stringify(h.c.data.matches),before);assert.equal(h.store.get('db'),cache);}assert.equal(h.calls.filter(c=>c.method==='GET').length,1);}
});
test('M6 old finalizer cannot clear a new valid single flight after confirmed write',async()=>{
 const h=harness(),oldBody=deferred(),freshBody=deferred();let count=0;h.response=async(u,opts)=>(opts.method||'GET')==='GET'?{ok:true,json:()=>++count===1?oldBody.promise:freshBody.promise}:{ok:true,json:async()=>null};
 const old=h.c.loadSecureMatches().catch(e=>e);await tick();await h.c.saveSecureMatch(game());const fresh=h.c.loadSecureMatches();await tick();oldBody.resolve({old:game()});assert.equal((await old).message,'MATCHES_IDENTITY_CHANGED');assert.equal(h.c.loadSecureMatches(),fresh);freshBody.resolve({new:game({scores:[7,6]})});assert.equal((await fresh)[0].scores[0],7);assert.equal(h.calls.filter(c=>c.method==='GET').length,2);
});
for(const name of ['role','profile','verified'])test('collection context retains full same-UID permission scope '+name,async()=>{
 for(const old of [true,false]){const h=harness(old),gate=deferred();h.response=async()=>({ok:true,json:()=>gate.promise});const task=h.c.loadSecureMatches().catch(e=>e);await tick();changes[name](h);gate.resolve({old:game()});const result=await task;if(old)assert.equal(h.c.data.matches.length,1);else{assert.equal(result.message,'MATCHES_IDENTITY_CHANGED');assert.equal(h.c.data.matches.length,0);assert.equal(h.store.size,0);}}
});
test('M10 stale finalize failure cannot unlock B match or clear B navigation/finally',async()=>{
 for(const old of [true,false]){const h=harness(old),gate=deferred();h.c.match=game({tournamentLink:{tournamentId:'t',tournamentMatchId:'tm'}});h.response=()=>gate.promise;const task=h.c.autoFinalizeTournamentMatch();await tick();h.change();h.c.match=game({id:'B-new',createdByUid:'B',status:'B-original',endedAt:'B-marker'});h.c.postMatchReturnScreen='B-screen';h.c.postMatchTournamentId='B-tournament';h.ui.length=0;gate.reject(Error('offline'));await task;if(old){assert.equal(h.c.match.status,null);assert.equal(h.c.postMatchReturnScreen,null);}else{assert.equal(h.c.match.status,'B-original');assert.equal(h.c.match.endedAt,'B-marker');assert.equal(h.c.postMatchReturnScreen,'B-screen');assert.deepEqual(h.ui,[]);}}
});
test('new account can start finalization while A is pending; old finally cannot release B owner',async()=>{
 const h=harness(),a=deferred(),b=deferred();h.c.match=game({tournamentLink:{tournamentId:'t',tournamentMatchId:'tm'}});h.response=()=>a.promise;const old=h.c.autoFinalizeTournamentMatch();await tick();h.change();h.c.match=game({id:'B-new',createdByUid:'B',tournamentLink:{tournamentId:'t',tournamentMatchId:'tm'}});h.response=()=>b.promise;const fresh=h.c.autoFinalizeTournamentMatch();await tick();assert.equal(h.calls.length,2);const owner=h.c.tournamentAutoFinalizeInProgress;a.reject(Error('offline'));await old;assert.equal(h.c.tournamentAutoFinalizeInProgress,owner);assert.equal(owner.current(),true);b.resolve({ok:false,status:403});await fresh;assert.equal(h.c.tournamentAutoFinalizeInProgress,false);
});
test('M11 late match ACK cannot start the tournament stage under B',async()=>{
 for(const old of [true,false]){const h=harness(old),gate=deferred();h.c.match=game({tournamentLink:{tournamentId:'t',tournamentMatchId:'tm'}});let tournamentReads=0;h.response=()=>gate.promise;h.c.readSecureTournament=async()=>{tournamentReads++;return {value:{id:'t'},etag:'"new"',current:()=>true};};const task=h.c.persistFinishedMatch();await tick();h.change();h.ui.length=0;gate.resolve({ok:true,json:async()=>null});await task;assert.equal(tournamentReads,old?1:0);if(!old){assert.equal(h.store.get('db'),undefined);assert.equal(JSON.parse([...h.store].find(([k])=>k.startsWith('completion:'))[1]).owner.uid,'A');assert.deepEqual(h.ui,[]);}}
});
test('M12 profile workflow guard now also protects inner match publication',async()=>{
 for(const old of [true,false]){const h=harness(old),gate=deferred();h.c.data.players={s:{id:'s',name:'Source'},t:{id:'t',name:'Target'}};h.c.data.matches=[game({playerIds:['s','op']})];h.c.playerDisplayName=p=>p.name;h.response=()=>gate.promise;const task=h.c.mergePlayerProfiles('s','t').catch(e=>e);await tick();h.change();gate.resolve({ok:true,json:async()=>null});await task;assert.equal(h.c.data.matches.length,old?1:0);if(!old)assert.deepEqual(h.ui,[]);}
});
test('M13 denied service DELETE keeps archive, recovery and no false tombstone',async()=>{
 for(const old of [true,false]){const h=harness(old);h.c.data.matches=[game()];h.response=async(u,opts)=>({ok:opts.method!=='DELETE',status:403,json:async()=>({m:game()})});await h.c.window.deleteTestMatchCompletely('audit-match');assert.equal(h.c.data.matches.length,old?0:1);assert.equal(h.c.data.deletedMatchIds.includes('audit-match'),old);assert.equal(h.ui.some(x=>x[0]==='removeDeviceActiveMatch'),old);assert.equal(h.ui.some(x=>x[0]==='toast'&&x[1].includes('kompletně smazán')),false);assert.ok(h.ui.some(x=>x[0]==='alert'));}
});
test('M14 delayed real lookup function cannot restore A identity or send with B token',async()=>{
 for(const old of [true,false]){const h=harness(old),gate=deferred();h.c.FIREBASE_API_KEY='synthetic-key';h.c.cloudUserEmail='a@example.invalid';vm.runInContext(old?baseline.functions.firebaseAccountLookup:topFunction(source,'firebaseAccountLookup'),h.c);h.response=async u=>u.hostname==='identitytoolkit.googleapis.com'?gate.promise:{ok:true};const task=h.c.secureMatchConfirmationRequest('audit-match','A','confirmed').catch(e=>e);await tick();h.change();gate.resolve({ok:true,json:async()=>({users:[{localId:'A',email:'a@example.invalid',emailVerified:true}]})});await task;assert.equal(h.c.cloudUid,old?'A':'B');assert.equal(h.calls.length,old?2:1);}
});
for(const action of ['save','delete','confirm'])for(const fault of [401,403,412,'network','decode'])test('unchanged HTTP/error contract '+action+' '+fault,async()=>{
 const outcomes=[];for(const old of [true,false]){const h=harness(old);h.response=async()=>{if(fault==='network')throw Error('NETWORK');if(fault==='decode')return {ok:true,json:async()=>{throw SyntaxError('INVALID_JSON');}};return {ok:false,status:fault,text:async()=> 'synthetic body'};};let result;try{result=action==='save'?await h.c.saveSecureMatch(game()):action==='delete'?await h.c.deleteSecureMatch('audit-match'):await h.c.secureMatchConfirmationRequest('audit-match','A','confirmed');}catch(e){result={error:e.message};}outcomes.push({result:result===undefined?null:clone(result),calls:h.calls,data:clone(h.c.data),ui:h.ui});}assert.deepEqual(clone(outcomes[1]),clone(outcomes[0]));
});
test('valid success retains complete payload/unknown fields, cache and effects without extra requests',async()=>{
 const outcomes=[];for(const old of [true,false]){const h=harness(old),m=game();const value=await h.c.saveSecureMatch(m);outcomes.push({value:clone(value),...h.report()});assert.equal(h.calls.length,1);assert.equal(h.calls[0].method,'PUT');assert.equal(h.calls[0].headers['Content-Type'],'application/json');assert.equal(h.calls[0].headers['If-Match'],undefined);}assert.deepEqual(clone(outcomes[1]),clone(outcomes[0]));
});
test('M8 audit reproduction retained; candidate keeps confirmed match closed after tournament412',async()=>{
 for(const old of [true,false]){const h=harness(old);h.c.match=game({tournamentLink:{tournamentId:'t',tournamentMatchId:'tm'}});let server;h.response=async(u,opts)=>{server=JSON.parse(opts.body);return {ok:true,json:async()=>clone(server)};};h.c.saveSecureTournament=async()=>{throw Error('TOURNAMENT_SECURE_412');};await h.c.autoFinalizeTournamentMatch();assert.equal(server.status,'complete');assert.equal(h.c.match.status,old?null:'complete');assert.equal(h.c.match.endedAt,old?null:game().endedAt);assert.equal(h.ui.some(x=>x[0]==='autosaveCurrent'),old);}
});
for(const changed of [false,true])test('actual forced token renewal '+(changed?'rejects old session':'keeps a valid generation')+' before confirmation',async()=>{
 const h=harness(),gate=deferred();Object.assign(h.c,{cloudRefreshToken:'refresh-A',cloudUserEmail:'a@example.invalid',persistCloudSession(){},isMainAdminEmail:()=>false,setCloudStatus(){},startCloudAutoSync(){},FIREBASE_API_KEY:'synthetic-key'});
 vm.runInContext(['currentIdToken','firebaseRefreshAuth'].map(name=>topFunction(source,name)).join('\n'),h.c);
 h.response=async u=>u.hostname==='securetoken.googleapis.com'?gate.promise:{ok:true};
 const task=h.c.secureMatchConfirmationRequest('audit-match','A','confirmed').catch(e=>e);await tick();if(changed)h.change();
 gate.resolve({ok:true,json:async()=>({id_token:'renewed-A',refresh_token:'refresh-A',expires_in:3600})});const result=await task;
 if(changed){assert.equal(result.message,'MATCHES_IDENTITY_CHANGED');assert.equal(h.c.cloudIdToken,'synthetic-B');assert.equal(h.calls.length,1);}
 else{assert.equal(result.ok,true);assert.equal(h.c.cloudSessionGeneration,1);assert.equal(h.calls.length,2);}
});
test('current real lookup UID mismatch keeps identity and original confirmation mismatch contract',async()=>{
 const h=harness();h.c.FIREBASE_API_KEY='synthetic-key';h.c.cloudUserEmail='a@example.invalid';vm.runInContext(topFunction(source,'firebaseAccountLookup'),h.c);
 h.response=async()=>({ok:true,json:async()=>({users:[{localId:'other',emailVerified:true}]})});await assert.rejects(h.c.secureMatchConfirmationRequest('audit-match','A','confirmed'),/CONFIRMATION_UID_MISMATCH/);assert.equal(h.c.cloudUid,'A');assert.equal(h.calls.length,1);
});
test('identity cleanup releases old buttons/dialog once and old finalizer cannot release new owner',()=>{
 const h=harness(),button=h.c.$('resultConfirmationAccept'),old=h.c.matchWriteOperation(),release=old.busy(button);let resolved=0;h.c.resultConfirmationOperation=old;h.c.pendingOwnResultConfirmationResolve=()=>resolved++;h.change();h.c.syncMatchWriteUI();assert.equal(button.disabled,false);assert.equal(resolved,1);assert.equal(h.c.pendingInboxConfirmationMatchId,null);
 const fresh=h.c.matchWriteOperation();fresh.busy(button);release();assert.equal(button.disabled,true);h.c.syncMatchWriteUI();assert.equal(resolved,1);
});
test('M9 audit reproduction retained; candidate preserves UNKNOWN without reopening or retry',async()=>{
 for(const old of [true,false]){const h=harness(old);h.c.match=game({tournamentLink:{tournamentId:'t',tournamentMatchId:'tm'}});let server;h.response=async(u,opts)=>{server=JSON.parse(opts.body);throw Error('ACK_LOST');};await h.c.autoFinalizeTournamentMatch();assert.equal(server.status,'complete');assert.equal(h.c.match.status,old?null:'complete');assert.equal(h.calls.length,1);if(!old)assert.equal(h.c.completionOutcomes.at(-1).entry.primary.state,'UNKNOWN');}
});

test('direct LIVE UI return after stale refresh is quiet and cannot render B',async()=>{
 for(const old of [true,false]){const h=harness(old),gate=deferred();vm.runInContext(old?baseline.functions['window.deleteLiveMatchFromLivescore']:topFunction(source,'window.deleteLiveMatchFromLivescore'),h.c);h.c.loadCloudLiveMatches=()=>gate.promise;const task=h.c.window.deleteLiveMatchFromLivescore('gone');await tick();h.change();h.ui.length=0;gate.resolve();await task;assert.equal(h.ui.some(x=>x[0]==='renderLive'),old);}
});

// M15: exact current-main backup body; no production network or new harness.
const backupBaseline=require('./fixtures/active-backup-main-ea00b5c.json');
assert.equal(require('node:crypto').createHash('sha256').update(backupBaseline.function).digest('hex'),backupBaseline.functionSha256);
for(const fault of [401,403,503,'network','decode','auth-denied','auth-throws'])test('M15 exact main baseline unsafe -> candidate stops after failed preflight '+fault,async()=>{
 for(const old of [true,false]){
  const h=harness();if(old)vm.runInContext(backupBaseline.function,h.c);
  h.c.match=game({status:'playing',endedAt:null,winner:null});const before=clone(h.c.match);let authCalls=0;
  h.c.ensureCloudToken=async()=>{authCalls++;if(authCalls===1&&fault==='auth-denied')return false;if(authCalls===1&&fault==='auth-throws')throw Error('AUTH_NETWORK');return true;};
  h.response=async(u,o)=>{if((o.method||'GET')==='GET'){if(fault==='network')throw TypeError('OFFLINE');if(typeof fault==='number')return {ok:false,status:fault};if(fault==='decode')return {ok:true,status:200,json:async()=>{throw SyntaxError('INVALID_JSON');}};}return {ok:true,status:200,json:async()=>null};};
  assert.equal(await h.c.saveActiveMatchCloudBackupNow(),old);
  assert.equal(h.calls.filter(c=>c.method==='PUT').length,old?1:0);
  assert.equal(authCalls,old?2:1);assert.deepEqual(clone(h.c.match),before);assert.equal(h.store.size,0);
  assert.equal(h.ui.some(x=>x[0]==='recovery'),false);assert.equal(vm.runInContext('activeMatchBackupFlights.size',h.c),0);
 }
});
test('M15 successful null GET remains a legitimate missing backup and permits the unchanged PUT',async()=>{
 const results=[];for(const old of [true,false]){const h=harness();if(old)vm.runInContext(backupBaseline.function,h.c);h.c.match=game({status:'playing',endedAt:null,winner:null});h.response=async()=>({ok:true,status:200,json:async()=>null});assert.equal(await h.c.saveActiveMatchCloudBackupNow(),true);assert.deepEqual(h.calls.map(c=>c.method),['GET','PUT']);assert.deepEqual(h.calls[1].body.future,{zero:0,nil:null});const calls=clone(h.calls);if(!old){assert.equal(calls[0].headers['X-Firebase-ETag'],'true');assert.equal(calls[1].headers['If-Match'],'"synthetic-etag"');delete calls[0].headers['X-Firebase-ETag'];delete calls[1].headers['If-Match'];}results.push(calls);}assert.deepEqual(results[1],results[0]);
});

const casBaseline=require('./fixtures/active-backup-main-8fc7eec.json');
for(const method of ['PUT','DELETE'])for(const mode of ['valid','race','412','GET403','missing-etag','complete','null','identity-JSON','identity-Auth'])test('M7/M16 '+method+' '+mode+' exact main vs candidate',async()=>{
 for(const old of [true,false]){
  const h=harness();if(old)vm.runInContext(Object.values(casBaseline.functions).join('\n'),h.c);
  h.c.match=game({status:'playing',endedAt:null,winner:null});let server=mode==='null'?null:mode==='complete'?game():clone(h.c.match),revision=1,auth=0;
  h.c.ensureCloudToken=async()=>{if(++auth===2&&mode==='identity-Auth')h.change();return true;};
  h.response=async(u,o)=>{
   if((o.method||'GET')==='GET'){
    const value=clone(server),etag='"v'+revision+'"';return {ok:mode!=='GET403',status:mode==='GET403'?403:200,headers:{get:()=>mode==='missing-etag'?null:etag},json:async()=>{if(mode==='race'){server=game();revision++;}if(mode==='identity-JSON')h.change();return value;}};
   }
   if(mode==='412'||o.headers['If-Match']&&o.headers['If-Match']!=='"v'+revision+'"')return {ok:false,status:412};
   server=method==='DELETE'?null:JSON.parse(o.body);revision++;return {ok:true,status:200,json:async()=>clone(server)};
  };
  const result=method==='PUT'?await h.c.saveActiveMatchCloudBackupNow():await h.c.removeActiveMatchCloudBackup('audit-match');
  const deny=['412','GET403','identity-JSON','identity-Auth'].includes(mode)||(method==='DELETE'&&['complete','null'].includes(mode))||!old&&['race','missing-etag','complete'].includes(mode);
  assert.equal(result,!deny);
  const writes=h.calls.filter(c=>c.method!=='GET');assert.equal(writes.length,['valid','race','412'].includes(mode)||method==='PUT'&&mode==='null'||old&&['missing-etag'].includes(mode)||old&&method==='PUT'&&mode==='complete'?1:0);
  if(!old){assert.equal(h.calls[0].headers['X-Firebase-ETag'],'true');if(writes.length)assert.equal(writes[0].headers['If-Match'],'"v1"');if(mode==='race')assert.equal(server.status,'complete');}
  if(old&&mode==='race')assert.equal(method==='DELETE'?server:server.status,method==='DELETE'?null:'playing');
  assert.equal(h.store.size,0);assert.equal(vm.runInContext('activeMatchBackupFlights.size',h.c),0);
 }
});

test('opt-in conditional match mutations fail closed without ETag, ordinary writers remain unconditional',async()=>{
 for(const method of ['PUT','DELETE']){const h=harness();await assert.rejects(h.c.secureMatchRequest('audit-match',method,method==='PUT'?game():null,{current:()=>true,withEtag:true}),/MATCH_BACKUP_ETAG_MISSING/);assert.equal(h.calls.length,0);}
});
