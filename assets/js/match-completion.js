// Local completion receipts only. No network, server fields, credentials or automatic replay.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MatchCompletion=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
const clone=value=>JSON.parse(JSON.stringify(value));
const code=e=>String(e?.code||e?.message||'').match(/^(?:MATCH_SECURE|TOURNAMENT_SECURE|TOURNAMENT_RESULT|TOURNAMENT_ETAG|LEAGUE|COMPLETION|NO_AUTH|MATCHES_IDENTITY|STREAM_CLEANUP|BACKUP_WRITE)(?:_[A-Z0-9]+)*/)?.[0]||'OPERATION_FAILED';
const key=(owner,id)=>JSON.stringify([owner.uid,id]);
function create(o){
  const jobs=new Map();let known=null;
  function read(){
    const entries=[];
    for(const id of o.ids()){
      const raw=o.read(id);if(raw===null)continue;const entry=JSON.parse(raw);
      if(entry?.version!==1||entry.attemptId!==id||!entry.owner?.uid||!entry.id||entry.snapshot?.id!==entry.id||!entry.stages||!entry.diagnostics||!['NOT_COMMITTED','COMMITTED','UNKNOWN'].includes(entry.primary?.state))throw Error('COMPLETION_RECORD_INVALID');
      entries.push(entry);
    }
    known=entries;return known;
  }
  async function persist(job){
    if(job.released||!job.operation.current())return false;
    if(!job.entry.attemptId){job.persistenceError='COMPLETION_UUID_UNAVAILABLE';job.entry.diagnostics.workflow=job.persistenceError;return false;}
    let phase='read';
    try{
      const id=job.entry.attemptId,old=o.read(id);
      if(old){const previous=JSON.parse(old);if(previous.attemptId!==id||key(previous.owner,previous.id)!==key(job.entry.owner,job.entry.id))throw Error('COMPLETION_LOCAL_CONFLICT');}
      const raw=JSON.stringify(job.entry);phase='write';await o.write(id,raw,job.operation.current,!job.persisted);if(!job.operation.current())return false;phase='readback';if(o.read(id)!==raw)throw Error('COMPLETION_BACKUP_READBACK_FAILED');
      known=null;job.persisted=true;job.persistenceError='';return true;
    }catch(e){
      const names=['QuotaExceededError','SecurityError','AbortError','UnknownError','ReadbackError','SyntaxError','DataCloneError','VersionError','NotFoundError','TransactionInactiveError','InvalidAccessError','TypeError'];
      const name=names.includes(e?.name)?e.name:names.includes(e?.message)?e.message:e?.message==='COMPLETION_BACKUP_READBACK_FAILED'?'ReadbackError':'StorageError';
      const d=e?.storage||{backend:'localStorage',phase,name,chars:JSON.stringify(job.entry).length};
      job.entry.diagnostics.storage={backend:['indexedDB','localStorage'].includes(d.backend)?d.backend:'storage',phase:String(d.phase).replace(/[^a-z/-]/gi,'').slice(0,40),name:String(d.name).replace(/[^a-z]/gi,'').slice(0,32),chars:Number(d.chars)||0};
      job.persistenceError=e?.storage?code(e):'COMPLETION_STORAGE_'+(name==='QuotaExceededError'?'QUOTA':name==='SecurityError'?'DENIED':name==='ReadbackError'?'READBACK':'UNAVAILABLE');return false;
    }
  }
  function result(job){return {entry:clone(job.entry),done:job.done===true,persistenceError:job.persistenceError||'',current:job.operation.current};}
  function find(snapshot){
    if(!snapshot?.id)return null;
    for(const job of jobs.values())if(job.entry.id===snapshot.id&&!job.released&&!job.done)return job.entry;
    return (known||read()).find(e=>e.id===snapshot.id)||null;
  }
  function list(){
    const who=o.identity();if(!who.authenticated||!who.uid||!who.emailVerified)return [];
    let stored;try{stored=read();}catch(e){if(![...jobs.values()].some(j=>!j.released&&key(j.entry.owner,j.entry.id)===key(who,j.entry.id)))throw e;stored=[];}
    const entries=new Map(stored.filter(e=>key(e.owner,e.id)===key(who,e.id)).map(e=>[e.attemptId,e]));
    for(const job of jobs.values())if(!job.released&&key(job.entry.owner,job.entry.id)===key(who,job.entry.id)&&!job.done)entries.set(job.entry.attemptId||job.entry.id,job.entry);
    return [...entries.values()].filter(e=>!o.canView||o.canView(e)).map(clone);
  }
  function run(snapshot,operation,work){
    const who=o.identity(),id=key(who,snapshot.id),existing=jobs.get(id);
    if(existing&&!existing.released)return existing.promise;
    let attemptId=null;try{attemptId=o.uuid();}catch(e){}
    const job={operation,running:true,done:false,persistenceError:'',entry:{version:1,attemptId,id:snapshot.id,owner:{uid:who.uid,profileId:who.profileId||''},createdAt:new Date(o.now()).toISOString(),snapshot:clone(snapshot),primary:{state:'NOT_COMMITTED',sendStarted:false,httpStatus:null},stages:{local:'NOT_RUN',tournament:'NOT_RUN',league:'NOT_RUN',cleanup:'NOT_RUN'},diagnostics:{}}};
    // Reserve the entire operation before authorization or opening a confirmation dialog.
    job.promise=Promise.resolve().then(async()=>{
      try{
        operation.check();
        if(!who.authenticated||!who.uid||!who.emailVerified)throw Error('NO_AUTH');
        await o.ready?.();operation.check();
        const records=read(),foreign=records.find(e=>e.id===snapshot.id&&e.owner.uid!==who.uid);
        if(foreign){job.entry.diagnostics.workflow='COMPLETION_OTHER_OWNER_PENDING';return result(job);}
        const stored=records.find(e=>key(e.owner,e.id)===id);
        if(stored){job.entry=clone(stored);return result(job);}
        if(!await persist(job))return result(job);
        await work(job);
      }catch(e){job.entry.diagnostics.workflow=code(e);if(operation.current())await persist(job);}
      return result(job);
    }).finally(()=>{job.running=false;});jobs.set(id,job);return job.promise;
  }
  async function prepare(job,payload){job.operation.check();job.entry.snapshot=clone(payload);if(!await persist(job))throw Error('COMPLETION_BACKUP_UNAVAILABLE');}
  async function sending(job){
    job.operation.check();job.entry.primary={state:'UNKNOWN',sendStarted:true,httpStatus:null};
    if(!await persist(job)){job.entry.primary={state:'NOT_COMMITTED',sendStarted:false,httpStatus:null};throw Error('COMPLETION_BACKUP_UNAVAILABLE');}
  }
  async function responded(job,status){
    job.entry.primary={state:status>=200&&status<300?'COMMITTED':[400,401,403,404,412,422].includes(status)?'NOT_COMMITTED':'UNKNOWN',sendStarted:true,httpStatus:status};
    await persist(job); // A local storage failure must never erase actual HTTP evidence.
  }
  async function stage(job,name,action){
    job.operation.check();job.entry.stages[name]='RUNNING';if(!await persist(job))return false;job.operation.check();
    try{await action();job.operation.check();job.entry.stages[name]='OK';}
    catch(e){job.entry.stages[name]=/_(?:400|401|403|404|412)(?:\b|:)/.test(e?.message||'')?'FAILED':'UNKNOWN';job.entry.diagnostics[name]=code(e);await persist(job);return false;}
    return persist(job);
  }
  async function remove(entry,operation){
    operation.check();const raw=o.read(entry.attemptId);
    if(raw){const current=JSON.parse(raw);if(current.attemptId!==entry.attemptId||key(current.owner,current.id)!==key(entry.owner,entry.id))throw Error('COMPLETION_LOCAL_CONFLICT');}
    await o.remove(entry.attemptId,operation.current);operation.check();if(o.read(entry.attemptId)!==null)throw Error('COMPLETION_REMOVE_UNVERIFIED');known=null;
  }
  async function finish(job){
    job.operation.check();await remove(job.entry,job.operation);job.done=true;
  }
  async function release(entry,operation){
    const who=o.identity(),job=jobs.get(key(entry.owner,entry.id)),stored=read().find(e=>e.attemptId===entry.attemptId);
    const allowed=e=>e&&e.attemptId&&!e.diagnostics.backup&&e.diagnostics.workflow!=='COMPLETION_OTHER_OWNER_PENDING'&&(e.primary.state==='NOT_COMMITTED'||e.primary.state==='COMMITTED'&&e.snapshot.status==='incomplete'&&e.stages.cleanup==='OK');
    if(o.canView&&!o.canView(entry)||key(entry.owner,entry.id)!==key(who,entry.id)||!allowed(entry)||job?.running||job&&!allowed(job.entry)||stored&&!allowed(stored))throw Error('COMPLETION_RELEASE_FORBIDDEN');
    await remove(entry,operation);if(job)job.released=true;
  }
  function forgetDone(entry){const id=key(entry.owner,entry.id),job=jobs.get(id);if(job?.done&&job.entry.attemptId===entry.attemptId)jobs.delete(id);}
  return Object.freeze({invalidate:()=>{known=null;},diagnostics:()=>({jobs:jobs.size}),forgetDone,run,prepare,sending,responded,stage,finish,release,find,list,result,persist,code});
}
return Object.freeze({create});
});
