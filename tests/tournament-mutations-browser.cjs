'use strict';
// Whole production app, synthetic fixtures, every external request intercepted.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.html'),'utf8');
const hook=`window.mutationProbe={
 async setup(owner='A',unavailable=false){try{await tournamentMutationReady;}catch(e){if(!unavailable)throw e;}clearRuntimeCloudIdentity();cloudUid=owner;cloudAuthenticated=true;cloudEmailVerified=true;currentUserRole='system_admin';cloudIdToken='synthetic';cloudTokenExpiresAt=Date.now()+3600000;cloudRefreshToken='';
 data=defaultData();const ids=['a','b','c','d','e','f','g','h'];data.players=Object.fromEntries(ids.map(id=>[id,{id,name:'Synthetic '+id,active:true}]));
 const t=generateGroupTournament('Synthetic',ids,'9-ball',2,'alternate',2,{},2,'manual');t.id='t';t.format='groups_sko';t.createdByUid='A';t.managerUids={};t.unknown={keep:42};const games=t.groups.flatMap(g=>g.matches);for(const m of games.slice(0,-1)){Object.assign(m,{status:'done',score1:2,score2:0,winnerId:m.player1Id,loserId:m.player2Id});}data.tournaments=[t];selectedTournamentId='t';document.querySelectorAll('.modal.show').forEach(e=>e.classList.remove('show'));showScreen('tournament-detail');cloudAutoSync.stop();return {t:JSON.parse(JSON.stringify(t)),last:games.at(-1).id};},
 score(id){openHistoricalTournamentScore('t',id);},save(){return saveHistoricalTournamentScore();},
 seed(){openGroupPlayoffSeedModal('t','manual');},apply(){return applyGroupPlayoffSeedingInternal();},reseed(){return prepareManualPlayoffReseed('t');},
 state(){return JSON.parse(JSON.stringify(data.tournaments[0]));},render(){renderTournament();renderTournamentDetail();},durable(){return tournamentMutationPersistence.pending();},pending(){return {busy:tournamentMutationBusy('t'),own:!!tournamentMutationEntry('t')};}
};`;
const html=source.replace(/(<script>\s*\(\(\) => \{)([\s\S]*?)(\}\)\(\);\s*<\/script>)/,(_,a,b,c)=>a+b+hook+c);
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{for(const width of [1440,390])for(const mode of ['success','403','412','unknown','idb-denied','idb-readback']){
 if(width===390&&mode.startsWith('idb-'))continue;
 const context=await browser.newContext({viewport:{width,height:950},serviceWorkers:'block'});let server=null,version=1,writeMode=mode;const calls=[],errors=[];
 if(mode==='idb-denied')await context.addInitScript(()=>Object.defineProperty(window,'indexedDB',{get(){throw new DOMException('synthetic denied','SecurityError');}}));
 if(mode==='idb-readback')await context.addInitScript(()=>{const get=IDBObjectStore.prototype.get;IDBObjectStore.prototype.get=function(...args){const request=get.apply(this,args);if(this.name==='operations'&&this.transaction.mode==='readonly')Object.defineProperty(request,'result',{get:()=>undefined});return request;};});
 await context.route('**/*',async r=>{const q=r.request(),u=new URL(q.url()),method=q.method();if(u.hostname==='mutation.invalid'){if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:html});const f=path.resolve(root,'.'+u.pathname);if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({body:fs.readFileSync(f),contentType:f.endsWith('.js')?'application/javascript':'image/png'});return r.fulfill({body:''});}
 if(!/firebaseio|firebasedatabase/.test(u.hostname))return r.abort();
 calls.push({path:u.pathname,method,ifMatch:q.headers()['if-match']});let value=null;
 if(u.pathname==='/tournaments/t.json'){
  if(method==='PUT'){assert.ok(q.headers()['if-match'],'every tournament PUT is conditional');if(writeMode==='unknown')return r.abort();if(['403','412'].includes(writeMode))return r.fulfill({status:Number(writeMode),body:'synthetic rejected'});if(q.headers()['if-match']!=='"v'+version+'"')return r.fulfill({status:412,body:'conflict'});server=q.postDataJSON();version++;}value=server;
 }else if(u.pathname==='/tournaments.json')value=server?{t:server}:{};
 return r.fulfill({json:value,headers:{ETag:'"v'+version+'"','Access-Control-Expose-Headers':'ETag'}});
 });
 const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());await p.goto('https://mutation.invalid');await p.waitForFunction(()=>window.mutationProbe);await p.locator('#cloudOfflineBtn').click();await p.waitForTimeout(100);const setup=await p.evaluate(unavailable=>mutationProbe.setup('A',unavailable),mode==='idb-denied');server=setup.t;
 await p.evaluate(id=>mutationProbe.score(id),setup.last);await p.locator('#historicalTournamentScore1').fill('2');await p.locator('#historicalTournamentScore2').fill('0');await p.evaluate(()=>mutationProbe.save());
 const state=await p.evaluate(()=>mutationProbe.state()),slot=state.groups.flatMap(g=>g.matches).find(m=>m.id===setup.last);
 if(mode==='success'){
  assert.equal(slot.status,'done');assert.equal(server.groups.flatMap(g=>g.matches).find(m=>m.id===setup.last).status,'done');
  await p.evaluate(()=>{document.querySelectorAll('.modal.show').forEach(e=>e.classList.remove('show'));mutationProbe.seed();});await p.evaluate(()=>mutationProbe.apply());assert.ok(server.ko);assert.deepEqual(server.unknown,{keep:42});
  const before=await p.evaluate(()=>mutationProbe.state());writeMode='403';await p.evaluate(()=>mutationProbe.reseed());const after=await p.evaluate(()=>mutationProbe.state());assert.deepEqual(after,before,'denied reseed preserves entire confirmed model and archive');
 }else{assert.deepEqual(state,setup.t,'denied/uncertain result preserves full confirmed model');assert.equal(await p.locator('#historicalTournamentScore1').inputValue(),'2');assert.equal(await p.locator('#historicalTournamentScoreModal').isVisible(),true);}
 const count=calls.filter(c=>c.method==='PUT'&&c.path.startsWith('/tournaments/')).length,beforeRender=await p.evaluate(()=>mutationProbe.state());await p.evaluate(()=>mutationProbe.render());await p.waitForTimeout(100);assert.equal(calls.filter(c=>c.method==='PUT'&&c.path.startsWith('/tournaments/')).length,count,'render issues no writes');assert.deepEqual(await p.evaluate(()=>mutationProbe.state()),beforeRender,'render does not mutate confirmed model');
 if(mode==='unknown'){await p.evaluate(()=>mutationProbe.save());assert.equal(calls.filter(c=>c.method==='PUT'&&c.path.startsWith('/tournaments/')).length,count,'unknown never retries');}
 if(mode!=='success'&&!mode.startsWith('idb-')){
  await p.evaluate(()=>document.querySelectorAll('.modal.show').forEach(e=>e.classList.remove('show')));
  const pending=p.waitForEvent('download');await p.getByRole('button',{name:'EXPORT NÁVRHU',exact:true}).click();const download=await pending,exported=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert.equal(exported.kind,'tournament-proposal');assert.equal(exported.state,mode==='unknown'?'UNKNOWN':'REJECTED');assert.deepEqual(exported.tournament.unknown,{keep:42});assert.equal(exported.tournament.groups.flatMap(g=>g.matches).find(m=>m.id===setup.last).score1,2);
  assert.equal(calls.filter(c=>c.method==='PUT'&&c.path.startsWith('/tournaments/')).length,count,'export never writes or unlocks');
 }
 if(mode.startsWith('idb-'))assert.equal(count,0,'unavailable durability/readback sends zero PUT');
 else assert.equal((await p.evaluate(()=>mutationProbe.durable())).length,mode==='unknown'?1:0,'ACK/403/412 close real IndexedDB receipts');
 if(mode==='unknown'){
  await p.reload();await p.waitForFunction(()=>window.mutationProbe);await p.locator('#cloudOfflineBtn').click();await p.evaluate(()=>mutationProbe.setup());assert.deepEqual(await p.evaluate(()=>mutationProbe.pending()),{busy:true,own:true});
  await p.evaluate(()=>mutationProbe.setup('B'));assert.deepEqual(await p.evaluate(()=>mutationProbe.pending()),{busy:true,own:false});await p.evaluate(()=>mutationProbe.setup('A'));assert.deepEqual(await p.evaluate(()=>mutationProbe.pending()),{busy:true,own:true});
  await p.evaluate(id=>mutationProbe.score(id),setup.last);await p.evaluate(()=>mutationProbe.save());assert.equal(calls.filter(c=>c.method==='PUT'&&c.path.startsWith('/tournaments/')).length,count,'reload/A-B-A does not replay UNKNOWN');
  await p.evaluate(async()=>{document.querySelectorAll('.modal.show').forEach(e=>e.classList.remove('show'));await openTournamentUnknown('t');});
  assert.equal(await p.locator('#tournamentUnknownModal').isVisible(),true);assert.equal(await p.locator('#tournamentUnknownResolve').isDisabled(),true);
  await p.locator('#tournamentUnknownCompare').click();await p.waitForFunction(()=>document.querySelector('#tournamentUnknownModal').textContent.includes('Pouze porovnání;'));assert.equal((await p.evaluate(()=>mutationProbe.durable()))[0].state,'UNRESOLVED');
  const exportedReport=p.waitForEvent('download');await p.locator('#tournamentUnknownExport').click();const reportDownload=await exportedReport,report=JSON.parse(fs.readFileSync(await reportDownload.path(),'utf8'));assert.ok(report.operation.operationId);assert.deepEqual(report.comparison.value,server);assert.ok(report.tournament.groups);
  if(width===1440){
   await p.evaluate(()=>{const put=IDBObjectStore.prototype.put;window.restoreResolutionPut=()=>IDBObjectStore.prototype.put=put;IDBObjectStore.prototype.put=function(value,...args){if(this.name==='operations'&&value.state==='RELOAD_REQUIRED')throw new DOMException('synthetic denied','SecurityError');return put.call(this,value,...args);};});
   await p.locator('#tournamentUnknownConsent').check();await p.locator('#tournamentUnknownResolve').click();await p.waitForFunction(()=>document.querySelector('#tournamentUnknownModal').textContent.includes('Uzavření nebylo dokončeno'));assert.equal((await p.evaluate(()=>mutationProbe.durable()))[0].state,'UNRESOLVED');await p.evaluate(()=>restoreResolutionPut());
   await p.locator('#tournamentUnknownCompare').click();await p.waitForFunction(()=>document.querySelector('#tournamentUnknownModal').textContent.includes('Pouze porovnání;'));
  }
  await p.locator('#tournamentUnknownConsent').check();await p.locator('#tournamentUnknownResolve').click();await p.waitForFunction(()=>document.querySelector('#tournamentUnknownModal').textContent.includes('Místní UNKNOWN byl ručně uzavřen.'));
  assert.equal((await p.evaluate(()=>mutationProbe.durable()))[0].state,'RELOAD_REQUIRED');assert.equal((await p.evaluate(()=>mutationProbe.pending())).busy,true);
  await p.reload();await p.waitForFunction(()=>window.mutationProbe);await p.locator('#cloudOfflineBtn').click();await p.evaluate(()=>mutationProbe.setup());assert.equal((await p.evaluate(()=>mutationProbe.pending())).busy,true);
  await p.evaluate(()=>refreshTournamentFromCloud('t'));assert.equal((await p.evaluate(()=>mutationProbe.durable())).length,0);assert.equal((await p.evaluate(()=>mutationProbe.pending())).busy,false);assert.equal(calls.filter(c=>c.method==='PUT'&&c.path.startsWith('/tournaments/')).length,count,'resolution and required fresh read never PUT');
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({width,mode,result:'PASS',tournamentPUTs:count,scope:'all Firebase/Auth simulated, no external connection'}));await context.close();
}
// Small real-IDB check: two independent connections and an actual browser restart, synthetic data only.
const profile=fs.mkdtempSync(path.join(require('os').tmpdir(),'tournament-unknown-browser-'));
for(const restart of [false,true]){
 const persisted=await chromium.launchPersistentContext(profile,{channel:'chrome',headless:true,serviceWorkers:'block'});
 try{
  await persisted.route('**/*',r=>new URL(r.request().url()).hostname==='durable.invalid'?r.fulfill({contentType:'text/html',body:'<!doctype html><title>Synthetic IDB test</title>'}):r.abort());
  const page=await persisted.newPage();await page.goto('https://durable.invalid');await page.addScriptTag({content:fs.readFileSync(path.join(root,'assets/js/tournament-mutation-persistence.js'),'utf8')});
  const result=await page.evaluate(async restarted=>{
   const a=TournamentMutationPersistence.create({indexedDB:()=>indexedDB}),b=TournamentMutationPersistence.create({indexedDB:()=>indexedDB});
   if(!restarted){
    const r={operationId:'synthetic-1',tournamentId:'synthetic-t',owner:{uid:'A',profileId:'p',password:'DO_NOT_STORE'},method:'PUT',expectedEtag:'"synthetic"',createdAt:'synthetic',draft:{id:'synthetic-t',unknown:{keep:42}},token:'DO_NOT_STORE'};
    const results=await Promise.allSettled([a.prepare(r),b.prepare({...r,operationId:'synthetic-2'})]);
    const rows=await a.pending();return {wins:results.filter(x=>x.status==='fulfilled').length,count:rows.length,secretStored:JSON.stringify(rows).includes('DO_NOT_STORE')};
   }
   const rows=await a.pending();let wrongBlocked=false;try{await b.finish({...rows[0],operationId:'wrong'});}catch(e){wrongBlocked=true;}
   const preserved=(await a.pending())[0];const resolves=await Promise.allSettled([a.resolve(rows[0],()=>true),b.resolve(rows[0],()=>true)]);if(resolves.filter(x=>x.status==='fulfilled').length!==1)throw Error('Two resolution winners');
   const marker=(await a.pending())[0];if(marker.state!=='RELOAD_REQUIRED')throw Error('Missing reload gate');let lateAckBlocked=false;try{await a.finish(rows[0]);}catch(e){lateAckBlocked=true;}if(!lateAckBlocked)throw Error('Late ACK bypassed reload gate');
   await a.refreshed(marker,()=>true);return {count:rows.length,wrongBlocked,unknown:preserved.draft.unknown.keep,closed:(await a.pending()).length===0};
  },restart);
  assert.deepEqual(result,restart?{count:1,wrongBlocked:true,unknown:42,closed:true}:{wins:1,count:1,secretStored:false});
 }finally{await persisted.close();}
}
console.log('PASS real strict IDB/readback, atomic two-connection reservation, browser restart, conditional close and credential metadata whitelist');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
