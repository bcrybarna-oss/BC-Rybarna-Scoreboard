'use strict';
// App-orchestration test double only; real IndexedDB is exercised in the browser harness.
const copy=x=>JSON.parse(JSON.stringify(x));
function memory(){
 const rows=new Map(),api={rows,fault:'',async pending(){if(api.fault==='open')throw Error('TOURNAMENT_DURABLE_STORAGE_UNAVAILABLE');return [...rows.values()].map(copy);},async prepare(r){
  if(api.fault==='write')throw Error('TOURNAMENT_DURABLE_STORAGE_UNAVAILABLE');if(rows.has(r.tournamentId))throw Error('TOURNAMENT_DURABLE_PENDING');rows.set(r.tournamentId,copy(r));if(api.fault==='readback')throw Error('TOURNAMENT_DURABLE_STORAGE_UNAVAILABLE');
 },async finish(r){if(api.fault==='finish')throw Error('TOURNAMENT_DURABLE_STORAGE_UNAVAILABLE');const old=rows.get(r.tournamentId);if(old&&old.operationId!==r.operationId)throw Error('TOURNAMENT_DURABLE_PENDING');rows.delete(r.tournamentId);}};
 return api;
}
function install(c,storage=memory()){
 c.window=c.window||{};c.window.crypto=require('node:crypto').webcrypto;c.window.TournamentMutationPersistence={create:()=>storage};return storage;
}
module.exports={memory,install};
