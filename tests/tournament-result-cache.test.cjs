'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {topFunction}=require('./helpers/source-functions.cjs');
const source=fs.readFileSync(process.env.G2_BASELINE_INDEX||'index.html','utf8');
const copy=x=>JSON.parse(JSON.stringify(x));
function harness({large=true,deny=false}={}){
  const disk=new Map([['pointer','active'],['recovery','last-safe'],['completion:pending','UNKNOWN']]),writes=[],messages=[];
  const t={id:'t',createdByUid:'A',updatedAt:'2026-12-17',groups:[],unknown:{keep:42}};
  const archive=large?[{id:'historic',events:[{meta:{undoSnapshot:'x'.repeat(47_000_000)}}]}]:[];
  let remote=copy(t),revision=1;
  const c={data:{tournaments:[t],matches:archive,deletedTournamentIds:[],currentMatch:null},cloudUid:'A',cloudAuthenticated:true,SERIES_AUTHORITY_ENABLED:true,secureSeriesIdentity:()=>({uid:'A',profileId:'',generation:1,authenticated:true,role:'player'}),canManageTournament:()=>true,ensureCloudToken:async()=>true,cloudUrl:p=>'/'+p,tournamentCloudModels:new WeakSet(),window:{},toast:m=>messages.push(m),
    defaultData:()=>({tournaments:[],matches:[],deletedTournamentIds:[]}),normalizeDataObject:x=>x,
    fetch:async(url,o={})=>{const method=o.method||'GET';if(method!=='GET'){if(deny)return {ok:false,status:403,text:async()=>''};assert.equal(o.headers['if-match'],'"v'+revision+'"');remote=method==='DELETE'?null:JSON.parse(o.body);revision++;}const value=copy(remote);return {ok:true,status:200,headers:{get:()=> '"v'+revision+'"'},json:async()=>copy(value)};},
    findTournamentMatch:()=>null,tournamentHasGroups:()=>false,forceFinalizeTournamentIfResolved:()=>true,
    localStorage:{getItem:k=>disk.get(k)??null,setItem:(k,v)=>{writes.push({key:k,chars:v.length});if(v.length>5_000_000)throw Object.assign(Error('quota'),{name:'QuotaExceededError'});disk.set(k,v);},removeItem:k=>disk.delete(k)},
  };
  c.window.localStorage=c.localStorage;
  let serializations=0;
  c.JSON={parse:JSON.parse,stringify:(value,...rest)=>{if(value===c.data)serializations++;return JSON.stringify(value,...rest);}};
  vm.createContext(c);require('./helpers/tournament-reader.cjs').install(c,source);vm.runInContext('const tournamentReads=new Map();',c);
  for(const name of ['secureTournamentRequest','readSecureTournament','loadSecureTournament','loadData','saveSecureTournament','deleteSecureTournament','reconcileTournamentResultsFromMatches'])vm.runInContext(topFunction(source,name),c);
  return {c,disk,writes,messages,t,save:value=>{const draft=c.tournamentEditableCopy(c.data.tournaments.find(x=>x.id===value.id));Object.assign(draft,value);return c.saveSecureTournament(draft);},serializations:()=>serializations,cache:()=>disk.get('db_tournaments_v1'),putFull:value=>vm.runInContext('localPersistence.writeDataRaw('+JSON.stringify(value)+')',c)};
}
test('one result + two renders never serialize/store the archive, including realistic quota pressure',async()=>{
  const h=harness();await h.save({...h.t,score1:5});
  h.c.reconcileTournamentResultsFromMatches();h.c.reconcileTournamentResultsFromMatches();
  assert.equal(h.serializations(),0);assert.equal(h.writes.filter(w=>w.key==='db').length,0);
  assert.equal(h.writes.length,1,'unchanged tournament snapshot is not written again');
  assert.ok(h.writes[0].chars<1000);assert.equal(JSON.parse(h.cache()).tournaments[0].score1,5);
  assert.equal(h.c.data.matches[0].events[0].meta.undoSnapshot.length,47_000_000);
});
test('rejected cloud write leaves the previous cache and recovery untouched',async()=>{
  const h=harness({deny:true});h.disk.set('db_tournaments_v1','last-confirmed');const before=[...h.disk];
  await assert.rejects(h.save({...h.t,score1:5}),/403/);
  assert.deepEqual([...h.disk],before);assert.equal(h.writes.length,0);assert.equal(h.serializations(),0);
});
test('reload overlays tournament data while preserving the original archived matches and unrelated state',async()=>{
  const h=harness({large:false});const base={matches:[{id:'old',scores:[5,3],unknown:true}],players:{p:{name:'Synthetic'}},tournaments:[h.t],deletedTournamentIds:[]};
  h.disk.set('db',JSON.stringify(base));await h.save({...h.t,score1:5});
  const loaded=h.c.loadData();assert.deepEqual(copy(loaded.matches),base.matches);assert.deepEqual(copy(loaded.players),base.players);
  assert.equal(loaded.tournaments[0].score1,5);assert.deepEqual(copy(loaded.tournaments[0].unknown),{keep:42});
  assert.equal(h.disk.get('pointer'),'active');assert.equal(h.disk.get('recovery'),'last-safe');assert.equal(h.disk.get('completion:pending'),'UNKNOWN');
  h.disk.set('db','null');assert.equal(h.c.loadData().tournaments[0].score1,5,'overlay also survives an empty legacy cache');
});
test('successful full-cache write supersedes overlay; failed full-cache write preserves it',async()=>{
  const h=harness({large:false});await h.save({...h.t,score1:5});const raw=h.cache();
  assert.throws(()=>h.putFull('x'.repeat(6_000_000)),/quota/);assert.equal(h.cache(),raw);
  const next={matches:[],tournaments:[{...h.t,score1:9}],deletedTournamentIds:[]};h.putFull(JSON.stringify(next));
  assert.equal(h.cache(),undefined);assert.equal(h.c.loadData().tournaments[0].score1,9);
});
test('cloud deletion persists the new tournament set without resurrecting its overlay on reload',async()=>{
  const h=harness({large:false});h.disk.set('db',JSON.stringify({tournaments:[h.t],matches:[]}));
  await h.save(h.t);await h.c.deleteSecureTournament('t');assert.equal(h.c.loadData().tournaments.length,0);
});
test('unavailable small cache preserves the last safe snapshot and warns once; no archive fallback',async()=>{
  const h=harness();await h.save(h.t);const raw=h.cache(),original=h.c.localStorage.setItem;
  h.c.localStorage.setItem=()=>{throw Error('SecurityError');};
  await h.save({...h.t,score1:5});await h.save({...h.t,score1:6});
  assert.equal(h.cache(),raw);assert.equal(h.messages.length,1);assert.equal(h.serializations(),0);
  h.c.localStorage.setItem=original;await h.save({...h.t,score1:7});assert.equal(JSON.parse(h.cache()).tournaments[0].score1,7);
});
