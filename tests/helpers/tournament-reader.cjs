'use strict';
const vm=require('node:vm');
function installMutations(context,source){
 const start=source.indexOf('  // App-owned, per-owner tournament operations.');
 if(start<0||context.__tournamentMutationsInstalled)return;
 context.window=context.window||{};
 context.window.TournamentSeriesRepository=require('../../assets/js/tournament-series-repository.js');
 require('./tournament-persistence.cjs').install(context);
 vm.runInContext(source.slice(start,source.indexOf('  const tournamentReads=',start)),context);
 context.__tournamentMutationsInstalled=true;
}
function install(context,source){
 require('./local-persistence.cjs').install(context,source);
 require('./match-write.cjs').install(context,source);
  const start=source.indexOf('  const secureTournamentReader=window.TournamentReadRepository.create({');
  if(start<0)return; // Historical baseline harness only; never a production fallback.
  const end=source.indexOf('\n  });',start);if(end<0)throw Error('Missing production tournament reader wiring');
  context.window=context.window||{};context.window.TournamentReadRepository=require('../../assets/js/tournament-read-repository.js');
  vm.runInContext(source.slice(start,end+6),context);
  if(source.includes('  const secureTournamentWriter=')){
    context.window.TournamentWriteRepository=require('../../assets/js/tournament-write-repository.js');
    const writeStart=source.indexOf('  const secureTournamentWriter='),writeEnd=source.indexOf('\n  });',writeStart);vm.runInContext(source.slice(writeStart,writeEnd+6),context);
  }
  installMutations(context,source);
  const loadStart=source.indexOf('  const secureTournamentLoader=window.TournamentLoadController.create({');
  if(loadStart>=0){
    const loadEnd=source.indexOf('\n  });',loadStart);if(loadEnd<0)throw Error('Missing production tournament loader wiring');
    context.window.TournamentLoadController=require('../../assets/js/tournament-load-controller.js');
    vm.runInContext(source.slice(loadStart,loadEnd+6),context);
  }
}
module.exports={install,installMutations};
