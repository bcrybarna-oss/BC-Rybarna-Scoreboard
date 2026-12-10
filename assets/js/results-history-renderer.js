// History and match-detail HTML only; selection, permissions, navigation, DOM and action handlers belong to the app.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ResultsHistoryRenderer=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  const {esc,savedMatchSideDisplayName,winnerTableHistoryRows,winnerTableProgressRows,matchConfirmationBadge,ghostBallCountLabel,solo14GhostDifficultyLabel,durationText,breakModeLabel,matchIsDoubles,matchHasHandicap,matchHandicapScores,statVal,canResumeIncompleteMatch,isAdmin,canAdminConfirm,canCorrectMatch,playerStatsCard14,fourteenInningsTimelineHtml,ghostMatchStatsCard,winnerTableResultHtml,playerStatsCardNormal,matchEvidenceMode,basicMatchSummaryCard,matchAnalyticsPanel,handicapInfoHtml,winnerTablePlayerStatsCard,ghostRackHistoryRows,tournamentFormatLabel,tournamentDisciplineSummary,seriesHistoryNoticeHtml,evidenceModeBadge,canManageSeries}=o;
  function matchFormatBadgesHtml(m){
    const doubles=matchIsDoubles(m);
    const handicap=matchHasHandicap(m);
    const hs=matchHandicapScores(m);
    if(!doubles && !handicap)return '';
    return `${doubles?'<span class="badge gold">DVOJICE</span>':''}
      ${handicap?`<span class="badge" style="margin-left:${doubles?'6px':'0'};border-color:#705820;color:#f1d67a">HANDICAP ${esc(String(hs[0]))}:${esc(String(hs[1]))}</span>`:''}`;
  }

  function winnerTableHistoryHtml(m){
    const rows=winnerTableHistoryRows(m);
    if(!rows.length)return '';
    return `<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin-top:10px">
      ${rows.map((r,pos)=>`<div class="subpanel" style="margin:0;padding:9px 7px;text-align:center;${pos===0?'border-color:var(--gold);':''}">
        <div class="muted" style="font-size:10px;font-weight:900">${pos===0?'NEJVÍCE VÝHER':'HRÁČ'}</div>
        <div style="font-weight:950;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.name)}</div>
        <div style="font-size:22px;font-weight:950;color:var(--gold2);margin-top:3px">${r.wins}</div>
        <div class="muted" style="font-size:10px">VÝHER</div>
      </div>`).join('')}
    </div>`;
  }

  function winnerTableProgressHtml(m,compact=false){
    if(!m?.winnerTableMode||!m.winnerTable)return '';
    const names=m.winnerTable.players.map((p,i)=>p?.displayName||p?.realName||('Hráč '+(i+1)));
    const all=winnerTableProgressRows(m),visible=compact?all.slice(-5):all;
    const heading=compact?'POSLEDNÍ RACKY • VÝVOJ SKÓRE':'VÝVOJ SKÓRE • RACK PO RACKU';
    const content=visible.length
      ? '<div class="wt-progress-scroll"><table class="wt-progress-table"><thead><tr><th>Rack</th><th>Vítěz</th>'+
        names.map(n=>'<th>'+esc(n)+'</th>').join('')+'</tr></thead><tbody>'+
        visible.map(r=>'<tr><td>#'+r.rack+'</td><td class="wt-progress-winner">'+esc(names[r.winnerIndex])+'</td>'+
        r.scores.map((score,i)=>'<td class="'+(i===r.winnerIndex?'wt-progress-highlight':'')+'">'+esc(String(score))+'</td>').join('')+'</tr>').join('')+
        '</tbody></table></div>'+
        (compact&&all.length>visible.length?'<div class="muted" style="font-size:11px;margin-top:5px">Posledních '+visible.length+' z '+all.length+' racků. Kompletní průběh je ve statistikách.</div>':'')
      : '<div class="muted" style="font-size:12px">Zatím žádný vyhraný rack.</div>';
    return '<div class="wt-progress-box"><div class="wt-progress-title">'+heading+'</div>'+content+'</div>';
  }
  function historyListHtml(list){
    return list.length ? list.map(m=>{
      const date=new Date(m.startedAt).toLocaleString('cs-CZ',{dateStyle:'medium',timeStyle:'short'});
      const complete=(m.status||'complete')==='complete';
      return `<div class="history-item">
        <div class="history-line">
          <div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              ${m.solo14
                ? `<strong>${esc(m.playerNames[0])}</strong> • <strong>SÓLO 14.1${m.solo14GhostMode?' VS GHOST':''}</strong>`
                : (m.winnerTableMode
                    ? `<strong>VÍTĚZ NA STOLE</strong> • ${winnerTableHistoryRows(m).map(r=>`<strong>${esc(r.name)}</strong>`).join(' • ')}`
                    : (m.ghostMode
                        ? `<strong>${esc(m.playerNames[0])}</strong> vs <strong>GHOST</strong>`
                        : `<strong>${esc(savedMatchSideDisplayName(m,0))}</strong> vs <strong>${esc(savedMatchSideDisplayName(m,1))}</strong>`))}
              ${matchFormatBadgesHtml(m)}
              <span class="status-badge ${complete?'complete':'incomplete'}">${complete?'DOKONČENO':(m.status==='pending_confirmation'?'ČEKÁ NA POTVRZENÍ':(m.status==='needs_correction'?'K OPRAVĚ':'NEDOHRÁNO'))}</span>
              ${matchConfirmationBadge(m)}
            </div>
            <div class="muted">${esc(m.discipline.toUpperCase())}${m.ghostMode&&ghostBallCountLabel(m)?' • '+esc(ghostBallCountLabel(m)):''}${m.solo14GhostMode?' • '+esc(solo14GhostDifficultyLabel(m,true)):''} • ${m.discipline==='14.1'?'do '+m.target:'Race to '+m.target} • ${esc(date)}</div>
          </div>
          ${m.winnerTableMode
            ? `<div class="history-score" style="font-size:15px;text-align:right">3 HRÁČI</div>`
            : `<div class="history-score">${m.scores[0]} : ${m.scores[1]}</div>`}
        </div>
        ${m.winnerTableMode ? winnerTableHistoryHtml(m)+winnerTableProgressHtml(m) : ''}
        <div class="muted" style="margin-top:8px">Délka ${durationText(m)} • ${m.discipline==='14.1'?'pouze první rozstřel':breakModeLabel(m.breakMode).toLowerCase()} • shot clock ${m.useClock?(m.clock.first+'/'+m.clock.normal):'ne'}</div>
        ${(matchIsDoubles(m)||matchHasHandicap(m))
          ? `<div style="margin-top:6px;font-size:12px;font-weight:950;color:var(--gold2)">
              ${matchIsDoubles(m)?'DVOJICE':''}
              ${matchIsDoubles(m)&&matchHasHandicap(m)?' • ':''}
              ${matchHasHandicap(m)?'HANDICAP '+esc(String(matchHandicapScores(m)[0]))+':'+esc(String(matchHandicapScores(m)[1])):''}
            </div>`
          : ''}
        ${m.solo14
          ? `<div style="margin-top:7px;font-weight:950;color:var(--gold2)">NEJVYŠŠÍ NÁBĚH: ${esc(String(statVal(m,0,'highRun14')))}</div>`
          : ''}
        <div class="item-actions">
          ${canResumeIncompleteMatch(m)
            ? `<button class="btn primary" onclick="resumeLocalMatch('${m.id}')">▶ POKRAČOVAT V ZÁPASE</button>`
            : ''}
          <button class="btn primary" onclick="showSavedMatchStats('${m.id}')">STATISTIKY ZÁPASU</button>
          <button class="btn" onclick="shareSavedMatch('${m.id}')">SDÍLET VÝSLEDEK</button>
          <button class="btn" onclick="generateSavedMatchPdf('${m.id}')">EXPORT PDF</button>
          ${isAdmin()?`<button class="btn" onclick="openMatchMetadataAdmin('${m.id}')">UPRAVIT INFO</button>`:''}
          ${canAdminConfirm(m)
            ? `<button class="btn primary" onclick="adminConfirmMatchResult('${m.id}')">POTVRDIT JAKO ADMIN</button>`
            : ''}
          ${canCorrectMatch(m)
            ? `<button class="btn primary" onclick="openMatchCorrection('${m.id}')">OPRAVIT SKÓRE</button>`
            : ''}
          ${isAdmin()?`<button class="btn danger" onclick="deleteMatch('${m.id}')">Smazat zápas</button>`:''}
        </div>
      </div>`;
    }).join('') : '<div class="empty">Zatím nejsou uložené žádné zápasy.</div>';
  }
  function statBox(label,value){
    return `<div class="subpanel" style="text-align:center;padding:12px">
      <div class="muted" style="font-size:12px;font-weight:900">${esc(label)}</div>
      <div style="font-size:25px;font-weight:950;margin-top:3px">${esc(String(value))}</div>
    </div>`;
  }

  function winnerTableStatsCard(m){
    const wt=m?.winnerTable;
    if(!wt || !Array.isArray(wt.players))return '<div class="muted">Statistiky session nejsou k dispozici.</div>';
    return `<div class="subpanel" style="margin-top:12px;border-color:rgba(212,175,55,.45)">
      <div style="font-size:17px;font-weight:950">VÍTĚZ NA STOLE • 3 HRÁČI</div>
      <div class="muted" style="margin-top:4px">Každý hráč je vyhodnocen samostatně za celou session bez ohledu na to, kdo byl na stole při jejím ukončení.</div>
    </div>`+winnerTableProgressHtml(m)+wt.players.map((_,i)=>winnerTablePlayerStatsCard(m,i)).join('');
  }

  function ghostRackTimelineHtml(m){
    const rows=ghostRackHistoryRows(m);
    if(!rows.length)return '<div class="muted">Průběh racků zatím není k dispozici.</div>';

    return '<div style="display:grid;gap:7px">'+rows.map(r=>{
      const ball=r.errorBall?' • chyba na kouli '+r.errorBall:'';
      const delta=r.playerDelta?(' • HRÁČ +'+r.playerDelta):(r.ghostDelta?(' • GHOST +'+r.ghostDelta):'');
      const score=(r.scorePlayer!=null&&r.scoreGhost!=null)?(' • stav '+r.scorePlayer+':'+r.scoreGhost):'';
      return '<div style="padding:9px 10px;border:1px solid #303034;border-radius:10px">'+
        '<strong>Rack '+esc(String(r.rack||'—'))+'</strong> • '+esc(String(r.label||r.type||'—'))+
        esc(ball+delta+score)+'</div>';
    }).join('')+'</div>';
  }

  function ghostFullEventLogHtml(m){
    const events=Array.isArray(m?.events)?m.events:[];
    if(!events.length)return '<div class="muted">Žádné události nejsou uložené.</div>';
    return '<div style="display:grid;gap:6px">'+events.map(e=>
      '<div class="event"><strong>'+esc(String(e.time||''))+'</strong> — '+esc(String(e.text||''))+'</div>'
    ).join('')+'</div>';
  }

  function matchDetailHtml(m){
    const complete=(m.status||'complete')==='complete';
    const date=new Date(m.startedAt).toLocaleString('cs-CZ',{dateStyle:'medium',timeStyle:'short'});
    let title='STATISTIKY ZÁPASU';
    let result='';
    let body='';

    if(m.solo14){
      title=m.solo14GhostMode?'STATISTIKY • 14.1 SÓLO VS GHOST':'STATISTIKY • 14.1 SÓLO';
      result=m.solo14GhostMode
        ? esc(m.playerNames[0])+' '+m.scores[0]+' : '+m.scores[1]+' GHOST'
        : esc(m.playerNames[0])+' • '+m.scores[0]+' b';
      body=`<div class="subpanel" style="margin-top:12px;border-color:rgba(212,175,55,.5);text-align:center">
          <div class="muted" style="font-size:11px;font-weight:950">NEJVYŠŠÍ NÁBĚH SESSION</div>
          <div style="font-size:38px;font-weight:950;color:var(--gold2);margin-top:4px">${esc(String(statVal(m,0,'highRun14')))}</div>
        </div>`+playerStatsCard14(m,0)+(m.solo14GhostMode
        ? `<div class="subpanel" style="margin-top:10px">
            <strong>GHOST • ${esc(solo14GhostDifficultyLabel(m,true))}</strong>
            <div class="muted" style="margin-top:5px">
              Chyby hráče (MISS / faul): ${esc(String(m.solo14GhostErrors||0))}
            </div>
          </div>`
        : '')+fourteenInningsTimelineHtml(m);
    }else if(m.ghostMode){
      title='GHOST STATISTIKY • '+m.discipline.toUpperCase();
      result=esc(m.playerNames[0])+' '+m.scores[0]+' : '+m.scores[1]+' GHOST';
      body=ghostMatchStatsCard(m);
    }else if(m.winnerTableMode && m.winnerTable){
      title='STATISTIKY • '+m.discipline.toUpperCase()+' • VÍTĚZ NA STOLE';
      result=winnerTableResultHtml(m);
      body=winnerTableStatsCard(m);
    }else if(m.discipline==='14.1'){
      title='STATISTIKY • 14.1 NEKONEČNÁ';
      result=esc(m.playerNames[0])+' '+m.scores[0]+' : '+m.scores[1]+' '+esc(m.playerNames[1]);
      body=playerStatsCard14(m,0)+playerStatsCard14(m,1)+fourteenInningsTimelineHtml(m);
    }else{
      title='STATISTIKY • '+m.discipline.toUpperCase()+(matchIsDoubles(m)?' • DVOJICE':'')+(matchHasHandicap(m)?' • HANDICAP':'');
      result=esc(savedMatchSideDisplayName(m,0))+' '+m.scores[0]+' : '+m.scores[1]+' '+esc(savedMatchSideDisplayName(m,1));
      body=matchEvidenceMode(m)==='basic'
        ? basicMatchSummaryCard(m)
        : matchAnalyticsPanel(m)+playerStatsCardNormal(m,0)+playerStatsCardNormal(m,1);
    }

    const matchDescriptionBlock=m.streamMatchTitle
      ? `<div class="subpanel" style="margin-bottom:12px;border-color:rgba(212,175,55,.45)"><div style="font-size:11px;font-weight:950;color:var(--muted);letter-spacing:.5px">NÁZEV / POPIS ZÁPASU</div><div style="font-size:16px;font-weight:950;color:var(--gold2);margin-top:5px">${esc(m.streamMatchTitle)}</div></div>`
      : '';
    body=matchDescriptionBlock+body;

    let winnerBanner='';
    if(complete && !m.solo14 && !m.ghostMode && !m.winnerTableMode && (m.winner===0 || m.winner===1)){
      winnerBanner=`<div style="
        margin-bottom:14px;
        padding:12px 14px;
        border:1px solid var(--gold);
        border-radius:12px;
        background:rgba(212,175,55,.09);
        text-align:center;
        font-size:20px;
        font-weight:950;
        color:var(--gold2)
      ">🏆 VÍTĚZ: ${esc(savedMatchSideDisplayName(m,m.winner))} • ${esc(String(m.scores[0]))}:${esc(String(m.scores[1]))}</div>`;
    }

    const matchTypeInfo=(matchIsDoubles(m)||matchHasHandicap(m))
      ? `<div class="subpanel" style="margin-bottom:10px;padding:10px 12px;text-align:center;border-color:rgba(212,175,55,.45)">
          ${matchFormatBadgesHtml(m)}
          ${matchIsDoubles(m)
            ? `<div class="muted" style="margin-top:7px;font-size:12px">
                ${esc(savedMatchSideDisplayName(m,0))}
                vs
                ${esc(savedMatchSideDisplayName(m,1))}
              </div>`
            : ''}
        </div>`
      : '';
    const handicapInfo=handicapInfoHtml(m);
    const evidenceInfo=`<div class="subpanel" style="margin-bottom:10px;padding:9px 12px">
      <strong>${matchEvidenceMode(m)==='full'?'ROZŠÍŘENÉ STATISTIKY':'ZÁKLADNÍ SKÓRE'}</strong>
      <div class="muted" style="margin-top:4px;font-size:12px">${matchEvidenceMode(m)==='full'?'Zápas byl veden přes rozšířené počítadlo a jeho akční statistiky se započítávají do detailních statistik hráčů.':'Zápas byl veden pouze jako základní skóre; používá se pro výsledky, ELO a rackovou bilanci, ne pro detailní akční procenta.'}</div>
    </div>`;
    body=winnerBanner+matchTypeInfo+handicapInfo+evidenceInfo+`<div class="muted" style="font-weight:800">
      ${esc(date)} • délka ${esc(durationText(m))} • ${complete?'dokončeno':'nedohráno'}
    </div>
    <div class="subpanel" style="margin-top:10px;padding:10px 12px">
      <div class="muted" style="font-size:11px;font-weight:900;letter-spacing:.06em">ID ZÁPASU / FIREBASE</div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:5px">
        <code style="font-size:12px;word-break:break-all;flex:1;min-width:180px">${esc(String(m.id||'—'))}</code>
        <button class="btn ghost" style="padding:8px 10px" onclick="copyCurrentStatsMatchId()">KOPÍROVAT ID</button>
      </div>
    </div>`+body;

    return {title,result,body};
  }
  function tournamentResultCardHtml(t,{all,date,winnerName}){return `<div class="subpanel" style="margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap">
          <div style="flex:1;min-width:230px">
            <div style="font-size:22px;font-weight:950">${esc(t.name||'Turnaj')}</div>
            <div class="muted" style="margin-top:5px">
              ${esc(tournamentFormatLabel(t))} • ${esc(tournamentDisciplineSummary(t))} • Race to ${t.raceTo}${t.variableRaceEnabled?' • proměnlivé Race to':''}${t.groupAdvanceTieRule==='head_to_head'?' • shoda bodů: vzájemný zápas':' • shoda bodů: skóre'}${t.groupPenaltyTieBreak?' • nerozhodnuto: penalty':''}
              ${date?' • '+esc(date):''} • ${all.length} zápasů
            </div>
            <div style="margin-top:7px"><strong>Vítěz:</strong> ${esc(winnerName)}</div>
          </div>
          <button class="btn primary" onclick="openTournamentResultDetail('${t.id}')">VÝSLEDKY</button>
        </div>
      </div>`;}

  function seriesResultCardHtml(s,{completed,total,standings,leader,leaderName,leaderPts}){return `<div class="subpanel" style="margin-bottom:12px">
        <div data-series-history-slot="${esc(s.id)}">${seriesHistoryNoticeHtml(s)}</div>
        <div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap">
          <div style="flex:1;min-width:230px">
            <div style="font-size:22px;font-weight:950">${esc(s.name||'Série')}</div>
            <div class="muted" style="margin-top:5px">
              ${esc(s.club||'')}${s.season?' • '+esc(s.season):''} • ${completed}/${total} odehraných turnajů • ${standings.length} hráčů
            </div>
            <div style="margin-top:7px"><strong>Průběžně vede:</strong> ${esc(leaderName)}${leader?' • '+leaderPts+' bodů':''}</div>
          </div>
          <button class="btn primary" onclick="openTournamentSeries('${s.id}')">POŘADÍ SÉRIE</button>
        </div>
      </div>`;}

  function playerHistoryCardHtml(f,{i,j,opponentName,resultLabel,date}){return `<div class="history-item" style="margin-bottom:10px">
        <div class="history-line">
          <div style="min-width:0">
            <strong>${resultLabel} • ${esc(opponentName)}</strong>${evidenceModeBadge(matchEvidenceMode(f))}
            ${f.doublesMode?'<span class="badge gold" style="margin-left:6px">DVOJICE</span>':''}
            ${f.handicapEnabled
              ? `<span class="badge" style="margin-left:6px;border-color:#705820;color:#f1d67a">HANDICAP ${esc(String(Number(f.handicapScores?.[0]||0)))}:${esc(String(Number(f.handicapScores?.[1]||0)))}</span>`
              : ''}
            ${f.streamMatchTitle?`<div style="margin-top:4px;color:var(--gold2);font-weight:850;font-size:12px">${esc(f.streamMatchTitle)}</div>`:''}
            <div class="muted" style="margin-top:4px">
              ${esc((f.discipline||'').toUpperCase())}
              ${f.tournamentName?' • '+esc(f.tournamentName):''}
              ${f.roundLabel?' • '+esc(f.roundLabel):''}
              • ${esc(date)}
            </div>
          </div>
          <div class="history-score">${Number(f.scores?.[i]||0)} : ${Number(f.scores?.[j]||0)}</div>
        </div>
        ${f.savedMatchId
          ? `<div class="item-actions" style="margin-top:8px">
              <button class="btn" onclick="showSavedMatchStats('${f.savedMatchId}')">STATISTIKY ZÁPASU</button>
            </div>`
          : `<div class="muted" style="margin-top:7px;font-size:12px">Výsledek byl zapsán přímo v turnaji.</div>`}
      </div>`;}

  function myStatsFactLineHtml(f,{i,j,won,opp,desc}){return `<div class="history-line" style="align-items:center"><div style="min-width:0"><strong>${won?'VÝHRA':'PROHRA'} • ${esc(opp)}</strong><div class="muted" style="margin-top:3px">${esc(desc)} ${evidenceModeBadge(matchEvidenceMode(f))}</div></div><div style="font-size:22px;font-weight:950;color:${won?'var(--gold2)':'inherit'}">${Number(f.scores?.[i]||0)}:${Number(f.scores?.[j]||0)}</div></div>`;}

  function playerHistoryFilterHtml(playerMatchHistoryFilter,allFacts,fullCount,basicCount){return `<div class="subpanel" style="margin-bottom:12px">
      <div style="font-weight:950;margin-bottom:7px">REŽIM EVIDENCE</div>
      <div class="item-actions">
        <button class="btn ${playerMatchHistoryFilter==='all'?'primary':''}" onclick="setPlayerMatchHistoryFilter('all')">VŠECHNY (${allFacts.length})</button>
        <button class="btn ${playerMatchHistoryFilter==='full'?'primary':''}" onclick="setPlayerMatchHistoryFilter('full')">ROZŠÍŘENÉ (${fullCount})</button>
        <button class="btn ${playerMatchHistoryFilter==='basic'?'primary':''}" onclick="setPlayerMatchHistoryFilter('basic')">ZÁKLADNÍ (${basicCount})</button>
      </div>
      <div class="muted" style="margin-top:8px;font-size:12px">Detailní akční statistiky se počítají pouze ze zápasů vedených přes rozšířené počítadlo.</div>
    </div>`;}

  function seriesStandingsHtml(s,standings){return `      <h3>CELKOVÉ POŘADÍ</h3>
      ${standings.length?`<div style="overflow:auto"><table class="stats-table">
        <thead><tr><th>#</th><th>Hráč</th><th>Turnaje</th><th>1.</th><th>2.</th><th>3.</th><th>Body</th></tr></thead>
        <tbody>${standings.map((r,i)=>`<tr>
          <td class="standings-pos">${i+1}</td>
          <td>
            <strong>${esc(r.displayName||r.playerId)}</strong>
            ${r.guest?'<span class="tournament-badge" style="margin-left:6px">HOST</span>':''}
          </td>
          <td class="num">${r.tournaments}</td><td class="num">${r.wins}</td><td class="num">${r.seconds}</td><td class="num">${r.thirds}</td>
          <td class="num"><strong style="color:var(--gold2)">${r.points}</strong></td>
        </tr>`).join('')}</tbody>
      </table></div>`:'<div class="muted">Série zatím nemá dokončené výsledky.</div>'}`;}

  function historicalSeriesResultHtml(s,ht,placementsText){return `<div class="subpanel" style="margin-top:8px">
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap">
            <div>
              <strong>${esc(ht.name||'Historický turnaj')}</strong>
              <div class="muted">${ht.date?esc(new Date(ht.date+'T12:00:00').toLocaleDateString('cs-CZ'))+' • ':''}${(ht.results||[]).length} hráčů • ručně zadaný výsledek</div>
            </div>
            ${canManageSeries(s)?`<button class="btn danger" onclick="deleteHistoricalSeriesTournament('${s.id}','${ht.id}')">SMAZAT</button>`:''}
          </div>
          <div class="muted" style="margin-top:5px">${ht.statsComplete?('Kompletní W/L • '+Number((ht.matches||[]).length)+' zápasů'):'Pouze konečné pořadí • W/L neúplné'}</div>
          <div class="muted" style="margin-top:7px">${placementsText()}</div>
        </div>`;}
  return Object.freeze({tournamentResultCardHtml,seriesResultCardHtml,playerHistoryCardHtml,myStatsFactLineHtml,playerHistoryFilterHtml,seriesStandingsHtml,historicalSeriesResultHtml,statBox,winnerTableStatsCard,ghostRackTimelineHtml,ghostFullEventLogHtml,matchDetailHtml,historyListHtml,matchFormatBadgesHtml,winnerTableHistoryHtml,winnerTableProgressHtml});
}
return Object.freeze({create});
});
