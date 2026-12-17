// Tournament-only unresolved operations. No Auth, HTTP, replay or completion-store access.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TournamentMutationPersistence=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  let connection=null;
  const timeout=o.timeoutMs||10000;
  const error=()=>Error('TOURNAMENT_DURABLE_STORAGE_UNAVAILABLE');
  async function database(){
    if(!connection)connection=new Promise((resolve,reject)=>{
      let request,settled=false;const timer=setTimeout(()=>{settled=true;reject(error());},timeout);
      try{request=o.indexedDB().open('bc-rybarna-tournament-mutations-v1',1);}catch(e){clearTimeout(timer);reject(error());return;}
      request.onupgradeneeded=()=>request.result.createObjectStore('operations',{keyPath:'tournamentId'});
      request.onerror=request.onblocked=()=>{settled=true;clearTimeout(timer);reject(error());};
      request.onsuccess=()=>{clearTimeout(timer);if(settled){request.result.close();return;}const db=request.result;db.onversionchange=()=>{db.close();connection=null;};resolve(db);};
    });
    return connection;
  }
  async function transaction(mode,action){
    const db=await database();
    return new Promise((resolve,reject)=>{
      let tx,result,problem;const timer=setTimeout(()=>{try{tx?.abort();}catch(e){}reject(error());},timeout);
      try{tx=db.transaction('operations',mode,{durability:'strict'});if(mode==='readwrite'&&tx.durability!=='strict'){tx.abort();throw error();}}
      catch(e){clearTimeout(timer);reject(error());return;}
      tx.oncomplete=()=>{clearTimeout(timer);resolve(result);};tx.onabort=tx.onerror=()=>{clearTimeout(timer);reject(problem||error());};
      try{action(tx.objectStore('operations'),v=>{result=v;},e=>{problem=e;tx.abort();});}catch(e){problem=e;tx.abort();}
    });
  }
  function validate(r){
    if(r?.version!==1||!['UNRESOLVED','RELOAD_REQUIRED'].includes(r.state)||typeof r.operationId!=='string'||!r.operationId||typeof r.tournamentId!=='string'||!r.tournamentId||typeof r.owner?.uid!=='string'||!r.owner.uid||typeof r.owner.profileId!=='string'||!['PUT','PATCH','DELETE'].includes(r.method)||typeof r.expectedEtag!=='string'||!r.expectedEtag||typeof r.createdAt!=='string'||r.draft?.id!==r.tournamentId)throw error();
    return r;
  }
  async function pending(){return (await transaction('readonly',(s,done)=>{s.getAll().onsuccess=e=>done(e.target.result);})).map(validate);}
  async function prepare(input){
    // Whitelist own metadata; the exact proposed tournament preserves unknown server fields.
    const r=validate({version:1,state:'UNRESOLVED',operationId:input.operationId,tournamentId:input.tournamentId,owner:{uid:input.owner.uid,profileId:input.owner.profileId||''},method:input.method,expectedEtag:input.expectedEtag,createdAt:input.createdAt,draft:JSON.parse(JSON.stringify(input.draft))});
    const raw=JSON.stringify(r);
    await transaction('readwrite',(s,done,stop)=>{s.get(r.tournamentId).onsuccess=e=>{if(e.target.result){stop(Error('TOURNAMENT_DURABLE_PENDING'));return;}s.add(r);};});
    const saved=await transaction('readonly',(s,done)=>{s.get(r.tournamentId).onsuccess=e=>done(e.target.result);});
    if(JSON.stringify(saved)!==raw)throw error();
    return r;
  }
  async function finish(r){
    await transaction('readwrite',(s,done,stop)=>{s.get(r.tournamentId).onsuccess=e=>{
      const old=e.target.result;
      if(!old||old.state!=='UNRESOLVED'||old.operationId!==r.operationId||old.owner?.uid!==r.owner.uid||old.owner?.profileId!==r.owner.profileId){stop(Error('TOURNAMENT_DURABLE_PENDING'));return;}s.delete(r.tournamentId);
    };});
    const remaining=await transaction('readonly',(s,done)=>{s.get(r.tournamentId).onsuccess=e=>done(e.target.result);});
    if(remaining?.operationId===r.operationId)throw error();
  }
  async function resolutionTransition(r,state,current){
    validate(r);const expected=state==='RELOAD_REQUIRED'?'UNRESOLVED':'RELOAD_REQUIRED';
    const next=state?{version:1,state,operationId:r.operationId,tournamentId:r.tournamentId,owner:{uid:r.owner.uid,profileId:r.owner.profileId},method:r.method,expectedEtag:r.expectedEtag,createdAt:r.createdAt,draft:r.draft,manuallyClosedAt:new Date().toISOString()}:null;
    await transaction('readwrite',(s,done,stop)=>{s.get(r.tournamentId).onsuccess=e=>{
      try{
        if(!current()||r.state!==expected||JSON.stringify(e.target.result)!==JSON.stringify(r)){stop(Error('TOURNAMENT_RESOLUTION_CHANGED'));return;}
        if(next)s.put(next);else s.delete(r.tournamentId);
      }catch(e){stop(error());}
    };});
    const saved=await transaction('readonly',(s,done)=>{s.get(r.tournamentId).onsuccess=e=>done(e.target.result);});
    if(!current()||(next?JSON.stringify(saved)!==JSON.stringify(next):saved!==undefined))throw Error('TOURNAMENT_RESOLUTION_CHANGED');
    return next;
  }
  return Object.freeze({pending,prepare,finish,resolve:(r,current)=>resolutionTransition(r,'RELOAD_REQUIRED',current),refreshed:(r,current)=>resolutionTransition(r,null,current)});
}
return Object.freeze({create});
});
