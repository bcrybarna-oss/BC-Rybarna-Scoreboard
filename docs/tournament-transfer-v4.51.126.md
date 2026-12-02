# Cílené obnovování turnaje – v4.51.126

Zadavatel Dominik, 1. 12. 2026. Základ main c6ef2f5; pouze izolované REST mocky, žádná produkční Firebase.

## Rozsah

- autoFinalizeTournamentMatch, winnerClose, tournamentResultOk a matchStatsClose používají potvrzený místní stav bez následného úplného čtení.
- readSecureTournament/loadSecureTournament: jeden cílený GET pro platný souběh, scope relace, ochrana proti změně lokálního modelu během odpovědi. Nezavádí časovou cache; každé otevření ověří serverový stav.
- Cílené serverové modely mají přednost před staršími lokálními samostatnými zápasy při běžném renderu. Rekonstrukce z archivu je samostatná explicitní operace s potvrzením přenosu.
- Před zápisem výsledku se čte konkrétní turnaj s ETag a používá se If-Match, bez automatického opakování. Zachovají se sousední výsledky i neznámá pole. Odlišný již dokončený výsledek ani ruční korekce se nepřepisují; shodný výsledek se znovu neaplikuje na sportovní stav.
- Foreground plně obnovuje archiv pouze na výsledkových/statistických obrazovkách. Dashboard v kontextu turnaje čte cílený turnaj. Historické editory, globální statistiky, FC a Livescore zůstávají původní.

## Měření a testy

Stejný produkční browserový scénář: dokončení zápasu → potvrzení výsledkového dialogu → foreground → úvod → dvojí otevření turnaje. Baseline: 4 GET celé /matches; kandidát: 0. Při 44 MB JSON jde orientačně o 176 MB ušetřeného nekomprimovaného obsahu. Jde o počty požadavků nad syntetickými odpověďmi, nikoli měření účtovaných mobilních dat nebo komprese.

7 cílených unit PASS, celá produkční Node sada 471 PASS / 0 FAIL / 3 SKIP. Browser 1440/390 PASS a existující ordinary-tournament-create browser 1440/390/320 PASS včetně A→B→A, chyb ACK/GET a úložiště. Release gate PASS. Browser navíc zkouší ostatní dva dokončovací handlery, novější výsledek jiného zařízení, odmítnutý zápis a explicitní archivní rekonstrukci. Unit testy ověřují ETag konflikt, souběh, účet a opožděné odpovědi. Používají skutečné produkční funkce/repository; mocky nedokládají živé Auth/Rules.

## Omezení a návrat

Cílená oprava neposkytuje transakci přes /matches a /tournaments. Při odmítnutí druhého zápisu může samostatný výsledek již existovat; stav zůstane nepotvrzený a nesmí se automaticky opakovat. Úplnou rekonstrukci zachováváme pro tuto i starší neúplnou evidenci. Všechny ostatní celoturnajové PUT a staré klienty tato oprava nepřevádí na nový protokol. Ani foreground nepředstírá soustavné živé sledování detailu.

Návrat revertem celého PR v novém vydání, bez vracení dat. Nenasazeno, bez migrace a bez změn Rules B.

Při foreground v Livescore, jeho otevřeném detailu a Federal Cupu ponecháváme původní úplné čtení: activeLiveMatches kombinuje stream s chráněnými aktivními /matches snapshoty, takže samotné odebrání položky streamu nestačí k odstranění starého rozehraného záznamu. Jejich optimalizace vyžaduje samostatnou analýzu; běžná správa turnaje tyto cesty neotevírá.

Protože domovská obrazovka v turnajovém kontextu již předem nestahuje archiv, vstup do globálních/osobních statistik jej v tomto kontextu načte výslovně. Tím se údaje jiného zařízení promítnou i do těchto přehledů; nejde o další čtení při správě turnaje. Browserový test tuto návaznost kontroluje.

## Integrace 2. 12. 2026

PR #75 byl začleněn proti main 1301345 (PR #76/#77). ELO algoritmus, jeho browserové a jednotkové testy i dokumentované nasazení Jaroslava jsou zachovány. Konflikty byly pouze v úvodních záznamech PROJECT_CONTEXT.md, PROJECT_STATUS.md a REVIZE.md; oba záznamy zůstaly. Aktivní vydání je nově v4.51.126 bez RC; release kontrola musí nadále přijímat historické RC baseline a odmítat RC u vydání od 126. Původní výkonová analýza se neopakuje.

Integrovaná verze: produkční Node 477 PASS / 0 FAIL / 3 SKIP; 20 cílených unit kontrol (ELO, turnajové čtení a release pravidla) PASS; ELO browser i turnajový browser na 1440/390 px PASS, release gate PASS. Počáteční browserový běh skončil před testy chybějícím starým runtime modulem; po použití aktuální přibalené cesty prošel bez změny testů. Výsledný diff vůči main nemění ELO funkce ani testy Jaroslava.
