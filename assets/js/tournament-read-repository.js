// Stateless raw GET transport; orchestration, session ownership and every write remain in the app.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TournamentReadRepository=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  async function readCollection(requestContext){
    if(!await o.authorize(requestContext))throw new Error('NO_AUTH');
    if(requestContext&&!requestContext.current())throw Error('TOURNAMENTS_SESSION_CHANGED');
    const response=await o.fetch(o.url('tournaments')+'&t='+o.now(),{cache:'no-store'});
    if(!response.ok)throw new Error('TOURNAMENTS_READ_'+response.status);
    const raw=await response.json();
    if(requestContext&&!requestContext.current())throw Error('TOURNAMENTS_SESSION_CHANGED');
    return raw;
  }
  async function readById(tournamentId,body=null,requestContext=null){
    if(!await o.authorize(requestContext)||(requestContext&&!requestContext.current()))throw new Error('NO_AUTH');
    const options={method:'GET',headers:{'Content-Type':'application/json'},cache:'no-store'};
    if(requestContext?.withEtag)options.headers['X-Firebase-ETag']='true';
    if(requestContext?.expectedEtag)options.headers['if-match']=requestContext.expectedEtag;
    if(body!==null)options.body=JSON.stringify(body);
    const response=await o.fetch(o.url('tournaments/'+tournamentId),options);
    if(!response.ok){const text=await response.text().catch(()=>'');throw new Error('TOURNAMENT_SECURE_'+response.status+(text?': '+text.slice(0,160):''));}
    const value=await response.json();
    if(requestContext&&!requestContext.current())throw Error('TOURNAMENT_SESSION_CHANGED');
    return requestContext?.withEtag?{value,etag:response.headers.get('ETag')}:value;
  }
  return Object.freeze({readCollection,readById});
}
return Object.freeze({create});
});
