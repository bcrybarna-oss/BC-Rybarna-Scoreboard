'use strict';
// Whole production app; in-memory REST only, no production requests. Same hook accepts baseline HTML.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),baseline=process.env.TRANSFER_BASELINE==='1';
const source=fs.readFileSync(process.env.TRANSFER_SOURCE||path.join(root,'index.html'),'utf8');
const hook=`
window.transfer={
 setup(){clearRuntimeCloudIdentity();cloudUid='A';cloudAuthenticated=true;cloudEmailVerified=true;currentUserRole='system_admin';cloudIdToken='isolated';cloudTokenExpiresAt=Date.now()+3600000;cloudRefreshToken='';
 data=defaultData();data.players=Object.fromEntries(['a','b','c'].map(id=>[id,{id,name:id,active:true}]));
 const t=generateGroupTournament('Synthetic',['a','b','c'],'9-ball',5,'alternate',1,{},1,'manual');t.id='t';t.createdByUid='A';t.managerUids={};data.tournaments=[t];selectedTournamentId='t';
 document.querySelectorAll('.modal.show').forEach(e=>e.classList.remove('show'));showScreen('tournament-detail');cloudAutoSync.stop();return JSON.parse(JSON.stringify(t));},
 async finish(mode='auto'){const t=data.tournaments.find(x=>x.id==='t'),tm=allTournamentMatches(t)[0];match={id:'saved',createdByUid:'A',discipline:'9-ball',playerIds:[tm.player1Id,tm.player2Id],playerNames:['a','b'],scores:[5,3],winner:0,status:'complete',endedAt:'2026-12-01T10:00:00Z',streamEnabled:false,stats:[{},{}],events:[],tournamentLink:{tournamentId:'t',tournamentMatchId:tm.id}};if(mode==='winner')await $('winnerClose').onclick();else if(mode==='stats'){statsCardIsCurrent=true;await $('matchStatsClose').onclick();}else await autoFinalizeTournamentMatch();cloudAutoSync.stop();return match===null;},
 async reject(){const t=data.tournaments.find(x=>x.id==='t'),tm=allTournamentMatches(t)[1];match={id:'rejected',createdByUid:'A',discipline:'9-ball',playerIds:[tm.player1Id,tm.player2Id],scores:[5,2],winner:0,status:'complete',endedAt:'2026-12-01',stats:[{},{}],events:[],tournamentLink:{tournamentId:'t',tournamentMatchId:tm.id}};const ok=await persistFinishedMatch();match=null;return ok;},
 dialog(){document.getElementById('tournamentResultOk').onclick();},
 visible(){document.dispatchEvent(new Event('visibilitychange'));},open(){return openTournamentDetail('t');},
 home(){showScreen('home');cloudAutoSync.stop();},stats(){showScreen('stats');},
 state(){return {scores:allTournamentMatches(data.tournaments.find(x=>x.id==='t')).map(m=>[m.score1,m.score2]),ids:data.matches.map(m=>m.id)};},
 restore(){return refreshTournamentFromCloud('t',true);},offline(){clearRuntimeCloudIdentity();return openTournamentDetail('t');}
};
`;
const html=source.replace(/(<script>\s*\(\(\) => \{)([\s\S]*?)(\}\)\(\);\s*<\/script>)/,(_,a,b,c)=>a+b+hook+c);
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{for(const width of [1440,390]){
 const c=await browser.newContext({viewport:{width,height:950},serviceWorkers:'block'});let server=null,version=1,deny=false;const archive={},calls=[],errors=[];
 await c.route('**/*',async route=>{const q=route.request(),u=new URL(q.url()),method=q.method();if(u.hostname==='transfer.invalid'){if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:html});const f=path.resolve(root,'.'+u.pathname);if(f.startsWith(root+path.sep)&&fs.existsSync(f))return route.fulfill({body:fs.readFileSync(f),contentType:f.endsWith('.js')?'application/javascript':f.endsWith('.svg')?'image/svg+xml':'image/png'});}
  if(/firebaseio|firebasedatabase/.test(u.hostname)){const key=u.pathname;calls.push({path:key,method});let data=null;
   if(key==='/tournaments/t.json'){if(method==='PUT'){if(deny)return route.fulfill({status:403,body:'Permission denied'});if(q.headers()['if-match']&&q.headers()['if-match']!=='"v'+version+'"')return route.fulfill({status:412,body:'conflict'});server=q.postDataJSON();version++;}data=server;}
   else if(key==='/tournaments.json')data=server?{t:server}:{};
   else if(key.startsWith('/matches/')&&method==='PUT'){if(deny)return route.fulfill({status:403,body:'Permission denied'});archive[key.split('/')[2].replace('.json','')]=q.postDataJSON();data=q.postDataJSON();}
   else if(key==='/matches.json')data=archive;
   else if(key==='/players.json')data={};
   return route.fulfill({json:data,headers:{ETag:'"v'+version+'"','Access-Control-Expose-Headers':'ETag'}});
  }return route.abort();});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());await p.goto('https://transfer.invalid');await p.waitForFunction(()=>window.transfer);await p.locator('#cloudOfflineBtn').click();await p.waitForTimeout(1900);server=await p.evaluate(()=>transfer.setup());await p.waitForTimeout(300);calls.length=0;
 assert.equal(await p.evaluate(()=>transfer.finish()),true);await p.evaluate(()=>transfer.dialog());await p.waitForTimeout(300);await p.evaluate(()=>transfer.visible());await p.waitForTimeout(300);await p.evaluate(()=>transfer.home());await p.waitForTimeout(300);await p.evaluate(()=>transfer.open());await p.evaluate(()=>transfer.open());await p.waitForTimeout(100);
 const full=calls.filter(x=>x.method==='GET'&&x.path==='/matches.json').length;
 if(!baseline){assert.equal(full,0);for(const mode of ['winner','stats']){server=await p.evaluate(()=>transfer.setup());calls.length=0;assert.equal(await p.evaluate(m=>transfer.finish(m),mode),true);await p.evaluate(()=>transfer.dialog());await p.waitForTimeout(100);assert.equal(calls.filter(x=>x.path==='/matches.json'&&x.method==='GET').length,0,mode+' dialog');}const other=server.groups[0].matches[1];Object.assign(other,{status:'done',score1:5,score2:1,winnerId:other.player1Id,loserId:other.player2Id});version++;await p.evaluate(()=>transfer.open());assert.equal((await p.evaluate(()=>transfer.state())).scores[1][1],1,'device B result, no stale archive rollback');deny=true;assert.equal(await p.evaluate(()=>transfer.reject()),false);deny=false;assert.equal(server.groups[0].matches[1].score2,1);const beforeStats=calls.filter(x=>x.path==='/matches.json'&&x.method==='GET').length;await p.evaluate(()=>transfer.stats());await p.waitForTimeout(100);assert.equal(calls.filter(x=>x.path==='/matches.json'&&x.method==='GET').length,beforeStats+1,'global stats explicitly reload archive after tournament Home');await p.evaluate(()=>transfer.restore());assert.ok(calls.some(x=>x.path==='/matches.json'&&x.method==='GET'),'explicit historical reconstruction still reads archive');await p.evaluate(()=>transfer.offline());assert.equal(await p.locator('#screen-tournament-detail').isVisible(),true);}
 assert.deepEqual(errors,[]);console.log(JSON.stringify({width,baseline,scenario:'finish + result dialog + foreground + home + open twice',fullArchiveGETs:full,archiveBytesAvoidedVsFourReads:baseline?0:4*44000000,errors:0,scope:'all Firebase requests mocked'}));await c.close();
}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
