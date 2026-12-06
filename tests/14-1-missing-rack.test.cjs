'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
function slice(start,end){
  const from=html.indexOf(start),to=html.indexOf(end,from+1);
  assert.ok(from>=0&&to>from,start);
  return html.slice(from,to);
}
function setup({solo14=true,solo14GhostMode=true,reason='miss',before=10,remaining=13}={}){
  const m={discipline:'14.1',status:'active',solo14,solo14GhostMode,
    solo14GhostPointsPerError:15,solo14GhostErrors:2,scores:[60,30],
    ballsOnTable:before,reracksInInning14:0,turn:0,playerNames:['Player','Opponent'],
    stats:[{innings14:2,highRun14:46,matchOnlyMisses:1,safeties:0,fouls:1,foulPenaltyPoints14:1},{}],
    consecutiveFouls14:[1,0],inningsHistory14:[],pendingEndReason14:reason};
  const elements=new Map(),events=[],snapshots=[],toasts=[];
  let saves=0;
  function $(id){
    if(!elements.has(id)){
      const classes=new Set();
      elements.set(id,{value:'',textContent:'',disabled:false,classes,classList:{
        add:x=>classes.add(x),remove:x=>classes.delete(x),
        toggle:(x,b)=>b?classes.add(x):classes.delete(x)}});
    }
    return elements.get(id);
  }
  $('ballsRemaining14').value=String(remaining);
  const api=new Function('match','$','addActionEvent','logEvent','toast','renderMatch',
    'autosaveCurrent','checkFourteenOneTarget','resetClock','renderBallsChoices14',
    slice('  function awardSolo14GhostError(','  // Rozstřel je jednorázová fáze.')+
    '\nreturn {updateBallsCalc14};'
  )(m,$,s=>{events.push(s);snapshots.push(structuredClone(m));},s=>events.push(s),
    s=>toasts.push(s),()=>{},()=>{saves++;},()=>false,()=>{},()=>{});
  return {m,$,events,snapshots,toasts,api,get saves(){return saves;}};
}
test('missing rack cannot be silently saved; preview and explicit correction match the reported Ghost case',()=>{
  const x=setup();
  x.api.updateBallsCalc14();
  assert.equal(x.$('confirmBalls14').disabled,true);
  assert.equal(x.$('confirmMissingRack14').classes.has('hidden'),false);
  assert.match(x.$('ballsCalc14').textContent,/náběh 11/);
  const original=structuredClone(x.m);
  x.$('confirmBalls14').onclick();
  assert.deepEqual(x.m,original);assert.equal(x.events.length,0);assert.equal(x.saves,0);
  x.$('confirmMissingRack14').onclick();
  assert.deepEqual(x.m.scores,[71,45]);
  assert.equal(x.m.inningsHistory14[0].run,11);
  assert.equal(x.m.solo14GhostErrors,3);
  assert.equal(x.m.ballsOnTable,13);
  assert.equal(x.m.stats[0].innings14,3);
  assert.equal(x.snapshots.length,1);
  assert.deepEqual(x.snapshots[0],original);
  assert.equal(x.saves,1);
  x.$('confirmMissingRack14').onclick();
  assert.deepEqual(x.m.scores,[71,45]);assert.equal(x.saves,1);
});
test('editing the remaining balls restores normal confirmation without adding a rack',()=>{
  const x=setup();x.api.updateBallsCalc14();
  x.$('ballsRemaining14').value='8';x.api.updateBallsCalc14();
  assert.equal(x.$('confirmBalls14').disabled,false);
  assert.equal(x.$('confirmMissingRack14').classes.has('hidden'),true);
  x.$('confirmMissingRack14').onclick();assert.deepEqual(x.m.scores,[60,30]);
  x.$('confirmBalls14').onclick();assert.deepEqual(x.m.scores,[62,45]);
  assert.equal(x.m.inningsHistory14[0].run,2);
});
test('confirmed correction in singles and solo preserves ordinary foul/safe rules',()=>{
  for(const solo14 of [false,true])for(const reason of ['safe','foul','miss']){
    const x=setup({solo14,solo14GhostMode:false,reason});
    x.$('confirmMissingRack14').onclick();
    assert.equal(x.m.inningsHistory14[0].run,11);
    assert.deepEqual(x.m.scores,[reason==='foul'?70:71,30]);
    assert.equal(x.m.turn,solo14?0:1);
    assert.equal(x.m.inningsHistory14[0].penalty,reason==='foul'?1:0);
  }
});
test('cancelling inconsistent entry leaves score, statistics and ghost untouched',()=>{
  const x=setup();x.api.updateBallsCalc14();x.$('cancelBalls14').onclick();
  assert.deepEqual(x.m.scores,[60,30]);assert.equal(x.m.inningsHistory14.length,0);
  assert.equal(x.m.solo14GhostErrors,2);assert.equal(x.saves,0);
  x.$('confirmMissingRack14').onclick();assert.equal(x.saves,0);
});
