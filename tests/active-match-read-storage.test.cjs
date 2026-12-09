'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),{topFunction}=require('./helpers/source-functions.cjs'),{fixture,harness}=require('./helpers/production-recovery.cjs');
const source=fs.readFileSync('index.html','utf8'),baseline=require('./fixtures/active-match-read-main-10ce2ed.json'),clone=x=>JSON.parse(JSON.stringify(x));
assert.equal(crypto.createHash('sha256').update(baseline.source).digest('hex'),baseline.sha256);
const a=fixture({id:'a'}),b=fixture({id:'b',localUpdatedAt:'2026-10-20T11:00:00Z'}),map={a,b};
function read(old=false,{raw=JSON.stringify(map),legacy=null,setError=null,legacyError=false,mainError=false}={}){
 const disk=new Map([['map',raw],['legacy',legacy]]),writes=[],gets=[],c={LOCAL_ACTIVE_MATCHES_KEY:'map',LOCAL_ACTIVE_MATCH_KEY:'legacy',localStorage:{getItem:key=>{gets.push(key);if(key==='map'&&mainError||key==='legacy'&&legacyError)throw Error('SecurityError');return disk.get(key)||null;},setItem:(key,value)=>{writes.push({key,value});if(setError)throw Object.assign(Error(setError),{name:setError});disk.set(key,value);},removeItem(){throw Error('No automatic deletion');}},fetch(){throw Error('No network allowed');}};
 vm.createContext(c);require('./helpers/local-persistence.cjs').install(c,source);require('./helpers/match-write.cjs').install(c,source);vm.runInContext(old?baseline.source:topFunction(source,'loadDeviceActiveMatches'),c);return {result:clone(c.loadDeviceActiveMatches()),disk,writes,gets};
}
test('isolated D5 on merged main returns empty despite readable disk; candidate preserves complete v2 for quota/denied',()=>{
 for(const name of ['QuotaExceededError','SecurityError']){const before=read(true,{setError:name}),after=read(false,{setError:name});assert.deepEqual(before.result,{});assert.deepEqual(after.result,map);assert.deepEqual([...after.disk],[...before.disk]);assert.deepEqual(after.writes,before.writes);assert.deepEqual(after.gets,before.gets);}
});
test('writable storage retains exact return, migration attempt and persisted JSON; existing v2 wins same ID',()=>{
 for(const raw of [JSON.stringify(map),'{}',null,'null','[]','false','0','"text"'])for(const legacy of [null,JSON.stringify(a),JSON.stringify({...a,scores:[0,0]}),JSON.stringify({...a,id:'legacy'}),JSON.stringify({...a,endedAt:'2026-10-21'}),JSON.stringify({name:'no id'}),'{']){
  const before=read(true,{raw,legacy}),after=read(false,{raw,legacy});assert.deepEqual(after.result,before.result);assert.deepEqual(after.writes,before.writes);assert.deepEqual([...after.disk],[...before.disk]);
 }
 assert.deepEqual(read(false,{legacy:JSON.stringify({...a,scores:[0,0]})}).result.a,a);
 assert.deepEqual(read(false,{raw:'{}',legacy:JSON.stringify(a)}).result,{a});
});
test('migration remains available in memory on failed persist; optional legacy failure cannot erase v2',()=>{
 for(const name of ['QuotaExceededError','SecurityError']){const h=read(false,{raw:'{}',legacy:JSON.stringify(a),setError:name});assert.deepEqual(h.result,{a});assert.equal(h.disk.get('map'),'{}');assert.equal(h.writes.length,1);}
 for(const opt of [{legacy:'{'},{legacyError:true}]){assert.deepEqual(read(false,opt).result,map);assert.equal(read(false,opt).writes.length,1);}
 assert.deepEqual(read(true,{legacyError:true}).result,{});
});
test('invalid main JSON/read retains existing fallback and does not newly consult legacy or mutate disk',()=>{
 for(const opt of [{raw:'{'},{mainError:true}]){const before=read(true,{...opt,legacy:JSON.stringify(a)}),after=read(false,{...opt,legacy:JSON.stringify(a)});assert.deepEqual(after.result,{});assert.deepEqual(after.gets,['map']);assert.equal(after.writes.length,0);assert.deepEqual([...after.disk],[...before.disk]);}
});
test('actual production getters and live collection retain quota-blocked v2, latest selection and all evidence',()=>{
 for(const name of ['QuotaExceededError','SecurityError']){const h=harness({saved:a,authenticated:true,current:null});h.store.delete('pointer');h.store.set('active',JSON.stringify(map));const before=[...h.store];h.c.localStorage.setItem=()=>{throw Error(name);};h.c.cloudLiveMatches=[];h.c.hiddenLiveIdSet=()=>new Set();vm.runInContext(topFunction(source,'activeLiveMatches'),h.c);assert.deepEqual(clone(h.c.getDeviceActiveMatch('a')),a);assert.deepEqual(clone(h.c.loadDeviceActiveMatch()),b);assert.deepEqual(clone(h.c.activeLiveMatches()),[a,b]);assert.deepEqual([...h.store],before);assert.equal(h.calls.saves.length,0);}
});
test('explicit owner resume under quota keeps score/racks/events/stats/detailedPlay/undo and paused clock; wrong owner denied',async()=>{
 const h=harness({saved:a,authenticated:true,current:null});h.store.delete('pointer');const before=[...h.store];h.c.localStorage.setItem=()=>{throw Error('QuotaExceededError');};h.c.cloudUid='B';await h.c.window.resumeLocalMatch('a');assert.equal(h.c.match,null);h.c.cloudUid='owner';await h.c.window.resumeLocalMatch('a');for(const field of ['scores','rackNumber','events','stats','detailedPlay','undo'])assert.deepEqual(clone(h.c.match[field]),a[field]);assert.equal(h.c.timerRunning,false);assert.deepEqual([...h.store],before);
});
