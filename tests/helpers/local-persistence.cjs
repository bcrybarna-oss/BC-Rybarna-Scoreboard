'use strict';
const vm=require('node:vm');
const installed=new WeakSet();
function install(context,source){
 if(installed.has(context))return;
 const start=source.indexOf('  const localPersistence=window.LocalPersistenceRepository.create({');if(start<0)return; // Historical harness only.
 const end=source.indexOf('\n  });',start);if(end<0)throw Error('Missing production local persistence wiring');
 for(const [key,value]of Object.entries({DB_KEY:'db',CLOUD_LOCAL_TS_KEY:'ts',CLOUD_BACKUP_KEY:'backup',LOCAL_ACTIVE_MATCH_KEY:'pointer',LOCAL_ACTIVE_MATCHES_KEY:'active',LOCAL_ACTIVE_MATCH_RECOVERY_KEY:'recovery'}))if(!(key in context))context[key]=value;
 context.window=context.window||{};context.window.LocalPersistenceRepository=require('../../assets/js/local-persistence-repository.js');
 vm.runInContext(source.slice(start,end+6),context);installed.add(context);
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
