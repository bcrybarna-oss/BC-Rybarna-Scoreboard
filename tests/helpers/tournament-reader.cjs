'use strict';
const vm=require('node:vm');
function install(context,source){
  const start=source.indexOf('  const secureTournamentReader=window.TournamentReadRepository.create({');
  if(start<0)return; // Historical baseline harness only; never a production fallback.
  const end=source.indexOf('\n  });',start);if(end<0)throw Error('Missing production tournament reader wiring');
  context.window=context.window||{};context.window.TournamentReadRepository=require('../../assets/js/tournament-read-repository.js');
  vm.runInContext(source.slice(start,end+6),context);
}
module.exports={install};
