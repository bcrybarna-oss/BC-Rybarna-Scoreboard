// Raw account/profile-claim HTTP only. Auth, identity checks and all mapping decisions belong to the app.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.UserMappingRepository=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  function request(path,method,body){
    const opts={method,headers:{'Content-Type':'application/json'},cache:'no-store'};
    if(body!==null)opts.body=JSON.stringify(body);
    return o.fetch(o.url(path),opts);
  }
  function claim(uid,method,body=null){return request('profileClaims/'+uid,method,body);}
  function user(uid,method,body=null){return request('users/'+uid,method,body);}
  function readClaims(){return o.fetch(o.url('profileClaims'),{cache:'no-store'});}
  function readUsers(){return o.fetch(o.url('users')+'&t='+o.now(),{cache:'no-store'});}
  function removePlayerLink(uid,token){
    return o.fetch(o.databaseUrl()+'/users/'+encodeURIComponent(uid)+'/playerId.json?auth='+encodeURIComponent(token),{method:'DELETE'});
  }
  // Approval keeps its original URL/credential across GET, domain edits and PUT. This is not a transaction.
  function prepareUser(uid){
    const url=o.url('users/'+uid);
    return {read:()=>o.fetch(url,{cache:'no-store'}),
      write:body=>o.fetch(url,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})};
  }
  return Object.freeze({claim,user,readClaims,readUsers,removePlayerLink,prepareUser});
}
return Object.freeze({create});
});
