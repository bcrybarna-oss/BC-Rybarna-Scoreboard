'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const start=html.indexOf('  function applyCompletedTournamentScoreCorrection(');
const end=html.indexOf('  window.openHistoricalTournamentScore=',start);
assert.ok(start>=0 && end>start);

function createHarness(options={}){
  const cloudMatch={
    id:'m1',status:'done',player1Id:'a',player2Id:'b',score1:5,score2:3,
    winnerId:'a',loserId:'b',scoreboardMatchId:'original',
    ...(options.match||{})
  };
  const cloud={
    id:'t1',name:'Test',format:options.format||'groups',status:'complete',createdByUid:'owner',
    groups:[{id:'A',players:['a','b'],matches:[cloudMatch,{
      id:'m2',status:'done',player1Id:'a',player2Id:'c',
      score1:5,score2:4,winnerId:'a',loserId:'c'
    }]}],
    updatedAt:'2026-10-19T09:00:00Z'
  };
  const persisted=structuredClone(cloud);
  const state={
    tournaments:[structuredClone(cloud)],matches:[],tournamentSeries:[{id:'series1',tournamentIds:['t1']}]
  };
  const calls=[];
  const storage={};
  const context={
    data:state,
    cloudUid:'owner',
    DB_KEY:'DB_KEY',
    localStorage:{setItem(k,v){storage[k]=v;}},
    canManageTournament:t=>t.createdByUid==='owner',
    findTournamentMatch:(t,id)=>t.groups[0].matches.find(m=>m.id===id),
    secureSeriesIdentity:()=>({uid:'owner',profileId:'',generation:1}),ensureCloudToken:async()=>true,cloudUrl:p=>'/'+p,window:{},toast(){},
    fetch:async(url,o={})=>{
      const method=o.method||'GET';calls.push({method,headers:o.headers,body:o.body?JSON.parse(o.body):undefined});
      if(method==='PUT'){
        assert.equal(o.headers['if-match'],'"v1"');
        if(options.deny)return {ok:false,status:403,text:async()=>''};
        if(!options.dropWrites){const next=JSON.parse(o.body);for(const k of Object.keys(persisted))delete persisted[k];Object.assign(persisted,next);}
      }
      return {ok:true,status:200,headers:{get:()=> '"v1"'},json:async()=>{if(method==='GET'&&options.readGate)await options.readGate;return structuredClone(persisted);}};
    },
    Date, JSON, Number, String, Array, Error, Object,
  };
  context.localPersistence=require('../assets/js/local-persistence-repository.js').create({
    storage:()=>context.localStorage,keys:{data:context.DB_KEY}
  });
  vm.createContext(context);require('./helpers/tournament-reader.cjs').install(context,html);
  const {topFunction}=require('./helpers/source-functions.cjs');
  vm.runInContext('const tournamentReads=new Map();const tournamentCloudModels=new WeakSet();\n'+['secureTournamentRequest','readSecureTournament','loadSecureTournament','saveSecureTournament'].map(n=>topFunction(html,n)).join('\n'),context);
  const functions=vm.runInContext(html.slice(start,end)+'\n({persistCompletedTournamentScoreCorrection,completedTournamentMatchCloudPath,tournamentScoreCorrectionError})',context);
  return {functions,cloud:persisted,data:state,calls,storage,context};
}

test('Successful correction conditionally preserves siblings and verifies cloud readback',async()=>{
  const h=createHarness();
  const result=await h.functions.persistCompletedTournamentScoreCorrection('t1','m1',5,4);
  assert.equal(result.status,'complete');
  assert.equal(h.data.tournaments[0].groups[0].matches[0].score2,4);
  assert.equal(h.cloud.groups[0].matches[0].score2,4);
  assert.equal(h.cloud.groups[0].matches[1].score2,4,'sibling must remain unchanged');
  assert.equal(h.cloud.groups[0].matches[0].scoreCorrection.byUid,'owner');
  assert.equal(h.cloud.groups[0].matches[0].scoreCorrectionHistory.length,1);
  assert.equal(h.cloud.groups[0].matches[0].scoreboardMatchId,'original');
  assert.deepEqual(h.calls.map(x=>x.method),['GET','PUT','GET']);
  assert.equal(h.calls[1].headers['if-match'],'"v1"');
  assert.deepEqual(h.calls[1].body.groups[0].matches[1],h.cloud.groups[0].matches[1]);
  assert.equal(JSON.parse(h.storage.DB_KEY).tournaments[0].groups[0].matches[0].score2,4);
});

test('A denied Firebase write leaves local and remote scores unchanged',async()=>{
  const h=createHarness({deny:true});
  await assert.rejects(()=>h.functions.persistCompletedTournamentScoreCorrection('t1','m1',5,4),/TOURNAMENT_SECURE_403/);
  assert.equal(h.cloud.groups[0].matches[0].score2,3);
  assert.equal(h.data.tournaments[0].groups[0].matches[0].score2,3);
  assert.equal(h.storage.DB_KEY,undefined);
  assert.match(h.functions.tournamentScoreCorrectionError(Error('TOURNAMENT_SECURE_403')),/Firebase odmítl uložení/);
});
test('a concurrent shared refresh cannot turn a rejected correction into a local score mutation',async()=>{
  let release;const readGate=new Promise(r=>release=r),h=createHarness({deny:true,readGate});
  const refreshing=h.context.loadSecureTournament('t1');await new Promise(r=>setImmediate(r));
  const correcting=h.functions.persistCompletedTournamentScoreCorrection('t1','m1',5,4).catch(e=>e);await new Promise(r=>setImmediate(r));
  assert.equal(h.calls.filter(c=>c.method==='GET').length,1,'same-epoch targeted GET remains single-flight');release();await refreshing;
  assert.match((await correcting).message,/403/);assert.equal(h.data.tournaments[0].groups[0].matches[0].score2,3);assert.equal(h.cloud.groups[0].matches[0].score2,3);assert.equal(h.storage.DB_KEY,undefined);
});

test('A stale local score is not permitted to overwrite a newer cloud result',async()=>{
  const h=createHarness();
  h.cloud.groups[0].matches[0].score2=2;
  await assert.rejects(()=>h.functions.persistCompletedTournamentScoreCorrection('t1','m1',5,4),/CORRECTION_STALE_RESULT/);
  assert.equal(h.calls.length,1,'no write');
});

test('No success is signaled when the cloud has not retained the PUT',async()=>{
  const h=createHarness({dropWrites:true});
  await assert.rejects(()=>h.functions.persistCompletedTournamentScoreCorrection('t1','m1',5,4),/CORRECTION_NOT_PERSISTED/);
  assert.equal(h.data.tournaments[0].groups[0].matches[0].score2,3);
});

test('Completed KO changes to winner remain protected before sending a PUT',async()=>{
  const h=createHarness({format:'sko'});
  await assert.rejects(()=>h.functions.persistCompletedTournamentScoreCorrection('t1','m1',2,5),/CORRECTION_WINNER_CHANGE_REQUIRES_REBUILD/);
  assert.equal(h.calls.length,1);
  assert.equal(h.cloud.groups[0].matches[0].score2,3);
});

test('Correction UI reports error inline and retains form on failure',()=>{
  assert.match(html,/id="tournamentScoreSaveMessage"/);
  assert.match(html,/aria-live="polite"/);
  assert.match(html,/persistCompletedTournamentScoreCorrection\(t\.id,tm\.id,s1,s2\)/);
  assert.match(html,/if\(\$\('tournamentScoreSaveMessage'\)\)\$\('tournamentScoreSaveMessage'\)\.textContent=message/);
  assert.match(html,/expectedEtag:fresh.etag,deferPublication:true/);
  assert.match(html,/await readSecureTournament\(tournamentId\)/);
});
