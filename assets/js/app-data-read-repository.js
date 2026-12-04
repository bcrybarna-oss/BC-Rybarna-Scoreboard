// Raw /appData transport only. Authorization, projection, lifecycle and writes belong to callers.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AppDataReadRepository=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  async function read(request={}){
    const url=(request.url===undefined?o.url():request.url)+(request.timestamp?'&t='+o.now():'');
    const options={cache:'no-store'};
    if(request.withEtag)options.headers={'X-Firebase-ETag':'true'};
    if(request.signal!==undefined)options.signal=request.signal;
    request.beforeFetch?.();
    const response=await o.fetch(url,options);
    // CloudRefresh formerly checked its ticket between fetch and HTTP/JSON handling.
    if(request.current&&!request.current())return;
    if(!response.ok)throw request.httpError?request.httpError(response.status):Error('CLOUD_READ_'+response.status);
    const value=await response.json();
    return {value,etag:request.withEtag?response.headers.get('ETag'):undefined};
  }
  return Object.freeze({read});
}
return Object.freeze({create});
});
