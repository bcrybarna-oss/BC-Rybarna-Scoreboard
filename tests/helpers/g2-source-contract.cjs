'use strict';
// Reverse only the exact, reviewed G2 diff. All historical fixtures/hashes remain authoritative.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),base=require('../fixtures/g2-source-contract.json');
// Exact G5A additions over b5ba512. Keep the G2 fixtures and whole-source hash intact.
function restoreG5A(source){
 const start=source.indexOf('  function closeSavedStatsView(){');
 const end=source.indexOf("  $('matchStatsShare').onclick=",start);
 assert.ok(start>=0&&end>start,'Missing G5A detail block');
 assert.equal(crypto.createHash('sha256').update(source.slice(start,end)).digest('hex'),
   'd57381ebeaf0cda6c25e0c9bfddf4fb0452039c8cba28757bdaa424ffee5beb8','Changed G5A detail block');
 let result=source.slice(0,start)+`  window.showSavedMatchStats=function(id){
    const m=data.matches.find(x=>x.id===id);
    if(!m){ toast('Zápas nebyl nalezen.'); return; }
    openMatchStatsCard(m,false);
  };

`+source.slice(end);
 for(const line of [
   '    #matchStatsModal[aria-busy="true"] button:not(#matchStatsClose){display:none}',
   '  let savedStatsView=null;',
   '    readById:(id,context)=>secureMatchesReader.readById(id,null,context),',
   '    if(savedStatsView&&!savedStatsView.current())closeSavedStatsView();',
   '    closeSavedStatsView();',
   '    if(isCurrent)closeSavedStatsView();',
   '    if(savedStatsView){closeSavedStatsView();return;}'
 ]){
   assert.equal(result.split('\n'+line+'\n').length,2,'Changed G5A line: '+line);
   result=result.replace('\n'+line+'\n','\n');
 }
 return result.replaceAll('4.51.161','4.51.160');
}
function restore(source){
 let result=source.replace(/\r\n/g,'\n');
 if(result.includes('  let savedStatsView='))result=restoreG5A(result);
 if(!result.includes('  const TOURNAMENT_CACHE_KEY='))return result;
 for(const {before,after} of [...base.patches].reverse()){
  assert.equal(result.split(after).length-1,1,'Missing or changed approved G2 source hunk');
  result=result.replace(after,before);
 }
 assert.equal(crypto.createHash('sha256').update(result).digest('hex'),base.baseSha256,'Unapproved source change outside G2');
 return result;
}
module.exports={restore,restoreG5A};
