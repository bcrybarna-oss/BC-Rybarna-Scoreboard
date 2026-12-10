'use strict';
const fs=require('node:fs'),vm=require('node:vm'),{topFunction}=require('./source-functions.cjs'),base=require('../fixtures/results-selectors-main-5a346f0.json');
const source=fs.readFileSync(require('node:path').join(__dirname,'../../index.html'),'utf8');
function load(data,before=false){let id=0;const c={data,tournamentGuestDrafts:[],uid:()=> 'generated-'+(++id),window:{ResultsSelectors:require('../../assets/js/results-selectors.js')}};vm.createContext(c);
 for(const name of [...base.deps.filter(n=>n!=='uid'),'tournamentHasGroups','playerDisplayName','tournamentMatchIsGroupMatch','tournamentStageForMatch','tournamentRoundContainingMatch'])vm.runInContext(topFunction(source,name),c);
 if(!before){const a=source.indexOf('  const resultsSelectors='),b=source.indexOf('\n  });',a);vm.runInContext(source.slice(a,b+6),c);}
 for(const[name,fn]of Object.entries(base.functions))vm.runInContext(before?fn:topFunction(source,name),c);
 return c;
}
module.exports={load};
