// Match write transport only. Completion, recovery, cache, domain workflows and UI belong to the app.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MatchesWriteRepository=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  async function write(matchId,method,body=null,readContext=null){
    const operation=o.operation(readContext);
    operation.check();
    if(!await o.authorize(operation))throw new Error('NO_AUTH');
    operation.check();
    const opts={method,headers:{'Content-Type':'application/json'},cache:'no-store'};
    if(readContext?.withEtag){
      if(!readContext.expectedEtag)throw Error('MATCH_BACKUP_ETAG_MISSING');
      opts.headers['If-Match']=readContext.expectedEtag;
    }
    if(body!==null) opts.body=JSON.stringify(body);
    await readContext?.writeEvidence?.sending();
    operation.check();
    const r=await o.fetch(o.url('matches/'+matchId),opts);
    const evidence=readContext?.writeEvidence?.responded(r.status||(r.ok?200:0));
    try{
      if(!r.ok)throw new Error('MATCH_SECURE_'+r.status);
      operation.check(true);
      if(!readContext?.readRepair)o.invalidate();
    }finally{await evidence;}
    operation.check(true);
    const value=await r.json();
    operation.check(true);
    return value;
  }
  async function confirm(matchId,uid,value,operation){
    operation.check();
    if(!matchId || !uid)throw new Error('CONFIRMATION_INVALID');

    // Před každým potvrzením obnovíme token, aby Firebase neposuzovala starou session.
    let token=await o.refreshToken(true,operation);
    operation.check();
    if(!token)throw new Error('NO_AUTH');

    // Ověříme skutečné UID účtu, kterým je požadavek autorizovaný.
    const account=await o.lookup(operation);
    operation.check();
    const actualUid=String(account?.localId||o.uid()||'').trim();
    const expectedUid=String(uid||'').trim();
    if(!actualUid)throw new Error('NO_AUTH_UID');
    if(actualUid!==expectedUid){
      throw new Error('CONFIRMATION_UID_MISMATCH|expected='+expectedUid+'|actual='+actualUid);
    }

    // firebaseAccountLookup mohl obnovit údaje session; vezmeme aktuální token ještě jednou.
    token=o.currentToken()||token;
    const url=`${o.databaseUrl()}/matches/${encodeURIComponent(matchId)}/confirmations/${encodeURIComponent(expectedUid)}.json?auth=${encodeURIComponent(token)}`;
    const r=await o.fetch(url,{
      method:'PUT',
      headers:{'Content-Type':'application/json'},
      cache:'no-store',
      body:JSON.stringify(value)
    });
    if(!r.ok)throw new Error('MATCH_CONFIRM_'+r.status+': '+await r.text().catch(()=>''));
    operation.check(true);
    o.invalidate();
    return {ok:true,uid:actualUid};
  }
  return Object.freeze({write,confirm});
}
return Object.freeze({create});
});
