'use strict';
const vm=require('node:vm');
const installed=new WeakSet();
function install(context,source){
 if(installed.has(context))return;
 const overlay=source.includes('  const TOURNAMENT_CACHE_KEY=');
 const start=source.indexOf(overlay?'  const TOURNAMENT_CACHE_KEY=':'  const localPersistence=window.LocalPersistenceRepository.create({');if(start<0)return; // Historical harness only.
 const end=overlay?source.indexOf('  if(!window.MatchCompletion',start):source.indexOf('\n  });',start)+6;if(end<start)throw Error('Missing production local persistence wiring');
 for(const [key,value]of Object.entries({DB_KEY:'db',CLOUD_LOCAL_TS_KEY:'ts',CLOUD_BACKUP_KEY:'backup',LOCAL_ACTIVE_MATCH_KEY:'pointer',LOCAL_ACTIVE_MATCHES_KEY:'active',LOCAL_ACTIVE_MATCH_RECOVERY_KEY:'recovery',LOCAL_MATCH_COMPLETION_KEY:'completion'}))if(!(key in context))context[key]=value;
 context.window=context.window||{};context.window.LocalPersistenceRepository=require('../../assets/js/local-persistence-repository.js');
 vm.runInContext(source.slice(start,end),context);
 if(overlay)vm.runInContext(require('./source-functions.cjs').topFunction(source,'persistTournamentCache'),context);
 if(source.includes('  const matchCompletion=')){
  // Node harness keeps its existing in-memory storage; real IndexedDB is exercised in the browser.
  context.completionPageActive=true;
  vm.runInContext('const completionPersistence={ready:async()=>{},ids:()=>localPersistence.listCompletionIds(),read:id=>localPersistence.readCompletionRaw(id),write:(id,v)=>localPersistence.writeCompletionRaw(id,v),remove:id=>localPersistence.removeCompletion(id)};',context);
  context.window.MatchCompletion=require('../../assets/js/match-completion.js');context.crypto=context.crypto||require('node:crypto').webcrypto;
  const {topFunction}=require('./source-functions.cjs'),wiring=source.match(/  const matchCompletion=[^\n]+/)[0];
  vm.runInContext(wiring+'\n'+source.match(/  const activeMatchBackupFlights=new Set\(\);/)[0]+'\n'+topFunction(source,'matchCompletionBlocks'),context);
  context.syncMatchCompletionUI=()=>{};context.showMatchCompletionOutcome=outcome=>{context.completionOutcomes=context.completionOutcomes||[];context.completionOutcomes.push(outcome);};
 }
 installed.add(context);
}
// Exact permitted transport substitution, not an exemption from source parity.
function expectedTransport(source){
 for(const [key,name]of [['DB_KEY','Data'],['CLOUD_LOCAL_TS_KEY','Revision'],['CLOUD_BACKUP_KEY','Backup'],['LOCAL_ACTIVE_MATCH_KEY','ActivePointer'],['LOCAL_ACTIVE_MATCHES_KEY','ActiveMatches'],['LOCAL_ACTIVE_MATCH_RECOVERY_KEY','ActiveRecovery']]){
  source=source.replace(new RegExp('(?:window\\.)?localStorage\\.getItem\\('+key+'\\)','g'),'localPersistence.read'+name+'Raw()');
  source=source.replace(new RegExp('(?:window\\.)?localStorage\\.setItem\\('+key+',\\s*','g'),'localPersistence.write'+name+'Raw(');
 }
 return source.replaceAll('localStorage.removeItem(LOCAL_ACTIVE_MATCH_KEY)','localPersistence.removeActivePointer()');
}
module.exports={install,expectedTransport};
