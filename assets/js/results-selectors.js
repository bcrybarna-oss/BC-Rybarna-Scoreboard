// Results selection/aggregation only. Application data and domain/identity helpers are explicit inputs.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ResultsSelectors=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  const {allTournamentMatches,uid,matchHasHandicap,matchHandicapScores,matchIsDoubles,eloRaceTo,eloExcludedMatch,eloAdministrativeResult,tournamentRaceForMatch,tournamentHandicapForPlayer,tournamentPlayerName,tournamentDisciplineForMatch,actualRackScores}=o;
  function matchEvidenceMode(matchLike){
    if(!matchLike) return 'basic';
    if(matchLike.evidenceMode==='full' || matchLike.evidenceMode==='basic') return matchLike.evidenceMode;
    if(matchLike.counterMode==='simple') return 'basic';
    if(matchLike.counterMode==='full') return 'full';
    // Ručně zapsané turnajové výsledky neobsahují akční statistiky.
    if(matchLike.source==='tournament' || matchLike.savedMatchId===null) return 'basic';
    // Starší uložené zápasy vznikly před explicitním označením režimu; bereme je jako rozšířené.
    return 'full';
  }

  function aggregateDetailedTags(facts,pid){
    const result={};
    for(const type of ['jump','bank']){
      const prefix=type+'Shot';let known=0,unknown=0,attempts=0,successful=0;
      for(const f of facts){
        if(matchEvidenceMode(f)!=='full')continue;
        const row=f.stats?.[f.playerIds.indexOf(pid)];
        if(!row || !Object.prototype.hasOwnProperty.call(row,prefix+'Attempts')){unknown++;continue;}
        known++;if(row[prefix+'Partial'])unknown++;
        attempts+=Number(row[prefix+'Attempts']||0);successful+=Number(row[prefix+'Successful']||0);
      }
      if(known){result[prefix+'Attempts']=attempts;result[prefix+'Successful']=successful;result[prefix+'Partial']=unknown>0;}
    }
    return result;
  }

  function completedRealMatchFacts(data,forElo=false){
    const byKey=new Map();
    const slotsByKey=new Map();
    const slotsByMatchId=new Map();
    if(forElo){
      for(const t of data.tournaments||[]){
        if(!t?.id)continue;
        for(const tm of allTournamentMatches(t)){
          if(!tm?.id)continue;
          const key='T:'+t.id+'|'+tm.id;
          const slot={key,t,tm};
          slotsByKey.set(key,slot);
          if(tm.scoreboardMatchId)slotsByMatchId.set(tm.scoreboardMatchId,slot);
        }
      }
    }

    // Nejdřív vezmeme uložené /matches. U turnajových zápasů deduplikujeme
    // podle tournamentId + tournamentMatchId, ne podle id archivního záznamu.
    (data.matches||[]).forEach(m=>{
      if(!m || (m.status||'complete')!=='complete')return;
      if(m.solo14 || m.ghostMode || m.winnerTableMode || m.doublesMode)return;
      if(!Array.isArray(m.playerIds) || m.playerIds.length<2)return;

      const tournamentId=m.tournamentLink?.tournamentId||'';
      const tournamentMatchId=m.tournamentLink?.tournamentMatchId||'';
      const linkedKey=tournamentId && tournamentMatchId?'T:'+tournamentId+'|'+tournamentMatchId:null;
      const slot=slotsByMatchId.get(m.id)||slotsByKey.get(linkedKey);
      const key=slot?.key||linkedKey||(m.id?'M:'+m.id:forElo?null:'M:'+uid());
      if(!key)return;
      const archiveId=slot?.tm.scoreboardMatchId;
      if(forElo && archiveId && !String(archiveId).startsWith('manual_tournament_') &&
        !slot.tm.manualResult && m.id!==archiveId)return;

      const endedAt=m.endedAt||m.finishedAt||m.startedAt||'';
      const fact={
        key,
        source:'saved',
        evidenceMode:matchEvidenceMode(m),
        savedMatchId:m.id||null,
        tournamentId:tournamentId||null,
        tournamentMatchId:tournamentMatchId||null,
        tournamentName:tournamentId
          ? ((data.tournaments||[]).find(t=>t.id===tournamentId)?.name||'Turnaj')
          : '',
        playerIds:[m.playerIds[0],m.playerIds[1]],
        playerNames:Array.isArray(m.playerNames)?[m.playerNames[0]||'',m.playerNames[1]||'']:['',''],
        scores:[Number(m.scores?.[0]||0),Number(m.scores?.[1]||0)],
        handicapEnabled:matchHasHandicap(m),
        handicapScores:matchHandicapScores(m),
        doublesMode:matchIsDoubles(m),
        winnerId:(m.winner===0||m.winner===1)?m.playerIds[m.winner]:null,
        discipline:m.discipline||'',
        roundLabel:'',
        endedAt,
        stats:m.stats||null
      };

      if(forElo){
        const {t,tm}=slot||{};
        fact.scores=[Number(m.scores?.[0]??NaN),Number(m.scores?.[1]??NaN)];
        if(tm?.scoreCorrection){
          // Opravené skóre je v turnaji a může mít opačné pořadí hráčů.
          fact.playerIds=[tm.player1Id,tm.player2Id];
          fact.scores=[Number(tm.score1??NaN),Number(tm.score2??NaN)];
          fact.winnerId=tm.winnerId;
        }
        fact.winner=fact.playerIds.indexOf(fact.winnerId);
        fact.recordedAt=fact.endedAt;
        fact.endedAt=t?.historicalDate||fact.endedAt||tm?.finishedAt||t?.createdAt||'';
        fact.raceTo=eloRaceTo(m.target,m.raceTo,m.tournamentLink?.raceTo,m.leagueLink?.raceTo,
          tm?.target,tm?.raceTo,slot?tournamentRaceForMatch(t,tm,null):null);
        fact.counterFinished=!slot && !linkedKey && m.status==='complete' && m.endedAt && m.startedAt;
        fact.excluded=eloExcludedMatch(m) || eloAdministrativeResult(tm) ||
          fact.handicapScores.some(n=>n!==0) ||
          (slot && !Array.isArray(m.handicapScores) &&
            fact.playerIds.some(id=>tournamentHandicapForPlayer(t,id)!==0));
      }

      const prev=byKey.get(key);
      if(!prev || new Date(fact.endedAt||0)>new Date(prev.endedAt||0)){
        byKey.set(key,fact);
      }
    });

    // Potom doplníme turnajové zápasy, které v /matches vůbec nejsou
    // (např. ručně zapsané výsledky play-off).
    (data.tournaments||[]).forEach(t=>{
      if(!t)return;
      allTournamentMatches(t).forEach(tm=>{
        if(!tm || !tm.player1Id || !tm.player2Id)return;
        if(!(tm.status==='done' || tm.winnerId || tm.loserId))return;

        const key='T:'+t.id+'|'+tm.id;
        if(byKey.has(key))return;
        if(forElo && (!tm.id || (tm.status && tm.status!=='done') || eloAdministrativeResult(tm) ||
          (tm.scoreboardMatchId && !String(tm.scoreboardMatchId).startsWith('manual_tournament_') && !tm.manualResult)))return;

        let winnerId=tm.winnerId||null;
        if(!winnerId && Number.isFinite(Number(tm.score1)) && Number.isFinite(Number(tm.score2))){
          if(Number(tm.score1)>Number(tm.score2))winnerId=tm.player1Id;
          else if(Number(tm.score2)>Number(tm.score1))winnerId=tm.player2Id;
        }

        const fact={
          key,
          source:'tournament',
          evidenceMode:'basic',
          savedMatchId:null,
          tournamentId:t.id,
          tournamentMatchId:tm.id,
          tournamentName:t.name||'Turnaj',
          playerIds:[tm.player1Id,tm.player2Id],
          playerNames:[
            tournamentPlayerName(tm.player1Id,t),
            tournamentPlayerName(tm.player2Id,t)
          ],
          scores:[Number(tm.score1||0),Number(tm.score2||0)],
          handicapEnabled:!!t.handicapEnabled,
          handicapScores:[tournamentHandicapForPlayer(t,tm.player1Id),tournamentHandicapForPlayer(t,tm.player2Id)],
          winnerId,
          discipline:tournamentDisciplineForMatch(t,tm),
          roundLabel:tm.roundLabel||tm.bracket||'',
          endedAt:tm.finishedAt||t.updatedAt||t.createdAt||'',
          stats:null
        };
        if(forElo){
          fact.winner=fact.playerIds.indexOf(winnerId);
          fact.scores=[Number(tm.score1??NaN),Number(tm.score2??NaN)];
          fact.raceTo=eloRaceTo(tm.target,tm.raceTo,tournamentRaceForMatch(t,tm,null));
          fact.excluded=fact.handicapScores.some(n=>n!==0);
          fact.recordedAt=tm.finishedAt||tm.manualResultAt;
          fact.endedAt=t.historicalDate||tm.finishedAt||t.createdAt||t.updatedAt||'';
        }
        byKey.set(key,fact);
      });
    });

    return [...byKey.values()];
  }

  function playerMatchHistoryFacts(data,pid){
    return completedRealMatchFacts(data)
      .filter(f=>f.playerIds.includes(pid))
      .sort((a,b)=>new Date(b.endedAt||0)-new Date(a.endedAt||0));
  }

  function playerAggregate(data,pid){
    const facts=playerMatchHistoryFacts(data,pid);
    let wins=0,losses=0,racksFor=0,racksAgainst=0;
    let detailedMatches=0;
    let soloSessions14=0,ghostSessions=0;

    let extras={
      breaks:0,dryBreaks:0,softBreaks:0,softDryBreaks:0,breakFouls:0,breakPottedBalls:0,breakPottedTracked:0,aces:0,breakAndRun:0,runouts:0,pushOuts:0,pushOutsReturned:0,twoWayAttempts:0,twoWaySuccessful:0,twoWayPotSuccess:0,twoWaySafetySuccess:0,nineBallCombos:0,nineBallCaroms:0,tenBallCombos:0,tenBallCaroms:0,missBall1:0,missBall2:0,missBall3:0,missBall4:0,missBall5:0,missBall6:0,missBall7:0,missBall8:0,missBall9:0,missBall10:0,breakBall1:0,breakBall2:0,breakBall3:0,breakBall4:0,breakBall5:0,breakBall6:0,breakBall7:0,breakBall8:0,breakBall9:0,breakBall10:0,fouls:0,
      safeties:0,successfulSafeties:0,trackedSafeties:0,accidentalSafeties:0,safetyEscapes:0,
      successfulSafetyEscapes:0,resafes:0,misses:0,matchOnlyMisses:0,
      matchOnlyMissBadPosition:0,matchOnlyMissPot:0,threeFoulLosses:0,
      lagWins:0,openingBreakFouls14:0,threeFoulPenalties14:0,
      foulPenaltyPoints14:0,innings14:0,highRun14:0,
      ghostDryBreaks:0,ghostFailedRacks:0,ghostBIHRunouts:0,ghostCleanRunouts:0
    };

    // W/L a skóre počítáme z jednotného deduplikovaného seznamu,
    // který zahrnuje i ručně zapsané turnajové play-off.
    facts.forEach(f=>{
      const i=f.playerIds.indexOf(pid);
      if(i<0)return;
      const j=1-i;

      const actual=actualRackScores(f);
      racksFor+=Number(actual[i]||0);
      racksAgainst+=Number(actual[j]||0);

      if(f.winnerId===pid)wins++;
      else if(f.winnerId && f.winnerId===f.playerIds[j])losses++;

      // Detailní akční statistiky bereme pouze ze zápasů vedených rozšířeným počítadlem.
      // Základní skóre a ručně zadané turnajové výsledky ovlivňují W/L, ELO a racky, ale ne detailní procenta.
      if(matchEvidenceMode(f)!=='full')return;
      const statRow=(f.stats && f.stats[i]) ? f.stats[i] : null;
      if(!statRow)return;
      detailedMatches++;

      Object.keys(extras).forEach(k=>{
        if((k==='breaks' || k==='dryBreaks') &&
           !Object.prototype.hasOwnProperty.call(statRow,'dryBreaks')){
          return;
        }
        const v=Number(statRow[k]||0);
        if(k==='highRun14')extras[k]=Math.max(extras[k],v);
        else extras[k]+=v;
      });
    });

    // Sólo/Ghost zůstávají vedené z uložené historie /matches a nejsou součástí W/L.
    (data.matches||[]).forEach(m=>{
      if(!m || (m.status||'complete')!=='complete' || !Array.isArray(m.playerIds) || !m.playerIds.includes(pid))return;
      if(m.solo14)soloSessions14++;
      if(m.ghostMode)ghostSessions++;
    });

    return {
      matches:facts.length,
      detailedMatches,
      wins,
      losses,
      racksFor,
      racksAgainst,
      soloSessions14,
      ghostSessions,
      ...extras,
      ...aggregateDetailedTags(facts,pid)
    };
  }

  function playerAggregateByDiscipline(data,pid,discipline='all'){
    if(discipline==='all') return playerAggregate(data,pid);
    const facts=playerMatchHistoryFacts(data,pid).filter(f=>f.discipline===discipline);
    let wins=0,losses=0,racksFor=0,racksAgainst=0,detailedMatches=0;
    let extras={
      breaks:0,dryBreaks:0,softBreaks:0,softDryBreaks:0,breakFouls:0,breakPottedBalls:0,breakPottedTracked:0,aces:0,breakAndRun:0,runouts:0,pushOuts:0,pushOutsReturned:0,twoWayAttempts:0,twoWaySuccessful:0,twoWayPotSuccess:0,twoWaySafetySuccess:0,nineBallCombos:0,nineBallCaroms:0,tenBallCombos:0,tenBallCaroms:0,missBall1:0,missBall2:0,missBall3:0,missBall4:0,missBall5:0,missBall6:0,missBall7:0,missBall8:0,missBall9:0,missBall10:0,breakBall1:0,breakBall2:0,breakBall3:0,breakBall4:0,breakBall5:0,breakBall6:0,breakBall7:0,breakBall8:0,breakBall9:0,breakBall10:0,fouls:0,
      safeties:0,successfulSafeties:0,trackedSafeties:0,accidentalSafeties:0,safetyEscapes:0,successfulSafetyEscapes:0,resafes:0,misses:0,matchOnlyMisses:0,
      matchOnlyMissBadPosition:0,matchOnlyMissPot:0,threeFoulLosses:0,lagWins:0,openingBreakFouls14:0,threeFoulPenalties14:0,foulPenaltyPoints14:0,innings14:0,highRun14:0
    };
    facts.forEach(f=>{
      const i=f.playerIds.indexOf(pid); if(i<0)return;
      const j=1-i,actual=actualRackScores(f);
      racksFor+=Number(actual[i]||0); racksAgainst+=Number(actual[j]||0);
      if(f.winnerId===pid)wins++; else if(f.winnerId===f.playerIds[j])losses++;
      if(matchEvidenceMode(f)!=='full')return;
      const statRow=(f.stats&&f.stats[i])?f.stats[i]:null; if(!statRow)return;
      detailedMatches++;
      Object.keys(extras).forEach(k=>{const v=Number(statRow[k]||0); if(k==='highRun14')extras[k]=Math.max(extras[k],v); else extras[k]+=v;});
    });
    let soloSessions14=0,ghostSessions=0;
    (data.matches||[]).forEach(m=>{
      if(!m || (m.status||'complete')!=='complete' || !Array.isArray(m.playerIds) || !m.playerIds.includes(pid) || m.discipline!==discipline)return;
      if(m.solo14)soloSessions14++; if(m.ghostMode)ghostSessions++;
    });
    return {matches:facts.length,detailedMatches,wins,losses,racksFor,racksAgainst,soloSessions14,ghostSessions,...extras,...aggregateDetailedTags(facts,pid)};
  }
  return Object.freeze({matchEvidenceMode,aggregateDetailedTags,completedRealMatchFacts,playerMatchHistoryFacts,playerAggregate,playerAggregateByDiscipline});
}
return Object.freeze({create});
});
