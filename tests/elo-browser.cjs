'use strict';

const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const original=fs.readFileSync(path.join(root,'index.html'),'utf8');
const hook=`
  window.eloProbe={
    load(matches,tournaments,fixtures){
      data=defaultData();
      for(const id of ['a','b','c','d','e','f'])data.players[id]={id,name:'Player '+id};
      data.matches=matches;
      data.tournaments=tournaments;
      ensureLeagueSever().fixtures=fixtures;
      currentUserPlayerId='a';
      cloudAuthenticated=true;
    },
    render(){
      renderStats();
      renderPlayers();
      renderPlayerDevelopment('a');
      renderMyStats('9-ball');
      renderLeaguePlayerStats();
      return {
        ratings:calculateEloRatings(),discipline:calculateEloRatings('9-ball'),
        seed:tournamentIdsSortedByElo(['c','b','a']),
        timeline:playerEloTimeline('a').map(f=>f.value),
        baseline:oldElo(),
        league:leaguePlayerStatsRows().rows.map(r=>[r.id,r.elo,r.played])
      };
    },
    correct(){
      const t=data.tournaments[0];
      applyCompletedTournamentScoreCorrection(t,t.groups[0].matches[0],7,6,'mock','2020-06-01');
    },
    remove(id){data.matches=data.matches.filter(m=>m.id!==id);},
    correctLeague(){const leg=ensureLeagueSever().fixtures[0].legs[0];
      leg.score=[3,2];leg.completedAt='2020-06-01';}
  };
`;
const baseline=fs.readFileSync(process.env.ELO_BASELINE_HTML||path.join(root,'index.html'),'utf8');
const legacy=baseline.match(/  function calculateEloRatings\(discipline=null\)\{[\s\S]*?\n  \}/)?.[0];
const oldCode=process.env.ELO_BASELINE_HTML
  ? legacy.replace('function calculateEloRatings','function oldElo')
  : 'function oldElo(){return null;}';
const anchor='  function playerElo(pid,discipline=null){';
assert.ok(original.includes(anchor));
const html=original.replace(anchor,()=>oldCode+'\n'+hook+'\n'+anchor);

const archived=(id,index,extra={})=>({
  id,status:'complete',discipline:'9-ball',
  target:1,winner:0,scores:[1,0],playerIds:['a','bcdef'[index%5]],playerNames:['Player a','Opponent'],
  endedAt:new Date(Date.UTC(2020,0,index+1)).toISOString(),...extra
});
const matches=Array.from({length:20},(_,i)=>archived('history-'+i,i));
const tournaments=[{id:'cup',format:'groups',discipline:'9-ball',raceTo:7,name:'Cup',
  groups:[{matches:[{id:'slot',player1Id:'b',player2Id:'a',status:'done',winnerId:'b',
    score1:7,score2:0,scoreboardMatchId:'cup-match',finishedAt:'2020-02-01'}]}]}];
matches.push(archived('cup-match',20,{target:7,scores:[7,0],playerIds:['b','a'],
  tournamentLink:{tournamentId:'cup',tournamentMatchId:'slot'},endedAt:'2020-02-01'}));
matches.push(archived('league-match',22,{target:3,scores:[3,0],playerIds:['a','c'],
  discipline:'8-ball',endedAt:'2020-03-01',leagueLink:{leagueId:'liga_sever_2026',fixtureId:'fixture',legIndex:0}}));
const fixtures=[{id:'fixture',lineup:{home:[{id:'a'}],away:[{id:'c'}]},
  legs:[{index:0,homeSlot:0,awaySlot:0,status:'done',score:[3,0],winner:0,
    matchId:'league-match',completedAt:'2020-03-01'}]}];

async function run(){
  const browser=await chromium.launch(process.env.POOL_CHROMIUM
    ? {executablePath:process.env.POOL_CHROMIUM,headless:true}
    : {channel:'chrome',headless:true});
  try{
    for(const width of [1440,390]){
      const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
      const errors=[];
      const page=await context.newPage();
      page.on('pageerror',error=>errors.push(error.message));
      await context.route('**/*',route=>{
        const url=new URL(route.request().url());
        if(url.origin!=='https://elo-isolated.local')return route.abort();
        if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:html});
        const file=path.resolve(root,'.'+url.pathname);
        if(!file.startsWith(root+path.sep) || !fs.existsSync(file))return route.abort();
        return route.fulfill({path:file});
      });
      await page.goto('https://elo-isolated.local/');
      await page.locator('#cloudOfflineBtn').click();
      await page.evaluate(({matches,tournaments,fixtures})=>{
        fixtures[0].id=matches.at(-1).leagueLink.fixtureId;
        eloProbe.load(matches,tournaments,fixtures);
      },{matches,tournaments,fixtures});
      async function verify(){
        const result=await page.evaluate(()=>eloProbe.render());
        const a=result.ratings.a;
        assert.equal(result.timeline.at(-1),a);
        assert.equal(result.seed[0],'a');
        assert.equal(await page.locator('#statsView tbody tr').filter({hasText:'Player a'}).first().locator('td').nth(1).textContent(),String(a));
        assert.equal(await page.locator('#playersView .player-item').filter({hasText:'Player a'}).locator('.elo-badge').filter({hasText:'ELO'}).textContent(),'ELO '+a);
        assert.equal(await page.locator('#playerDevelopmentCards .subpanel').first().textContent(),'ELO'+a);
        assert.equal(await page.locator('#myStatsView .subpanel').first().locator('div').filter({hasText:/^ELO • 9-BALL$/}).locator('..').locator('div').last().textContent(),String(result.discipline.a));
        assert.deepEqual(errors,[]);
        return result;
      }
      const initial=await verify();
      assert.equal(initial.league[0][1],1511);
      assert.equal(await page.locator('#leaguePlayerStats tbody tr').first().locator('td').last().textContent(),'1511');
      await page.evaluate(()=>{eloProbe.correct();eloProbe.correctLeague();});
      const corrected=await verify();
      assert.ok(corrected.ratings.a>initial.ratings.a);
      assert.equal(corrected.league[0][1],1506);
      await page.evaluate(()=>eloProbe.remove('cup-match'));
      const removed=await verify();
      assert.ok(removed.ratings.a>corrected.ratings.a);
      assert.equal(removed.timeline.length,corrected.timeline.length-1);
      await page.evaluate(()=>eloProbe.remove('league-match'));
      const final=await verify();
      assert.equal(final.league[0][1],1500);
      assert.equal(final.league[0][2],1);
      console.log(width,JSON.stringify({initial,corrected:corrected.ratings,removed:removed.ratings}));
      await context.close();
    }
  }finally{
    await browser.close();
  }
}

run().catch(error=>{console.error(error);process.exitCode=1;});
