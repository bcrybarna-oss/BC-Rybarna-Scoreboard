'use strict';
// Test-only reverse overlay: historical whole-file checks still reject changes outside approved G1A hunks.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),base=require('../fixtures/g1a-source-seams.json');
function restore(source){
 let result=source.replace(/\r\n/g,'\n');
 for(const {before,after} of [...base.patches].reverse()){
  assert.equal(result.split(after).length-1,1,'Missing or changed approved G1A source hunk');
  result=result.replace(after,before);
 }
 assert.equal(crypto.createHash('sha256').update(result).digest('hex'),base.baseSha256,'Unapproved source change outside G1A');
 return result;
}
module.exports={restore};
