'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {topFunction}=require('./helpers/source-functions.cjs');
const baseline=require('./fixtures/player-write-main-5a256e4.json');
assert.equal(require('node:crypto').createHash('sha256').update(JSON.stringify(baseline.functions)).digest('hex'),'46862453630f350640a1ac6b72763f920f165640d68a3109cae68b1f76752acc','immutable current-main vulnerability fixture');
const html=fs.readFileSync('index.html','utf8');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const tick=()=>new Promise(r=>setImmediate(r));
function harness(old=false){
 const calls=[],ui=[],nodes={migratePlayersBtn:{disabled:false},playersMigrationStatus:{textContent:''}};
 let identity={uid:'A',authenticated:true,emailVerified:true,role:'system_admin',profileId:'a',generation:1};
 const h={data:{players:{}},currentUserRole:'system_admin',console:{error(){},warn(){}},window:{renderModernHome:()=>ui.push('render')},
  secureSeriesIdentity:()=>({...identity}),cloudUrl:path=>'https://isolated.invalid/'+path+'?actor='+identity.uid,
  ensureCloudToken:async()=>true,fetch:async(url,opts)=>{calls.push({url,opts});return {ok:true,status:200,json:async()=>({ack:true})};},
  securePlayersReader:require('../assets/js/players-read-repository.js').create({identity:()=>({uid:identity.uid,authenticated:identity.authenticated,scope:JSON.stringify(identity)}),ensureToken:async()=>true,fetch:async()=>({ok:true,json:async()=>({})}),url:()=>'',now:()=>0,apply:()=>{}}),
  findReusablePlaceholderPlayer:()=>null,buildPlaceholderPlayer:name=>({id:'placeholder',name}),$:id=>nodes[id],toast:s=>ui.push(s),confirm:()=>true};
 vm.createContext(h);
 if(!old)require('./helpers/players-write.cjs').install(h,html);
 if(!old&&html.includes('  function playerOperationContext('))vm.runInContext(topFunction(html,'playerOperationContext'),h);
 for(const name of Object.keys(baseline.functions))vm.runInContext(old?baseline.functions[name]:topFunction(html,name),h);
 return {h,calls,ui,nodes,change(patch){identity={...identity,...patch};h.currentUserRole=identity.role;h.securePlayersReader.syncIdentity();},identity:()=>identity};
}
// Identical races with immutable production baseline: FAIL means the old vulnerability is reproduced.
for(const old of [true,false]){
 const label=old?'baseline vulnerability':'candidate protection';
 test(label+' D1: authorization cannot dispatch under a replacement identity',async()=>{
  const {h,calls,change}=harness(old),gate=deferred();h.ensureCloudToken=()=>gate.promise;
  const task=h.securePlayerRequest('p','PUT',{id:'p',future:{x:1}}).catch(e=>e);change({uid:'B',generation:2});gate.resolve(true);const result=await task;
  if(old){assert.equal(calls.length,1);assert.match(calls[0].url,/actor=B/);}else{assert.equal(calls.length,0);assert.equal(result.message,'PLAYER_SESSION_CHANGED');}
 });
 test(label+' D2: delayed ACK does not publish to the new account',async()=>{
  const {h,calls,change,ui}=harness(old),gate=deferred();h.fetch=async(url,opts)=>{calls.push({url,opts});return gate.promise;};
  const task=h.saveSecurePlayer({id:'p',name:'A'}).catch(e=>e);await tick();change({uid:'B',generation:2});h.data.players={fresh:{id:'fresh'}};gate.resolve({ok:true,json:async()=>({})});const result=await task;
  assert.equal(calls.length,1);if(old)assert.ok(h.data.players.p);else{assert.deepEqual(Object.keys(h.data.players),['fresh']);assert.deepEqual(ui,[]);assert.equal(result.serverWriteConfirmed,true);}
 });
 test(label+' placeholder catch cannot delete a fresh replacement entry',async()=>{
  const {h,change}=harness(old),gate=deferred();h.fetch=()=>gate.promise;
  const task=h.ensurePlaceholderPlayer('Guest').catch(e=>e);await tick();change({uid:'B',generation:2});const fresh={id:'placeholder',name:'B'};h.data.players={placeholder:fresh};gate.resolve({ok:false,status:403,json:async()=>({})});await task;
  if(old)assert.equal(h.data.players.placeholder,undefined);else assert.equal(h.data.players.placeholder,fresh);
 });
 test(label+' migration stops its remaining queue and stale UI/finally',async()=>{
  const {h,calls,change,nodes,ui}=harness(old),gate=deferred();h.data.players={p:{id:'p'},q:{id:'q'}};
  h.fetch=async(url,opts)=>{calls.push({url,opts});return calls.length===1?gate.promise:{ok:true,json:async()=>({})};};
  const task=h.migratePlayersToSecureBranch().catch(e=>e);await tick();change({uid:'B',generation:2});nodes.playersMigrationStatus.textContent='B';nodes.migratePlayersBtn.disabled=true;gate.resolve({ok:true,json:async()=>({})});await task;
  if(old){assert.equal(calls.length,2);assert.match(calls[1].url,/actor=B/);}else{assert.equal(calls.length,1);assert.equal(nodes.playersMigrationStatus.textContent,'B');assert.equal(nodes.migratePlayersBtn.disabled,true);assert.deepEqual(ui,[]);}
 });
}
module.exports={harness,deferred,tick};

