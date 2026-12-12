'use strict';
const {game}=require('../helpers/match-write-state.cjs');
function longMatch(id='long'){
 const winnerTable={players:[{id:'p1',displayName:'One'},{id:'p2',displayName:'Two'},{id:'p3',displayName:'Three'}],wins:[20,15,5],rackHistory:Array.from({length:40},(_,i)=>({rack:i+1,winner:i<20?0:i<35?1:2}))};
 const events=Array.from({length:163},(_,i)=>({type:'synthetic',rack:Math.min(40,1+Math.floor(i/4)),text:'Synthetic event '+i,meta:{undoSnapshot:JSON.stringify({scores:[i%20,i%15],rackNumber:1+Math.floor(i/4),turn:i%2,stats:[{pots:i},{pots:i}],winnerTable,syntheticPadding:'u'.repeat(350)})}}));
 let undoBytes=events.reduce((n,e)=>n+Buffer.byteLength(e.meta.undoSnapshot),0);events[0].meta.undoSnapshot=JSON.stringify({...JSON.parse(events[0].meta.undoSnapshot),extra:'u'.repeat(Math.max(0,347000-undoBytes-11))});
 const m=game({id,status:'playing',endedAt:null,winner:null,scores:[20,15],tournamentLink:null,leagueLink:null,winnerTableMode:true,rackNumber:41,events,winnerTable});m.syntheticPadding='p'.repeat(Math.max(0,425000-Buffer.byteLength(JSON.stringify(m))-22));return m;
}
module.exports={longMatch};
