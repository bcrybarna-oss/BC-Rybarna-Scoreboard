'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');

function source(start,end){
  const from=html.indexOf(start);
  const to=html.indexOf(end,from+1);
  assert.ok(from>=0 && to>from,start);
  return html.slice(from,to);
}

function app(data){
  const code=[
    source('  const ELO_START=','  function playerMatchHistoryFacts('),
    source('  function playerEloTimeline(','  function playerRollingDevelopment('),
    source('  function tournamentHandicapForPlayer(','  function tournamentDisciplineSummary('),
    source('  function matchIsDoubles(','  function matchFormatBadgesHtml('),
    source('  function applyCompletedTournamentScoreCorrection(','  // Najdi přesnou cestu'),
    source('  function tournamentEloValue(','  function tournamentIdsSortedByElo(')
  ].join('\n');
  const selectorWiring=html.slice(html.indexOf('  const resultsSelectors='),html.indexOf('\n  });',html.indexOf('  const resultsSelectors='))+6);
  const rackHelper=require('./helpers/source-functions.cjs').topFunction(html,'actualRackScores');
  return new Function('data','allTournamentMatches','tournamentPlayerName',
    'tournamentMatchIsGroupMatch','tournamentStageForMatch','window','uid',code+'\n'+rackHelper+'\n'+selectorWiring+
    '\nreturn {replayElo,eloWinnerGain,calculateEloRatings,completedRealMatchFacts,playerEloTimeline,tournamentEloValue,applyCompletedTournamentScoreCorrection};'
  )(data,t=>t.matches,id=>id,(_t,m)=>m.group===true,(_t,m)=>m.stage,{ResultsSelectors:require('../assets/js/results-selectors.js')},()=> 'elo-fixture-id');
}

const players=Object.fromEntries(['a','b','c'].map(id=>[id,{id,name:id}]));
const startedAt='2020-03-01T10:00:00Z';
const endedAt='2020-03-01T11:00:00Z';
const saved=(id,extra={})=>({
  id,discipline:'9-ball',playerIds:['a','b'],status:'complete',
  scores:[7,0],target:7,winner:0,startedAt,endedAt,...extra
});
const game=(scores,raceTo)=>({
  key:'result',discipline:'9-ball',playerIds:['a','b'],scores,winner:0,raceTo,endedAt
});

test('Rack ELO follows the approved examples and the entire race scale',()=>{
  const {eloWinnerGain,replayElo}=app({players});
  for(const [race,expected] of [
    [1,4.48],[2,7.84],[3,11.20],[4,14.56],[5,17.92],[6,20.16],[7,22.40],
    [8,24.64],[9,26.88],[10,29.12],[11,30.688],[12,32.256],[13,33.60],[25,33.60]
  ]){
    assert.ok(Math.abs(eloWinnerGain(1500,1500,game([race,0],race))-expected)<1e-10);
  }
  assert.equal(eloWinnerGain(1500,1500,game([7,6],7)).toFixed(2),'10.58');
  const results=replayElo([game([7,6],7)]);
  assert.equal(results.get('a')+results.get('b'),3000);
  assert.equal(results.get('a')-1500,1500-results.get('b'));
  assert.ok(Math.abs(eloWinnerGain(1700,1300,game([7,0],7))-44.8/11)<1e-10);
  assert.ok(Math.abs(eloWinnerGain(1300,1700,game([7,0],7))-448/11)<1e-10);
});

