// Synchronous raw storage transport. Callers own serialization, policy and error handling.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LocalPersistenceRepository=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create({storage,keys}){
  const read=key=>storage().getItem(key);
  function write(key,value){storage().setItem(key,value);return true;}
  function remove(key){storage().removeItem(key);return true;}
  return Object.freeze({
    readActivePointerRaw:()=>read(keys.activePointer),writeActivePointerRaw:value=>write(keys.activePointer,value),
    removeActivePointer:()=>remove(keys.activePointer),
    readActiveMatchesRaw:()=>read(keys.activeMatches),writeActiveMatchesRaw:value=>write(keys.activeMatches,value),
    readActiveRecoveryRaw:()=>read(keys.activeRecovery),writeActiveRecoveryRaw:value=>write(keys.activeRecovery,value),
    readCompletionRaw:id=>read(keys.completion+':'+id),writeCompletionRaw:(id,value)=>write(keys.completion+':'+id,value),removeCompletion:id=>remove(keys.completion+':'+id),
    listCompletionIds:()=>{const s=storage(),prefix=keys.completion+':',ids=[];for(let i=0;i<s.length;i++){const key=s.key(i);if(key?.startsWith(prefix))ids.push(key.slice(prefix.length));}return ids;},
    readDataRaw:()=>read(keys.data),writeDataRaw:value=>write(keys.data,value),
    readRevisionRaw:()=>read(keys.revision),writeRevisionRaw:value=>write(keys.revision,value),
    readBackupRaw:()=>read(keys.backup),writeBackupRaw:value=>write(keys.backup,value)
  });
}
return Object.freeze({create});
});
