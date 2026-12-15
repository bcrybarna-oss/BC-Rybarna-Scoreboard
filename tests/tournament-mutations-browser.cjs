'use strict';
// Whole production app, synthetic fixtures, every external request intercepted.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.html'),'utf8');
const hook=`window.mutationProbe={
 setup(){clearRuntimeCloudIdentity();cloudUid='A';cloudAuthenticated=true;cloudEmailVerified=true;currentUserRole='system_admin';cloudIdToken='synthetic';cloudTokenExpiresAt=Date.now()+3600000;cloudRefreshToken='';
 data=defaultData();const ids=['a','b','c','d','e','f','g','h'];data.players=Object.fromEntries(ids.map(id=>[id,{id,name:'Synthetic '+id,active:true}]));
 const t=generateGroupTournament('Synthetic',ids,'9-ball',2,'alternate',2,{},2,'manual');t.id='t';t.format='groups_sko';t.createdByUid='A';t.managerUids={};t.unknown={keep:42};const games=t.groups.flatMap(g=>g.matches);for(const m of games.slice(0,-1)){Object.assign(m,{status:'done',score1:2,score2:0,winnerId:m.player1Id,loserId:m.player2Id});}data.tournaments=[t];selectedTournamentId='t';document.querySelectorAll('.modal.show').forEach(e=>e.classList.remove('show'));showScreen('tournament-detail');cloudAutoSync.stop();return {t:JSON.parse(JSON.stringify(t)),last:games.at(-1).id};},
 score(id){openHistoricalTournamentScore('t',id);},save(){return saveHistoricalTournamentScore();},
 seed(){openGroupPlayoffSeedModal('t','manual');},apply(){return applyGroupPlayoffSeedingInternal();},reseed(){return prepareManualPlayoffReseed('t');},
 state(){return JSON.parse(JSON.stringify(data.tournaments[0]));},render(){renderTournament();renderTournamentDetail();}
};`;
const html=source.replace(/(<script>\s*\(\(\) => \{)([\s\S]*?)(\}\)\(\);\s*<\/script>)/,(_,a,b,c)=>a+b+hook+c);
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{for(const width of [1440,390])for(const mode of ['success','403','412','unknown']){
 const context=await browser.newContext({viewport:{width,height:950},serviceWorkers:'block'});let server=null,version=1,writeMode=mode;const calls=[],errors=[];
 await context.route('**/*',async r=>{const q=r.request(),u=new URL(q.url()),method=q.method();if(u.hostname==='mutation.invalid'){if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:html});const f=path.resolve(root,'.'+u.pathname);if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({body:fs.readFileSync(f),contentType:f.endsWith('.js')?'application/javascript':'image/png'});return r.fulfill({body:''});}
 if(!/firebaseio|firebasedatabase/.test(u.hostname))return r.abort();
 calls.push({path:u.pathname,method,ifMatch:q.headers()['if-match']});let value=null;
 if(u.pathname==='/tournaments/t.json'){
  if(method==='PUT'){assert.ok(q.headers()['if-match'],'every tournament PUT is conditional');if(writeMode==='unknown')return r.abort();if(['403','412'].includes(writeMode))return r.fulfill({status:Number(writeMode),body:'synthetic rejected'});if(q.headers()['if-match']!=='"v'+version+'"')return r.fulfill({status:412,body:'conflict'});server=q.postDataJSON();version++;}value=server;
 }else if(u.pathname==='/tournaments.json')value=server?{t:server}:{};
 return r.fulfill({json:value,headers:{ETag:'"v'+version+'"','Access-Control-Expose-Headers':'ETag'}});
 });
 const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());await p.goto('https://mutation.invalid');await p.waitForFunction(()=>window.mutationProbe);await p.locator('#cloudOfflineBtn').click();await p.waitForTimeout(100);const setup=await p.evaluate(()=>mutationProbe.setup());server=setup.t;
 await p.evaluate(id=>mutationProbe.score(id),setup.last);await p.locator('#historicalTournamentScore1').fill('2');await p.locator('#historicalTournamentScore2').fill('0');await p.evaluate(()=>mutationProbe.save());
 const state=await p.evaluate(()=>mutationProbe.state()),slot=state.groups.flatMap(g=>g.matches).find(m=>m.id===setup.last);
 if(mode==='success'){
  assert.equal(slot.status,'done');assert.equal(server.groups.flatMap(g=>g.matches).find(m=>m.id===setup.last).status,'done');
  await p.evaluate(()=>{document.querySelectorAll('.modal.show').forEach(e=>e.classList.remove('show'));mutationProbe.seed();});await p.evaluate(()=>mutationProbe.apply());assert.ok(server.ko);assert.deepEqual(server.unknown,{keep:42});
  const before=await p.evaluate(()=>mutationProbe.state());writeMode='403';await p.evaluate(()=>mutationProbe.reseed());const after=await p.evaluate(()=>mutationProbe.state());assert.deepEqual(after,before,'denied reseed preserves entire confirmed model and archive');
 }else{assert.deepEqual(state,setup.t,'denied/uncertain result preserves full confirmed model');assert.equal(await p.locator('#historicalTournamentScore1').inputValue(),'2');assert.equal(await p.locator('#historicalTournamentScoreModal').isVisible(),true);}
 const count=calls.filter(c=>c.method==='PUT'&&c.path.startsWith('/tournaments/')).length,beforeRender=await p.evaluate(()=>mutationProbe.state());await p.evaluate(()=>mutationProbe.render());await p.waitForTimeout(100);assert.equal(calls.filter(c=>c.method==='PUT'&&c.path.startsWith('/tournaments/')).length,count,'render issues no writes');assert.deepEqual(await p.evaluate(()=>mutationProbe.state()),beforeRender,'render does not mutate confirmed model');
 if(mode==='unknown'){await p.evaluate(()=>mutationProbe.save());assert.equal(calls.filter(c=>c.method==='PUT'&&c.path.startsWith('/tournaments/')).length,count,'unknown never retries');}
 if(mode!=='success'){
  await p.evaluate(()=>document.querySelectorAll('.modal.show').forEach(e=>e.classList.remove('show')));
  const pending=p.waitForEvent('download');await p.getByRole('button',{name:'EXPORT NÁVRHU',exact:true}).click();const download=await pending,exported=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert.equal(exported.kind,'tournament-proposal');assert.equal(exported.state,mode==='unknown'?'UNKNOWN':'REJECTED');assert.deepEqual(exported.tournament.unknown,{keep:42});assert.equal(exported.tournament.groups.flatMap(g=>g.matches).find(m=>m.id===setup.last).score1,2);
  assert.equal(calls.filter(c=>c.method==='PUT'&&c.path.startsWith('/tournaments/')).length,count,'export never writes or unlocks');
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({width,mode,result:'PASS',tournamentPUTs:count,scope:'all Firebase/Auth simulated, no external connection'}));await context.close();
}}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