for(const patch of [{uid:'B',generation:2},{uid:'A',generation:3},{authenticated:false,uid:'',generation:2},{role:'player'},{profileId:'changed'},{emailVerified:false}]){
 for(const phase of ['authorization','ACK','JSON'])test('candidate rejects '+phase+' after '+JSON.stringify(patch),async()=>{
  const {h,calls,change,ui}=harness(),gate=deferred();
  if(phase==='authorization')h.ensureCloudToken=()=>gate.promise;
  else h.fetch=async(url,opts)=>{calls.push({url,opts});return phase==='ACK'?gate.promise:{ok:true,json:()=>gate.promise};};
  const work=h.saveSecurePlayer({id:'p',unknown:{zero:0,nullable:null,array:[false,1]}}).catch(e=>e);
  await tick();change({uid:'B',generation:2});change(patch);h.data.players={newAccount:{id:'newAccount'}};
  gate.resolve(phase==='authorization'?true:phase==='ACK'?{ok:true,json:async()=>({})}:{});
  const result=await work;assert.equal(result.message,'PLAYER_SESSION_CHANGED');assert.deepEqual(Object.keys(h.data.players),['newAccount']);assert.deepEqual(ui,[]);assert.equal(calls.length,phase==='authorization'?0:1);
 });
}
for(const fault of [401,403,412,'offline','uncertain','decode'])test('unchanged error, no retry/rollback/cache publication: '+fault,async()=>{
 const {h,calls,ui}=harness();h.fetch=async(url,opts)=>{calls.push({url,opts});if(typeof fault==='number')return {ok:false,status:fault};if(fault==='decode')return {ok:true,json:async()=>{throw SyntaxError('bad-json');}};throw Error(fault);};
 const player={id:'p',extra:'preserved'};const error=await h.saveSecurePlayer(player).catch(e=>e);
 assert.equal(error.message,typeof fault==='number'?'PLAYER_SECURE_'+fault:fault==='decode'?'bad-json':fault);await tick();assert.equal(calls.length,1);assert.deepEqual(h.data.players,{});assert.deepEqual(ui,[]);assert.equal(h.securePlayersReader.snapshot().writes,0);
});
test('valid token refresh, payload snapshot, nested write barrier, waiting read and old release',async()=>{
 const {h,calls,change}=harness(),auth=deferred(),ack=deferred();let credential='old';h.cloudUrl=path=>'https://isolated.invalid/'+path+'?token='+credential;
 h.ensureCloudToken=async()=>{await auth.promise;credential='refreshed';return true;};h.fetch=async(url,opts)=>{calls.push({url,opts});return ack.promise;};
 const outer=h.securePlayersReader.beginWrite(),player={id:'p',future:{x:1}};const task=h.saveSecurePlayer(player);player.future.x=2;
 assert.equal(h.securePlayersReader.snapshot().writes,2);const wait=h.securePlayersReader.read();auth.resolve();await tick();assert.match(calls[0].url,/token=refreshed/);assert.equal(JSON.parse(calls[0].opts.body).future.x,1);
 ack.resolve({ok:true,json:async()=>({ack:true})});await task;assert.equal(h.securePlayersReader.snapshot().writes,1);assert.equal(h.data.players.p,player);outer();outer();await wait;assert.equal(h.securePlayersReader.snapshot().writes,0);
 const old=h.securePlayersReader.beginWrite();change({uid:'B',generation:2});const fresh=h.securePlayersReader.beginWrite();old();assert.equal(h.securePlayersReader.snapshot().writes,1);fresh();
});
test('migration rejection retains valid queue behavior, bodies/unknown fields and no automatic retry',async()=>{
 const {h,calls,nodes,ui}=harness();h.data.players={p:{id:'p',unknown:[0,false]},q:{id:'q',active:false}};
 h.fetch=async(url,opts)=>{calls.push({url,opts});return {ok:calls.length!==1,status:403,json:async()=>({})};};await h.migratePlayersToSecureBranch();
 assert.equal(calls.length,2);assert.deepEqual(JSON.parse(calls[0].opts.body),{id:'p',unknown:[0,false],active:true});assert.equal(JSON.parse(calls[1].opts.body).active,false);assert.equal(nodes.migratePlayersBtn.disabled,false);assert.match(nodes.playersMigrationStatus.textContent,/1 profilů.*1 chyb/);assert.equal(ui.length,1);
});
for(const name of ['saveAdminProfileRepair','toggleSelectedProfileHidden','releaseSelectedProfileOwner','window.deactivatePlayerProfile','window.reactivatePlayerProfile']){
 test('immediate profile workflow '+name+' guards publication and UI after a stale ACK',async()=>{
  const {h,change,ui}=harness(),gate=deferred();
  const nodes={adminProfileOwnerSelect:{value:'p'},adminRepairFirstName:{value:'First'},adminRepairLastName:{value:'Last'},adminRepairClub:{value:'Club'}};
  h.$=id=>nodes[id];h.data.players={p:{id:'p',name:'Original',ownerUid:'OWNER'}};h.currentUserIsSystemAdmin=()=>true;h.canEditPlayer=()=>true;h.playerDisplayName=p=>p.name;
  h.renderPlayers=h.refreshAccountUI=h.populateAdminProfileOwnerSelect=h.refreshPlayerList=h.updateLoggedInUserBadge=h.renderStats=h.renderTournament=h.renderLive=()=>ui.push('UI');
  h.fetch=()=>gate.promise;vm.runInContext(topFunction(html,name),h);
  const fn=name.startsWith('window.')?h.window[name.slice(7)]:h[name];const task=fn('p');await tick();change({uid:'B',generation:2});h.data.players={p:{id:'p',name:'B'}};
  gate.resolve({ok:true,json:async()=>({})});await task;assert.equal(h.data.players.p.name,'B');assert.deepEqual(ui,[]);
 });
}
test('delete stale ACK does not remove a current profile; successful delete keeps the original contract',async()=>{
 const {h,change,calls,ui}=harness(),gate=deferred();h.data.players.p={id:'p'};h.fetch=async(url,opts)=>{calls.push({url,opts});return gate.promise;};
 const task=h.deleteSecurePlayer('p').catch(e=>e);await tick();change({uid:'B',generation:2});const fresh={id:'p',name:'B'};h.data.players.p=fresh;gate.resolve({ok:true,json:async()=>null});const result=await task;
 assert.equal(result.serverWriteConfirmed,true);assert.equal(h.data.players.p,fresh);assert.deepEqual(ui,[]);await h.deleteSecurePlayer('p');assert.equal(h.data.players.p,undefined);assert.equal(calls.length,2);assert.equal(calls[0].opts.method,'DELETE');assert.equal(calls[0].opts.body,undefined);
});
test('legacy promotion cannot delete another session placeholder, continue its queue or clear a newer busy owner',async()=>{
 const {h,change,ui}=harness(),gate=deferred();Object.assign(h,{legacyGuestPromotionInProgress:false,cloudAuthenticated:true,currentUserIsSystemAdmin:()=>true});h.data.tournaments=[{id:'t',guests:{g:{name:'First'},h:{name:'Second'}}}];
 let sent=0;h.fetch=()=>{sent++;return gate.promise;};vm.runInContext(topFunction(html,'promoteLegacyTournamentGuestsToProfiles'),h);const work=h.promoteLegacyTournamentGuestsToProfiles().catch(e=>e);await tick();assert.equal(sent,1);change({uid:'B',generation:2});const fresh={id:'placeholder',name:'B'};h.data.players={placeholder:fresh};const busy={current:()=>true};h.legacyGuestPromotionInProgress=busy;
 gate.resolve({ok:false,status:403});const error=await work;assert.equal(error.message,'PLAYER_SECURE_403');assert.equal(sent,1);assert.equal(h.data.players.placeholder,fresh);assert.equal(h.legacyGuestPromotionInProgress,busy);assert.deepEqual(ui,[]);
});
test('identity UI sync releases the old busy control without letting its finalizer enable a new operation',()=>{
 const {h,change,nodes}=harness();vm.runInContext(topFunction(html,'syncProfileOperationUI'),h);
 const old=h.playerOperationContext().busy(nodes.migratePlayersBtn);assert.equal(nodes.migratePlayersBtn.disabled,true);change({uid:'B',generation:2});h.syncProfileOperationUI();assert.equal(nodes.migratePlayersBtn.disabled,false);
 const fresh=h.playerOperationContext().busy(nodes.migratePlayersBtn);old();assert.equal(nodes.migratePlayersBtn.disabled,true);fresh();assert.equal(nodes.migratePlayersBtn.disabled,false);assert.equal(nodes.migratePlayersBtn.profileOperation,undefined);
});
for(const mode of ['manual','automatic'])test('profile phase of '+mode+' login cannot continue its queue, logout B or finish B UI',async()=>{
 const {harness:recovery}=require('./helpers/production-recovery.cjs'),{c,calls}=recovery(),gate=deferred();c.loadOwnProfileClaim=()=>{calls.events.push('profile');return gate.promise;};
 const task=c[mode==='manual'?'cloudLoginFromModal':'autoCloudInit']();await tick();assert.deepEqual(calls.events,['identity','access','profile']);c.cloudUid='B';c.cloudSessionGeneration++;c.$('cloudLoginMessage').textContent='B draft';c.$('cloudLoginBtn').disabled=true;
 gate.reject(Error('403'));await task;assert.equal(c.cloudUid,'B');assert.equal(c.$('cloudLoginMessage').textContent,'B draft');assert.equal(c.$('cloudLoginBtn').disabled,true);assert.deepEqual(calls.events,['identity','access','profile']);
});
