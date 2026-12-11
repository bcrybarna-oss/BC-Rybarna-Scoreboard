// Raw GET transport only. The app owns collection single-flight, session tickets and all publication/repair.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MatchesReadRepository=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  // One complete immutable snapshot; never reused without a fresh server ETag. No persistent storage.
  let collection=null;
  async function readCollection(context){
    const current=context.current,scope=context.cacheScope;
    if(collection?.scope!==scope)collection=null;
    if(!current())throw new Error('MATCHES_IDENTITY_CHANGED');
    if(!await o.authorize({current}))throw new Error('NO_AUTH');
    if(!current()||!o.authenticated())throw new Error('MATCHES_IDENTITY_CHANGED');
    const check=()=>{if(!current()||!o.authenticated())throw new Error('MATCHES_IDENTITY_CHANGED');};
    const get=async(silent)=>{
      check();
      const response=await o.fetch(o.url('matches')+'&t='+o.now()+(silent?'&print=silent':''),scope===undefined?{cache:'no-store'}:{cache:'no-store',headers:{'X-Firebase-ETag':'true'}});
      check();
      if(!response.ok)throw new Error('MATCHES_READ_'+response.status);
      return response;
    };
    let response;
    if(collection&&scope!==undefined){
      const saved=collection;
      response=await get(true);
      if(response.status===204){
        if(response.headers?.get('ETag')===saved.etag){
          const raw=JSON.parse(new TextDecoder().decode(saved.bytes));check();return raw;
        }
        response=null;
      }
    }
    response=response||await get(false);
    const raw=await response.json();
    check();
    if(scope!==undefined){
      // A memory/encoding failure must not turn a successful cloud read into a failed load.
      collection=null;
      try{
        const etag=response.headers?.get('ETag'),json=etag?JSON.stringify(raw,(key,value)=>{
          // JSON round-trip must not change any decoded number, including unusual responses.
          if(typeof value==='number'&&(!Number.isFinite(value)||Object.is(value,-0)))throw Error('UNCACHEABLE_NUMBER');
          return value;
        }):undefined;
        if(typeof json==='string')collection={scope,etag,bytes:new TextEncoder().encode(json)};
      }catch(e){}
    }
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
