'use strict';
const vm=require('node:vm'),{create}=require('../../assets/js/app-data-read-repository.js');
function install(context,source){
 require('./local-persistence.cjs').install(context,source);
 const start=source.indexOf('  const secureAppDataReader=window.AppDataReadRepository.create({');
 if(start<0)return; // Historical source harness only.
 const end=source.indexOf('\n  });',start);if(end<0)throw Error('Missing production appData reader wiring');
 context.window=context.window||{};context.window.AppDataReadRepository={create};
 vm.runInContext(source.slice(start,end+6),context);
 const syncStart=source.indexOf('  const appDataSync=window.AppDataSyncController.create({');
 if(syncStart>=0){
  const syncEnd=source.indexOf('\n  });',syncStart);if(syncEnd<0)throw Error('Missing production appData sync wiring');
  context.window.AppDataSyncController=require('../../assets/js/app-data-sync-controller.js');
  vm.runInContext(source.slice(syncStart,syncEnd+6),context);
 }

}
// Adapt existing synthetic HTTP fixtures to the new raw-read boundary; no production fallback.
function pollOptions(options){
 const repo=create({url:()=>options.url(),now:()=>123,fetch:(...args)=>options.fetch(...args)});
 options.read=request=>repo.read(request);
 return options;
}
module.exports={install,pollOptions};
