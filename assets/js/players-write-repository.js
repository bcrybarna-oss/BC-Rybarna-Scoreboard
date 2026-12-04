// Profile write transport only. Identity tickets, profile publication and workflows belong to the app.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PlayersWriteRepository=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  function send(playerId,options){return o.fetch(o.url('players/'+playerId),options);}
  async function write(playerId,method,body,operation){
    operation.check();
    const opts={method,headers:{'Content-Type':'application/json'},cache:'no-store'};
    if(body!==null) opts.body=JSON.stringify(body);
    const release=o.beginWrite();
    try{
      const authorized=await o.authorize(operation);
      operation.check();
      if(!authorized)throw new Error('NO_AUTH');
      const r=await send(playerId,opts);
      if(!r.ok)throw new Error('PLAYER_SECURE_'+r.status);
      operation.check(true);
      const value=await r.json();
      operation.check(true);
      return value;
    }finally{release();}
  }
  // MatchChallengeActions already owns authorization, serialization, barrier and ACK interpretation.
  // Keep this synchronous until fetch: markSent must remain immediately before credential URL creation.
  function writePrepared(playerId,body,ticket){
    ticket.markSent();
    return send(playerId,{method:'PUT',headers:{'Content-Type':'application/json'},cache:'no-store',body});
  }
  return Object.freeze({write,writePrepared});
}
return Object.freeze({create});
});
