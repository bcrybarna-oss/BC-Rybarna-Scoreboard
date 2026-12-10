// Reports mutation transport only. Payload selection, mirror policy, permissions and UI belong to the app.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ReportsWriteRepository=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  async function write(reportId,method,body=null,requestContext=null){
    if(requestContext&&!requestContext.current())throw new Error('REPORT_REQUEST_CANCELLED');
    if(!await o.authorize(requestContext))throw new Error('NO_AUTH');
    if(requestContext&&!requestContext.current())throw new Error('REPORT_REQUEST_CANCELLED');
    const opts={method,headers:{'Content-Type':'application/json'},cache:'no-store'};
    if(body!==null)opts.body=JSON.stringify(body);
    if(requestContext)opts.signal=requestContext.signal;
    const r=await o.fetch(o.url('reports/'+reportId),opts);
    if(!r.ok){
      const body=await r.text().catch(()=> '');
      throw new Error('REPORT_'+r.status+(body?': '+body:''));
    }
    try{return await r.json();}catch(e){return null;}
  }
  async function writeMirror(report,buildMirror,requestContext=null){
    if(requestContext&&!requestContext.current())throw new Error('REPORT_REQUEST_CANCELLED');
    if(!await o.authorize(requestContext))throw new Error('NO_AUTH');
    if(requestContext&&!requestContext.current())throw new Error('REPORT_REQUEST_CANCELLED');
    const token=requestContext?o.currentToken():await o.token();
    if(requestContext&&!requestContext.current())throw new Error('REPORT_REQUEST_CANCELLED');
    if(!token)throw new Error('NO_AUTH');

    const mirror=buildMirror();

    const url=`${o.databaseUrl()}/reportIndexByUser/${encodeURIComponent(report.createdByUid)}/${encodeURIComponent(report.id)}.json?auth=${encodeURIComponent(token)}`;
    const r=await o.fetch(url,{
      method:'PUT',
      ...(requestContext?{signal:requestContext.signal}:{}),
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(mirror),
      cache:'no-store'
    });
    if(!r.ok){
      const body=await r.text().catch(()=> '');
      throw new Error('REPORT_MIRROR_'+r.status+(body?': '+body:''));
    }
    return true;
  }
  async function deleteMirror(report,id){
    if(!await o.authorize())throw new Error('NO_AUTH');
    const token=await o.token();
    if(!token)throw new Error('NO_AUTH');

    const mirrorUrl=`${o.databaseUrl()}/reportIndexByUser/${encodeURIComponent(report.createdByUid)}/${encodeURIComponent(id)}.json?auth=${encodeURIComponent(token)}`;
    const mr=await o.fetch(mirrorUrl,{
      method:'DELETE',
      cache:'no-store',
      headers:{'Cache-Control':'no-cache, no-store, must-revalidate'}
    });

    if(!mr.ok && mr.status!==404){
      const body=await mr.text().catch(()=> '');
      throw new Error('REPORT_MIRROR_DELETE_'+mr.status+(body?': '+body:''));
    }
  }
  return Object.freeze({write,writeMirror,deleteMirror});
}
return Object.freeze({create});
});
