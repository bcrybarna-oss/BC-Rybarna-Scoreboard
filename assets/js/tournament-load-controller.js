// Owns collection-load orchestration; app adapters retain models, domain rules and effects.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TournamentLoadController=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  async function load(){
    const revision=o.revision?.();
    const scope=JSON.stringify(o.identity()),identityCurrent=()=>scope===JSON.stringify(o.identity());
    const evidence=o.authorityEnabled()?o.coverage():null,sequence=evidence?++evidence.latest:0;
    const current=()=>identityCurrent()&&revision===o.revision?.()&&(!evidence||(evidence===o.coverage()&&sequence===evidence.latest));
    if(evidence){evidence.pending++;evidence.failed=false;o.notices();}
    try{
      const raw=await o.readCollection({current})||{};
      if(!current())throw Error('TOURNAMENTS_SESSION_CHANGED');
      o.publish(Object.values(raw).filter(Boolean));
      const repaired=[];
      o.tournaments().forEach(t=>{
        o.normalize(t);
        try{if(o.repair(t))repaired.push(t);}catch(e){}
      });
      try{o.cache();}catch(e){}
      for(const t of repaired){
        try{if(current()&&o.canRepair(t))await o.repairWrite(t,{current});}
        catch(e){o.repairError(e);}
      }
      if(!current())throw Error('TOURNAMENTS_SESSION_CHANGED');
      try{o.render();}catch(e){}
      if(evidence&&current()){evidence.ids=new Set(Object.values(raw).filter(Boolean).map(t=>t.id));evidence.completed=sequence;evidence.failed=false;}
      return o.tournaments();
    }catch(e){if(!current())throw Error('TOURNAMENTS_SESSION_CHANGED');if(evidence)evidence.failed=true;throw e;}
    finally{
      if(evidence){
        evidence.pending--;
        if(identityCurrent()){
          o.notices();
          if(evidence===o.coverage()&&!evidence.pending&&!evidence.failed&&evidence.completed===evidence.latest)o.renderHistory();
        }
      }
    }
  }
  return Object.freeze({load,writeRevisionVersion:1});
}
return Object.freeze({create});
});
