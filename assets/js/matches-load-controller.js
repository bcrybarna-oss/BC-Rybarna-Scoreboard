// The collection and individual reads share a session and confirmed-write revision.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MatchesLoadController=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  let pending=null,revision=0;
  function readScope(){
    const identity=JSON.stringify(o.identity()),startedRevision=revision;
    const current=()=>JSON.stringify(o.identity())===identity&&startedRevision===revision;
    return {current,cacheScope:JSON.stringify([identity,startedRevision])};
  }
  function load(){
    if(pending?.current())return pending.promise;
    const {current,cacheScope}=readScope();
    const job={current,promise:null};
    job.promise=Promise.resolve().then(()=>read(current,cacheScope)).finally(()=>{if(pending===job)pending=null;});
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
  // The card owns selection and cancellation. Only normalize the fresh response in memory.
  function detailRequest(id,selected){
    const scope=readScope();
    const current=()=>selected()&&scope.current()&&o.authenticated();
    async function readDetail(){
      if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,768}$/.test(id))throw Error('MATCH_INVALID');
      if(!current())throw Error('MATCHES_IDENTITY_CHANGED');
      const m=await o.readById(id,{current});
      if(!current())throw Error('MATCHES_IDENTITY_CHANGED');
      if(m===null)throw Error('MATCH_NOT_FOUND');
      if(!m||typeof m!=='object'||Array.isArray(m)||m.id!==id)throw Error('MATCH_INVALID');
      o.repair([m]);
      o.normalize(m);
      return m;
    }
    return {id,current,read:readDetail};
  }
  // Only a confirmed, still-current mutation calls this; no network, retry or second datastore.
  function invalidate(){revision++;pending=null;}
  return Object.freeze({load,detailRequest,invalidate});
}
return Object.freeze({create});
});
