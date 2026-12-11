// Completion-only durable transport. Full receipts stay in IndexedDB; legacy receipts remain readable.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CompletionPersistenceRepository=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function failure(error,backend,phase,bytes=0){
  const names=['QuotaExceededError','SecurityError','AbortError','UnknownError','InvalidStateError','ConstraintError','TimeoutError','ReadbackError','SyntaxError','DataCloneError','VersionError','NotFoundError','TransactionInactiveError','InvalidAccessError','TypeError','DataError'];
  const name=names.includes(error?.name)?error.name:names.includes(error?.message)?error.message:'StorageError';
  const e=Error('COMPLETION_STORAGE_'+(name==='QuotaExceededError'?'QUOTA':name==='ReadbackError'?'READBACK':name==='SecurityError'?'DENIED':name==='ConstraintError'?'CONFLICT':'UNAVAILABLE'));
  e.storage={backend,phase,name,chars:bytes};return e;
}
function create(o){
  let db=null,channel=null,pending=null,loaded=false,error=null,epoch=0,records=new Map();
  const legacy=o.legacy,timeout=o.timeoutMs||10000;
  function local(phase,fn,bytes=0){try{return fn();}catch(e){throw failure(e,'localStorage',phase,bytes);}}
  function check(current,e=epoch){if(e!==epoch||!loaded)throw failure(null,'indexedDB','closed');if(current&&!current())throw Error('MATCHES_IDENTITY_CHANGED');}
  function transaction(mode,action){return new Promise((resolve,reject)=>{
    let tx,result,problem;const timer=setTimeout(()=>{problem=Object.assign(Error(),{name:'TimeoutError'});try{tx?.abort();}catch(e){}reject(problem);},timeout);
    try{tx=db.transaction('receipts',mode,{durability:'strict'});if(mode==='readwrite'&&tx.durability!=='strict'){tx.abort();throw Object.assign(Error(),{name:'InvalidStateError'});}}catch(e){clearTimeout(timer);reject(e);return;}
    tx.oncomplete=()=>{clearTimeout(timer);resolve(result);};tx.onabort=tx.onerror=()=>{clearTimeout(timer);reject(problem||tx.error||Error());};
    const stop=e=>{problem=e;tx.abort();};try{action(tx.objectStore('receipts'),value=>{result=value;},stop);}catch(e){stop(e);}
  });}
  function open(){return new Promise((resolve,reject)=>{
    let request,settled=false,absent=false;const timer=setTimeout(()=>{settled=true;reject(Object.assign(Error(),{name:'TimeoutError'}));},timeout);
    try{request=o.indexedDB().open(o.name||'bc-rybarna-completion-v1',1);}catch(e){clearTimeout(timer);reject(e);return;}
    request.onupgradeneeded=event=>{if(o.readOnly){absent=event.oldVersion===0;request.transaction.abort();return;}const store=request.result.createObjectStore('receipts',{keyPath:'attemptId'});store.createIndex('matchId','matchId',{unique:true});};
    request.onerror=request.onblocked=()=>{settled=true;clearTimeout(timer);if(absent){resolve(null);return;}reject(request.error||Object.assign(Error(),{name:'InvalidStateError'}));};
    request.onsuccess=()=>{clearTimeout(timer);if(settled){request.result.close();return;}settled=true;resolve(request.result);};
  });}
  function refresh(){
    if(pending)return pending;const e=epoch;let phase='open';
    const task=(async()=>{try{
      if(!db){const opened=await open();if(e!==epoch){opened?.close();throw Error();}db=opened;if(db)db.onversionchange=close;}
      if(o.channel&&!channel){channel=o.channel();channel.onmessage=()=>{const observed=epoch;Promise.resolve(pending).catch(()=>{}).then(()=>{if(observed===epoch)return refresh();}).catch(()=>{});};}
      phase='read';const rows=db?await transaction('readonly',(s,done)=>{s.getAll().onsuccess=q=>done(q.target.result);}):[];if(e!==epoch)throw Error();
      // An unreadable legacy inventory could hide an old UNKNOWN operation: fail closed.
      local('inventory',()=>legacy.ids());records=new Map(rows.map(r=>[r.attemptId,r]));loaded=true;error=null;
    }catch(err){const problem=err.storage?err:failure(err,'indexedDB',phase);if(e===epoch){loaded=false;error=problem;}throw problem;}
    finally{if(pending===task)pending=null;if(e===epoch)o.changed?.();}})();pending=task;return task;
  }
  function ready(){return refresh();}
  function ids(){if(!loaded)throw error||failure(null,'indexedDB','loading');const old=local('inventory',()=>legacy.ids());return [...new Set([...old,...records.keys()])];}
  function read(id){
    if(!loaded)throw error||failure(null,'indexedDB','loading');
    const r=records.get(id),old=local('read',()=>legacy.read(id));
    if(r&&old&&old!==r.raw)throw Error('COMPLETION_LOCAL_CONFLICT');
    return r?r.raw:old;
  }
  async function write(id,raw,current,create=!records.has(id)){
    if(o.readOnly)throw Error('COMPLETION_MAINTENANCE_READ_ONLY');
    const e=epoch;check(current,e);const entry=JSON.parse(raw);
    if(entry.attemptId!==id||!entry.owner?.uid||!entry.id||entry.snapshot?.id!==entry.id)throw failure({name:'DataError'},'indexedDB','validate',raw.length);
    if(local('read',()=>legacy.read(id))!==null)throw Error('COMPLETION_LOCAL_CONFLICT');
    let phase='write';
    try{
      await transaction('readwrite',(s,done,stop)=>{s.index('matchId').get(entry.id).onsuccess=q=>{try{
        const previous=q.target.result;
        if(create&&previous||!create&&!previous||previous&&(previous.attemptId!==id||JSON.parse(previous.raw).owner.uid!==entry.owner.uid)){stop(Object.assign(Error(),{name:'ConstraintError'}));return;}
        s.put({attemptId:id,matchId:entry.id,raw});
      }catch(err){stop(err);}};});
      if(e===epoch)channel?.postMessage({type:'changed'});
      phase='readback';const row=await transaction('readonly',(s,done)=>{s.get(id).onsuccess=q=>done(q.target.result);});
      if(row?.raw!==raw)throw Object.assign(Error(),{name:'ReadbackError'});
      records.set(id,row);check(current,e);
    }catch(err){if(err.storage||/^MATCHES_|^COMPLETION_/.test(err.message))throw err;throw failure(err,'indexedDB',phase,raw.length);}
  }
  async function remove(id,current){
    if(o.readOnly)throw Error('COMPLETION_MAINTENANCE_READ_ONLY');
    const e=epoch;check(current,e);const row=records.get(id);
    if(!row){local('remove',()=>legacy.remove(id));if(local('readback',()=>legacy.read(id))!==null)throw failure({name:'ReadbackError'},'localStorage','remove-readback');return;}
    if(local('read',()=>legacy.read(id))!==null)throw Error('COMPLETION_LOCAL_CONFLICT');
    try{
      await transaction('readwrite',(s,done,stop)=>{s.get(id).onsuccess=q=>{try{
        if(q.target.result?.raw!==row.raw){stop(Object.assign(Error(),{name:'ConstraintError'}));return;}s.delete(id);
      }catch(err){stop(err);}};});
      if(e===epoch)channel?.postMessage({type:'changed'});
      const removed=await transaction('readonly',(s,done)=>{s.get(id).onsuccess=q=>done(q.target.result);});
      if(removed!==undefined)throw Object.assign(Error(),{name:'ReadbackError'});
      records.delete(id);check(current,e);
    }catch(err){if(err.storage||/^MATCHES_/.test(err.message))throw err;throw failure(err,'indexedDB','remove/readback');}
  }
  function close(){epoch++;loaded=false;pending=null;db?.close();db=null;channel?.close();channel=null;o.changed?.();}
  refresh().catch(()=>{});
  return Object.freeze({ready,ids,read,write,remove,close});
}
return Object.freeze({create,failure});
});
