// League mutation transport only. Reads, bootstrap policy, permissions, calculations and UI belong to the app.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LeagueWriteRepository=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  async function write(path,method,body=null){
    if(!await o.authorize())throw new Error('NO_AUTH');
    const opts={method,headers:{'Content-Type':'application/json'},cache:'no-store'};
    if(body!==null)opts.body=JSON.stringify(body);
    const suffix=path?'/'+path:'';
    const r=await o.fetch(o.url(o.root+suffix),opts);
    if(!r.ok)throw new Error('LEAGUE_CLOUD_'+r.status);
    return await r.json();
  }
  return Object.freeze({write});
}
return Object.freeze({create});
});
