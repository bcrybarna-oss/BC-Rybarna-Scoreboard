'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {topFunction}=require('./helpers/source-functions.cjs'),{create}=require('../assets/js/cloud-refresh.js');
const source=fs.readFileSync('index.html','utf8').replace(/\r\n/g,'\n');
const baseline=require('./fixtures/cloud-poll-series-cache-baseline.json');
function harness(html=source){
 const nodes=new Map(),messages=[],writes=[],disk=new Map();let failure=null,list=[{id:'s',name:'Series'}];
 function element(){return {children:[],style:{},setAttribute(){},append(...children){this.children.push(...children);},prepend(child){nodes.set(child.id,child);},remove(){nodes.delete(this.id);}};}
 const panel=element();nodes.set('tournamentSeriesPanel',panel);
 const c={SERIES_AUTHORITY_ENABLED:true,secureSeriesLoaded:false,selectedSeriesId:null,DB_KEY:'db',data:{tournamentSeries:[]},
  $:id=>nodes.get(id),document:{createElement:element},toast:text=>messages.push(text),seriesPersistenceMessage:text=>messages.push(text),
  syncSecureSeriesIdentity(){},secureSeriesIdentity:()=>({uid:'A'}),secureSeriesRepository:{readAll:async()=>list},
  window:{TournamentSeriesRepository:{canonical:x=>x}},renderSeriesList(){},renderTournamentSeriesSelect(){},renderResultsSeries(){},
  localStorage:{getItem:key=>disk.get(key)??null,setItem(key,value){writes.push({key,value});if(failure)throw failure;disk.set(key,value);},removeItem:key=>disk.delete(key)}};
 vm.createContext(c);require('./helpers/local-persistence.cjs').install(c,source);vm.runInContext((html.includes('function persistSecureSeriesCache')?'let seriesCacheUnavailable=false;\n'+topFunction(html,'persistSecureSeriesCache')+'\n':'')+topFunction(html,'loadSecureSeries'),c);
 return {c,nodes,messages,writes,set failure(x){failure=x},set list(x){list=x}};
}
test('unchanged series: baseline repeats 24 cache writes; candidate writes once and preserves full data',async()=>{
 for(const [html,expected] of [[baseline.loadSecureSeries,24],[source,1]]){const h=harness(html);h.c.data.unknown={keep:true};for(let i=0;i<24;i++)await h.c.loadSecureSeries();assert.equal(h.writes.length,expected);assert.deepEqual(JSON.parse(h.writes[0].value).unknown,{keep:true});assert.equal(h.c.secureSeriesLoaded,true);}
});
test('quota and denied storage: persistent separate warning, one toast per failure episode, explicit retry and recovery',async()=>{
 for(const name of ['QuotaExceededError','SecurityError']){const h=harness();h.failure=Object.assign(Error(name),{name});await h.c.loadSecureSeries();for(let i=0;i<5;i++)await h.c.loadSecureSeries();assert.equal(h.writes.length,1);assert.equal(h.messages.length,1);const status=h.nodes.get('seriesCacheStatus');assert.ok(status);h.c.seriesPersistenceMessage('Other operation succeeded');assert.equal(h.nodes.get('seriesCacheStatus'),status);status.children[1].onclick();assert.equal(h.writes.length,2);assert.equal(h.messages.length,2); // one warning + unrelated operation
  h.failure=null;status.children[1].onclick();assert.equal(h.nodes.has('seriesCacheStatus'),false);h.list=[{id:'s',name:'Changed'}];h.failure=Error(name);await h.c.loadSecureSeries();assert.equal(h.messages.length,3);assert.ok(h.nodes.has('seriesCacheStatus'));
 }
});
test('changed series writes again, unchanged failed data does not; confirmed publication uses the same nonthrowing cache path',async()=>{
 const h=harness();await h.c.loadSecureSeries();h.list=[{id:'s',name:'Updated'}];await h.c.loadSecureSeries();assert.equal(h.writes.length,2);h.failure=Error('quota');vm.runInContext(topFunction(source,'publishSecureSeries'),h.c);assert.doesNotThrow(()=>h.c.publishSecureSeries({id:'new',name:'Confirmed cloud result'}));assert.equal(h.c.data.tournamentSeries.length,2);assert.ok(h.nodes.has('seriesCacheStatus'));
});
test('production polling: 24 -> 2 steady reads/minute; initial/manual refresh and lifecycle remain immediate',async()=>{
 const ms=Number(source.match(/const CLOUD_POLL_MS=(\d+);/)[1]);assert.equal(ms,30000);
 async function count(interval){let callback,initial,reads=0;const c=create(require('./helpers/app-data-reader.cjs').pollOptions({clock:{setInterval(fn){callback=fn;return 1},setTimeout(fn){initial=fn;return 2},clearInterval(){},clearTimeout(){}},identity:()=> 'A',authorize:async()=>true,hidden:()=>false,blocked:()=>false,fetch:async()=>{reads++;return {ok:true,json:async()=>null}},url:()=>'/appData',intervalMs:interval,initialDelayMs:700,error(e){throw e}}));c.start();initial();await c.refresh();assert.equal(reads,1);for(let t=interval;t<=60000;t+=interval){callback();await c.refresh();}const steady=reads-1;await c.refresh();assert.equal(reads,steady+2);c.dispose();assert.equal(c.snapshot().intervals,0);return steady;}
 assert.equal(await count(2500),24);assert.equal(await count(ms),2);
});
test('Livescore, active-match backup and FC cadence retain baseline apart from approved raw storage delegation',()=>{
 for(const name of ['saveDeviceActiveMatch','recordActiveMatchRecoverySnapshot','autosaveCurrent','scheduleActiveMatchCloudBackup','saveActiveMatchCloudBackupNow']){const expected=require('./helpers/local-persistence.cjs').expectedTransport(baseline.functions[name]);if(name==='saveActiveMatchCloudBackupNow'){assert.equal(require('./fixtures/match-write-main-dc4dc90.json').functions[name],expected,'original backup protocol');assert.match(topFunction(source,name),/operation=matchWriteOperation\(\)/);}else if(name==='scheduleActiveMatchCloudBackup'){assert.match(topFunction(source,name),/operation.current\(\).*saveActiveMatchCloudBackupNow\(target,operation\)/);assert.match(topFunction(source,name),/},420\)/);}else assert.equal(topFunction(source,name).replace('    // Final snapshots belong to MatchCompletion; never shadow the last resumable copy.\n    if(m?.endedAt)return;\n','').replace('    if(matchCompletionBlocks(match))return;\n',''),expected,name);}
 assert.match(topFunction(source,'loadSecureMatches'),/return secureMatchesLoader.load\(\)/);
 for(const marker of ['const livescoreReader=window.LivescoreReader.create({','const viewerRefresh=window.FederalViewer.create({']){const block=s=>s.slice(s.indexOf(marker),s.indexOf('\n  });',s.indexOf(marker)));assert.equal(block(source).replace('    read:(now,signal)=>streamLivescoreRepository.readLive(now,signal),',require('./fixtures/stream-livescore-main-39bbfdf.json').read),baseline.blocks[marker]);}
 assert.match(source,/const SERIES_AUTHORITY_ENABLED=true;/);
});
