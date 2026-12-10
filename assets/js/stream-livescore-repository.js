// HTTP transport only; stream/OBS decisions and Livescore lifetimes remain with their current owners.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.StreamLivescoreRepository=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  async function liveRequest(matchId,method,body=null){
    if(!matchId)throw new Error('LIVE_MATCH_INVALID');
    if(!await o.authorize())throw new Error('NO_AUTH');
    const opts={method,headers:{'Content-Type':'application/json'},cache:'no-store'};
    if(body!==null)opts.body=JSON.stringify(body);
    const r=await o.fetch(o.url('stream/liveMatches/'+matchId),opts);
    if(!r.ok)throw new Error('LIVE_MATCH_'+r.status);
    try{return await r.json();}catch(e){return null;}
  }
  async function deleteLiveRecord(id){
    const r=await o.fetch(o.url('stream/liveMatches/'+id),{method:'DELETE',headers:{'Content-Type':'application/json'},cache:'no-store'});
    if(!r.ok)throw Error('LIVE_MATCH_'+r.status);
  }
  async function readLive(now,signal){
    const r=await o.fetch(o.url('stream/liveMatches')+'&_live='+now,{method:'GET',cache:'no-store',signal,headers:{'Cache-Control':'no-cache, no-store, must-revalidate','Pragma':'no-cache'}});
    if(!r.ok)throw Error('LIVE_MATCHES_READ_'+r.status);
    return r.json();
  }
  async function readCleanup(now){
    const r=await o.fetch(o.url('stream/liveMatches')+'&_cleanup='+now,{cache:'no-store'});
    if(!r.ok)throw new Error('LIVE_CLEANUP_READ_'+r.status);
    return r.json();
  }
  function writeState(path,key){
    return o.fetch(o.url(path),{method:'PUT',headers:{'Content-Type':'application/json'},body:key,cache:'no-store'});
  }
  function readPublic(uid,parameter,now,signal){
    return o.fetch(o.publicDatabaseUrl()+'/stream/users/'+encodeURIComponent(uid)+'.json?'+parameter+'='+now,{cache:'no-store',signal});
  }
  // Preserve one credential URL across the existing GET / domain checks / conditional PUT sequence.
  function clearTarget(path){
    const url=o.url(path);
    return {read:()=>o.fetch(url,{headers:{'X-Firebase-ETag':'true'},cache:'no-store'}),
      write:(etag,body)=>o.fetch(url,{method:'PUT',headers:{'Content-Type':'application/json','If-Match':etag},body,cache:'no-store'})};
  }
  return Object.freeze({liveRequest,deleteLiveRecord,readLive,readCleanup,writeState,readPublic,clearTarget});
}
return Object.freeze({create});
});
