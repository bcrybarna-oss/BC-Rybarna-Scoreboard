// Owns sync decisions and effect ordering; model, domain rules, persistence and transport are app adapters.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AppDataSyncController=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  function project(value,excludeLeagues){
    const remote=JSON.parse(JSON.stringify(value));
    delete remote.players;delete remote.matches;delete remote.deletedMatchIds;delete remote.tournaments;
    if(excludeLeagues)delete remote.leagues;
    return remote;
  }
  function applyPoll(cloud,cloudTs){
    o.backup('before cloud download');
    o.setApplying(true);
    try{
      const merged=o.merge(project(cloud.data,true),true);
      o.writeLocal(merged,cloudTs);
      o.render();
    }finally{o.setApplying(false);}
  }
  async function upload(){
    if(o.authorityEnabled())return false;
    if(o.syncBusy())return;
    if(!await o.authorize())return;
    if(!o.canWrite())return;
    o.setSyncBusy(true);
    try{
      const {value:remote,etag}=await o.read({timestamp:true,withEtag:true});
      if(!etag)throw Error('CLOUD_ETAG_MISSING');
      const remoteTs=Number(remote?.updatedAt||0);
      o.adoptFederal(remote?.data?.federalCup2026);
      if(remote&&remote.data){
        o.backup('before cloud upload merge');
        o.setApplying(true);
        try{
          o.publish(o.merge(project(remote.data,true),false));
          try{o.cache();}catch(e){}
        }finally{o.setApplying(false);}
      }
      const updatedAt=Math.max(o.now(),remoteTs+1);
      const cloudData=JSON.parse(JSON.stringify(o.model()));
      cloudData.federalCup2026=remote?.data?.federalCup2026||o.defaultFederal();
      delete cloudData.players;delete cloudData.matches;delete cloudData.deletedMatchIds;delete cloudData.tournaments;delete cloudData.leagues;
      cloudData.currentMatch=null;
      await o.write({updatedAt,data:cloudData},etag);
      try{o.cacheRevision(updatedAt);}catch(e){}
      o.setError('');o.status('ONLINE • AUTO',true);
    }catch(e){o.setError(String(e.message||e));o.status('CHYBA',false);o.warn(e);}
    finally{o.setSyncBusy(false);}
  }
  async function initialMerge(){
    if(o.authorityEnabled()){await Promise.all([o.loadSeries(),o.loadFederal()]);o.start();return true;}
    if(!await o.authorize())return false;
    o.status('SYNC…',true);
    const {value:cloud}=await o.read({timestamp:true});
    if(!cloud||!cloud.data){if(o.canWrite())await upload();return true;}
    const cloudTs=Number(cloud.updatedAt||0),localTs=o.localRevision();
    if(localTs>cloudTs+1500){await upload();}
    else{
      o.backup('before initial cloud merge');
      o.setApplying(true);
      try{
        const merged=o.merge(project(cloud.data,false),true);
        o.writeLocal(merged,cloudTs);
        o.render();
      }finally{o.setApplying(false);}
      o.status('ONLINE • AUTO',true);
    }
    o.start();return true;
  }
  return Object.freeze({upload,initialMerge,applyPoll});
}
return Object.freeze({create});
});
