// History HTML only; selection, permissions, navigation, DOM and action handlers belong to the app.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ResultsHistoryRenderer=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  const {esc,savedMatchSideDisplayName,winnerTableHistoryRows,winnerTableProgressRows,matchConfirmationBadge,ghostBallCountLabel,solo14GhostDifficultyLabel,durationText,breakModeLabel,matchIsDoubles,matchHasHandicap,matchHandicapScores,statVal,canResumeIncompleteMatch,isAdmin,canAdminConfirm,canCorrectMatch}=o;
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
  return Object.freeze({historyListHtml,matchFormatBadgesHtml,winnerTableHistoryHtml,winnerTableProgressHtml});
}
return Object.freeze({create});
});
