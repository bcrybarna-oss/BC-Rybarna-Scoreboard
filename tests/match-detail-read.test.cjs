'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const {topFunction}=require('./helpers/source-functions.cjs');
const source=fs.readFileSync('index.html','utf8').replace(/\r\n/g,'\n');
const cases=require('./fixtures/results-history-cases.json');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const sample=(id,fields={})=>({...structuredClone(cases.matches[0]),id,...fields});
function deferred(){
  let resolve,reject;
  const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});
  return {promise,resolve,reject};
}
const ok=value=>({ok:true,status:200,json:async()=>structuredClone(value)});

// Run the actual public handler, loader, reader, normalization and modal events.
// HTML parity and PDF bytes are checked separately in the isolated browser tests.
function setup(){
  const nodes={},events={},calls=[],cards=[],exports=[],messages=[],effects=[];
  const $=id=>nodes[id]??={
    dataset:{},classList:Object.assign(new Set(),{
      contains(name){return this.has(name);},remove(name){this.delete(name);},
      toggle(name,on){if(on)this.add(name);else this.delete(name);}
    }),
    setAttribute(k,v){this[k]=v;},removeAttribute(k){delete this[k];}
  };
  const c={
    $,window:{addEventListener:(name,fn)=>{events[name]=fn;}},
    data:{matches:[sample('cached',{scores:[1,1]})]},cloudAuthenticated:true,
    cloudUid:'A',cloudEmailVerified:true,cloudSessionGeneration:1,currentUserRole:'system_admin',
    cloudUrl:path=>'/'+path+'.json?auth=synthetic',ensureCloudToken:async()=>true,
    async fetch(url,options){
      const response=deferred();
      calls.push({path:new URL(url,'https://mock.invalid').pathname,options,...response});
      return response.promise;
    },
    localStorage:{setItem:()=>effects.push('cache')},setTimeout:()=>effects.push('timer'),
    currentUserIsSystemAdmin:()=>true,matchIsDoubles:m=>!!m.doublesMode,findPlayerByName:()=>null,
    resultsHistoryRenderer:{matchDetailHtml(m){cards.push(m);return {title:m.id,result:'score',body:'stats'};}},
    shareMatchStats:m=>exports.push(m),generateMatchPdfExport:m=>exports.push(m),
    toast:text=>messages.push(text),tournamentWouldFinishWithMatch:()=>false,
    statsCardMatch:null,statsCardIsCurrent:false,savedStatsView:null
  };
  vm.createContext(c);
  require('./helpers/matches-reader.cjs').install(c,source);
  const a=source.indexOf('function openMatchStatsCard('),b=source.indexOf('  function pdfSafeName(',a);
  assert.ok(a>0&&b>a);
  vm.runInContext(['applyKnownHistoricalMatchMetadataRepairs','applyEffectiveConfirmationStatus',
    'matchConfirmationComplete','matchConfirmationRejected','loadSecureMatches']
    .map(name=>topFunction(source,name)).join('\n')+'\n'+source.slice(a,b),c);
  return {c,$,calls,cards,exports,messages,effects,events,open:c.window.showSavedMatchStats,
    close:()=>$('matchStatsClose').onclick(),invalidate:()=>vm.runInContext('secureMatchesLoader.invalidate()',c)};
}

test('G5A restores the exact b5ba512 index and rejects edits in or outside the detail',()=>{
  const {restoreG5A}=require('./helpers/g2-source-contract.cjs');
  const hash=s=>crypto.createHash('sha256').update(restoreG5A(s)).digest('hex');
  const expected='a0ace940e79eb90de074a2d8c6f0e5cc8439546c71ce99f441a3a513f9981d37';
  assert.equal(hash(source),expected);
  assert.throws(()=>hash(source.replace('await view.read()','null')),/Changed G5A/);
  assert.notEqual(hash(source.replace('const CLOUD_POLL_MS=30000','const CLOUD_POLL_MS=1')),expected);
});

