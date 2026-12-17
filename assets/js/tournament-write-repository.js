// Tournament write transport only. Authorization policy, CAS decisions, readback and domain state belong to the app.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TournamentWriteRepository=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  async function write(tournamentId,method,body=null,requestContext=null){
    if(!await o.authorize(requestContext) || (requestContext&&!requestContext.current()))throw new Error('NO_AUTH');
    const opts={method,headers:{'Content-Type':'application/json'},cache:'no-store'};
    if(requestContext?.withEtag)opts.headers['X-Firebase-ETag']='true';
    if(requestContext?.expectedEtag)opts.headers['if-match']=requestContext.expectedEtag;
    if(body!==null) opts.body=JSON.stringify(body);
    requestContext?.sending?.();
    const r=await o.fetch(o.url('tournaments/'+tournamentId),opts);
    if(!r.ok){
      const response=await r.text().catch(()=> '');
      throw new Error('TOURNAMENT_SECURE_'+r.status+(response?': '+response.slice(0,160):''));
    }
    await requestContext?.acknowledged?.();
    const value=await r.json();
    if(requestContext&&!requestContext.current())throw Error('TOURNAMENT_SESSION_CHANGED');
    return requestContext?.withEtag?{value,etag:r.headers.get('ETag')}:value;
  }
  // Historical workflow already authorized. Retain its exact GET headers and the same credential URL for its PUT.
  async function readHistoricalForWrite(tournamentId){
    const url=o.url('tournaments/'+tournamentId);
    const read=await o.fetch(url,{cache:'no-store',headers:{'X-Firebase-ETag':'true'}});
    if(!read.ok)throw Error('Turnaj se nepodařilo načíst; nic nebylo přepsáno.');
    const value=await read.json(),etag=read.headers.get('ETag');
    if(!etag)throw Error('Server neposkytl ověření verze turnaje. Nic nebylo přepsáno.');
    return {value,write:async next=>{
      const saved=await o.fetch(url,{method:'PUT',headers:{'Content-Type':'application/json','if-match':etag},body:JSON.stringify(next)});
      if(!saved.ok)throw Error(saved.status===412?'Souběžná změna turnaje; načti aktuální stav.':'Uložení turnaje selhalo.');
    }};
  }
  return Object.freeze({write,readHistoricalForWrite,writeEvidenceVersion:2});
}
return Object.freeze({create});
});
