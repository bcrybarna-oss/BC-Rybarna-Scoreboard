'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const baseline=require('./fixtures/players-write-main-74433a5.json'),{topFunction}=require('./helpers/source-functions.cjs');
const html=fs.readFileSync('index.html','utf8'),source=fs.readFileSync('assets/js/players-write-repository.js','utf8');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex'),clone=x=>JSON.parse(JSON.stringify(x));
assert.equal(hash(JSON.stringify(baseline)),'12cab8d449379f5051af772ca6206cd40df171ba5d7ef7b6d92ca78d42e43247','immutable v140 baseline');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};},tick=()=>new Promise(r=>setImmediate(r));
function harness(old){
 let state={uid:'A',authenticated:true,emailVerified:true,role:'system_admin',profileId:'a',generation:1},token='old',authorize=async()=>true,respond=async()=>({ok:true,status:200,json:async()=>({unknown:{nil:null,zero:0,values:[false,'x']}})});
 const events=[],requests=[];
 const c={window:{},secureSeriesIdentity:()=>({...state}),ensureCloudToken:context=>{events.push('authorize');return authorize(context);},cloudUrl:resource=>{events.push('url');return 'https://isolated.invalid/'+resource+'.json?auth='+token;},
  fetch:async(url,options)=>{events.push('fetch');requests.push({url,options:clone(options)});return respond();}};
 const reader=require('../assets/js/players-read-repository.js').create({identity:()=>({uid:state.uid,authenticated:state.authenticated,scope:JSON.stringify(state)}),ensureToken:async()=>true,fetch:async()=>({ok:true,json:async()=>({})}),url:()=>'',now:()=>0,apply:()=>events.push('publish-read')});
 c.securePlayersReader={beginWrite(){events.push('barrier');const end=reader.beginWrite();return ()=>{events.push('release');end();};}};
 vm.createContext(c);vm.runInContext(topFunction(html,'playerOperationContext'),c);if(!old)require('./helpers/players-write.cjs').install(c,html);
 vm.runInContext(old?baseline.request:topFunction(html,'securePlayerRequest'),c);
 const request=async(...args)=>{try{return {value:clone(await c.securePlayerRequest(...args))};}catch(e){return {error:e.message,confirmed:e.serverWriteConfirmed};}};
 return {c,request,events,requests,reader,change(patch){state={...state,...patch};reader.syncIdentity();},set authorize(fn){authorize=fn;},set respond(fn){respond=fn;},set token(value){token=value;},snapshot:()=>({events,requests,reader:reader.snapshot()})};
}
async function parity(run){const a=await run(harness(true)),b=await run(harness(false));assert.deepEqual(clone(b),clone(a));}
for(const method of ['PUT','DELETE','GET'])test('baseline/candidate exact method/URL/options/value/event parity '+method,()=>parity(async h=>{
 const body=method==='DELETE'?null:{id:'p',unknown:{array:[0,false,null],future:'kept'}};
 const result=await h.request('p',method,body);assert.deepEqual(result.value.unknown,{nil:null,zero:0,values:[false,'x']});assert.equal(h.requests.length,1);assert.equal(h.requests[0].options.cache,'no-store');assert.equal(h.requests[0].options.method,method);assert.deepEqual(h.requests[0].options.headers,{'Content-Type':'application/json'});assert.equal(h.requests[0].options.body,body===null?undefined:JSON.stringify(body));return {result,...h.snapshot()};
}));
for(const error of [401,403,412,'auth-false','auth-throws','offline','decode'])test('baseline/candidate original rejection and no implicit retry '+error,()=>parity(async h=>{
 if(error==='auth-false')h.authorize=async()=>false;else if(error==='auth-throws')h.authorize=async()=>{throw Error('expired-token');};else h.respond=async()=>{if(error==='offline')throw Error('ACK_UNKNOWN');if(error==='decode')return {ok:true,json:async()=>{throw SyntaxError('invalid-json');}};return {ok:false,status:error};};
 const result=await h.request('p','PUT',{id:'p'});await tick();assert.equal(h.reader.snapshot().writes,0);assert.equal(h.requests.length,error.toString().startsWith('auth')?0:1);assert.equal(result.error,typeof error==='number'?'PLAYER_SECURE_'+error:error==='auth-false'?'NO_AUTH':error==='auth-throws'?'expired-token':error==='offline'?'ACK_UNKNOWN':'invalid-json');return {result,...h.snapshot()};
}));
for(const value of [null,false,0,'',[],[0,null,false],{future:{unknown:1}}])test('baseline/candidate raw JSON without new validation '+JSON.stringify(value),()=>parity(async h=>{
 h.respond=async()=>({ok:true,json:async()=>value});const result=await h.request('p','PUT',{id:'p'});assert.deepEqual(result.value,value);return {result,...h.snapshot()};
}));
test('baseline/candidate serialize before Auth, refreshed credential, nested barriers and waiting read',()=>parity(async h=>{
 const gate=deferred(),ack=deferred(),outer=h.reader.beginWrite(),body={id:'p',unknown:1};
 h.authorize=async()=>{await gate.promise;h.token='refreshed';return true;};h.respond=()=>ack.promise;
 const pending=h.request('p','PUT',body);body.unknown=2;const read=h.reader.read();assert.equal(h.reader.snapshot().writes,2);gate.resolve();await tick();assert.match(h.requests[0].url,/auth=refreshed/);assert.equal(JSON.parse(h.requests[0].options.body).unknown,1);ack.resolve({ok:true,json:async()=>null});const result=await pending;assert.equal(h.reader.snapshot().writes,1);outer();outer();await read;return {result,...h.snapshot()};
}));
for(const phase of ['auth','ACK','JSON'])for(const change of ['B','ABA','logout','role','profile','verification','generation'])test('baseline/candidate guarded '+phase+' '+change,()=>parity(async h=>{
 const gate=deferred();if(phase==='auth')h.authorize=()=>gate.promise;else h.respond=async()=>phase==='ACK'?gate.promise:{ok:true,json:()=>gate.promise};
 const pending=h.request('p','PUT',{id:'p'});await tick();if(change==='B'||change==='ABA'){h.change({uid:'B',generation:2});if(change==='ABA')h.change({uid:'A',generation:3});}else h.change(change==='logout'?{authenticated:false,uid:'',generation:2}:change==='role'?{role:'player'}:change==='profile'?{profileId:'changed'}:change==='verification'?{emailVerified:false}:{generation:2});
 gate.resolve(phase==='auth'?true:phase==='ACK'?{ok:true,json:async()=>({})}:{});const result=await pending;assert.equal(result.error,'PLAYER_SESSION_CHANGED');assert.equal(result.confirmed,phase!=='auth');assert.equal(h.requests.length,phase==='auth'?0:1);return {result,...h.snapshot()};
}));
test('challenge prepared PUT preserves raw response, serialized bytes, markSent ordering and existing outer barrier',async()=>{
 const results=[];
 for(const old of [true,false]){
  const events=[],body='{"id":"p","future":{"empty":[],"zero":0}}',reply={ok:false,status:412},c={window:{MatchChallengeActions:{serializeProfile:()=>{events.push('serialize');return body;}}},data:{players:{p:{id:'p'}}},cloudUrl:path=>{events.push('url');return 'https://isolated.invalid/'+path;},fetch:(url,opts)=>{events.push('fetch');return Promise.resolve(Object.assign(reply,{url,opts}));}};
  if(old){vm.createContext(c);vm.runInContext('write=({'+baseline.challenge+'}).write',c);}else{c.writer=require('../assets/js/players-write-repository.js').create({url:c.cloudUrl,fetch:c.fetch,authorize:()=>{throw Error('must not reauthorize');},beginWrite:()=>{throw Error('must not acquire nested barrier');}});vm.createContext(c);const a=html.indexOf('    write:(delta,ticket)=>{'),b=html.indexOf('\n    commit:',a);vm.runInContext('const securePlayersWriter=writer;write=({'+html.slice(a,b).trim().replace(/,$/,'')+'}).write',c);}
  const ticket={profileId:'p',current:()=>true,markSent:()=>events.push('sent')};const result=await c.write({},ticket);assert.equal(result,reply);assert.equal(result.opts.body,body);assert.deepEqual(events,['serialize','sent','url','fetch']);results.push({events,result:clone(result)});
  events.length=0;ticket.current=()=>false;assert.throws(()=>c.write({},ticket),/CHALLENGE_SESSION_CHANGED/);assert.deepEqual(events,[]);
 }
 assert.deepEqual(results[1],results[0]);
});
test('one production instance before bootstrap; only transport moved, all orchestration and other writers byte-identical',()=>{
 assert.equal((html.match(/PlayersWriteRepository.create\(/g)||[]).length,1);assert.equal((html.match(/src="assets\/js\/players-write-repository.js/g)||[]).length,1);assert.ok(html.indexOf('src="assets/js/players-write-repository.js')<html.indexOf('const securePlayersWriter='));assert.ok(html.indexOf('const securePlayersReader=')<html.indexOf('const securePlayersWriter='));assert.ok(html.indexOf('const securePlayersWriter=')<html.indexOf('  cacheLoad();renderHome();renderNotificationCenter();'));
 assert.match(html,/PLAYERS_WRITE_REPOSITORY_MODULE_UNAVAILABLE/);assert.match(topFunction(html,'securePlayerRequest'),/if\(method!=='GET'\)return securePlayersWriter.write\(playerId,method,body,operation\)/);assert.doesNotMatch(source,/\b(?:data|localStorage|document|window\.|setInterval|setTimeout|cloudUid|cloudIdToken)\b/);assert.equal((source.match(/o.fetch\(/g)||[]).length,1);assert.doesNotMatch(html,/ticket.markSent\(\);return fetch\(cloudUrl\('players\//);
 for(const[name,expected]of Object.entries(baseline.unchanged)){if(['secureMatchRequest','saveSecureMatch'].includes(name)){assert.equal(hash(require('./fixtures/match-write-main-dc4dc90.json').functions[name]),expected,name+' immutable pre-10f2a1 body');if(name==='secureMatchRequest'){assert.match(topFunction(html,name),/return secureMatchesWriter.write\(matchId,method,body,readContext\)/);assert.match(html,/operation:parent=>matchWriteOperation\(parent\)/);}else assert.match(topFunction(html,name),/matchWriteOperation/);}else if(name==='secureTournamentRequest'){assert.equal(hash(require('./fixtures/tournament-write-main-e30f806.json').functions[name]),expected,name+' immutable pre-10f3 body');assert.match(topFunction(html,name),/return secureTournamentWriter.write\(tournamentId,method,body,requestContext\)/);}else if(['clearUserPlayerLink','profileClaimRequest','loadAllProfileClaims','loadAllRegisteredUsers','adminUserRecordRequest','userRecordRequest','window.approveProfileClaim'].includes(name)){assert.equal(hash(require('./fixtures/user-mapping-main-3a13a95.json').functions[name]),expected,name+' immutable pre-10g5 body');assert.match(topFunction(html,name),/secureUserMapping\./);}else assert.equal(hash(topFunction(require('./helpers/tournament-mutation-source.cjs').restore(html),name)),expected,name+' changed outside approved transport/G1A seams');}
});
