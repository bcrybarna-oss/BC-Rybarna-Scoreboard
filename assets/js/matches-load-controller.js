// Owns the complete collection-load operation; all effects and domain rules are explicit app adapters.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MatchesLoadController=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  let pending=null,revision=0;
  function load(){
    if(pending?.current())return pending.promise;
    const identity=JSON.stringify(o.identity()),startedRevision=revision;
    const current=()=>JSON.stringify(o.identity())===identity&&startedRevision===revision;
    const job={current,promise:null};
    job.promise=Promise.resolve().then(()=>read(current,JSON.stringify([identity,startedRevision]))).finally(()=>{if(pending===job)pending=null;});
    pending=job;
    return job.promise;
  }
  async function read(current,cacheScope){
    const raw=await o.readCollection({current,cacheScope})||{};
    if(!current()||!o.authenticated())throw new Error('MATCHES_IDENTITY_CHANGED');
    o.publish(Object.values(raw).filter(Boolean));
    const compatibilityRepaired=o.repair(o.matches());
    o.matches().forEach(m=>o.normalize(m));
    if(compatibilityRepaired&&o.isAdmin())o.repairCandidates(o.matches()).forEach(m=>o.repairWrite(m,{current}).catch(e=>o.repairError(e)));
    try{o.cache();}catch(e){}
    o.schedule(()=>{if(current()&&o.authenticated())o.confirm();},80);
    try{o.render();}catch(e){}
    return o.matches();
  }
  // Only a confirmed, still-current mutation calls this; no network, retry or second datastore.
  function invalidate(){revision++;pending=null;}
  return Object.freeze({load,invalidate});
}
return Object.freeze({create});
});
