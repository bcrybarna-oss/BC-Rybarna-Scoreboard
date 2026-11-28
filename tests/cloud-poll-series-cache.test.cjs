'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),cp=require('node:child_process');
const {topFunction}=require('./helpers/source-functions.cjs'),{create}=require('../assets/js/cloud-refresh.js');
const source=fs.readFileSync('index.html','utf8').replace(/\r\n/g,'\n');
function harness(html=source){
 const nodes=new Map(),messages=[],writes=[];let failure=null,list=[{id:'s',name:'Series'}];
 function element(){return {children:[],style:{},setAttribute(){},append(...children){this.children.push(...children);},prepend(child){nodes.set(child.id,child);},remove(){nodes.delete(this.id);}};}
 const panel=element();nodes.set('tournamentSeriesPanel',panel);
 const c={SERIES_AUTHORITY_ENABLED:true,secureSeriesLoaded:false,selectedSeriesId:null,DB_KEY:'db',data:{tournamentSeries:[]},
  $:id=>nodes.get(id),document:{createElement:element},toast:text=>messages.push(text),seriesPersistenceMessage:text=>messages.push(text),
  syncSecureSeriesIdentity(){},secureSeriesIdentity:()=>({uid:'A'}),secureSeriesRepository:{readAll:async()=>list},
  window:{TournamentSeriesRepository:{canonical:x=>x}},renderSeriesList(){},renderTournamentSeriesSelect(){},renderResultsSeries(){},
  localStorage:{setItem(key,value){writes.push({key,value});if(failure)throw failure;}}};
 vm.createContext(c);vm.runInContext((html.includes('function persistSecureSeriesCache')?'let seriesCacheUnavailable=false;\n'+topFunction(html,'persistSecureSeriesCache')+'\n':'')+topFunction(html,'loadSecureSeries'),c);
 return {c,nodes,messages,writes,set failure(x){failure=x},set list(x){list=x}};
}
test('unchanged series: baseline repeats 24 cache writes; candidate writes once and preserves full data',async()=>{
 const baseline=cp.execFileSync('git',['show','c41dc79:index.html'],{encoding:'utf8',maxBuffer:64*1024*1024});
 for(const [html,expected] of [[baseline,24],[source,1]]){const h=harness(html);h.c.data.unknown={keep:true};for(let i=0;i<24;i++)await h.c.loadSecureSeries();assert.equal(h.writes.length,expected);assert.deepEqual(JSON.parse(h.writes[0].value).unknown,{keep:true});assert.equal(h.c.secureSeriesLoaded,true);}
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
 async function count(interval){let callback,initial,reads=0;const c=create({clock:{setInterval(fn){callback=fn;return 1},setTimeout(fn){initial=fn;return 2},clearInterval(){},clearTimeout(){}},identity:()=> 'A',authorize:async()=>true,hidden:()=>false,blocked:()=>false,fetch:async()=>{reads++;return {ok:true,json:async()=>null}},url:()=>'/appData',intervalMs:interval,initialDelayMs:700,error(e){throw e}});c.start();initial();await c.refresh();assert.equal(reads,1);for(let t=interval;t<=60000;t+=interval){callback();await c.refresh();}const steady=reads-1;await c.refresh();assert.equal(reads,steady+2);c.dispose();assert.equal(c.snapshot().intervals,0);return steady;}
 assert.equal(await count(2500),24);assert.equal(await count(ms),2);
});
test('Livescore, active-match backup and FC archive cadence are byte-identical to baseline',()=>{
 const baseline=cp.execFileSync('git',['show','c41dc79:index.html'],{encoding:'utf8',maxBuffer:64*1024*1024});
 for(const name of ['saveDeviceActiveMatch','recordActiveMatchRecoverySnapshot','autosaveCurrent','scheduleActiveMatchCloudBackup','saveActiveMatchCloudBackupNow','loadSecureMatches'])assert.equal(topFunction(source,name),topFunction(baseline,name),name);
 for(const marker of ['const livescoreReader=window.LivescoreReader.create({','const viewerRefresh=window.FederalViewer.create({']){const block=s=>s.slice(s.indexOf(marker),s.indexOf('\n  });',s.indexOf(marker)));assert.equal(block(source),block(baseline));}
 assert.match(source,/const SERIES_AUTHORITY_ENABLED=true;/);
});
