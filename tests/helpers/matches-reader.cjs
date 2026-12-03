'use strict';
const vm=require('node:vm');
// Load the exact production instance wiring into focused VM harnesses; old baseline fixtures have no module.
function install(context,source){
  const start=source.indexOf('  const secureMatchesReader=window.MatchesReadRepository.create({');
  if(start<0)return;
  const end=source.indexOf('\n  });',start);
  if(end<0)throw Error('Missing production MatchesReadRepository wiring');
  context.window=context.window||{};
  context.window.MatchesReadRepository=require('../../assets/js/matches-read-repository.js');
  vm.runInContext(source.slice(start,end+6),context);
}
module.exports={install};