test('one explicit GET without a local record, shared during Auth, modal exports reuse full response, reopen refreshes',async()=>{
  const h=setup(),auth=deferred(),archive=structuredClone(h.c.data);
  let authorizations=0;
  h.c.ensureCloudToken=()=>{authorizations++;return auth.promise;};
  assert.equal(h.calls.length,0);
  const jobs=Array.from({length:20},()=>h.open('remote'));
  assert.ok(jobs.every(p=>p===jobs[0]));
  assert.equal(authorizations,1);
  assert.equal(h.calls.length,0);
  assert.equal(h.$('matchStatsModal')['aria-busy'],'true');
  h.$('matchStatsPdf').onclick();h.$('matchStatsShare').onclick();
  assert.equal(h.exports.length,0);
  auth.resolve(true);await tick();
  assert.deepEqual(h.calls.map(r=>r.path),['/matches/remote.json']);
  assert.deepEqual(h.calls[0].options,{method:'GET',headers:{'Content-Type':'application/json'},cache:'no-store'});
  const model=sample('remote',{future:[0,false,null],events:[{meta:{undoSnapshot:'full'}}]});
  h.calls[0].resolve(ok(model));await Promise.all(jobs);
  assert.equal(h.cards.length,1);assert.deepEqual(h.cards[0],model);
  assert.equal(h.$('matchStatsModal')['aria-busy'],undefined);
  assert.equal(h.c.statsCardIsCurrent,false);
  h.$('matchStatsPdf').onclick();h.$('matchStatsShare').onclick();
  assert.deepEqual(h.exports,[model,model]);assert.equal(h.calls.length,1);
  await h.close();assert.equal(h.c.statsCardMatch,null);
  const next=h.open('remote');await tick();
  h.calls[1].resolve(ok(sample('remote',{scores:[8,7]})));await next;
  assert.deepEqual(h.c.statsCardMatch.scores,[8,7]);
  assert.deepEqual(h.c.data,archive);assert.deepEqual(h.effects,[]);
});

test('targeted compatibility and effective confirmations never write, publish a collection or schedule repair',async()=>{
  const h=setup(),id='6a0a8d43-e9c9-404d-adbc-9584e086e587';
  const archive=h.c.data.matches;
  for(const [fields,status] of [[{},'complete'],[{confirmationRequired:true},'pending_confirmation'],
    [{confirmationRequired:true,confirmations:{A:'rejected'}},'needs_correction'],
    [{confirmationRequired:true,adminConfirmation:{confirmed:true}},'complete']]){
    const pending=h.open(id);await tick();
    h.calls.at(-1).resolve(ok(sample(id,{status:null,confirmationUids:['A','B'],...fields})));await pending;
    assert.equal(h.c.statsCardMatch.status,status);
    assert.equal(h.c.statsCardMatch.doublesMode,true);
    await h.close();
  }
  assert.equal(h.c.data.matches,archive);assert.deepEqual(h.effects,[]);
  assert.equal(h.calls.length,4);assert.ok(h.calls.every(r=>r.options.method==='GET'&&r.path==='/matches/'+id+'.json'));
});

test('bad keys and missing/partial authentication cannot issue a request, offline retains only local behavior',async()=>{
  const h=setup();
  for(const key of [null,undefined,5,{},'', '  ','a/b','../x','%2F','a?x','a#x','a.json','a\\b','a\n','a'.repeat(769)])await h.open(key);
  h.c.cloudEmailVerified=false;await h.open('cached');
  h.c.cloudAuthenticated=false;await h.open('cached');
  h.c.cloudUid='';await h.open('not-local');
  assert.equal(h.cards.length,0);
  await h.open('cached');
  assert.equal(h.cards[0],h.c.data.matches[0]);assert.equal(h.calls.length,0);
});

