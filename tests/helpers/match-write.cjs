'use strict';
const vm=require('node:vm'),{topFunction}=require('./source-functions.cjs'),installed=new WeakSet();
function install(c,source){
 if(installed.has(c)||!source.includes('  function matchWriteOperation('))return;
 for(const[key,value]of Object.entries({cloudUid:'',cloudAuthenticated:false,cloudEmailVerified:false,currentUserRole:'player',currentUserPlayerId:null,cloudSessionGeneration:0,resultConfirmationOperation:null,pendingOwnResultConfirmationResolve:null,pendingInboxConfirmationMatchId:null,activeMatchCloudSaveTimer:null,liveMatchSendTimer:null,clearTimeout:()=>{},stopTimer:()=>{},stopLiveHeartbeat:()=>{}}))if(!(key in c))c[key]=value;
 if(vm.runInContext('typeof secureSeriesIdentity',c)==='undefined'){
  const identity=source.match(/  const secureSeriesIdentity=\(\)=>\(\{[^\n]+\}\);/);if(!identity)throw Error('Missing production identity');vm.runInContext(identity[0],c);
 }
 vm.runInContext(topFunction(source,'matchWriteOperation')+'\n'+topFunction(source,'syncMatchWriteUI'),c);
 if(source.includes('  const secureMatchesWriter=')){
  c.window=c.window||{};c.window.MatchesWriteRepository=require('../../assets/js/matches-write-repository.js');
  const start=source.indexOf('  const secureMatchesWriter='),end=source.indexOf('\n  });',start);vm.runInContext(source.slice(start,end+6),c);
 }
 installed.add(c);
}
module.exports={install};
