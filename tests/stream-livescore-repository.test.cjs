'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const {topFunction}=require('./helpers/source-functions.cjs'),source=fs.readFileSync('index.html','utf8').replace(/\r\n/g,'\n'),overlay=fs.readFileSync('overlay.html','utf8').replace(/\r\n/g,'\n'),base=require('./fixtures/stream-livescore-main-39bbfdf.json'),copy=x=>JSON.parse(JSON.stringify(x));
function harness(old=false,mode='ok'){
 const calls=[],events=[],signals=[];let valid=true,credential='before';
 const c={window:{},AbortController,Date:class extends Date{static now(){return 1000000;}},FIREBASE_DB:'https://synthetic.invalid',cloudUid:'A',match:{id:'match-A',streamEnabled:true},lastStreamPayload:'',streamVerificationGeneration:0,
  currentStreamDbPath:uid=>'stream/users/'+uid,currentUserIsSystemAdmin:()=>mode==='admin',
  ensureCloudToken:async()=>{events.push('authorize');if(mode==='identity-auth'){c.cloudUid='B';valid=false;credential='after';}return mode!=='no-auth';},
  cloudUrl:path=>{events.push('url:'+path);return 'https://synthetic.invalid/'+path+'.json?auth='+credential;},
  buildStreamState:()=>({active:true,matchId:'match-A',future:{keep:[0,false,null]}}),
  setCloudStatus:(...v)=>events.push(['cloud',...v]),showStreamSyncStatus:(...v)=>events.push(['ui',...v]),$:()=>({disabled:false}),
  setTimeout:()=>{events.push('timeout');return 1;},clearTimeout:()=>events.push('clearTimeout'),
  console:{warn:()=>events.push('warn'),error:()=>events.push('error')},livescoreReader:{viewTicket:()=>()=>true},LIVE_STALE_MS:180000,
  loadCloudLiveMatches:async()=>events.push('refresh'),renderLive:()=>events.push('render'),toast:s=>events.push('toast:'+s),
  fetch:async(url,opts={})=>{
   signals.push(opts.signal);calls.push(copy({url,opts}));events.push((opts.method||'GET')+' '+new URL(url).pathname);
   if(mode==='offline')throw Error('NETWORK');
   const status=typeof mode==='number'?mode:mode==='put412'&&opts.method==='PUT'?412:mode==='public403'&&url.includes('?verify=')?403:200;
   return {ok:status<400,status,headers:{get:n=>{events.push('header:'+n);return mode==='no-etag'?null:'etag-before';}},json:async()=>{
    events.push('json');if(mode==='decode')throw SyntaxError('INVALID_JSON');if(mode==='identity-json'){c.cloudUid='B';credential='after';valid=false;}
    if(url.includes('liveMatches')&&!url.includes('/liveMatches/'))return {future:{id:'own',createdByUid:'A',updatedAt:'invalid'},foreign:{id:'foreign',createdByUid:'B',updatedAt:'invalid'}};
    return {active:true,matchId:mode==='different-match'?'other':'match-A',updatedAt:1000000,future:{preserve:[0,false,null]}};
   }};
  }
 };
 vm.createContext(c);if(!old){c.window.StreamLivescoreRepository=require('../assets/js/stream-livescore-repository.js');const a=source.indexOf('  const streamLivescoreRepository='),b=source.indexOf('\n  });',a);vm.runInContext(source.slice(a,b+6),c);}
 for(const name of Object.keys(base.functions)){let fn=old?base.functions[name]:name==='cleanupLiveReadRecord'?source.split('\n').find(l=>l.startsWith('  async function cleanupLiveReadRecord(')):topFunction(source,name);vm.runInContext(fn,c);}
 vm.runInContext('globalThis.readAdapter=({'+(old?base.read:'read:(now,signal)=>streamLivescoreRepository.readLive(now,signal),')+'}).read;',c);
 return {c,calls,events,signals,valid:()=>valid,result:()=>copy({calls,events,uid:c.cloudUid,key:c.lastStreamPayload})};
}
async function compare(action,mode){const results=[];for(const old of [true,false]){const h=harness(old,mode);let value,error;const signal=new AbortController().signal;try{
 if(action.startsWith('live'))value=await h.c.liveMatchRequest(mode==='invalid-id'?'':'id /?',action.slice(4),{future:[0,false,null]});
 else if(action==='read')value=await h.c.readAdapter(1000000,signal);
 else if(action==='delete-stale')value=await h.c.cleanupLiveReadRecord({id:'stale',createdByUid:mode==='foreign'?'B':'A'},h.valid);
 else if(action==='send')value=await h.c.sendStreamState(true);
 else if(action==='verify')value=await h.c.verifyCurrentStreamOverlay();
 else if(action==='clear')value=await h.c.clearStreamState('match-A');
 else if(action==='cleanup-all')value=await h.c.cleanupStaleLiveMatches();
 }catch(e){error=e.message;}
 results.push(copy({value,error,...h.result()}));if(action==='read'&&h.calls.length)assert.equal(h.signals[0],signal);
 if(action==='clear'&&h.calls.length===2){assert.equal(h.calls[0].url,h.calls[1].url);assert.equal(h.calls[1].opts.headers['If-Match'],'etag-before');}
 if(action==='delete-stale'&&['foreign','identity-auth','no-auth'].includes(mode))assert.equal(h.calls.length,0);
 }assert.deepEqual(results[1],results[0],action+' '+mode);return results[1];}
