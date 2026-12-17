'use strict';
const {topFunction}=require('./source-functions.cjs'),base=require('../fixtures/completion-durable-main-41e6b06.json');
// Restore only the explicitly changed completion seams for older immutable whole-source comparisons.
function restore(source){
 let s=require('./tournament-mutation-source.cjs').restore(source);
 for(const [name,old] of Object.entries(base.functions))s=s.replace(topFunction(s,name),old);
 const a=s.indexOf("  if(!window.CompletionPersistenceRepository?.create)"),b=s.indexOf('\n',s.indexOf('  const matchCompletion=',a));
 if(a<0||b<a)throw Error('Missing durable completion wiring');s=s.slice(0,a)+base.wiring+s.slice(b);
 return s.replace(/<script src="assets\/js\/completion-persistence-repository[^\n]*\n/,'');
}
module.exports={restore};
