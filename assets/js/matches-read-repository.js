// Raw GET transport only. The app owns collection single-flight, session tickets and all publication/repair.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MatchesReadRepository=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  async function readCollection(context){
    const current=context.current;
    if(!current())throw new Error('MATCHES_IDENTITY_CHANGED');
    if(!await o.authorize({current}))throw new Error('NO_AUTH');
    if(!current()||!o.authenticated())throw new Error('MATCHES_IDENTITY_CHANGED');
    const response=await o.fetch(o.url('matches')+'&t='+o.now(),{cache:'no-store'});
    if(!response.ok)throw new Error('MATCHES_READ_'+response.status);
    const raw=await response.json();
    if(!current()||!o.authenticated())throw new Error('MATCHES_IDENTITY_CHANGED');
    return raw;
  }
  async function readById(matchId,body=null,readContext=null){
    if(readContext&&!readContext.current())throw new Error('MATCHES_IDENTITY_CHANGED');
    if(!await o.authorize(readContext))throw new Error('NO_AUTH');
    if(readContext&&!readContext.current())throw new Error('MATCHES_IDENTITY_CHANGED');
    const options={method:'GET',headers:{'Content-Type':'application/json'},cache:'no-store'};
    if(readContext?.withEtag)options.headers['X-Firebase-ETag']='true';
    if(body!==null)options.body=JSON.stringify(body);
    const response=await o.fetch(o.url('matches/'+matchId),options);
    if(!response.ok)throw new Error('MATCH_SECURE_'+response.status);
    const value=await response.json();
    if(readContext?.withEtag&&!readContext.current())throw new Error('MATCHES_IDENTITY_CHANGED');
    return readContext?.withEtag?{value,etag:response.headers.get('ETag')}:value;
  }
  return Object.freeze({readCollection,readById});
}
return Object.freeze({create});
});
