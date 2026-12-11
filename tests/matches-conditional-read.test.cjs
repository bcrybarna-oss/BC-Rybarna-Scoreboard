'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const repository=require('../assets/js/matches-read-repository.js'),controller=require('../assets/js/matches-load-controller.js');
const clone=x=>JSON.parse(JSON.stringify(x)),tick=()=>new Promise(setImmediate),defer=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
function harness(){
 const state={who:{uid:'A',generation:1,profile:'p',role:'player',verified:true},authenticated:true,raw:{m:{id:'m',score:4,undo:[{future:{keep:[0,null,false]}}]}},etag:'"v1"',status:200,authorized:true,header:true,calls:[],bytes:0,authGate:null,fetchGate:null,jsonGate:null,error:null,decodeError:null,published:[],cache:[],timers:[]};let matches=[];
 const reader=repository.create({authorize:async()=>{if(state.authGate)await state.authGate;return state.authorized;},authenticated:()=>state.authenticated,url:()=>'/matches.json?auth=current',now:()=>123,fetch:async(url,options)=>{state.calls.push({url,options});if(state.fetchGate)await state.fetchGate;if(state.error)throw Error(state.error);const silent=url.includes('print=silent'),status=state.status===200&&silent?204:state.status,raw=clone(state.raw),etag=state.header?state.etag:null;const body=JSON.stringify(raw);state.bytes+=status===204?0:Buffer.byteLength(body);return {status,ok:status<400,headers:{get:()=>etag},json:async()=>{if(state.jsonGate)await state.jsonGate;if(state.decodeError)throw SyntaxError(state.decodeError);return raw;}};}});
 const loader=controller.create({identity:()=>state.who,authenticated:()=>state.authenticated,readCollection:c=>reader.readCollection(c),publish:value=>{matches=value;state.published.push(clone(value));},matches:()=>matches,repair:()=>false,normalize:m=>{if(!m.status)m.status='complete';},isAdmin:()=>false,cache:()=>state.cache.push(clone(matches)),schedule:fn=>state.timers.push(fn),confirm:()=>{},render:()=>{}});
 return {state,reader,loader,matches:()=>matches};
}
test('20 concurrent callers share Auth/full GET; unchanged sequential reads use zero-body ETag probes and immutable full data',async()=>{
 const h=harness(),s=h.state,g=defer();s.authGate=g.promise;const jobs=Array.from({length:20},()=>h.loader.load());assert.ok(jobs.every(p=>p===jobs[0]));await tick();assert.equal(s.calls.length,0);g.resolve();await Promise.all(jobs);s.authGate=null;const size=s.bytes,expected=clone(h.matches());h.matches()[0].score=999;h.matches()[0].undo[0].future.keep=[];
 for(let i=0;i<9;i++)assert.deepEqual(await h.loader.load(),expected);
 assert.equal(s.calls.length,10);assert.equal(s.bytes,size);assert.equal(s.calls.filter(c=>c.url.includes('print=silent')).length,9);assert.ok(s.calls.every(c=>(c.options.method||'GET')==='GET'));assert.ok(s.calls.every(c=>c.options.headers['X-Firebase-ETag']==='true'));assert.equal(s.cache.length,10);
});
test('fresh ETag sees another device; confirmed mutations force full read, including delete',async()=>{
 const h=harness(),s=h.state;await h.loader.load();s.raw.m.score=8;s.etag='"v2"';assert.equal((await h.loader.load())[0].score,8);assert.equal(s.calls.length,3);h.loader.invalidate();s.raw={};s.etag='"v3"';assert.deepEqual(await h.loader.load(),[]);assert.equal(s.calls.length,4);assert.ok(!s.calls[3].url.includes('print=silent'));
});
for(const change of ['A-B-A','same-UID-login','logout','role','profile','verification'])test('cached probe cannot publish after '+change,async()=>{
 const h=harness(),s=h.state;await h.loader.load();const g=defer();s.fetchGate=g.promise;const old=h.loader.load();await tick();if(change==='logout'){s.authenticated=false;s.who.generation++;}else if(change==='role')s.who.role='system_admin';else if(change==='profile')s.who.profile='other';else if(change==='verification')s.who.verified=false;else s.who.generation++;
 g.resolve();await assert.rejects(old,/MATCHES_IDENTITY_CHANGED/);assert.equal(s.published.length,1);s.fetchGate=null;s.authenticated=true;await h.loader.load();assert.ok(!s.calls.at(-1).url.includes('print=silent'));assert.equal(s.published.length,2);
});
test('pending Auth and delayed JSON after changed probe never publish; old finalizer cannot release new single-flight',async()=>{
 for(const boundary of ['authGate','jsonGate']){const h=harness(),s=h.state;await h.loader.load();s.etag='"changed"';const g=defer();s[boundary]=g.promise;const old=h.loader.load();await tick();s.who.generation++;s[boundary]=null;const current=h.loader.load();assert.equal(current,h.loader.load());g.resolve();await assert.rejects(old,/MATCHES_IDENTITY_CHANGED/);await current;assert.equal(s.published.length,2);}
});
test('read begun before confirmed write cannot replace it, including late silent response',async()=>{
 const h=harness(),s=h.state;await h.loader.load();const g=defer();s.fetchGate=g.promise;const old=h.loader.load();await tick();h.loader.invalidate();s.raw.m.score=11;s.etag='"written"';s.fetchGate=null;await h.loader.load();g.resolve();await assert.rejects(old,/MATCHES_IDENTITY_CHANGED/);assert.equal(h.matches()[0].score,11);await h.loader.load();assert.equal(h.matches()[0].score,11);
});
for(const failure of [401,403,'offline','JSON'])test('cached snapshot never hides '+failure+'; retry remains caller-owned',async()=>{
 const h=harness(),s=h.state;await h.loader.load();if(typeof failure==='number')s.status=failure;else if(failure==='offline')s.error='offline';else{s.etag='"changed"';s.decodeError='invalid JSON';}await assert.rejects(h.loader.load(),typeof failure==='number'?new RegExp('MATCHES_READ_'+failure):new RegExp(failure==='JSON'?'invalid JSON':failure));assert.equal(s.published.length,1);
});
test('missing ETag does not reuse data; null, empty, arrays and unknown fields retain decoding semantics',async()=>{
 for(const raw of [null,{},[],{m:{id:'m',unknown:{empty:0,missing:null}}},[{id:'m',future:true}]]){const h=harness(),s=h.state;s.raw=raw;const a=clone(await h.loader.load());assert.deepEqual(await h.loader.load(),a);s.header=false;const n=s.calls.length;assert.deepEqual(await h.loader.load(),a);assert.equal(s.calls.length,n+2);assert.deepEqual(await h.loader.load(),a);assert.ok(!s.calls.at(-1).url.includes('print=silent'));}
});

