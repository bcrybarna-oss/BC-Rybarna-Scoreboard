'use strict';
// Reverse only the exact, reviewed G2 diff. All historical fixtures/hashes remain authoritative.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),base=require('../fixtures/g2-source-contract.json');
function restore(source){
 let result=source.replace(/\r\n/g,'\n');
 if(!result.includes('  const TOURNAMENT_CACHE_KEY='))return result;
 for(const {before,after} of [...base.patches].reverse()){
  assert.equal(result.split(after).length-1,1,'Missing or changed approved G2 source hunk');
  result=result.replace(after,before);
 }
 assert.equal(crypto.createHash('sha256').update(result).digest('hex'),base.baseSha256,'Unapproved source change outside G2');
 return result;
}
module.exports={restore};
