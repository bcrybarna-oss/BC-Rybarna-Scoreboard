'use strict';
// Whole production application, real repository, isolated HTTP/Storage only.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const api=require('../assets/js/tournament-series-repository.js'),root=path.resolve(__dirname,'..');
const hook=`
window.cacheUI={
 async setup(){clearRuntimeCloudIdentity();cloudUid='A';cloudAuthenticated=true;cloudEmailVerified=true;currentUserRole='player';cloudIdToken='isolated';cloudTokenExpiresAt=Date.now()+3600000;cloudRefreshToken='';syncSecureSeriesIdentity();data=defaultData();document.querySelectorAll('.modal.show').forEach(e=>e.classList.remove('show'));showScreen('tournament');await loadSecureSeries();cloudAutoSync.stop();},
 load:loadSecureSeries,message:seriesPersistenceMessage,
 async poll(){startCloudAutoSync();try{await pollCloudData();}finally{cloudAutoSync.stop();}},
 state(){return {loaded:secureSeriesLoaded,series:data.tournamentSeries.map(x=>x.id),poll:CLOUD_POLL_MS,marker:data.deletedTournamentIds.includes('read-transport-marker')};}
};
`;
const source=fs.readFileSync(path.join(root,'index.html'),'utf8'),html=source.replace(/(<script>\s*\(\(\) => \{)([\s\S]*?)(\}\)\(\);\s*<\/script>)/,(_,a,b,c)=>a+b+hook+c);
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{for(const width of [1440,390,320]){
 const c=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});let reads=0;const mutations=[],errors=[];
 await c.addInitScript(()=>{const native=Storage.prototype.setItem;window.cacheProbe={mode:'quota',writes:0,toasts:0};Storage.prototype.setItem=function(k,v){if(k==='bc_rybarna_scoreboard_v1'){cacheProbe.writes++;if(cacheProbe.mode)throw new DOMException('isolated',cacheProbe.mode==='quota'?'QuotaExceededError':'SecurityError');}return native.call(this,k,v);};window.addEventListener('DOMContentLoaded',()=>new MutationObserver(ms=>{for(const m of ms)if(m.target.id==='toast'&&m.type==='childList')cacheProbe.toasts++;}).observe(document.getElementById('toast'),{childList:true}));});
 await c.route('**/*',route=>{const q=route.request(),u=new URL(q.url());if(u.hostname==='cache.invalid'){if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:html});const file=path.resolve(root,'.'+u.pathname);if(file.startsWith(root+path.sep)&&fs.existsSync(file))return route.fulfill({body:fs.readFileSync(file),contentType:file.endsWith('.js')?'application/javascript':file.endsWith('.svg')?'image/svg+xml':'image/png'});}
  if(/firebaseio|firebasedatabase/.test(u.hostname)){if(q.method()!=='GET'){mutations.push(q.method());return route.abort();}if(u.pathname==='/tournamentSeries.json'){reads++;return route.fulfill({json:{s:api.encodeLegacy({id:'s',name:'Synthetic series',createdByUid:'A',managerUids:{},tournamentIds:[],scoringMode:'standard',pointsTop:[100,80]})},headers:{ETag:'"isolated"'}});}if(u.pathname==='/appData.json')return route.fulfill({json:{updatedAt:Date.now()+10000,data:{deletedTournamentIds:['read-transport-marker']}}});return route.fulfill({json:null});}return route.abort();});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto('https://cache.invalid');await p.waitForFunction(()=>window.cacheUI);await p.locator('#cloudOfflineBtn').click();await p.evaluate(()=>cacheUI.setup());await p.locator('#tournamentSeriesTabBtn').click();await p.locator('#seriesCacheStatus').waitFor({state:'visible'});
 const initial=await p.evaluate(()=>({...cacheProbe}));for(let i=0;i<5;i++)await p.evaluate(()=>cacheUI.load());assert.deepEqual(await p.evaluate(()=>({...cacheProbe})),initial,'unchanged refresh: no repeated local write or toast');
 await p.evaluate(()=>cacheUI.message('Unrelated operation'));assert.equal(await p.locator('#seriesCacheStatus').count(),1);
 await p.locator('#seriesCacheStatus button').click();assert.equal(await p.evaluate(()=>cacheProbe.writes),initial.writes+1);
 await p.evaluate(()=>cacheProbe.mode='denied');await p.locator('#seriesCacheStatus button').click();assert.equal(await p.locator('#seriesCacheStatus').count(),1);
 await p.evaluate(()=>cacheProbe.mode='');await p.locator('#seriesCacheStatus button').click();assert.equal(await p.locator('#seriesCacheStatus').count(),0);
 await p.evaluate(()=>cacheUI.poll());assert.equal((await p.evaluate(()=>cacheUI.state())).marker,true);await p.reload();await p.waitForFunction(()=>window.cacheUI);await p.locator('#cloudOfflineBtn').click();assert.equal((await p.evaluate(()=>cacheUI.state())).marker,true);
 assert.equal((await p.evaluate(()=>cacheUI.state())).poll,30000);assert.deepEqual(errors,[]);assert.deepEqual(mutations,[]);
 console.log('PASS '+width+'px production app/repository: repeated refresh, quota/denied, persistent warning, explicit retry, recovery and appData marker after actual reload; GET='+reads+', RTDB mutations=0');await c.close();
}}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