test('invalid or denied online reads never fall back to a cached model, leak errors or retry automatically',async()=>{
  const h=setup();
  const failures=[401,403,404,500,null,[],{},sample('wrong'),'network','bad JSON'];
  for(const failure of failures){
    const read=h.open('cached');await tick();
    const req=h.calls.at(-1);
    if(typeof failure==='number')req.resolve({ok:false,status:failure});
    else if(failure==='network')req.reject(Error('secret'));
    else if(failure==='bad JSON')req.resolve({ok:true,json:async()=>{throw SyntaxError('secret');}});
    else req.resolve(ok(failure));
    await read;
    assert.equal(h.c.statsCardMatch,null);assert.equal(h.$('matchStatsModal').classList.has('show'),false);
  }
  assert.equal(h.calls.length,failures.length);assert.equal(h.cards.length,0);
  assert.equal(h.messages.length,failures.length);assert.doesNotMatch(h.messages.join(' '),/secret|synthetic/);
  const next=h.open('cached');await tick();h.calls.at(-1).resolve(ok(sample('cached')));await next;
  assert.deepEqual(h.cards[0].scores,[5,3]);
});

for(const change of ['close','pagehide','logout','A-B-A','role','profile','verification','confirmed write','current game']){
  test('late detail JSON ignored after '+change,async()=>{
    const h=setup(),json=deferred(),read=h.open('cached');await tick();
    h.calls[0].resolve({ok:true,json:()=>json.promise});await tick();
    switch(change){
      case 'close':await h.close();break;
      case 'pagehide':h.events.pagehide();break;
      case 'logout':h.c.cloudAuthenticated=false;break;
      case 'A-B-A':h.c.cloudSessionGeneration+=2;break;
      case 'role':h.c.currentUserRole='player';break;
      case 'profile':h.c.currentUserPlayerId='b';break;
      case 'verification':h.c.cloudEmailVerified=false;break;
      case 'confirmed write':h.invalidate();break;
      case 'current game':h.c.openMatchStatsCard(sample('live'),true);break;
    }
    json.resolve(sample('cached'));await read;
    assert.deepEqual(h.cards.map(m=>m.id),change==='current game'?['live']:[]);
    assert.equal(h.$('matchStatsModal').classList.has('show'),change==='current game');
    assert.deepEqual(h.messages,[]);assert.deepEqual(h.effects,[]);
  });
}

test('older failures and finalizers leave the latest request alone, close during token refresh prevents GET',async()=>{
  const h=setup(),first=h.open('a');await tick();
  const second=h.open('b');await tick();
  h.calls[0].reject(Error('offline'));await first;
  assert.equal(second,h.open('b'));assert.equal(h.calls.length,2);
  h.calls[1].resolve(ok(sample('b')));await second;
  assert.deepEqual(h.cards.map(m=>m.id),['b']);assert.deepEqual(h.messages,[]);
  await h.close();
  const auth=deferred();h.c.ensureCloudToken=()=>auth.promise;
  const next=h.open('c');await h.close();auth.resolve(true);await next;
  assert.equal(h.calls.length,2);
});

test('measure collection and detail traffic separately, including concurrent archive and selected record',async t=>{
  const h=setup(),models=Object.fromEntries(cases.matches.map(m=>[m.id,m]));
  const archive=h.c.loadSecureMatches();await tick();
  assert.deepEqual(h.calls.map(r=>r.path),['/matches.json']);
  const selected=h.open('single');await tick();
  const [whole,one]=h.calls;
  assert.equal(one.path,'/matches/single.json');
  one.resolve(ok(models.single));await selected;
  whole.resolve(ok(models));await archive;
  assert.equal(h.c.data.matches.length,cases.matches.length);
  assert.notEqual(h.c.statsCardMatch,h.c.data.matches[0]);
  assert.equal(h.calls.length,2);
  const size=value=>Buffer.byteLength(JSON.stringify(value));
  t.diagnostic('Synthetic UTF-8 response bodies: 1 archive GET '+size(models)+' B, 1 detail GET '+size(models.single)+' B, 0 writes');
});