test('optional snapshot allocation failure preserves successful reads and never reuses incomplete cache',async()=>{
 const vm=require('node:vm'),fs=require('node:fs'),c={TextEncoder:class{encode(){throw Error('allocation failed');}}};vm.createContext(c);vm.runInContext(fs.readFileSync('assets/js/matches-read-repository.js','utf8'),c);let count=0;const r=c.MatchesReadRepository.create({authorize:async()=>true,authenticated:()=>true,url:()=>'/matches?auth=synthetic',now:()=>1,fetch:async u=>{count++;assert.ok(!u.includes('print=silent'));return {ok:true,headers:{get:()=> '"v1"'},json:async()=>({m:{id:'m',future:42}})};}});for(let i=0;i<2;i++)assert.equal((await r.readCollection({cacheScope:'one',current:()=>true})).m.future,42);assert.equal(count,2);
});

test('snapshot reuse never changes signed zero or non-finite decoded numbers',async()=>{
 for(const score of [-0,Infinity,-Infinity,NaN]){let calls=0;const r=repository.create({authorize:async()=>true,authenticated:()=>true,url:()=>'/matches?auth=synthetic',now:()=>1,fetch:async u=>{calls++;assert.ok(!u.includes('print=silent'));return {ok:true,headers:{get:()=> '"v1"'},json:async()=>({m:{score}})};}});for(let i=0;i<2;i++)assert.ok(Object.is((await r.readCollection({cacheScope:'one',current:()=>true})).m.score,score));assert.equal(calls,2);}
});
