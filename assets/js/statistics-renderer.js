// Pure statistics presentation. Data, calculations, permissions, DOM and lifecycle belong to the app.
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.StatisticsRenderer=api;})(typeof window==='object'?window:globalThis,function(){'use strict';
function create(o){
  const {esc,avatarHTML,playerDisplayName,myStatsBreakPct,myStatsBreakConversion,pctStat,detailedRatio,myStatsFactLine}=o;
  function personalStatsHtml({pid,p,a,elo,wr,form,avgBreak,recent,disciplines,discipline}){return `
      <div class="subpanel" style="margin-bottom:14px"><div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">${avatarHTML(p)}<div style="min-width:0;flex:1"><div style="font-size:24px;font-weight:950">${esc(playerDisplayName(p))}</div><div class="muted">${esc(p.name||'')}${p.club?' • '+esc(p.club):''}</div></div><div style="text-align:right"><div class="muted">ELO${discipline==='all'?'':' • '+esc(discipline.toUpperCase())}</div><div style="font-size:30px;font-weight:950;color:var(--gold2)">${elo}</div></div></div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">${disciplines.map(([key,label])=>`<button class="btn ${discipline===key?'primary':''}" onclick="renderMyStats('${key}')">${label}</button>`).join('')}</div>
      <div class="grid three" style="margin-bottom:14px">
        <div class="subpanel"><div class="muted">ZÁPASY</div><div style="font-size:28px;font-weight:950">${a.matches}</div><div class="muted">rozšířeně ${a.detailedMatches||0}</div></div>
        <div class="subpanel"><div class="muted">WINRATE</div><div style="font-size:28px;font-weight:950;color:var(--gold2)">${a.matches?wr+' %':'—'}</div><div class="muted">${a.wins} V • ${a.losses} P</div></div>
        <div class="subpanel"><div class="muted">FORMA • POSLEDNÍCH 10</div><div style="font-size:28px;font-weight:950">${form.pct==null?'—':form.pct+' %'}</div><div class="muted">${form.matches?form.wins+'/'+form.matches+' výher':'bez zápasů'}</div></div>
        <div class="subpanel"><div class="muted">RACKY</div><div style="font-size:28px;font-weight:950">${a.racksFor}:${a.racksAgainst}</div><div class="muted">bez startovních handicapů</div></div>
        <div class="subpanel"><div class="muted">ÚSPĚŠNOST BREAKU</div><div style="font-size:28px;font-weight:950">${myStatsBreakPct(a)}</div><div class="muted">${a.breaks||0} evidovaných breaků</div></div>
        <div class="subpanel"><div class="muted">B&amp;R CONVERSION</div><div style="font-size:28px;font-weight:950">${myStatsBreakConversion(a)}</div><div class="muted">${a.breakAndRun||0} čistých her</div></div>
      </div>
      <div class="subpanel" style="margin-bottom:14px"><div style="font-weight:950;font-size:18px;margin-bottom:10px">DETAILNÍ STATISTIKY</div><div class="grid three">
        <div><span class="muted">Dry break</span><div style="font-size:21px;font-weight:900">${a.dryBreaks||0}</div></div><div><span class="muted">Soft break</span><div style="font-size:21px;font-weight:900">${a.softBreaks||0}</div></div><div><span class="muted">Faul z breaku</span><div style="font-size:21px;font-weight:900">${a.breakFouls||0}</div></div>
        <div><span class="muted">Ø koulí / break</span><div style="font-size:21px;font-weight:900">${avgBreak}</div></div><div><span class="muted">Eso z breaku</span><div style="font-size:21px;font-weight:900">${a.aces||0}</div></div><div><span class="muted">Dohrávky</span><div style="font-size:21px;font-weight:900">${a.runouts||0}</div></div>
        <div><span class="muted">Jistoty</span><div style="font-size:21px;font-weight:900">${a.safeties||0}</div></div><div><span class="muted">Úspěšnost jistot</span><div style="font-size:21px;font-weight:900">${pctStat(a.successfulSafeties,a.trackedSafeties)}</div></div><div><span class="muted">Úspěšnost úniků</span><div style="font-size:21px;font-weight:900">${pctStat(a.successfulSafetyEscapes,a.safetyEscapes)}</div></div>
        <div><span class="muted">Resafe</span><div style="font-size:21px;font-weight:900">${a.resafes||0}</div></div><div><span class="muted">2-WAY</span><div style="font-size:21px;font-weight:900">${a.twoWaySuccessful||0}/${a.twoWayAttempts||0}</div></div><div><span class="muted">PUSH OUT</span><div style="font-size:21px;font-weight:900">${a.pushOuts||0}</div></div><div><span class="muted">Vrácený PUSH OUT</span><div style="font-size:21px;font-weight:900">${a.pushOutsReturned||0}</div></div>
        <div><span class="muted">JUMP SHOT</span><div style="font-size:21px;font-weight:900">${detailedRatio(a,'jump')}</div></div><div><span class="muted">BANK SHOT</span><div style="font-size:21px;font-weight:900">${detailedRatio(a,'bank')}</div></div>
        <div><span class="muted">Fauly</span><div style="font-size:21px;font-weight:900">${a.fouls||0}</div></div><div><span class="muted">3-foul prohry</span><div style="font-size:21px;font-weight:900">${a.threeFoulLosses||0}</div></div><div><span class="muted">Vyhraná tempa</span><div style="font-size:21px;font-weight:900">${a.lagWins||0}</div></div>
        ${(discipline==='14.1'||discipline==='all')?`<div><span class="muted">14.1 High Run</span><div style="font-size:21px;font-weight:900">${a.highRun14||0}</div></div><div><span class="muted">14.1 sólo session</span><div style="font-size:21px;font-weight:900">${a.soloSessions14||0}</div></div>`:''}
      </div><div class="muted" style="margin-top:10px">Detailní herní statistiky se počítají pouze ze zápasů vedených přes rozšířené počítadlo. Výsledky, W/L a racky zahrnují i základní evidenci. ELO používá pouze započitatelné dvouhry.</div></div>
      <div class="subpanel"><div style="font-weight:950;font-size:18px;margin-bottom:10px">POSLEDNÍ ZÁPASY</div>${recent.length?recent.map(f=>myStatsFactLine(f,pid)).join(''):'<div class="empty">V této disciplíně zatím nejsou uložené zápasy.</div>'}</div>`;}

  function developmentCardsHtml({currentElo,formNow,breakNow}){return `
      <div class="subpanel"><div class="muted">ELO</div><div style="font-size:28px;font-weight:950;color:var(--gold2)">${currentElo}</div></div>
      <div class="subpanel"><div class="muted">FORMA • posledních 10</div><div style="font-size:28px;font-weight:950;color:var(--gold2)">${formNow==null?'—':formNow+' %'}</div></div>
      <div class="subpanel"><div class="muted">BREAK • posledních 10</div><div style="font-size:28px;font-weight:950;color:var(--gold2)">${breakNow==null?'—':breakNow+' %'}</div></div>
    `;}

  function developmentLockedHtml({eligible,PLAYER_DEVELOPMENT_MIN_MATCHES,PLAYER_DEVELOPMENT_MIN_OPPONENTS}){return `<div class="empty">
        Vývoj hráče se odemkne po ${PLAYER_DEVELOPMENT_MIN_MATCHES} dokončených zápasech proti alespoň ${PLAYER_DEVELOPMENT_MIN_OPPONENTS} různým soupeřům.<br>
        Aktuálně: <strong>${eligible.matches}/${PLAYER_DEVELOPMENT_MIN_MATCHES} zápasů</strong> •
        <strong>${eligible.opponents}/${PLAYER_DEVELOPMENT_MIN_OPPONENTS} soupeřů</strong>.
      </div>`;}

  function personalLoginRequiredHtml(){return "<div class=\"empty\">Pro zobrazení osobních statistik se nejdřív přihlas.</div>";}

  function personalProfileRequiredHtml(){return "<div class=\"empty\">Tvůj účet zatím nemá přiřazený hráčský profil. Jakmile bude profil propojen, tady se automaticky zobrazí všechny dříve uložené výsledky.</div>";}
  return Object.freeze({personalStatsHtml,developmentCardsHtml,developmentLockedHtml,personalLoginRequiredHtml,personalProfileRequiredHtml});
}
return Object.freeze({create});
});
