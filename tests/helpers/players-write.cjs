'use strict';
const vm=require('node:vm');
function install(context,source){
 const start=source.indexOf('  const securePlayersWriter=window.PlayersWriteRepository.create({');
 if(start<0)return; // Immutable historical baselines predate this production module.
 const end=source.indexOf('\n  });',start);if(end<0)throw Error('Missing production players writer wiring');
 context.window=context.window||{};
 context.window.PlayersWriteRepository=require('../../assets/js/players-write-repository.js');
 vm.runInContext(source.slice(start,end+6),context);
  require('./tournament-reader.cjs').installMutations(context,source);
}
module.exports={install};
