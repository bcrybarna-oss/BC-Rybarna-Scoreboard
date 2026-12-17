'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),{create}=require('../assets/js/local-persistence-repository.js'),{topFunction}=require('./helpers/source-functions.cjs'),{install,expectedTransport}=require('./helpers/local-persistence.cjs');
const source=fs.readFileSync('index.html','utf8'),baseline=require('./fixtures/local-persistence-main-7c04632.json'),copy=x=>JSON.parse(JSON.stringify(x));
assert.equal(crypto.createHash('sha256').update(JSON.stringify(baseline.functions)).digest('hex'),baseline.sha256);
test('raw synchronous API is lazy, preserves exact key/value and returns success only after setItem',()=>{
 const keys={data:'db',revision:'ts',backup:'backup'},events=[];let current,value=null,access=0;const repo=create({storage:()=>{access++;return current;},keys});assert.equal(access,0);
 for(const [name,key]of Object.entries({Data:'db',Revision:'ts',Backup:'backup'}))for(const raw of [null,'','0','[]','{}',0,[],{},JSON.stringify({large:'x'.repeat(1e6)})]){
  value=raw;current={getItem:k=>{assert.equal(k,key);return value;},setItem:(k,v)=>{assert.equal(k,key);assert.equal(v,raw);events.push('stored');}};
  assert.equal(repo['read'+name+'Raw'](),raw);assert.equal(repo['write'+name+'Raw'](raw),true);assert.equal(events.at(-1),'stored');
 }
});
test('read/write/access errors propagate unchanged, never report false success or fall back',()=>{
 for(const name of ['QuotaExceededError','SecurityError','OtherError']){const error=Object.assign(Error(name),{name});for(const phase of ['get','set','access']){const repo=create({keys:{data:'db',revision:'ts',backup:'backup'},storage:()=>{if(phase==='access')throw error;return {getItem(){throw error;},setItem(){throw error;}};}});for(const n of ['Data','Revision','Backup'])assert.throws(()=>repo[(phase==='get'?'read':'write')+n+'Raw']('raw'),e=>e===error);}}
 const unavailable=create({storage:()=>undefined,keys:{data:'db'}});assert.throws(()=>unavailable.readDataRaw(),TypeError);assert.throws(()=>unavailable.writeDataRaw('raw'),TypeError);
});
function harness(old=false,opt={},saved){
 const events=[],disk=new Map(saved||[['db',opt.raw===undefined?'{}':opt.raw],['ts','1000'],['backup',opt.backup===undefined?JSON.stringify({createdAt:100,reason:'saved',data:{players:{p:{photo:'stored'}},matches:[{id:'restored',scores:[5,3]}]}}):opt.backup]]);let now=5000;
 const storage={getItem:k=>{events.push(['get',k]);if(opt.readFail===k)throw Error('SecurityError');return disk.get(k)??null;},setItem:(k,v)=>{events.push(['put',k,v]);if(opt.writeFail===k)throw Error(opt.error||'QuotaExceededError');disk.set(k,v);},removeItem:k=>{events.push(['remove',k]);disk.delete(k);}};
 const active={id:'active',discipline:'14.1',openingBreakAvailable14:true,scores:[3,2],rackNumber:6,events:[{kind:'pot'}],detailedPlay:{records:[{balls:[6]}]},stats:[{pots:12}],undo:[{scores:[2,2]}]};
 const c={DB_KEY:'db',CLOUD_LOCAL_TS_KEY:'ts',CLOUD_BACKUP_KEY:'backup',SERIES_AUTHORITY_ENABLED:!!opt.mode,cloudApplyingRemote:!!opt.applying,match:opt.noMatch?null:copy(active),data:{players:{p:{id:'p',photo:'large'}},matches:[{id:'done',scores:[5,3]}],currentMatch:copy(active)},window:{localStorage:opt.absent?null:storage},localStorage:storage,Date:class extends Date{static now(){return now++;}},
  defaultData:()=>({players:{},matches:[],currentMatch:null}),normalizeDataObject:value=>{events.push(['normalize',copy(value)]);return copy(value||c.defaultData());},saveDeviceActiveMatch:m=>events.push(['active',copy(m)]),loadDeviceActiveMatch:()=>copy(active),refreshViewsAfterCloudLoad:()=>events.push(['render']),scheduleCloudDataSync:()=>events.push(['schedule']),refreshPlayerList:()=>events.push(['players']),scheduleLiveMatchPush:()=>events.push(['live']),scheduleActiveMatchCloudBackup:()=>events.push(['cloud-backup']),confirm:text=>{events.push(['confirm',text]);return opt.confirm!==false;},toast:text=>events.push(['toast',text]),console:{warn:(text,e)=>events.push(['warn',text,e.message])}};
 if(opt.denied){Object.defineProperty(c,'localStorage',{get(){throw Error('SecurityError');}});Object.defineProperty(c.window,'localStorage',{get(){throw Error('SecurityError');}});}
 vm.createContext(c);install(c,source);vm.runInContext('let cloudRuntimeDataTs=0;\n'+Object.keys(baseline.functions).map(n=>old?baseline.functions[n]:topFunction(source,n).replace('    if(matchCompletionBlocks(match))return;\n','')).join('\n')+'\nfunction runtimeRevision(){return cloudRuntimeDataTs;}',c);
 return {c,events,disk,active,result:()=>copy({data:c.data,match:c.match,events,disk:[...disk],applying:c.cloudApplyingRemote,ram:c.runtimeRevision()})};
}
// This historical parity test isolates raw storage bodies; completion fail-closed behavior is covered in match-completion.test.cjs.
test('all raw storage bodies equal approved substitution; baseline/candidate results and ordered effects match',()=>{
 for(const [name,fn]of Object.entries(baseline.functions))assert.equal(topFunction(source,name).replace('    if(matchCompletionBlocks(match))return;\n','').replace(/      try\{\n        const cached=[\s\S]*?existing complete cache\.\n/,''),expectedTransport(fn),name);
 const options=[{}, {mode:true},{applying:true},{noMatch:true},{absent:true},{denied:true},{raw:'{'},{raw:null},{raw:'null'},{raw:'[]'},{readFail:'db'},{readFail:'ts'},{readFail:'backup'},{writeFail:'db'},{writeFail:'ts'},{writeFail:'backup'},{writeFail:'db',error:'SecurityError'},{confirm:false},{backup:null},{backup:'{'},{backup:'null'},{backup:'{}'}];
 for(const opt of options)for(const method of ['loadData','saveData','autosaveCurrent','markLocalDataChanged','localCloudTimestamp','writeLocalWithoutCloudSync','saveSafetyBackup','restoreSafetyBackup']){
  const results=[];for(const old of [true,false]){const h=harness(old,opt);let value,error;try{value=method==='writeLocalWithoutCloudSync'?h.c[method]({players:{},matches:[],future:{keep:true}},0):h.c[method]();}catch(e){error=e.message;}const result=h.result();result.events=result.events.filter(e=>!['completion','db_tournaments_v1'].includes(e[1]));results.push(copy({value,error,...result}));}assert.deepEqual(results[1],results[0],method+' '+JSON.stringify(opt));
 }
});
test('cloud apply retains RAM vs disk order/failure semantics; saveData still marks local changes after failed DB write',()=>{
 const h=harness(false,{writeFail:'db'});h.c.writeLocalWithoutCloudSync({players:{},matches:[]},2000);assert.equal(h.c.runtimeRevision(),2000);assert.equal(h.disk.get('ts'),'1000');assert.deepEqual(h.events.filter(e=>e[0]==='put').map(e=>e[1]),['db']);assert.equal(h.c.localCloudTimestamp(),2000);const reloaded=harness(false,{},[...h.disk]);assert.equal(reloaded.c.localCloudTimestamp(),1000);
 const revisionFail=harness(false,{writeFail:'ts'});revisionFail.c.writeLocalWithoutCloudSync({players:{},matches:[]},2000);assert.equal(revisionFail.c.runtimeRevision(),2000);assert.equal(revisionFail.disk.get('ts'),'1000');assert.deepEqual(revisionFail.events.filter(e=>e[0]==='put').map(e=>e[1]),['db','ts']);assert.ok(revisionFail.disk.get('db'));
 const save=harness(false,{writeFail:'db'});save.c.saveData();assert.equal(save.disk.get('ts'),'5000');assert.deepEqual(save.events.filter(e=>e[0]==='put').map(e=>e[1]),['db','ts']);
 const zero=harness();zero.c.writeLocalWithoutCloudSync({players:{},matches:[]},0);assert.equal(zero.c.runtimeRevision(),5000);assert.equal(zero.disk.get('ts'),'5001');assert.deepEqual(copy(zero.c.match),zero.active);
});
test('backup strips photos only in backup; restore preserves running match, original error/blocked contracts',()=>{
 const h=harness();h.c.saveSafetyBackup('reason');const backup=JSON.parse(h.disk.get('backup'));assert.deepEqual(Object.keys(backup),['createdAt','reason','data']);assert.equal(backup.reason,'reason');assert.equal(backup.data.players.p.photo,'');assert.equal(h.c.data.players.p.photo,'large');
 const restore=harness();restore.c.restoreSafetyBackup();assert.deepEqual(copy(restore.c.match),restore.active);assert.equal(restore.c.match.openingBreakAvailable14,true);assert.equal(restore.c.data.currentMatch,null);assert.deepEqual(restore.events.filter(e=>e[0]==='put').map(e=>e[1]),['backup','db','ts']);
 const blocked=harness(false,{mode:true});blocked.c.restoreSafetyBackup();assert.equal(blocked.events.length,1);assert.equal(blocked.events[0][0],'toast');
 const fail=harness(false,{writeFail:'backup'});fail.c.saveSafetyBackup();assert.equal(fail.events.at(-1)[0],'warn');
});
test('two app-owned raw transports before loadData; tournament overlay leaves original repository and recovery transport unchanged',()=>{
 assert.equal((source.match(/LocalPersistenceRepository.create\(/g)||[]).length,2);assert.ok(source.indexOf('assets/js/local-persistence-repository.js')<source.indexOf('const localPersistence='));assert.ok(source.indexOf('const localPersistence=')<source.indexOf('let data = loadData()'));
 assert.doesNotMatch(source,/(?:window\.)?localStorage\.(?:getItem|setItem|removeItem)\((?:DB_KEY|CLOUD_LOCAL_TS_KEY|CLOUD_BACKUP_KEY)\b/);const src=fs.readFileSync('assets/js/local-persistence-repository.js','utf8');assert.doesNotMatch(src,/JSON\.|setTimeout|setInterval|addEventListener|fetch\(|localStorage|\.catch|try\{/);
 assert.match(source,/const historicalDraftKey=DB_KEY\+'_historical_structure_setup'/);
});
