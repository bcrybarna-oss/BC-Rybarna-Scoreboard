'use strict';
// Shared isolated harness: immutable main excerpts versus actual production functions and controller.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {topFunction}=require('./source-functions.cjs'),baseline=require('../fixtures/match-write-main-dc4dc90.json');
const root=path.resolve(__dirname,'../..'),source=fs.readFileSync(path.join(root,'index.html'),'utf8');
const clone=x=>JSON.parse(JSON.stringify(x)),tick=()=>new Promise(r=>setImmediate(r));
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
const game=(extra={})=>({id:'audit-match',createdByUid:'A',playerIds:['p1','p2'],playerNames:['Synthetic One','Synthetic Two'],scores:[5,3],winner:0,status:'complete',endedAt:'2026-12-01T12:00:00Z',discipline:'9-ball',future:{zero:0,nil:null},...extra});
function harness(old=false){
 const calls=[],ui=[],store=new Map(),nodes=new Map();let response=async()=>({ok:true,status:200,json:async()=>null});
 const c={statsCardMatch:null,statsCardIsCurrent:false,clearTimeout(){},activeMatchCloudSaveTimer:null,liveMatchSendTimer:null,Date:class extends Date{constructor(...a){super(...(a.length?a:['2026-12-09T12:00:00Z']));}static now(){return 1796817600000;}},window:{},console:{error(){},warn(){}},cloudUid:'A',cloudAuthenticated:true,cloudEmailVerified:true,cloudSessionGeneration:1,currentUserRole:'system_admin',currentUserPlayerId:'p1',cloudIdToken:'synthetic-A',
  FIREBASE_DB_URL:'https://isolated.invalid',data:{matches:[],players:{},tournaments:[],deletedMatchIds:[],currentMatch:null},match:null,cloudLiveMatches:[],liveScoreSelectedId:null,tournamentAutoFinalizeInProgress:false,pendingInboxConfirmationMatchId:'audit-match',pendingOwnResultConfirmationResolve:null,
  currentUserIsSystemAdmin:()=>c.currentUserRole==='system_admin',secureSeriesIdentity:()=>({uid:c.cloudUid,authenticated:c.cloudAuthenticated,emailVerified:c.cloudEmailVerified,role:c.currentUserRole,profileId:c.currentUserPlayerId,generation:c.cloudSessionGeneration}),
  ensureCloudToken:async()=>true,currentIdToken:async()=>c.cloudIdToken,firebaseAccountLookup:async()=>({localId:c.cloudUid}),cloudUrl:resource=>'https://isolated.invalid/'+resource+'.json?auth='+c.cloudUid,
  fetch:async(url,opts={})=>{const u=new URL(url);calls.push({path:u.pathname,method:opts.method||'GET',actor:u.searchParams.get('auth'),headers:opts.headers,body:opts.body===undefined?undefined:opts.headers?.['Content-Type']==='application/x-www-form-urlencoded'?opts.body:JSON.parse(opts.body)});const r=await response(u,opts);if(opts.headers?.['X-Firebase-ETag']&&!r.headers)r.headers={get:()=>'"synthetic-etag"'};return r;},
  localStorage:{key:i=>[...store.keys()][i]??null,get length(){return store.size;},getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},
  $:id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',disabled:false,classList:{add:()=>ui.push([id,'show']),remove:()=>ui.push([id,'hide'])}});return nodes.get(id);},
  confirm:()=>true,prompt:()=> 'SMAZAT',alert:s=>ui.push(['alert',s]),toast:s=>ui.push(['toast',s]),setTimeout:()=>0,
  matchConfirmationUids:()=>[],editableMatchOwnedByCurrentUser:m=>c.cloudAuthenticated&&m.createdByUid===c.cloudUid,
  catastrophicActiveMatchRegression:()=>false,matchConfirmationComplete:()=>false,applyEffectiveConfirmationStatus(){},applyKnownHistoricalMatchMetadataRepairs:()=>false,
  recordActiveMatchRecoverySnapshot:m=>ui.push(['recovery',m.id,c.cloudUid]),getDeviceActiveMatch:()=>null,
  readSecureTournament:async()=>({value:{id:'t',matches:[]},etag:'"synthetic"',current:()=>true}),tournamentCloudModels:new WeakSet(),findTournamentMatch:()=>null,processTournamentResult:()=>c.data.tournaments[0],ensureSKOState(){},forceFinalizeTournamentIfResolved(){},saveSecureTournament:async()=>{},processLeagueResult:async()=>{},
  liveMatchRequest:async()=>{},removeLiveMatch:async()=>{},activeLiveMatches:()=>c.cloudLiveMatches,liveMatchPlayerName:(m,i)=>m.playerNames[i],liveMatchScore:(m,i)=>m.scores[i],hiddenLiveIdSet:()=>new Set(),saveHiddenLiveIdSet(){},loadCloudLiveMatches:async()=>{},
  stopTimer(){},clearStreamState:async()=>{},returnToTournamentDetail:async()=>{},postMatchReturnScreen:null,postMatchTournamentId:null,forcedTournamentReturnId:null,
  localPersistence:null};
 for(const name of ['renderMatch','renderHistory','renderResultsTournaments','renderResultsSeries','renderStats','renderTournament','renderPlayers','renderLive','updateLiveNavStatus','startLiveHeartbeat','stopLiveHeartbeat','autosaveCurrent','removeDeviceActiveMatch','removeActiveMatchRecovery','saveDeviceActiveMatch','saveData','showScreen'])c[name]=(...args)=>ui.push([name,c.cloudUid,...args.map(x=>typeof x==='object'?x?.id:x)]);
 c.window.renderModernHome=()=>ui.push(['dashboard',c.cloudUid]);
 vm.createContext(c);require('./local-persistence.cjs').install(c,source);if(!old)require('./match-write.cjs').install(c,source);
 c.window.MatchesReadRepository=require('../../assets/js/matches-read-repository.js');c.window.MatchesLoadController=require('../../assets/js/matches-load-controller.js');if(old){const legacy={module:{exports:{}}};vm.createContext(legacy);vm.runInContext(baseline.controller,legacy);c.window.MatchesLoadController=legacy.module.exports;}
 for(const name of ['secureMatchesReader','secureMatchesLoader']){const a=source.indexOf('  const '+name+'='),b=source.indexOf('\n  });',a);vm.runInContext(source.slice(a,b+6),c);}
 for(const name of ['secureMatchRequest','saveSecureMatch','deleteSecureMatch','secureMatchConfirmationRequest','respondToInboxMatchConfirmation','loadSecureMatches','saveActiveMatchCloudBackupNow','removeActiveMatchCloudBackup','persistFinishedMatch','autoFinalizeTournamentMatch','window.deleteTestMatchCompletely','playerOperationContext','mergePlayerProfiles'])vm.runInContext(old&&baseline.functions[name]?baseline.functions[name]:topFunction(source,name),c);
 return {c,calls,ui,store,set response(fn){response=fn;},change(uid='B',extra={}){c.cloudUid=uid;c.cloudIdToken='synthetic-'+uid;c.cloudSessionGeneration++;c.data={matches:[],players:{},tournaments:[],deletedMatchIds:[],currentMatch:null};Object.assign(c,extra);},report:()=>({calls,ui,cache:store.get('db')?JSON.parse(store.get('db')):null})};
}

module.exports={harness,source,game,deferred,tick};
