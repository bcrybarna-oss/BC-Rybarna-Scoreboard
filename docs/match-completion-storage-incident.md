# Incident completion/recovery — v4.51.157

Dominik,11.12.2026. Main dd39afd/v156. Soukromý export pouze lokálně; žádná produkční Firebase operace.

## Důkazy a hranice závěru
- Skutečný export79 028 B: snapshot69 362 B,31 eventů,56 168 B UNDO uloženého v event.meta.undoSnapshot. Winner Table9-ball,endedAt/complete; NOT_COMMITTED,sendStarted=false,HTTP null,všechny stages NOT_RUN,diagnostics prázdné. To odpovídá neúspěšné první lokální persistence, nikoli potvrzenému serverovému zápisu. Soubor sám neprokazuje konkrétní quota/readback chybu ani zaplnění telefonu.
- Syntetická reprodukce: všechny tři počáteční storage poruchy zastaví před PUT. Následný render na main narazí na editableMatchOwnedByCurrentUser=false kvůli completion blocku; nezměněný discardForeignLocalActiveMatch to zamění za cizí vlastnictví a smaže vlastní active map/pointer. Recovery řetěz zůstává, ale activeLiveMatches jej neindexuje. Další cesta: ended autosave před journalem přepíše obě aktivní kopie, které pak LIVE filtr !endedAt nezobrazí.
- Přímý návratový diskový důkaz: baseline6 FAIL/3 PASS → candidate9 PASS/0 FAIL, output/incident-baseline-final.log a incident-candidate-final.log. Původní tři těla a SHA hlavního zdroje v neměnné syntetické/source fixture, neobsahuje skutečný export.

## Minimální oprava
1. renderMatch u completion locku po sync UI skončí před edit/foreign větví; zachová finální RAM snapshot i dialog/export.
2. Pending detach odpojí pouze runtime, nesmaže pointer/map. Oprávnění tím nevzniká, neautentizovaný/B účet nesmí editovat ani získat kopii A.
3. saveDeviceActiveMatch ignoruje ended kandidáta: finální snapshot patří ověřovanému completion journalu. Poslední resumable kopie zůstává; UNKNOWN/COMMITTED se z ní automaticky neobnoví.
Žádná změna finishMatch, MatchCompletion, HTTP/ETag/ACK, payloadů, recovery retention nebo sportovních pravidel. Při plné kapacitě dokončení stále musí selhat a nabídnout export, nikoli obejít bariéru. Nejnovější neuložené údaje nepřežijí reload; zachován je poslední skutečně bezpečný snapshot, nikoli slib persistence RAM. Již ztracené místní kopie se automaticky neopravují.

## Objem a opakované zápisy
Lokální read-only měření s reálným exportem pouze v RAM; souhrn mimo Git v private/incidents/2026-12-10/storage-measurements.json. Originál nezměněn. Měření obsahuje pointer,map a recovery, nezahrnuje archiv DB/cache, Auth ani jiné aplikace.

| Aktivní modely stejné velikosti | Uložené UTF8 B | Orientační2×UTF16 jednotky B | Recovery kopií |20 idle saveDeviceActiveMatch calls: setItem / serializované B |
|---|---:|---:|---|---|
|1|970989|1933844|12|100 /37453260|
|4|3676005|7321100|12 na každý|100 /145653900|
|8|7282693|14504108|12 na každý|100 /289921420|

Poslední sloupec je lokální opakovaná serializace/zápisy, NE síťový provoz ani nový uložený objem. loadDeviceActiveMatches píše mapu i při read, recovery píše i bez nové signature. Idle calls neznamenají dalších100 uložených kopií. Rozložení Safari kvóty/evikce nelze odvodit z těchto bajtů.

Syntetická dlouhá WT session s původním produkčním snapshot()/UNDO a rostoucí rackHistory:10 akcí85 498 B/4 racky,100 akcí864 158 B/34 racků,300 akcí3 103 914 B/100 racků. Odhad14 plných kopií posledního modelu1,20/12,10/43,45 MB; skutečných12 starších snapshotů může být menších. UNDO neopakuje celé events rekurzivně, ale nese rostoucí WT/detail state, který se násobí recovery kopiemi. Bez samostatného návrhu se UNDO/retention/archiv nemaže ani nezkracuje.

## Historie a skutečná regrese
Porovnány git7015cb4/v142 (před10f2a-2),ea00b5c/v143,5dfffe5/v145 a dd39afd/v156; normalizována jen již schválená raw storage delegace. finishMatch,discardForeignLocalActiveMatch,saveDeviceActiveMatch,loadDeviceActiveMatches,recordActiveMatchRecoverySnapshot a activeLiveMatches jsou ve všech čtyřech shodné. persistFinishedMatch/renderMatch/editableMatchOwnedByCurrentUser se změnily ve143 a pak jsou143/145/156 shodné.
- Ended marker před potvrzením, redundance a retention jsou starší návrhový problém.
- Destruktivní kombinace nového completion edit locku s původním foreign cleanupem vznikla ve143, nikoli přesunem rendererů11. Výše uvedené opravy ji uzavírají bez návratu starého dokončovacího protokolu.

## LIVE: tři datové autority nejsou totéž
- /matches: plný playing/active backup může zůstat starý; activeLiveMatches vybírá !endedAt a playing/active bez TTL.
- /stream/liveMatches: zkrácená public data, reader filtruje neukončené do3min a může požádat o úklid stale vlastního/admin záznamu. Značka stale používá90s, takže90–180s může být veřejný záznam viditelný se značkou.
- Lokální active mapa/current mají přednost před public/secure; nemají TTL, aby nezmizel legitimně pozastavený obnovitelný zápas. Recovery není samostatný LIVE zdroj. Starý lokální/secure model proto může zůstat vidět i po public cleanupu.
Značka stale není důkaz dokončení, oprávnění k mazání ani důvod odstranit výsledek/recovery. Existující public cleanup neodstraňuje /matches nebo lokální mapu a není atomický s heartbeat jiného zařízení; tento protokol se nemění/neposiluje. Stale test používá mock cleanup callback, žádnou produkční DELETE. Skutečné aktuální cloudové stavy incidentního ID nebyly čteny, nelze tvrdit jeho serverovou absenci/přítomnost.

## Ověření a předání
- Nový Node reproduktor,167 relevantních existujících regresí, rozšířený skutečný completion browser1440/390/320 s full/denied/readback, pending render/detach/reload, explicitní resume, Winner Table a0 dokončovacích PUT při bariéře PASS. UNKNOWN,HTTP200/decode,403/412,CAS a úspěšný finish zůstávají testovány. Kompletní produkční Node1013 PASS/0 FAIL/3 SKIP lokálně; release/diff a recovery/manual-auto Auth browser PASS, GitHub CI viz PR.
- Chromium desktop/mobile viewport a simulované DOM Storage poruchy nejsou Safari/WebKit. WebKit runtime není nainstalovaný. Fyzický iPhone musí ověřit skutečnou kapacitu/evikci, background/reload relace, přesné UI a uchování staženého exportu. Reálný Auth/Rules ani persistence zařízení se mockem neprokazují.
- PR109 ponechán nedotčený, má souběžnou157; po přednostním vydání incidentu vyžaduje rebase a další verzi. Žádný merge/deployment/produkční zápis/obnova dat;11c2/12 nezačaty.
