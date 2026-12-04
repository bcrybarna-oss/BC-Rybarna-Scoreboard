'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),{topFunction}=require('./helpers/source-functions.cjs');
const source=fs.readFileSync('index.html','utf8'),baseline=require('./fixtures/app-data-sync-main-54a83c3.json'),copy=x=>JSON.parse(JSON.stringify(x));
assert.equal(crypto.createHash('sha256').update(JSON.stringify(baseline.functions)).digest('hex'),baseline.sha256);
function harness(old=false,mode=false,opt={}){
 const events=[],requests=[],disk=new Map();let busy=!!opt.busy,applying=false;
 const remote=opt.remote===undefined?{updatedAt:1000,data:{players:{x:1},matches:[1],deletedMatchIds:[1],tournaments:[1],leagues:[{id:'league'}],other:7,federalCup2026:{rosterA:['server'],future:42}}}:opt.remote;
 const c={SERIES_AUTHORITY_ENABLED:mode,cloudLastError:'',data:{players:{p:{id:'p'}},matches:[{id:'done',scores:[5,3]}],tournaments:[{id:'t'}],leagues:[],federalCup2026:{rosterA:['local']},currentMatch:{id:'running',scores:[2,1]},unknown:{keep:true}},DB_KEY:'db',CLOUD_LOCAL_TS_KEY:'ts',Date:{now:()=>5000},window:{},
  ensureCloudToken:async()=>{events.push('auth');if(opt.authGate)await opt.authGate;return opt.auth!==false;},canWriteGlobalAppData:()=>{events.push('permission');return opt.admin!==false;},cloudUrl:()=>'/appData?auth=synthetic',
  fetch:async(url,request={})=>{requests.push(copy({url,request}));events.push(request.method||'GET');if(request.method==='PUT'){if(opt.lostAck)throw Error('network ACK unavailable');return {ok:!opt.putStatus,status:opt.putStatus};}if(opt.offline)throw Error('offline');return {ok:!opt.status,status:opt.status,headers:{get:()=>opt.missingEtag?null:'"etag"'},json:async()=>{if(opt.decode)throw Error('decode');return copy(remote);}};},
  normalizeFederalConfig:value=>{events.push(['FC',value]);return value||{};},defaultFederalCup2026:()=>({default:true}),
  saveSafetyBackup:reason=>{events.push(['backup',reason]);if(opt.throwAt==='backup')throw Error('backup');},
  mergeDataObjects:(local,value,prefer)=>{events.push(['merge',copy(value),prefer]);if(opt.throwAt==='merge')throw Error('merge');return {...local,...value};},
  localStorage:{setItem:(k,v)=>{events.push(['cache',k,v]);if(opt.storage)throw Error(opt.storage);disk.set(k,v);}},
  localCloudTimestamp:()=>opt.localTs||0,writeLocalWithoutCloudSync:(value,revision)=>{events.push(['local',copy(value),revision]);c.data=value;if(opt.throwAt==='writeLocal')throw Error('writeLocal');},
  refreshViewsAfterCloudLoad:()=>{events.push('render');if(opt.throwAt==='render')throw Error('render');},setCloudStatus:(...args)=>events.push(['status',...args]),console:{warn:e=>events.push(['warn',String(e)])},
  loadSecureSeries:async()=>events.push('series'),loadSecureFederalConfig:async()=>events.push('federal'),startCloudAutoSync:()=>events.push('start')};
 Object.defineProperty(c,'cloudSyncInProgress',{get:()=>busy,set:value=>{busy=value;events.push(['busy',value]);}});Object.defineProperty(c,'cloudApplyingRemote',{get:()=>applying,set:value=>{applying=value;events.push(['applying',value]);}});
 vm.createContext(c);require('./helpers/app-data-reader.cjs').install(c,source);
 const apply=old?baseline.functions.applyPoll:'    apply:(cloud,cloudTs)=>appDataSync.applyPoll(cloud,cloudTs),';
 vm.runInContext(['uploadCloudData','initialCloudMerge'].map(n=>old?baseline.functions[n]:topFunction(source,n)).join('\n')+'\nconst pollAdapter={'+apply+'};function apply(cloud,ts){return pollAdapter.apply(cloud,ts);}',c);
 return {c,events,requests,disk,result:()=>copy({events,requests,data:c.data,busy,applying,error:c.cloudLastError,disk:[...disk]})};
}
test('merged main baseline/candidate parity for both modes: initial +1500 boundary, empty/unusual JSON, upload errors and busy/Auth ordering',async()=>{
 const cases=[{}, {busy:true},{auth:false},{admin:false},{missingEtag:true},{status:401},{status:403},{status:412},{status:500},{offline:true},{decode:true},{putStatus:412},{putStatus:403},{putStatus:500},{lostAck:true},{storage:'QuotaExceededError'},{storage:'SecurityError'},{remote:null},{remote:[]},{remote:0},{remote:'text'},{remote:{data:null}},{remote:{data:[]}},{remote:{data:'text'}},{localTs:2500},{localTs:2501},{throwAt:'backup'},{throwAt:'merge'},{throwAt:'render'},{throwAt:'writeLocal'}];
 for(const mode of [true,false])for(const method of ['uploadCloudData','initialCloudMerge'])for(const opt of cases){const results=[];for(const old of [true,false]){const h=harness(old,mode,opt);let value,error;try{value=await h.c[method]();}catch(e){error=e.message;}results.push(copy({value,error,...h.result()}));}assert.deepEqual(results[1],results[0],method+' '+mode+' '+JSON.stringify(opt));}
});
test('poll apply is synchronous and preserves exact projection, effect order and exception/finally boundaries',()=>{
 for(const mode of [true,false])for(const value of [{players:{},matches:[],deletedMatchIds:[],tournaments:[],leagues:[1],future:{keep:true}},[],0,'text',null])for(const throwAt of [undefined,'backup','merge','writeLocal','render']){
  const results=[];for(const old of [true,false]){const h=harness(old,mode,{throwAt});let result,error;try{result=h.c.apply({data:value},9000);}catch(e){error=e.message;}assert.equal(result,undefined);results.push(copy({error,...h.result()}));}assert.deepEqual(results[1],results[0]);
 }
 const h=harness();h.c.apply({data:{leagues:[1],other:7}},9000);assert.deepEqual(h.events.map(x=>Array.isArray(x)?x[0]:x),['backup','applying','merge','local','render','applying']);assert.deepEqual(h.events[2],['merge',{other:7},true]);
});
test('explicit empty-cloud, permission, missing ETag, lost ACK and projection invariants do not rely only on parity',async()=>{
 for(const admin of [true,false]){const h=harness(false,false,{remote:null,admin});assert.equal(await h.c.initialCloudMerge(),true);assert.ok(!h.events.includes('start'));assert.equal(h.requests.filter(r=>r.request.method==='PUT').length,admin?1:0);}
 const active=harness(false,true);assert.equal(await active.c.initialCloudMerge(),true);assert.deepEqual(active.events,['series','federal','start']);assert.equal(active.requests.length,0);
 for(const opt of [{missingEtag:true},{lostAck:true},{putStatus:412}]){const h=harness(false,false,opt);await h.c.uploadCloudData();assert.equal(h.requests.filter(r=>r.request.method==='PUT').length,opt.missingEtag?0:1);assert.equal(h.c.cloudSyncInProgress,false);assert.equal(h.disk.has('ts'),false);}
 for(const [localTs,puts] of [[2500,0],[2501,1]]){const h=harness(false,false,{localTs});await h.c.initialCloudMerge();assert.equal(h.requests.filter(r=>r.request.method==='PUT').length,puts);}
 const initial=harness();await initial.c.initialCloudMerge();assert.ok(initial.events.find(e=>e[0]==='merge')[1].leagues);
 const upload=harness();await upload.c.uploadCloudData();const payload=JSON.parse(upload.requests.find(r=>r.request.method==='PUT').request.body);for(const field of ['players','matches','deletedMatchIds','tournaments','leagues'])assert.equal(field in payload.data,false);assert.equal(payload.data.currentMatch,null);assert.equal(payload.updatedAt,5000);assert.equal(payload.data.federalCup2026.future,42);assert.deepEqual(copy(upload.c.data.currentMatch),{id:'running',scores:[2,1]});assert.deepEqual(copy(upload.c.data.matches),[{id:'done',scores:[5,3]}]);
});
test('legacy delayed upload retains its existing weaker identity contract; this extraction adds no claim of writer session isolation',async()=>{
 for(const old of [true,false]){let resolve;const gate=new Promise(r=>resolve=r),h=harness(old,false,{authGate:gate});h.c.account='A';h.c.cloudUrl=()=>'/appData?actor='+h.c.account;const pending=h.c.uploadCloudData();h.c.account='B';resolve();await pending;const writes=h.requests.filter(r=>r.request.method==='PUT');assert.equal(writes.length,1);assert.equal(writes[0].url,'/appData?actor=B');}
});
test('one production instance and thin adapters; no controller globals, credentials, timers, storage or transport',()=>{
 const src=fs.readFileSync('assets/js/app-data-sync-controller.js','utf8');assert.equal((source.match(/AppDataSyncController.create\(/g)||[]).length,1);assert.ok(source.indexOf('assets/js/app-data-sync-controller.js')<source.indexOf('const appDataSync='));assert.equal(topFunction(source,'uploadCloudData'),'  async function uploadCloudData(){\n    return appDataSync.upload();\n  }');assert.equal(topFunction(source,'initialCloudMerge'),'  async function initialCloudMerge(){\n    return appDataSync.initialMerge();\n  }');assert.match(source,/apply:\(cloud,cloudTs\)=>appDataSync.applyPoll\(cloud,cloudTs\)/);assert.doesNotMatch(src,/window\.|document\.|localStorage|cloudIdToken|cloudSyncInProgress|cloudApplyingRemote|setTimeout|setInterval|fetch\(/);assert.match(src,/Object.freeze\(\{upload,initialMerge,applyPoll\}\)/);
});
