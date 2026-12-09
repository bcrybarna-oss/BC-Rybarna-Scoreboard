'use strict';
const vm=require('node:vm');
// Load the exact production instance wiring into focused VM harnesses; old baseline fixtures have no module.
function install(context,source){
 require('./local-persistence.cjs').install(context,source);
 require('./match-write.cjs').install(context,source);
  const start=source.indexOf('  const secureMatchesReader=window.MatchesReadRepository.create({');
  if(start<0)return;
  const end=source.indexOf('\n  });',start);
  if(end<0)throw Error('Missing production MatchesReadRepository wiring');
  context.window=context.window||{};
  context.window.MatchesReadRepository=require('../../assets/js/matches-read-repository.js');
  vm.runInContext(source.slice(start,end+6),context);
  const loader=source.indexOf('  const secureMatchesLoader=window.MatchesLoadController.create({');
  if(loader>=0){
    const stop=source.indexOf('\n  });',loader);
    if(stop<0)throw Error('Missing production MatchesLoadController wiring');
    context.window.MatchesLoadController=require('../../assets/js/matches-load-controller.js');
    vm.runInContext(source.slice(loader,stop+6),context);
  }
}
module.exports={install};
