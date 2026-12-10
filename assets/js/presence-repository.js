// Raw presence HTTP only; OnlinePresence owns Auth context, payloads and all lifetimes.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PresenceRepository=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  function write(ctx,path,method,body){
    return o.fetch(ctx.db+'/'+path+'.json?auth='+encodeURIComponent(ctx.token),{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  }
  function read(ctx,signal){
    return o.fetch(ctx.db+'/presence.json?auth='+encodeURIComponent(ctx.token),{cache:'no-store',signal});
  }
  return Object.freeze({write,read});
}
return Object.freeze({create});
});
