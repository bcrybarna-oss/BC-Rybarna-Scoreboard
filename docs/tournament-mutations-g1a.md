# G1A – turnajové mutace, kandidát v4.51.160

Dominik, 14. 12. 2026. Základ main512511f/v159. Bez produkčních operací a bez nasazení.

Controlled UNKNOWN Resolution v PR114: vlastní operaci lze zobrazit a exportovat včetně operationId, ETag a úplných dat porovnání; přehled/diff má desktop/mobil modal-card a zneplatní se při změně identity. Pouhá shoda GET nic nepotvrzuje ani neodblokuje. Ruční uzavření vyžaduje zaškrtnutý výslovný souhlas a nové ověření identity/oprávnění nad nezměněným porovnávaným serverovým stavem. IDB porovná celý aktuální záznam a atomicky přepne UNRESOLVED→RELOAD_REQUIRED; dvě karty nemohou uzavřít stejnou operaci dvakrát. Trvalá blokace zůstává do nového cíleného načtení, nikoli do starého nebo collection GET. Opožděný původní ACK tuto bariéru nesmaže ani nepublikuje starý návrh. Žádný serverový writer, retry či rollback se při řešení nevolá. Pokud serverový turnaj chybí nebo nelze doložit oprávnění správce původní identity, uzavření zůstává nepřípustné; možnost porovnání/exportu zůstává. Historický popis části1 níže platí pro její původní commit.

Navazující draft, 17. 12. 2026: Persistent UNKNOWN část1 nad PR113/93f795c, stejný dosud nevydaný kandidát160. `tournament-mutation-persistence.js` ukládá rezervaci s operationId, turnajem, vlastníkem UID/profil, metodou, ETag a úplným návrhem do vlastní IDB. Strict commit + oddělený readback před PUT/DELETE; na jeden turnaj nejvýš jedna neuzavřená rezervace i mezi kartami. Známý ACK uzavírá pouze odpovídající operationId před JSON, prokázané odmítnutí rovněž uzavírá; UNKNOWN zůstává. Zavření před odesláním může zanechat konzervativní blokaci, která se sama neodemyká. Místní chyba uzavření po ACK neznamená neúspěšný serverový zápis. Nepřístupná nebo poškozená evidence blokuje všechny mutace; návrh lze exportovat i při chybě úložiště.

Po restartu se načte neuzavřená evidence, návrh/export je přístupný jen shodnému UID/profilu, jiný účet vidí pouze obecnou blokaci stejného turnaje. Bez tokenů, automatického retry/reconcile, nového serverového formátu nebo zásahu do completion DB. Čistě odmítnuté návrhy po úspěšném místním uzavření zůstávají pouze v RAM. Zbytek staršího RAM-only popisu níže popisuje základ PR113.

Omezení navazujícího draftu: fyzický Safari/OS crash a vymazání/evikce browser storage nejsou prokázanou durabilitou; strict/readback je klientská záruka za podpory prohlížeče. Vyřešení či uvolnění UNKNOWN není součástí. Staré klienty PR113/v159 nová lokální evidence nezastaví a při rollbacku ji neumějí číst: před nasazením nutný schválený cutover a návrat zachovávající nový modul/čtečku, žádný slepý downgrade s pending záznamy. NO MERGE/DEPLOY zatím. Žádné produkční Firebase/Rules ani migrace.

- Ruční skóre, opravy, pravidla, penalty, SKO/DKO nasazení/přenasazení, rozpis, pořadatelé a start používají oddělené návrhy. Výsledek opravy se publikuje až po CAS a ověřovacím čtení.
- Jediný app-owned `TournamentWriteRepository`; registrace operace a If-Match jsou povinné před každým aktivním tournament PUT/DELETE. Vstupní snapshot musí odpovídat čerstvému serverovému základu, nebo pocházet z již ověřeného cíleného ETag workflow. Nový turnaj používá `null_etag`.
- Rezervace pro turnaj v celé kartě vzniká před Auth/GET; návrhy jsou oddělené podle UID/profilu. Další zápis stejného turnaje se neřadí do automatické fronty. Role/profil/generace se kontrolují přes existující identitu.
- HTTP ACK je známý úspěch i při chybě JSON. Starší kolekční/cílené čtení nesmí publikovat přes novější ACK; zastaralá relace nesmí měnit cache ani UI.
- 403/412 zachová potvrzený model a návrh; před novým výslovným pokusem je nutné zkontrolovat cloudový stav. Síťově nejasný výsledek blokuje další mutace daného turnaje v otevřené stránce i po změně účtu; cizí účet nevidí původní návrh. Žádné GET-based „verified“, automatické retry nebo rollback.
- Návrhy jsou pouze v RAM, s účtovým oddělením a ručním JSON exportem. Reload je nezachová a neruší odeslaný PUT. Nejde o nový persistentní journal ani řešení idempotence serveru.
- Render normalizuje prezentační kopii. Nespouští serverové opravy ani nepřepisuje potvrzený model. Automatický load-time repair je odložen.
- Kalendářová vlastní registrace je obnovena: app-owned návrh dovolí pouze přidání propojeného účastníka a updatedAt, kontroluje duplicitu/kapacitu, shodu kompletního základu a CAS. Ostatní mutace dál vyžadují původní oprávnění správce. Cílené registrační/G1A/CAS/score-correction testy 81 PASS/0 FAIL; níže uvedené úplné regrese a incidentní hash patří commitu59bca14 před tímto doplněním a nebyly opakovány.
- REKONSTRUKCE Z ARCHIVU obnovena 15. 12.: souhlas s velkým GET, oprávnění čerstvého turnaje, oddělený návrh, původní pravidla výsledků/ručních oprav a jeden CAS. Raw archive GET nespouští match repair ani nemění lokální recovery. Souběžný zápis, novější GET nebo změna relace zneplatní přípravu; 403/412 zachová potvrzená data, UNKNOWN blokuje další zápis bez replay. Cílené regrese 96 PASS/0 FAIL, bez celé CI/browser sady.

