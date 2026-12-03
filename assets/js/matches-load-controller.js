// Owns the complete collection-load operation; all effects and domain rules are explicit app adapters.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MatchesLoadController=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  let pending=null;
  function load(){
    if(pending?.current())return pending.promise;
    const {generation,uid}=o.identity();
    const current=()=>{const identity=o.identity();return identity.generation===generation&&identity.uid===uid;};
    const job={current,promise:null};
    job.promise=Promise.resolve().then(()=>read(current)).finally(()=>{if(pending===job)pending=null;});
    pending=job;
    return job.promise;
  }
  async function read(current){
    const raw=await o.readCollection({current})||{};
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
  return Object.freeze({load});
}
return Object.freeze({create});
});