test('Completed counter fallback, 14.1 and rejected results leave statistics available',()=>{
  const data={players,matches:[
    saved('legacy',{target:null,scores:[3,0],handicapEnabled:true,handicapScores:[0,0]}),
    saved('straight',{discipline:'14.1',target:100,scores:[100,-2],endedAt:'2020-03-02'}),
    saved('handicap',{handicapScores:[1,0]}),
    saved('equal-handicaps',{handicapScores:[1,1]}),
    saved('unfinished',{status:'incomplete'}),
    saved('low-score',{scores:[6,0]}),
    saved('no-score',{scores:[7,null]}),
    saved('unproven-target',{target:null,startedAt:null}),
    saved('forfeit',{forfeit:true}),
    saved('bye',{bye:true}),
    saved('solo',{solo14:true}),
    saved('ghost',{ghostMode:true}),
    saved('pairs',{doublesMode:true}),
    saved('implicit-pairs',{teamPlayerIds:[['a','c'],['b']]}),
    saved('team',{federalCupLink:{type:'team'}}),
    saved('table',{winnerTableMode:true})
  ]};
  const api=app(data),original=structuredClone(data);
  assert.deepEqual(api.calculateEloRatings('9-ball'),{a:1511,b:1489,c:1500});
  assert.deepEqual(api.calculateEloRatings('14.1'),{a:1516,b:1484,c:1500});
  assert.equal(api.playerEloTimeline('a').length,2);
  assert.ok(api.completedRealMatchFacts().some(f=>f.savedMatchId==='handicap'));
  assert.deepEqual(data,original);
});

test('Tournament slots deduplicate, use corrected results and do not resurrect deleted archive matches',()=>{
  const tm={id:'slot',status:'done',player1Id:'b',player2Id:'a',score1:0,score2:7,
    winnerId:'a',loserId:'b',scoreboardMatchId:'original',finishedAt:endedAt};
  const tournament={id:'cup',format:'groups',discipline:'9-ball',raceTo:7,matches:[tm]};
  const data={players,tournaments:[tournament],matches:[
    saved('original'), // Older archive record without forward link
    saved('copy',{tournamentLink:{tournamentId:'cup',tournamentMatchId:'slot'}})
  ]};
  const api=app(data);
  assert.deepEqual(api.calculateEloRatings(),{a:1522,b:1478,c:1500});
  api.applyCompletedTournamentScoreCorrection(tournament,tm,7,6,'editor','2020-04-04');
  assert.deepEqual(api.calculateEloRatings(),{a:1489,b:1511,c:1500});
  assert.deepEqual(data.matches[0].scores,[7,0]);
  assert.equal(api.playerEloTimeline('a')[0].date,endedAt);
  data.matches.shift();
  assert.deepEqual(api.calculateEloRatings(),{a:1500,b:1500,c:1500});
  assert.ok(api.completedRealMatchFacts().length);
});

test('Historical events use play date and the race for their stage or phase',()=>{
  const tournaments=[
    {id:'old',format:'groups_sko',discipline:'9-ball',raceTo:3,playoffRaceTo:7,
      variableRaceEnabled:true,raceByStage:{final:8},historicalDate:'2019-01-01',matches:[
        {id:'final',stage:'final',status:'done',player1Id:'a',player2Id:'b',
          score1:8,score2:0,winnerId:'a',finishedAt:'2026-03-01'},
        {id:'short',group:true,status:'done',player1Id:'a',player2Id:'b',
          score1:2,score2:0,winnerId:'a',finishedAt:'2026-03-02'},
        {id:'playoff',status:'done',player1Id:'a',player2Id:'b',
          score1:7,score2:6,winnerId:'a',finishedAt:'2026-03-03'}
      ]},
    {id:'unknown',discipline:'9-ball',matches:[
      {id:'manual',status:'done',player1Id:'a',player2Id:'b',score1:7,score2:0,winnerId:'a'}
    ]}
  ];
  const api=app({players,tournaments,matches:[saved('recent',{winner:1,scores:[6,7]})]});
  const timeline=api.playerEloTimeline('a');
  assert.deepEqual(timeline.map(p=>p.fact.key),['T:old|final','T:old|playoff','M:recent']);
  assert.equal(timeline[0].value,1525);
  assert.equal(timeline.at(-1).value,api.calculateEloRatings().a);
  assert.equal(timeline.at(-1).value,api.tournamentEloValue('a'));
});
