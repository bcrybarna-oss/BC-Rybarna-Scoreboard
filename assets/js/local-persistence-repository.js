// Synchronous raw storage transport. Callers own serialization, policy and error handling.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LocalPersistenceRepository=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create({storage,keys}){
  const read=key=>storage().getItem(key);
  function write(key,value){storage().setItem(key,value);return true;}
  return Object.freeze({
    readDataRaw:()=>read(keys.data),writeDataRaw:value=>write(keys.data,value),
    readRevisionRaw:()=>read(keys.revision),writeRevisionRaw:value=>write(keys.revision,value),
    readBackupRaw:()=>read(keys.backup),writeBackupRaw:value=>write(keys.backup,value)
  });
}
return Object.freeze({create});
});