for(const method of ['GET','PUT','DELETE'])for(const mode of ['ok',401,403,'offline','decode','no-auth','invalid-id','identity-auth','identity-json'])test('LIVE '+method+' main/candidate parity '+mode,()=>compare('live'+method,mode));
for(const action of ['read','delete-stale','send','verify','clear','cleanup-all'])test('actual '+action+' workflow retains transport and UI/error ordering',async()=>{for(const mode of ['ok',401,403,'offline','decode','no-auth','identity-auth','identity-json','put412','public403','different-match','no-etag','foreign','admin'])await compare(action,mode);});
test('public GET is raw, unauthenticated and keeps verify/t and signal options',async()=>{for(const parameter of ['verify','t']){let observed;const response={ok:false,status:403,json(){throw Error('No JSON decode here');}},signal=new AbortController().signal;const repo=require('../assets/js/stream-livescore-repository.js').create({publicDatabaseUrl:()=> 'https://synthetic.invalid',fetch:(...args)=>{observed=args;return response;}});assert.equal(await repo.readPublic('uid /?',parameter,123,signal),response);assert.deepEqual(observed,['https://synthetic.invalid/stream/users/uid%20%2F%3F.json?'+parameter+'=123',{cache:'no-store',signal}]);}});
test('only transport changed: restore approved blocks and compare entire index/overlay hashes',()=>{
 const presenceBase=require('./fixtures/presence-main-32dbf0d.json');
 let restored=source;const playerHistoryBase=require('./fixtures/results-player-history-main-a7a6d94.json');for(const name of ['renderResultsTournaments','renderResultsSeries','renderPlayerMatchHistory','myStatsFactLine','renderSeriesModal'])restored=restored.replace(topFunction(restored,name),playerHistoryBase.functions[name]);const ssStart=restored.indexOf('  function seriesStandingsHtml('),ssEnd=restored.indexOf('\n  function renderSeriesModal',ssStart);restored=restored.slice(0,ssStart)+playerHistoryBase.functions.seriesStandingsHtml+restored.slice(ssEnd);const detailBase=require('./fixtures/match-detail-renderer-main-2bb0b22.json');for(const name of ['statBox','winnerTableStatsCard','ghostRackTimelineHtml','ghostFullEventLogHtml'])restored=restored.replace(topFunction(restored,name),detailBase.functions[name]);const detailStart=restored.indexOf('function openMatchStatsCard(m,isCurrent=false){'),detailEnd=restored.indexOf('\n  }\n',detailStart)+4;restored=restored.slice(0,detailStart)+detailBase.functions.openMatchStatsCard+restored.slice(detailEnd);const historyBase=require('./fixtures/results-history-renderer-main-6c0ff76.json');for(const name of ['matchFormatBadgesHtml','winnerTableHistoryHtml','winnerTableProgressHtml'])restored=restored.replace(topFunction(restored,name),historyBase.functions[name]);const historyStart=restored.indexOf('function renderHistory(){'),historyEnd=restored.indexOf('\n  }\n',historyStart)+4;restored=restored.slice(0,historyStart)+historyBase.functions.renderHistory+restored.slice(historyEnd);restored=restored.replace(/  if\(!window.ResultsHistoryRenderer\?\.create\)[\s\S]*?\n  \}\);\n/,'').replace(/<script src="assets\/js\/results-history-renderer[^\n]*\n/,'');for(const [name,fn]of Object.entries(require('./fixtures/results-selectors-main-5a346f0.json').functions))restored=restored.replace(topFunction(restored,name),fn);restored=restored.replace(/  if\(!window.ResultsSelectors\?\.create\)[\s\S]*?\n  \}\);\n/,'').replace(/<script src="assets\/js\/results-selectors[^\n]*\n/,'');for(const name of ['clearUserPlayerLink','profileClaimRequest','loadAllProfileClaims','loadAllRegisteredUsers','adminUserRecordRequest','userRecordRequest','window.approveProfileClaim'])restored=restored.replace(topFunction(restored,name),require('./fixtures/user-mapping-main-3a13a95.json').functions[name]);restored=restored.replace(/  if\(!window.UserMappingRepository\?\.create\)[\s\S]*?\n  \}\);\n/,'').replace(/<script src="assets\/js\/user-mapping-repository[^\n]*\n/,'');restored=restored.replace('  write:(ctx,path,method,body)=>presenceRepository.write(ctx,path,method,body),',presenceBase.write).replace('  read:(ctx,signal)=>presenceRepository.read(ctx,signal),',presenceBase.read).replace(/ if\(!window.PresenceRepository\?\.create\)[^\n]*\n const presenceRepository=[^\n]*\n/,'').replace(/<script src="assets\/js\/presence-repository[^\n]*\n/,'');for(const name of Object.keys(base.functions)){const fn=name==='cleanupLiveReadRecord'?restored.split('\n').find(l=>l.startsWith('  async function cleanupLiveReadRecord(')):topFunction(restored,name);restored=restored.replace(fn,base.functions[name]);}
 restored=restored.replace('    read:(now,signal)=>streamLivescoreRepository.readLive(now,signal),',base.read).replace(/  if\(!window.StreamLivescoreRepository\?\.create\)[\s\S]*?\n  \}\);\n/,'').replace(/<script src="assets\/js\/stream-livescore-repository[^\n]*\n/,'').replaceAll(source.match(/class="modern-brand-version">v(4[.]51[.][0-9]+)/)[1],'4.51.149');assert.equal(crypto.createHash('sha256').update(restored).digest('hex'),base.sourceSha256);
 const a=overlay.indexOf('async function poll(){'),b=overlay.indexOf('\nfunction rerenderForViewport');const oldOverlay=overlay.slice(0,a)+base.poll+overlay.slice(b);
 const restoredOverlay=oldOverlay.replaceAll(source.match(/class="modern-brand-version">v(4[.]51[.][0-9]+)/)[1],'4.51.150').replace(/<script src="assets\/js\/stream-livescore-repository[^\n]*\n/,'').replace(/if\(!window.StreamLivescoreRepository\?\.create\)[^\n]*\nconst streamLivescoreRepository=[^\n]*\n/,'');assert.equal(crypto.createHash('sha256').update(restoredOverlay).digest('hex'),base.overlaySha256);
 assert.equal((source.match(/StreamLivescoreRepository\.create\(/g)||[]).length,1);const module=fs.readFileSync('assets/js/stream-livescore-repository.js','utf8');assert.doesNotMatch(module,/setTimeout|setInterval|localStorage|document\.|showStream|lastStreamPayload|cloudUid/);
});
