'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),{create}=require('../assets/js/app-data-read-repository.js'),{topFunction}=require('./helpers/source-functions.cjs');
const html=fs.readFileSync('index.html','utf8'),baseline=require('./fixtures/app-data-read-main-8b85ca2.json'),copy=x=>JSON.parse(JSON.stringify(x));
assert.equal(crypto.createHash('sha256').update(JSON.stringify(baseline.functions)).digest('hex'),baseline.sha256);
test('raw transport preserves URL timing/options, ETag and all valid JSON values; no mutations',async()=>{
 for(const timestamp of [true,false])for(const withEtag of [true,false])for(const value of [null,{},[],0,false,'text',{future:{zero:0,empty:[],unknown:true}}]){
  const calls=[],events=[],signal=new AbortController().signal;let credential='current';const repo=create({url:()=>{events.push('url');return '/appData?auth='+credential;},now:()=>{events.push('now');return 123;},fetch:async(url,options)=>{calls.push({url,options});events.push('fetch');return {ok:true,json:async()=>value,headers:{get:key=>{assert.equal(key,'ETag');return '"etag"';}}};}});
  const result=await repo.read({timestamp,withEtag,signal,beforeFetch:()=>{events.push('before');credential='next';}});
  assert.deepEqual(result,{value,etag:withEtag?'"etag"':undefined});assert.equal(calls.length,1);assert.deepEqual(calls[0],{url:'/appData?auth=current'+(timestamp?'&t=123':''),options:{cache:'no-store',...(withEtag?{headers:{'X-Firebase-ETag':'true'}}:{}),signal}});assert.deepEqual(events,['url',...(timestamp?['now']:[]),'before','fetch']);
 }
 const repo=create({url:()=>{throw Error('Must retain captured URL');},fetch:async(url,options)=>{assert.equal(url,'captured');assert.deepEqual(options,{cache:'no-store',headers:{'X-Firebase-ETag':'true'}});return {ok:true,json:async()=>null,headers:{get:()=>null}};}});assert.deepEqual(await repo.read({url:'captured',withEtag:true}),{value:null,etag:null});
});
test('HTTP vs network/decode errors retain exact codes; invalid ticket skips HTTP/JSON processing',async()=>{
 for(const status of [401,403,412,500]){let n=0;const repo=create({url:()=>'',fetch:async()=>{n++;return {ok:false,status,json:()=>{throw Error('No decode');}};}});await assert.rejects(repo.read(),{message:'CLOUD_READ_'+status});await assert.rejects(repo.read({httpError:s=>Error('custom '+s)}),{message:'custom '+status});assert.equal(n,2);}
 for(const phase of ['network','decode']){const error=Error(phase),repo=create({url:()=>'',fetch:async()=>{if(phase==='network')throw error;return {ok:true,json:async()=>{throw error;}};}});await assert.rejects(repo.read(),e=>e===error);}
 const repo=create({url:()=>'',fetch:async()=>({ok:false,json:()=>{throw Error('Stale decode');}})});assert.equal(await repo.read({current:()=>false}),undefined);
});
function app(old=false,mode=false,options={}){
 const events=[],requests=[],config={rosterA:['old'],future:{keep:true}},remote=options.remote===undefined?{updatedAt:1000,data:{players:{legacy:1},matches:[1],deletedMatchIds:[1],tournaments:[1],leagues:[1],other:{keep:7},federalCup2026:config}}:copy(options.remote);
 const c={SERIES_AUTHORITY_ENABLED:mode,cloudSyncInProgress:false,cloudApplyingRemote:false,cloudLastError:'',data:{players:{p:{id:'p'}},matches:[],federalCup2026:copy(config)},DB_KEY:'db',CLOUD_LOCAL_TS_KEY:'ts',
  ensureCloudToken:async()=>true,canWriteGlobalAppData:()=>options.admin!==false,currentUserIsSystemAdmin:()=>options.admin!==false,cloudUrl:()=>'/appData?auth=current',Date:{now:()=>5000},
  fetch:async(url,request={})=>{requests.push(copy({url,request}));if(request.method==='PUT')return {ok:!options.putStatus,status:options.putStatus};return {ok:!options.status,status:options.status,headers:{get:()=>options.missingEtag?null:'"original"'},json:async()=>{if(options.decode)throw Error('decode');return copy(remote);}};},
  localStorage:{setItem:(k,v)=>{events.push(['cache',k,v]);if(options.storage)throw Error(options.storage);}},saveSafetyBackup:s=>events.push(['backup',s]),mergeDataObjects:(a,b,prefer)=>{events.push(['merge',copy(b),prefer]);return {...a,...b};},normalizeFederalConfig:x=>x||{},defaultFederalCup2026:()=>({}),federalConfigFingerprint:JSON.stringify,
  setCloudStatus:(...x)=>events.push(['status',...x]),localCloudTimestamp:()=>options.localTs||0,writeLocalWithoutCloudSync:(d,ts)=>{c.data=d;events.push(['local',copy(d),ts]);},refreshViewsAfterCloudLoad:()=>events.push(['render']),startCloudAutoSync:()=>events.push(['start']),loadSecureSeries:async()=>events.push(['series']),loadSecureFederalConfig:async()=>events.push(['fc']),console:{warn(){}},window:{},
  secureSeriesIdentity:()=>({uid:'A',generation:1}),cloudAuthenticated:true,document:{querySelectorAll:()=>[]},federalRosterDraftBase:null,render:()=>events.push(['FC render']),toast:s=>events.push(['toast',s]),loadSecureMatches:async()=>events.push(['matches']),$:()=>({addEventListener:(name,fn)=>{c.click=fn;}})};
 vm.createContext(c);require('./helpers/app-data-reader.cjs').install(c,html);
 const funcs=['uploadCloudData','initialCloudMerge','saveFederalConfig'].map(n=>old?baseline.functions[n]:topFunction(html,n));const a=html.indexOf("  $('fc26Refresh')?.addEventListener('click'"),b=html.indexOf('\n  });',a)+6;
 vm.runInContext(funcs.join('\n')+'\n'+(old?baseline.functions.fc26Refresh:html.slice(a,b)),c);
 return {c,events,requests,config};
}
test('actual upload/initial/legacy FC/refresh adapters retain baseline applied data, projections, writes, errors and cache effects',async()=>{
 for(const mode of [true,false])for(const operation of ['uploadCloudData','initialCloudMerge','saveFederalConfig','click'])for(const opts of [{},{admin:false},{missingEtag:true},{status:401},{status:403},{status:412},{status:500},{decode:true},{putStatus:412},{storage:'QuotaExceededError'},{storage:'SecurityError'},{remote:null},{remote:[]},{localTs:9000},{remote:{data:{federalCup2026:{rosterA:['different']},future:{keep:true}}}}]){
  const results=[];
  for(const old of [true,false]){const h=app(old,mode,opts);let value,error;try{value=operation==='saveFederalConfig'?await h.c[operation]({rosterA:['new']},h.config):await h.c[operation]();}catch(e){error=e.message;}results.push(copy({value,error,data:h.c.data,events:h.events,requests:h.requests,sync:h.c.cloudSyncInProgress,lastError:h.c.cloudLastError}));}
  assert.deepEqual(results[1],results[0],operation+' '+mode+' '+JSON.stringify(opts));
 }
 const upload=app(false,false,{missingEtag:true});await upload.c.uploadCloudData();assert.equal(upload.c.cloudLastError,'CLOUD_ETAG_MISSING');assert.equal(upload.requests.filter(r=>r.request.method==='PUT').length,0);
 const member=app(false,false,{admin:false,remote:null});await member.c.initialCloudMerge();assert.equal(member.requests.length,1);assert.ok(member.requests.every(r=>!r.request.method));
});
test('one production repository centralizes all five raw paths; lifecycle, merges and writers remain outside',()=>{
 assert.equal((html.match(/AppDataReadRepository.create\(/g)||[]).length,1);assert.ok(html.indexOf('assets/js/app-data-read-repository.js')<html.indexOf('const secureAppDataReader='));assert.doesNotMatch(html,/fetch\(cloudUrl\('appData'\).*cache:'no-store'/);assert.match(topFunction(html,'saveFederalConfig'),/secureAppDataReader.read/);for(const n of ['uploadCloudData','initialCloudMerge'])assert.match(topFunction(html,n),/return appDataSync\./);
 const src=fs.readFileSync('assets/js/app-data-read-repository.js','utf8');assert.doesNotMatch(src,/localStorage|document\.|setInterval|setTimeout|\.authorize\(|method:|\.data\b/);const cloud=fs.readFileSync('assets/js/cloud-refresh.js','utf8');assert.match(cloud,/options.read\(/);assert.doesNotMatch(cloud,/options.fetch|options.url|\.json\(/);assert.match(html,/const CLOUD_POLL_MS=30000;/);
});