## Výslovně odložené cesty

- Editor rekonstruovaných historických struktur a jeho writer (i kompatibilní režim vypnuté autority sérií): vytvoření může navázat nezávislým zápisem vazby do série, tento protokol se zde nemění.
- Automatická vícecestná propagace legacy hostů; existující explicitní přiřazení hosta s CAS zůstává.
- Sloučení profilu, které zasahuje turnaje: blokace před prvním souvisejícím zápisem. Ostatní profilové operace zůstávají.

Jde o blokace nepřevedených writerů, nikoli mazání nebo migraci historie. Start zápasu zachovává existující lokální běh a hlášení chyby cloudové rezervace; není atomickou transakcí zápas+turnaj.

## Evidence a ověření

Původní soukromá evidence 2 PASS/5 FAIL zůstává mimo Git. Čtyři konzistenční reprodukce mají kandidátní kontrolu; pátá (závislost kritického úseku na velké serializaci) zůstává otevřená pro další etapu. Z toho neplyne odstranění původního incidentního zamrznutí.

Nové Node testy (včetně HTTP408 a zachování DELETE kontraktu): oddělení návrhu, Auth/role/profil/A→B→A, zpožděný JSON/ACK, ztracené ACK po skutečné mock serverové změně, dva writery, správný základ ETag, 403/412, starý collection GET, nulové neautorizované raw mutace. Browser používá celou aplikaci, syntetický turnaj a mock všech spojení na 1440/390 px: výsledek, nasazení, odmítnuté přenasazení, render, UNKNOWN bez retry.

Produkční Node1069 PASS/0 FAIL/3 SKIP (nová G1A sada29 PASS). G1A browser osm scénářů PASS; completion/recovery1440/390/320, strict IDB a stream browser PASS. Soukromý incidentní replay se zdrojem SHA256 `f6400b2e32262edd41599891eab5519ad49f125ccf2b928b58c6524503cf0bcb` potvrzuje čtyři konzistenční opravy a nula nepodmíněných turnajových mutací; velké serializace stále nastávají. Legacy tournament-transfer browser selhává na main i kandidátu stejným zastaralým očekáváním `false` místo strukturovaného completion výsledku; neopravuje se zde.

Stávající dokončení/recovery, opravy skóre, přiřazení hosta, datové/HTML a transportní kontroly zůstávají aktivní. Historické neměnné hash kontroly odstraňují pouze přesně vymezené nové G1A bloky a dál ověřují původní SHA; původní fixtures nejsou přepsané. GitHub CI patří do předání PR. Experimentální vady a historický audit žurnálu nejsou výsledkem aktuálních produkčních testů.

## Cutover a návrat – podmínka vydání

1. Zelené produkční CI/release a cílené browserové regrese; samostatná kontrola dočasných blokací.
2. Schválené údržbové okno, záloha a doložené ukončení starých karet/PWA/vydavatelů. Tento PR nepublikuje Rules ani lock.
3. Pokud se má použít serverový maintenance lock, musí být samostatně připraven a schválen **pro tournament granty včetně rodičovských cest a administrátorů**. Starý match-only lock nestačí.
4. Teprve samostatně schválený merge/deployment, kontrola publikovaného commitu, read-only smoke a načtení nového klienta před uvolněním uživatelů.
5. Starší klient může po odemčení stále odeslat nepodmíněný PUT. Bez serverového gate nelze slibovat jeho technické zablokování; nutný schválený provozní cutover a přijetí zbytkového rizika, nebo samostatná serverová ochrana. Zde žádná změna Rules.
6. Návrat novým vydáním kódu, bez vracení herních dat. Zachovat v159 kompatibilitu LS/IDB completion a maintenance export; před reloadem exportovat neuložené turnajové návrhy. Žádné automatické přehrání UNKNOWN.

MatchCompletion, completion IDB, recovery, ELO, sportovní pravidla, serverové formáty a archiv/UNDO se nemění. Živé Auth/Rules, skutečná vícezařízení síť a fyzický Safari nejsou mocky ověřené.

## Izolovaná integrace G1A + UNKNOWN + G2 (17. 12. 2026)

Přesné kandidáty93f795c/5e47940/a40af06 tvoří jedinou nevydanou verzi160. Konfliktní staré PUT tělo ani renderový cache zápis se nevrací: malá cache následuje až commitTournamentMutation publikaci a aktuální loadSecureTournament. Porovnání/uzavření UNKNOWN necachuje návrh, nový GET po RELOAD_REQUIRED přepíše starou cache potvrzeným modelem. MatchCompletion/recovery a jeho IDB transport se nemění.

Společné cílené Node208 PASS/0 FAIL. Původní čtyři incidentní konzistenční FAIL → PASS a výkonová kontrola3→0 plných serializací i selhaných plných cache zápisů;47,07MB archiv,935ms baseline→609ms integrační kandidát, nejdelší longtask400→63ms,0 page errors (jedno izolované Chrome měření). Browser1440/390: deset G1A/UNKNOWN/403/412/storage scénářů PASS, skutečný IDB restart, dvojí rezervace a lokální CAS uzavření PASS. Kompletní CI dle zadání nespouštěna; GitHub povinné kontroly musí být provedeny před případným merge. Release/diff PASS. Před nasazením zůstává nutný schválený cutover starých writerů a kompatibilní rollback s pending turnajovou IDB; gateway115 není integrována. Žádné produkční Firebase operace.
