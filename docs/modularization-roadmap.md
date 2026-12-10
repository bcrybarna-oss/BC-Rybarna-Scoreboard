## Aktualizace 10. 12. 2026 —11c1, kandidát v4.51.157

11c rozdělena podle rizika:11c1 osobní statistiky a souhrnné/locked karty vývoje v jedné StatisticsRenderer, původní těla odstraněna, výpočty/stav/DOM/ELO v aplikaci; shared poslední zápas zůstává v ResultsHistoryRenderer.11c2 dosud neimplementována: obecné statistické tabulky včetně Ghost/14.1, H2H, turnajové statistiky summary/history, SVG graf vývoje a smíšené hráčské karty. Při oddělování ponechat sportovní/geometry výpočty původním vlastníkům. Etapa11 dosud NEUZAVŘENA; etapu12 nezačínat. Parita/regrese viz PR. Bez produkčních operací/merge/deploymentu, PR93 nedotčen. Návrat revertem bez migrace. Historie níže zachována.

## Aktualizace 10. 12. 2026 —11b3, kandidát v4.51.156

11b dokončena v přijatém prezentačním rozsahu11b1–3. Jediná ResultsHistoryRenderer nyní obsahuje společnou historii, kompozici detailu a čisté výsledkové/player-history šablony včetně historických výsledkových karet/pořadí série. Původní těla odstraněna bez fallbacku; řazení/filtry/sezóny/výpočty/identita/DOM/akce v aplikaci. Komplexní doménové editory a počítané karty zůstávají na místě; statistické obrazovky11c ani doménová etapa12 se nezahajují. Parita a regrese viz PR. Bez produkčních operací/merge/deploymentu, PR93 nedotčen, návrat revertem bez migrace. Historie níže zachována.

## Aktualizace 10. 12. 2026 —11b2, kandidát v4.51.155

11b2 rozšiřuje stávající ResultsHistoryRenderer o čisté šablony detailu (kompozice title/result/body a čtyři helpery), původní těla odstraněna. openMatchStatsCard nadále vlastní stav/DOM/akce/lifecycle; statistické/row pomocníky, Team modely a ostatní doménové výpočty zůstávají v aplikaci. Žádný nový renderer ani druhá implementace. HTML/PNG parita a regrese viz PR. Zbývá11b3: ostatní výsledkové a hráčské-history šablony.11b3/11c nezahájeny. Bez produkčních operací/merge/deploymentu, PR93 nedotčen, návrat revertem bez migrace. Historie níže zachována.

## Aktualizace 10. 12. 2026 —11b1, kandidát v4.51.154

11b rozdělená: nyní pouze historie a tři sdílené HTML helpery v jedné ResultsHistoryRenderer. Původní těla odstraněna; raw selection/sort, DOM, oprávnění, event kontrakty a všechny akce/detaily/navigace v aplikaci. ResultsSelectors/FederalStatistics a sportovní pravidla beze změny. HTML/PNG parita1440/390/320, callback/data/action parity a výkonový benchmark viz PR.

Zbývá11b2: čistá kompozice detailu a jeho šablony s controllerem mimo renderer;11b3: zbývající výsledkové a hráčské-history šablony. Samostatně nasaditelná11b1 neobsahuje jejich druhou implementaci; neimplementováno.11c nezačata. Bez produkčních operací/Rules/merge/deploymentu, PR93 nedotčen. Návrat revertem celého PR v dalším vydání bez datové migrace. Historie níže zachována.

## Aktualizace 10. 12. 2026 —11a, kandidát v4.51.153

Etapa10 dokončena v přijatém rozsahu na main po PR104/v152; samostatná serverová/Auth/cache/PDF omezení zůstávají mimo přesuny.11a odděluje šest skutečně sdílených selektorů/agregací do jedné ResultsSelectors s explicitními daty/doménovými pomocníky, bez nového stavu/cache/pollingu a bez zásahu do FederalStatistics. Konzumenti/hranice viz PROJECT_CONTEXT.md; numerická parita, výkonové a regresní výsledky viz PR. Zachování současného chování, nikoli optimalizace nebo sjednocení sportovních definic.

Bez produkčních operací/Rules/merge/deploymentu, PR93 nedotčen;11b/11c nezahájeny. Návrat revertem celého PR v dalším vydání bez datové migrace. Historie níže zachována.

## Aktualizace 10. 12. 2026 —10g5, kandidát v4.51.152

Připravena odložená UserMappingRepository pro dosud inline users/profileClaims transport. [Rozsah a dosavadní limity](data-layer-stage-10-plan.md). Auth provider, oprávnění, doménové přiřazování a lifecycle beze změny. Bez produkčních operací/Rules/merge/deploymentu, PR93 nedotčen; etapa11 nezahájena. Návrat revertem bez migrace, historie níže zachována.

## Aktualizace 10. 12. 2026 —10g4, kandidát v4.51.151

Uplatněno povolené rozdělení:10g4 pouze PresenceRepository, user mapping ponechán na10g5 bez zahájení. [Hranice a důvod](data-layer-stage-10-plan.md). Existující OnlinePresence a autorizace/lifecycle zůstávají vlastníky; žádné změny runtime politiky. Bez produkce/Rules/merge/deploymentu, PR93 nedotčen. Návrat revertem bez migrace, starší evidence níže zachována.

## Aktualizace 10. 12. 2026 —10g3, kandidát v4.51.150

Připravena jediná StreamLivescoreRepository pro dosud inline HTTP operace. [Rozsah a původní limity](data-layer-stage-10-plan.md). LivescoreReader a OBS/LIVE doménoví vlastníci, intervaly/cleanup a workflow beze změny; veřejný overlay používá tentýž transportní modul. Bez nových funkcí/Rules/schématu/produkčních operací/merge/deploymentu;10g4 nezahájena. Návrat revertem bez migrace, starší evidence níže zachována.

## Aktualizace 10. 12. 2026 —10g2, kandidát v4.51.149

Připravena jediná ReportsWriteRepository pro primary a mirror mutační transport, bez změny chování. [Rozsah a původní generační/neatomické limity](data-layer-stage-10-plan.md). Reportovací workflow, mirror politika a vlastníci prostředků zůstávají v aplikaci/own-admin modulech. Parita main/kandidát a cílený browser1440/390/320 PASS; staré browser/experimentální vady odděleně. Bez produkce/Rules/merge/deploymentu;10g3 nezahájena. Návrat revertem celého PR bez migrace. Historie níže zachována.

## Aktualizace 9. 12. 2026 —10g1, kandidát v4.51.148

Připravena jediná LeagueWriteRepository pro ligové mutace, bez změny chování. READ/bootstrap a ligová doména zůstávají aplikaci. [Rozsah a původní omezení](data-layer-stage-10-plan.md). Bez změn ostatních writerů/Rules/schématu/produkce, bez merge/deploymentu;10g2 nezahájena. Historie níže zachována.

## Aktualizace 9. 12. 2026 —10f3, kandidát v4.51.147

Připravena jediná produkční TournamentWriteRepository pro běžné mutace a specifický historical CAS transport, bez změny chování. [Rozsah, parita a původní limity](data-layer-stage-10-plan.md). Doménové workflow a read vrstva zachovány; bez změn Rules/schématu/produkce, merge/deploymentu.10g nezahájena. Historie níže zachována.

## Aktualizace 9. 12. 2026 —10f2b, kandidát v4.51.146

Připraven jediný produkční MatchesWriteRepository po opravách10f2a: mutační a confirmační transport, bez změny chování. [Rozsah a hranice](data-layer-stage-10-plan.md). Aplikace dál vlastní doménu, MatchCompletion a recovery. Bez změn Rules/schématu/produkce, bez merge/deploymentu;10f3 nezahájena. Starší záznamy níže jsou historie.

## Aktualizace 9. 12. 2026 — M7/M16 / 10f2a-4, kandidát v4.51.145

Připravena úzká ETag/If-Match ochrana active-backup PUT/DELETE, bez změny ostatních writerů a defaultního rozhraní. [Kontrakt, testy a zbylé hranice před10f2b](data-layer-stage-10-plan.md). M8/M9/M15 zachovány;10f2b ještě nezahájena. Bez změn Rules, sportovních pravidel a produkčních dat, bez merge/deploymentu. Starší záznamy níže jsou historie.

## Aktualizace 9. 12. 2026 — M15 / 10f2a-3, kandidát v4.51.144

M15 fail-open GET opraven minimálním diffem; M8/M9 zachovány. [M7/M16: dvě varianty, doporučený cílený CAS a hranice před10f2b](data-layer-stage-10-plan.md). M7/M16 nejsou opravené,10f2b nezahájena. Bez změn Rules/schématu, produkčních operací, merge/deploymentu. Starší evidence níže je historie.

## Aktualizace 9. 12. 2026 — oprava 10f2a-2, kandidát v4.51.143

Na main7015cb4/v142 navazuje oprava M8/M9 s ověřenou per-attempt lokální kopií a explicitním výsledkem primárního zápisu odděleným od soutěže/cleanupu. [Kontrakt, reload, ověření a návrat](match-completion-10f2a-2.md). Nejde o MatchesWriteRepository. M7/M15/M16 a serverová atomická/idempotentní ochrana zůstávají otevřené;10f2b/10f3 nezahájeny. Bez produkce, merge a nasazení; návrat revertem s uchováním nevyřešených lokálních kopií. Starší plány a evidence níže jsou historie.

## Aktualizace 9. 12. 2026 — pouze oprava 10f2a-1, kandidát v4.51.142

Z main dc4dc90/v141 připravena ochrana identity/lokálního stavu match writerů, nikoli jejich mechanický přesun. [Nálezy M1–M16, testy a zbývající hranice](match-write-state-10f2a-1.md). 11 skupin lokálního stavu opraveno, M7/M8/M9/M15/M16 nezměněny; samostatný budoucí návrh pro completion/backup a mezizařízení. Odeslané zápisy nejsou odvolány. Žádná MatchesWriteRepository ani10f2a-2/10f2b. Návrat revertem bez migrace; nenasazeno. Dosavadní etapy a otevřené samostatné úkoly zůstávají.

## Aktualizace 4. 12. 2026 — 10f1 připravena, kandidát v4.51.141

Z main74433a5/140 oddělen jediný stateless PlayersWriteRepository: běžný profilový write a raw připravený PUT výzev, jedna instance a jeden HTTP sender. D1/D2 context, workflow, publikace a jinodoménové transporty beze změny. 85 cílených Node a baseline/candidate browser1440/1280/390 PASS; kompletní produkční sada627/0/3 a release gate, finální CI v PR. [Inventář, hranice, první neopakovaný timeout a návrat](players-write-repository-stage-10f1.md). 10f2/10f3 nezahájeny; jejich samostatné identity/protokolové riziko neuzavřeno. Bez merge/deploymentu/produkce, návrat revertem bez migrace.

## Aktualizace 4. 12. 2026 — samostatná oprava D1/D2, kandidát v4.51.140

Po sloučení 10e2 (main5a256e4/139) opravena platnost profilové operace i přímo navazující fronty/catch/finally/UI. Čtyři reproduktory baseline prokazují vady, kandidát chrání request/publikaci/placeholder/migraci; 44 cílených Node a izolované desktop/mobil regrese PASS. Původní payloady/Rules a moduly zachovány. Neřeší odeslané zápisy, mezizařízení ani match/tournament/league writery; ty mají samostatné riziko včetně volání z merge/promotion. 10f1/10f2/10f3 nejsou zahájeny. Návrat revertem celého PR v novém vydání bez datové migrace. Podrobnosti v aktuální REVIZE.md/PROJECT_CONTEXT.md; historická D1–D5 tabulka níže zůstává původním auditem.

## Aktualizace 4. 12. 2026 — 10e2 připravena, v4.51.139

10e1 sloučena v main f233e4b / v4.51.138. Jediná existující LocalPersistenceRepository rozšířena o sedm raw metod a tři aktivní klíče; všech16 operací deleguje včetně vnějších pointer cleanupů. D5/recovery/JSON/signature/limit12 a old API beze změny. 81 cílených Node a recovery1280/390 PASS; kompletní produkční Node 542 PASS / 0 FAIL / 3 SKIP, Auth mock1280/390 a release gate PASS. Víceklíčové zápisy neatomické, žádný nový protokol či garance při plném storage. Bez produkčních operací, nesloučeno/nenasazeno. Návrat revertem bez migrace; 10f nezahájena.

## Aktualizace 4. 12. 2026 — 10e1 připravena, v4.51.138

D5 sloučena v main 7c04632 / v4.51.137 a zachována. Samostatná 10e1 odděluje raw DB_KEY/revision/safety backup transport do jediné lazy LocalPersistenceRepository; všech 44 přímých operací deleguje, aplikační pořadí a error/recovery politika beze změny. 154 cílených Node a cache/reload 1440/390/320 + recovery/14.1 1280/390 browser PASS. Bez živých Auth/Rules a produkčních operací; připraveno k PR, nesloučeno/nenasazeno. Kapacita storage/atomické zápisy neřešeny. Návrat revertem bez migrace. 10e2/10f ani další etapa nezahájena.

## Aktualizace 4. 12. 2026 — D5 připravena samostatně před 10e, v4.51.137

10d2 sloučena v main 10ce2ed / v4.51.136. D5 izolovaně reprodukována na aktuálním main a opravena odděleným zachycením legacy read a read-time write; úspěšně načtená v2 mapa se neztratí při quota/denied. 44 cílených Node a recovery desktop/mobil + Auth mock mobile PASS. Bez změny klíčů/recovery, bez nového modulu nebo cloudových operací; trvalé uložení nových změn při plném storage se neslibuje. Připraveno k PR, nesloučeno/nenasazeno. 10e1/10e2 nezahájeny.

## Aktualizace 4. 12. 2026 — 10d2 připravena, v4.51.136

10d1 sloučena v main 54a83c3 / v4.51.135. Samostatná 10d2 odděluje upload/initial/poll apply do jediné AppDataSyncController; původní těla odstraněna, explicitní efekty/domény a jediné flags zůstávají v app. Read repository i CloudRefresh lifecycle/30000/700/+500 zachovány. 41 cílených Node a cloud lifecycle + desktop/mobil cache/reload browser PASS. Legacy slabší session hranice uploadu reprodukována shodně na baseline a kandidátu; neřešena v přesunu. Bez živých Auth/Rules a produkčních operací; připraveno k PR, nesloučeno/nenasazeno. Návrat revertem bez migrace. 10e/10f ani další etapa nezahájena.

## Aktualizace 4. 12. 2026 — 10d1 připravena, v4.51.135

10c2 sloučena v main 8b85ca2 / v4.51.134. Samostatná 10d1 centralizuje pět raw GET /appData v jedné AppDataReadRepository; jediná raw-read závislost CloudRefresh nahrazuje jeho transport. Lifecycle/polling, autorizace, projekce, merge, runtimeRev/cache a conditional writers beze změny. 36 cílených Node a cloud lifecycle + desktop/mobil cache/reload browser PASS; bez živých Auth/Rules a produkčních operací. Připraveno k PR, nesloučeno/nenasazeno. Návrat revertem bez migrace. 10d2, 10e ani další etapa nezahájena.

## Aktualizace 4. 12. 2026 — 10c2 připravena, v4.51.134

D3 byla sloučena v main 075e5f4 / v4.51.133. Následující samostatná 10c2 odděluje kolekční orchestraci do jediného TournamentLoadController; původní tělo odstraněno. Explicitní app adaptéry, původní coverage getter/identity reset a nezměněné cílené čtení/writers. Bez nového single-flight či změny politiky souběhu. 52 cílených Node + 7 guest-profile/ETag regresí, release gate a historie browser active 1440/390/320 + disabled 1440/390 PASS; bez živých Auth/Rules a produkčních operací. Připraveno k PR, nesloučeno/nenasazeno. Návrat revertem bez datové změny. 10d ani další etapa nezahájena.

# Samostatná oprava D3 — kandidát v4.51.133 (4. 12. 2026)

Z main c6ac5d0 připravena pouze oprava stale tournament collection read: generační kontext vždy, chráněný read/repair PUT a UI finally v obou režimech, aktivní coverage/latest beze změny. Baseline chybu reprodukuje; kandidát prochází cílenými identity/Auth/JSON/repair/history a desktop/mobil testy. Jde o předpoklad dalšího přesunu, nikoli zahájení 10c2. Opravu je nutné samostatně přijmout/nasadit; teprve další zadání může otevřít 10c2. Bez migrace, Rules a produkčních operací; návrat revertem bez dat.

# Aktuální doplnění 3. 12. 2026 — 10c1, kandidát v4.51.132

Z main 56fc2df připraven pouze TournamentReadRepository: raw GET kolekce a konkrétního turnaje s přesnými chybami/ETag. App nadále vlastní obě orchestrace, historii, Map/WeakSet, repair PUT a veškeré writes. Cílené Node a history browser/reload PASS. D3 se zachovává a reprodukuje při vypnuté autoritě; před 10c2 je nutná její oddělená oprava. Doporučené 10c2: teprve poté oddělit aplikační load/publish/repair/coverage při zachování doménových callbacků. Teď nezahájeno; bez migrace či deploymentu, návrat revertem bez dat.

# Aktuální doplnění 3. 12. 2026 — 10b2, kandidát v4.51.131

Z main d064182 (v4.51.130) připraven jediný MatchesLoadController pro původní load/read orchestrace. App vlastní data a doménové/efektové adaptéry, controller generační single-flight a pořadí celé operace, repository stále pouze transport. Stará těla odstraněna bez fallbacku. Cílené D4, přesná baseline posloupnost a desktop/mobil/reload PASS; Auth/Rules pouze mockované. Návrat revertem celého PR v dalším vydání bez změny dat. PR #55 nedotčený, 10c a další práce nezahájeny. Starší záznamy níže jsou historické.

# Aktuální doplnění 3. 12. 2026 — 10b1, kandidát v4.51.130

Z main 02a4944 (v4.51.129) je připraven pouze MatchesReadRepository: surový collection/by-id GET a autorizace. Aplikaci zůstávají single-flight celé operace, D4 generační ticket, normalizace, historický repair/PUT, confirmation/UI/cache a writers. Jedna instance bez fallbacku a nových prostředků. Baseline/candidate data a chyby shodné, D4 i izolovaný desktop/mobil a FC reload PASS; živé Auth/Rules neověřeny. PR #55 nadále otevřený a nedotčený. 10b2 se nezahajuje. Návrat revertem celého PR v dalším vydání bez změny dat. Následující dřívější návrhy a provozní záznamy jsou historické; tento úzký přesun je nenahrazuje novým auditem.

# Samostatný úkol — varianta B persistence sérií (25. 11. 2026)

PR73 readiness: aktivované upozornění na historii a cílená session/refresh evidence; produkční autorizace pouze specifikace bez zápisového adapteru. [Ruční brány a dočasná omezení](series-cutover-readiness.md). Nejde o zahájení10b1.

PR #73: migrační Rules výjimka zamítnuta. Oddělená příprava důvěryhodného emulator-only migrátoru, bez produkčního adapteru a bez aktivace. [Omezení a provozní brány](series-trusted-migration.md). Etapa 10b1 se nezahajuje.

Schválená B je izolovaně implementovaná v draft PR73/v4.51.123 RC: admin FC child writer, bez parent grantů, obnova nezávislá na globální revizi, zachovaná nová autorita sérií a předchozí blokace. [Inventář a důkazy](global-writers-variant-b.md). Rozhodnutí A/B už není blocker. Publikace Rules, aktuální snapshoty, migrace a aktivace dál vyžadují schválení; autorita false, produkce v122. PR55/72 nedotčené. 10b1/10b2 nezahájené.

# Aktuální roadmapa modularizace Poolčítadla

## Samostatná UI oprava SKO — nasazeno v4.51.122 RC

Vizuální pořadí volných losů a spojnice nasazeno přes PR #70, merge `f3a503f6fb5122d76e36a044cc6bc2872ae6d4ce`, Pages 45387811562 SUCCESS. [Deployment report](deployment-v4.51.122.md). Jde o práci mimo modularizaci. Datové a sportovní vrstvy se nemění; 10b1/10b2 zůstávají nezahájené. [Rozsah](sko-visual-slots-v4.51.122.md).

## Samostatná oprava hybridního nasazení — nasazeno v4.51.121 RC

Oprava pevného nasazení Skupiny → SKO, ručních editorů, více skupin a českého označení VOLNÝ LOS je nasazena přes PR #68 (merge `78124feb1c62e23aafccd576f13c3721fd615c09`, Pages 45373366579 SUCCESS). [Deployment report](deployment-v4.51.121.md). Zůstává mimo modularizaci. Etapy 10b1 a 10b2 zůstávají nezahájené. [Rozsah a ověření](hybrid-sko-byes-v4.51.121.md)


## Pozastaveno kvůli opravě zakládání běžných turnajů

Oprava formuláře a ověřování uložení z PR #59 je nasazená ve v4.51.115 RC. Modularizace zůstává pozastavená. Etapy 10b1 a 10b2 jsou nezahájené. [Záznam nasazení](deployment-v4.51.115.md)

PR #60 je nasazený ve v4.51.116 RC. Pravidla Lounské série jsou oddělená od společného pořadí turnaje a pravidel dalších sérií. Etapy 10b1 a 10b2 zůstávají nezahájené. [Záznam nasazení](deployment-v4.51.116.md)

## Dokončeno 10b0 — nasazeno v4.51.114 RC

PR #58 opravuje D4 kontrolou generace relace před GET i před publikací. Čtení ve stejné relaci dál sdílí Promise. Merge `56469c5` je veřejně ověřený. Etapy 10b1 a 10b2 jsou nezahájené. [Nasazení a výsledky](deployment-v4.51.114.md)

## Nasazeno10a — v4.51.113 RC (5. 11. 2026)

Dominik: PR56 merge0933e64 a PR57 merge86bf7af, Pages42089799710 SUCCESS, veřejné soubory/verze/modul a desktop/mobil navigace ověřeny. [Deployment, CI, oddělení mocků a návrat](deployment-v4.51.113.md). Jediný PlayersReadRepository a app-owned instance, původní factory odstraněna. Produkce371/0/0 lokálně, GitHub368/0/3, release/mobilPASS; experiment28/2 nezměněný a viditelný. ŽivéAuth/Rules a D1–D5 zůstávají samostatné, PR55 otevřený.10a dokončena v přijatém rozsahu;10b nezahájena. Příprava níže je historie.

## Aktuální stav 10a — implementováno a izolovaně ověřeno, kandidát113

Dominik5.11.2026: [PlayersReadRepository — rozsah, výsledky a návrat](players-read-repository-stage-10a.md). Jediný produkční collection reader přesunut celý včetně GET adaptéru; původní factory/export odstraněny, aplikace vlastní jednu instanci a publikaci. Produkční Node371/0/0 lokálně, baseline/kandidát desktop/mobil a32 nových kontraktů PASS. Auth/Rules živě neověřeny; D1–D5 a samostatné úkoly zůstávají. Main22a5bcc/112, PR55 zatím otevřený; před sloučením znovu ověřit jeho cloud-readiness i verzi. Nic nesloučeno/nenasazeno,10b nezahájena. Následující návrhy a záznamy jsou historický kontext.

## Historický návrh etapy10 — mapa a rozdělení (5.11.2026)

Výchozí main22a5bcc je **v4.51.112 RC**, včetně Jaroslavova PR54 a oprav úvodní14.1/UNDO. Etapa9 zůstává dokončená v přijatém rozsahu. [Aktuální mapa datových toků, návrh10a–10g a testovací prostředí](data-layer-stage-10-plan.md) zpřesňuje pořadí podle skutečného kódu: nejprve již chráněný společný read hráčů, nikoli univerzální REST framework. Zatím žádná aplikační implementace ani opravy D1–D5, žádný merge/deploy nebo změna verze. Starší obecný plán10 níže označen jako historie. Otevřený Jaroslavův PR55 (kandidát113, cloud-readiness počtu zápasů) není vbaseline; před implementací načíst nový main a zachovat případné přibylé readiness flagy/testy. S1/S2/V1/F1/F2 a reportB beze změny, neimplicitní součást10.

## Aktuální stav — etapa9 dokončena v přijatém rozsahu (v4.51.111 RC)

Dominik31.10.2026:9a NotificationCenter (109),9b1 MatchChallenges a zjednodušená9b2 MatchChallengeActions (společná110),9c OnlinePresence (111) jsou nasazené. PR53 merge6fb8c7d/Pages41231980016 success; [ověření a návrat](deployment-v4.51.111.md). Jedna produkční implementace každé oblasti, jasní vlastníci prostředků a sessionguardy, původní těla odstraněna. Veřejná anonymní kontrola oddělená od izolovaných publikovaných zápisových scénářů. Žádné produkční testovací zápisy, etapa10 **nezahájena** a vyžaduje nové zadání. Historické přípravy/zákazy níže nejsou aktuální stav.

### Samostatné serverové a ověřovací úkoly mimo dokončený rozsah9

- **S1 — bezpečný protokol výzev:** whole-profilePUT, souběh zařízení, atomická hranice, identita operace a průkazný terminální výsledek; [samostatný návrh](challenges-write-conflict-proposal.md). Zatím neimplementovat. Unknown stopka/varování současného klienta nepřežijí restart; reload není odvolání PUT ani bezpečný retry.
- **S2 — serverová lifetime přítomnosti:** posoudit lease/onDisconnect/CAS proti stávajícím Rules a device cestám; zneplatnění klientského ticketu neodvolá odeslanýPUT/DELETE. Stávající freshness zůstává, nový protokol neimplementován a neskrývá se pod přesunem9c.
- **V1 — živý Auth/Rules integrační test:** pouze samostatný testovací projekt/emulátor a schválené scénáře, ne produkční účty či data. Mockované PASS nenahrazuje živéověření.

Tyto úkoly se automaticky nepřidávají do etapy10 ani nejsou označeny za vyřešené nasazením9c. Samostatná PNG nestabilita/mobilníbell a dřívější PDF/cache úkoly zůstávají mimo přesuny kódu.

## Etapa9c — připravený kandidát111, nenasazeno

Dominik31.10.2026: [OnlinePresence](online-presence-stage-9c.md) uzavírá oblast9 jediným vlastníkem globální přítomnosti, rendereru a prostředků. Adaptéry identity/autorizace a VYZVAT zůstávají aplikaci; oprava A→B čekajícího ticketu a staleodpovědí samostatně doložená. Žádný nový serverovýprotokol, Rules, cache ani etapa10. Produkce110 zachována, kandidát111 pouze PR; testy328/0/0 a desktop/mobilparita/úklid/9a/9bPASS, experiment2vady a historickýaudit2vady odděleně. Další oblast vyžaduje nové zadání. Starší „9cnezahájena“ níže je historie před tímto zadáním.

## Nasazeno společné9b1 +9b2 ve v4.51.110 RC

Dominik31.10.2026: PR52→51 integrace32017de, společný main5e14d79/Pages41229438687 success. [Deployment a důkazy](deployment-v4.51.110.md). Reader/cache/obnovy a zjednodušené lokální zápisové guardy jsou produkční; starý povinný žurnál/GETverified nejsou. Unknown upozornění/stopka pouze do restartu, budoucí serverovýprotokol/CAS jen samostatný návrh. Veřejná anonymní kontrola oddělena od izolovaných publikovaných scénářů s mock Auth/Rules; experimentální2vady a historický audit2vady vykázány odděleně.9cnezahájena, další část vyžaduje nové zadání. Následující přípravy/zákazy jsou historie.

## Aktuální stav9b2 po schváleném zjednodušení (31.10.2026)

[Implementace a ověření](challenges-stage-9b2-lean.md) jsou nyní aktuální; níže zachované žurnálové návrhy jsou historie. PR51 zůstává samostatný, PR52 přepracován nad ním, nevydané110/prod109. Povinný journal/reconcile/GET verified odstraněny, pět lokálních oprav a read/write bariéra zachovány. Nejasný výsledek drží pouze paměťovou stopku profilu a nedismissovatelné upozornění při navigaci, nikoli po restartu. Žádný nový serverový protokol ani9c. Lokální produkce318/0/0 a cílené browserové/regresní kontroly PASS; experiment28/2/0 a historický žurnálový audit0/2 zvlášť. Nic neslučovat/nenasazovat.

Zadavatel: Dominik. Aktualizace31.10.2026: produkce109, PR50 merge26c98fdc5309bf5b047c6ef91fcb4c1de87e1205/Pages41217198366 success. Etapy6,7,8 a9a jsou nasazené.9b1 je nyní schválená implementace kandidáta110 (nesloučeno/nenasazeno); A1/9b2/9c nezahájeny. [Funkční ověření, PNG selhání a omezení](deployment-v4.51.109.md). Starší přípravy níže jsou historie.

### Aktuální příprava 9b2 — společné vydání110, nic nasazeno

Dominik31.10.2026 výslovně schválil úzkou9b2 navazující na9b1: [controller zápisových akcí](challenges-stage-9b2.md). Obě části zůstávají společné nevydané110; samotnou9b1 nevydávat. Místo plošného Auth A1 je nyní schválen pouze nezbytný operační ticket+guard před prvním zápisem a při jeho dokončení; celé přihlášení se nepřesouvá. Serverové konflikty/CAS se podle nového zadání pouze [navrhují](challenges-write-conflict-proposal.md), neimplementují. Historická podmínka dokončit celéA1 před9b2 je tímto zpřesněna;9c/ostatníA1 práce nezačínají.

### Aktuální příprava 9b1 (kandidát110)

Dominik schválil menší samostatný rozsah čtení/cache/globálních obnov. [Mapování, opravy proti main, měření a omezení](challenges-stage-9b1.md). Renderer a serverové mutace zůstávají v aplikaci pro9b2; nejde o dokončení jejich zápisového kontraktu. Před9b2 nadále A1.9c se nemění. Kandidát není sloučen ani nasazen; produkce109.

### Nové zadání — návrh úzké9b2 bez žurnálu (zatím neimplementovat)

[Posouzení a plán](challenge-write-simplification-proposal.md):9b1 samostatná, z52 ponechat proven-lokálníguardy/dedup/pořadí a návrh pravdivéhounknownUI bezpovinnéhožurnálu/GETověření. Zbývá explicitní hranice restartu a kompletníwhitelist. Současné2selhávajícížurnálovétesty zůstávají viditelné; přesun pouze jejich mechanismověneplatnéčásti se záchovánímreprodukcí až poimplementaci, nikoli nyní. [Budoucíserverovýprotokol](challenges-write-conflict-proposal.md) samostatnějen návrh. Staršíplán společného110 zůstává historický, pořadíbudoucíchvydání vyžaduje aktuálnífetch/verzi. Nic nesloučeno/nenasazeno.9cnezačíná.

## Historie přípravy 8b — nyní nasazeno108

Dominik,30.10.2026: samostatný kandidát108 odděluje renderer Livescore seznamu/detailu/indikátoru. 8a a předchozí produkční moduly zachované, žádné Firebase/storage/polling v rendereru. [Rozsah, ověření a návrat](livescore-renderer-stage-8b.md). Neslučovat/nenasazovat, etapu9 nezahajovat. Starší údaj „8b nezahájena“ v záznamu nasazení107 výše je historie.

## Historie přípravy 9a — nyní nasazeno109

Dominik,31.10.2026: kandidát109, nesloučen/nenasazen. Rozdělení9a/9b/9c níže je aktuální plán; pouze9a implementována. Historický zákaz etapy9 v záznamu nasazení108 byl nahrazen tímto zadáním.

## Výchozí stav a závazná pravidla

Produkční root index.html načítá deset skutečně používaných modulů: FederalStatistics (čisté výpočty a reportové modely), CloudRefresh (automatické appData relace), OwnReports, FederalViewer, AdminReports, FederalReportRenderer, FederalReportController, LivescoreReader, LivescoreRenderer a NotificationCenter. Starý test-modular/assets/js/pool-core.js je samostatná experimentální větev, nikoli zdroj produkčního bootstrapu. Žádné slučování těchto dvou implementací naslepo.

Každý přesun: jeden vlastník stavu a prostředků, výslovné závislosti, původní tělo odstranit ve stejném PR, žádný tichý fallback. Zachovat práva, payloady a sportovní výsledky. Funkční opravy oddělit od mechanického přesunu a doložit reprodukcí. PR má testy přímo nad produkčním zdrojem, před/po a možnost návratu reverzí bez vracení dat. U každého vydání čerstvý fetch, verze a revize podle AGENTS.md, bez předpokládané automatické výjimky pro stará selhání. Bez produkčních testovacích zápisů.

Vstupní měření: soukromý export27.10.,40 913 440B/189zápasů/26profilů, beze změny a nikdy v repozitáři; cílené scope testy a delší navigační scénář. Časování je orientační; samotný přesun není optimalizace. U reportuB oddělovat výpočet/model, HTML/layout, rasterizaci a download. Limity blokujících úloh a archivnícache se nemají při přesunu vydávat za vyřešené.

## Pořadí a skutečné závislosti

Navržené pořadí6–14 je použitelné jako pořadí oblastí, nikoli jeden PR na oblast. Etapy7/8 potřebují stabilní testy6 a stávající injektované loadery; nepotřebují dokončit celou datovou vrstvu. Etapa9 se musí opřít o výslovný kontrakt identity/oprávnění A níže, nikoli o nové implicitní globály. Kontrakty a adaptéry lze určit před extrakcí všech úložišť10, stejně jako to dělají nynější moduly. Datová vrstva10 musí být hotová před většími přesuny11–13. Závěrečný bootstrap14 nesmí předběhnout stanovení vlastníků prostředků. Bezpečnostní nebo naměřená závada může pořadí změnit jen konkrétním zdůvodněním a schváleným rozsahem.

## 6. Produkční testy a starý test-modular — nasazeno105

- Rozsah/PR6a: přesný inventář sad, test skutečného produkčního login/reload/resume, chování preview loginu s turnajovým fallbackem namísto regexu, viditelné oddělené CI kontroly a souhrnný příkaz zahrnující vše. Preview jádro se plošně neopravuje ani nenasazuje.
- Závislosti: root index.html, pět assetů, současné testové helpery, CI a release policy. Produkce i experiment mají vlastní zdroj a vlastní očekávání; sdílet lze pouze extrakci zdroje a izolované I/O prostředí, nikoli druhý sportovní algoritmus.
- Rizika: falešně zelený výsledek po vyřazení testů, zaměnění preview-only automatické obnovy za produkční chování, přehnané mockování. Zjištěnou produkční vadu opravuje samostatný commit s před/po, nikoli oslabený test.
- Ověření: pending identity bez editace a bez ztráty snapshotu, správný vlastník a odmítnutí jiného účtu, manuální/automatický login, produkční explicitní resume, preview match-first a tournament fallback, kompletní Node sada a relevantní browser regrese.
- Dokončeno, když je inventář úplný, každý skutečný fail/skip pojmenovaný a CI výsledek nezkreslený. Případné přetrvávající experimentální selhání znamená nevyřešený experimentální kontrakt, nikoli potvrzení jeho správnosti nebo automatickou výjimku pro release. Viz testing.md a stage-6-test-contracts.md.

## 7. Renderer A1/A2/B a controller exportů — nasazeno106, následuje historie rozsahu

Aktuální realizace: **7a**, jediný FederalReportRenderer pro HTML/SVG. Modely a výběr identity se nepřesouvají do rendereru; core předává hotové metriky/výsledky. CSS a layout helpery zůstávají zachované. Větší stavový celek dialogu a asynchronních exportů se nyní nepřibírá: **7b musí samostatně převzít open/close/zoom/fokus, generace relace, font/image čekání, chyby, dočasný DOM a bezpečné60s download URL lease**. Dokončení7a není dokončením7b ani celé etapy7. PDF a XLSX se ověřují jako zachované funkce, nikoli přepisují. Podrobnosti a výsledky: [renderer7a](federal-report-renderer-stage-7a.md). Doložena zděděná mezera dokončení exportu při změně relace bez zavření a asynchronní close→open race;7b je musí řešit samostatnými funkčními testy/commitem, nikoli jen přenést.7a má jediný produkční renderer, pixelovou paritu a žádné nové prostředky.

- PR7a: čistá tvorba HTML/SVG šablon z FederalStatistics modelu. PR7b: dialog, návrat fokusu, zoom/resize, exportní generace, object URL a úklid. PR7c: samostatné adaptéry PNG a Pushout XLSX, pokud se vejdou do přehledných hranic.
- Závislosti: hotové modely, společné flag/logo assety, současné html2canvas/PushoutXlsx, dialog DOM. Přístup k datům a oprávněním přes vstupní model/adaptér, nikoli přímo data/currentUser globály. PDF zachovat v původním funkčním rozsahu, dokud není zvlášť odsouhlasen F1.
- Rizika: ztráta fontů/ostrosti, posunutí rozložení, změna partial/unknown prezentace, duplicitní download, pozdní export do zavřeného dialogu, změna formátů. Žádný redesign a žádné nové výpočty.
- Ověření: A1/A2/B nad referenčními exporty, dlouhá jména, barvy/pořadí, FullHD PNG, shodné XLSX hodnoty a typy buněk, mobil/fokus/Escape/chyby/cancel. U B samostatně změřit model/layout/rasterizaci.
- Dokončení: jedna produkční šablona/controller, odstraněná inline těla, stejně čitelné výsledky a exporty, žádné visící listenery/URL/job. Výkon musí být zachován; případná optimalizace je samostatný doložený zásah.

## 8. Čtecí část Livescore

- PR8a: čtecí transport a sdílení in-flight seznamu (bez zápisů). PR8b: koordinátor viditelné obrazovky, dialogu a horního indikátoru. Nelze jej zastavit prostě při odchodu z jedné obrazovky, protože má více konzumentů.
- Závislosti: loadCloudLiveMatches, stream/liveMatches payload, UID/relace, DOM/nav/modal, dosavadní1s tick a15s pozadí. Heartbeat/publikace/OBS zůstávají zvlášť, stejně jako pevná izolaceUID+matchId.
- Rizika: více pollerů, ztracený společný request, pozdní odpověď po účtu A→B, zaměnění omezeného LIVE payloadu za plný resume snapshot.
- Ověření: nav+seznam+dialog současně, přepínání viditelnosti, timeout/reconnect, logout/A→B, max1čtení každé platné relace, zachování OBS URL a streamových režimů.
- Dokončení: výslovné konzumenty a refcount nebo ekvivalentní vlastnictví, start/stop/dispose, nulové prostředky po posledním konzumentovi. Žádná změna publikace, skórování nebo dat.

## A. Samostatná hranice přihlášení a oprávnění

Současný core kombinuje firebaseSignIn/firebaseRefreshAuth, ověření e-mailu, persistence relace, lookup profilu/role, token pro REST, modální UI a počáteční datový merge. editableMatchOwnedByCurrentUser, currentUserIsSystemAdmin, canManageTournament/Series a profilová práva nejsou totéž co transportní přihlášení. Firebase Rules zůstávají skutečnou serverovou ochranou; skrytí tlačítka ji nenahrazuje.

- **A1 — relace a identity:** malý samostatný PR před první serverově zapisující podetapou9 (9b2/9c);9a lokální read-state používá zachycené UID a synchronní guard bez credentials. Vlastník credentials a jejich persistence, epoch/UID, token refresh single-flight, stop/logout a pozdní odpovědi. Konzumenti dostávají snapshot identity + generation a authorize(requestContext); tokeny se neexportují do UI ani logů. Zachovat admin session-only a explicitní offline režim.
- **A2 — capabilities/ownership:** samostatný čistý modul nad ověřenou identitou a explicitním kontextem profilu/turnaje/série. Zachovat creator, skutečné Singles/Doubles účastníky, správce turnaje a system admin podle současných pravidel. Nepřidávat oprávnění a nesjednotit bez důkazu odlišná práva.
- **A3 — login orchestrace/UI:** samostatně až po A1 a jasné hranici dat10. Volá identity→ověření→profil/role→load/merge; explicitní resume zůstane explicitní. Experimentální automatický match/tournament návrat není automaticky produkční funkcí. Reset hesla/registrace/verify-email mají vlastní autorizované transakce.
- Rizika/ověření: expirace tokenu během odpovědi, stejné UID po reloginu, A→B, 401/403, neověřený e-mail, lokální offline ownerless versus účetní zápas, falešné lokální role, opožděný lookup. Browser mocky plus případné serverové Rules testy jen v testovacím projektu; živáAuth není automaticky ověřená.
- Dokončení: jediný vlastník relace a capability API, žádný credential revival po logoutu, práva a datové formáty zachovány, žádná kopie politik v core a modulu. Bez schválení neměnit Firebase Rules ani skutečné uživatele.

## 9. Výzvy, notifikace a online přítomnost — dokončeno v přijatém rozsahu, serverové úkoly S1/S2/V1 zvlášť

Aktuální rozdělení31.10.2026 podle skutečných závislostí nahrazuje původní pracovní9a–9e:

- **9a — centrum notifikací (nasazeno109):** model událostí, řazení/limit30, DOM, lokální přečtení v existujícím UID-scoped JSON, globální vlastník a zrušení odloženého UI efektu. Žádný nový síťový loader. Provider výzev zůstává explicitní závislost. [Mapa a hranice](notifications-stage-9a.md).
- **9b — výzvy:** [9b1 implementována v kandidátu110, čeká na kontrolu](challenges-stage-9b1.md). Výslovně schváleno jako menší samostatné PR, produkce stále109.9b1 vlastník cache a globálních obnov, single-flight sdíleného hráčského čtení a relace/opožděné odpovědi;9b2 transakce odeslat/přijmout/odmítnout/zrušit/protinávrh/odehráno a formulářové callbacky. Tyto části mohou být samostatně nasaditelné PR. Před9b2 je nutná A1 hranice identity+token/request; neprovádět pouhý přesun původních nehlídaných PUT.
- **9c — přítomnost, až nové zadání:** ucelený session/device vlastník GET+PUT/DELETE, aktivity, visibility,30s heartbeat a5s render/warmup. Oddělit jen po zavedení stejné A1 hranice; případné rozdělení menších PR zachová jednoho vlastníka. Samostatný GET bez ochrany souvisejícího writeru by nechal životnost napůl.
- Pořadí:9a odstraní soukromý UI/local-write závod bez zásahu do serverového transportu;9b stabilizuje zdroj výzev a zápisové identity;9c pak použije stabilní session/device kontrakt. Pouhé přejmenování těchto oblastí není dokončení jejich původních vad.
- Zachovat30s výzvy/1200ms warmup a30s presence/5s render-start; globální služby nekončí běžnou navigací. Režim podmíněný viditelností se nepřenáší naslepo mezi službami. Žádné Rules, migrace nebo nový notifikační systém.
- Ověření každé části: skutečný produkční modul, dvě relace a více tabů, logout/reconnect/visibility, init/stop, dedup požadavků, jedno provedení akce a zachycený vlastník/payload před odesláním. Odeslaný zápis nelze logoutem odvolat. Skutečné zápisy jen do izolovaných dat.
- Dokončení: jeden vlastník každého prostředku a mutačního jobu, staré tělo odstraněné, výsledky bez souběhu původní implementace.9a negarantuje starý globální securePlayers transport, výzvy ani presence; jejich známé mezery jsou uvedené v mapě.

## 10. Datová vrstva — návrh, implementace nezahájena

[Podrobný návrh5.11.](data-layer-stage-10-plan.md) je aktuální podklad ke schválení, nikoli již odsouhlasená implementace.

| Pořadí | Hranice menších PR | Dokončení a hlavní závislost |
|---|---|---|
|10a | PlayersReadRepository: přesun celé createPlayersReader a jedinéhoGET players z dnešního core/MatchChallenges | Jeden app-owned reader, původní factory odstraněno,9b2 barrier+single-flight+epoch zachovány; bez opravného RTDB zápisu, pollingu, DOM/cache. |
|10b1/b2 | Surové matches čtení; pak explicitní loader/normalizace/confirmation/historická oprava | Nejprve samostatně rozhodnout opravu D4, zachovat data/repairoprávnění/FC a uložené zápasy. |
|10c1/c2 | Tournaments read; pak read→repair orchestrace | D3 samostatně před přesunem; hybrid čekání, fáze101 a autorizované opravy neskrýt ani nepřepsat. |
|10d1/d2 | AppData read/ETag; pak merge/apply a stávající conditional upload | CloudRefresh zůstává vlastník prostředků, RAM/diskrevize97 a FC conditional save se nezmění. |
|10e1/e2 | Local DB/revize/safety backup; potom recovery/serializace | D5 je samostatná chyba quota při read; zachovat klíče/UNDO112 a pravdivé nedurable chování, žádné jiné úložiště. |
|10f1/f2/f3 | Stávající profile / match+confirmation / tournament writery | D1/D2 a identityguardy odděleně; zachovat pole a PUT/PATCH/DELETE rozsah, žádný nový S1 protokol nebo Rules. |
|10g1… | Malé doménové adaptéry pro ligu/série/hlášení/stream/presence/účty | Zachovat životnost již nasazených modulů, označit bootstrap/mirror/cleanup zápisy; nepřesouvat celé Auth ani herní logiku. |

Každá část má v podrobném návrhu rozsah, rizika, ověření a gate dokončení.10a lze dokončit samostatně při zachování dnešního explicitníhoAuth kontextu; plné A1/A2 je samostatná hranice. Opravy nalezených vad nejsou nenápadnou součástí přesunu. Návrat každého přesunu reverzí bez dat. SkutečnéRules/Auth testy vyžadují samostatné testovací prostředíV1; současné mocky je negarantují.

<details>
<summary>Historický obecný plán10 před mapou5.11.2026 — zachován jako podklad, ne aktuální pořadí</summary>

- PR10a: společný REST transport/ETag/chybové typy a session context bez změny payloadů.10b: úložiště matches a sdílení aktuálníPromise.10c: players/profiles.10d: tournaments/series/leagues.10e: appData read/merge/write jako samostatné transakce, současný CloudRefresh využít, nekopírovat.
- Závislosti: A1, stávající normalize/merge a identifikátory, lokální persistence, tombstones/recovery, dosavadní revize/cache guard97. Cache velikost/politika se nemění (F2).
- Rizika: ztráta undo či příznaků přes serializaci, starší cloud přepíše novější disk, nesprávný ETag, opakované zpracování stejné revize při quota error, stejné UID v jiné relaci.
- Ověření: skutečné soukromé exporty vRAM, Firebase serializace prázdných polí/nul, 401/403/412/offline/lost ack, single-flight a account epochs, žádné duplicitní GET/PUT, plná místní kvóta bez mazání archivu.
- Dokončení: každá větev má jeden repository/transport a definovaného vlastníka stavu, core nemá druhý merge/loader, všechna ztrátová a konfliktní chování explicitní. Zachovat výkonnostní opravy97–104.

</details>

## 11. Výsledky a obecné statistiky

- PR11a selektory a čisté obecné agregace;11b výsledky/historie/detail renderer;11c statistické obrazovky. FC výpočty zůstanou autoritativní, neporovnávat jiné sportovní definice jako stejné API.
- Závislosti: repositories10, profile/participant identity, výběry filtrů, report renderer7, postoje k partial/unknown. Funkce typu completedRealMatchFacts/playerAggregate mají dnes více konzumentů.
- Rizika: drahý celoroční přepočet při běžné navigaci, dvojí statistiky, změna filtrů/sezón a identity hráče, falešná nula.
- Ověření: nezávislé referenční výsledky, skutečné exporty, Singles/Doubles/Team a historické záznamy, opakované otevření/mobil, počty výpočtů a oddělená CPU/layout měření.
- Dokončení: jedna sada selektorů/agregací a konzumentů, parita čísel/diagnostiky, žádné změny definic v rámci přesunu.

## 12. Turnaje a ligy

- PR12a běžná příprava/check-in;12b historická příprava;12c seed/bracket/plán zápasů;12d výsledkové propojení;12e liga čtení/UI;12f ligové mutace. Neoddělovat nový a starý způsob tak, aby vznikla dvě pravidla pro stejný formát.
- Závislosti: data10, právaA2, čisté selectory11, herní start adaptér ke13. Federal Cup má oddělenou konfiguraci, fixture identity a line-up pravidla.
- Rizika: regrese101 (plná kvóta, výběr hráčů, dvě disciplíny a race-to), jiný bracket po reloadu, změna nominací nebo existujících vazeb, nechtěné sdílení stavů FC/běžný/historický.
- Ověření: groupsSKO/DKO, ruční nasazení, skutečné zápasy jednotlivých fází, ukládání/reload/ETag, plná kvóta a varování, FC2026 bloky1–4 a dvojice v obou pořadích, historie výsledků/reportů.
- Dokončení: jasný vlastník návrhu a uložené konfigurace, jedna pravidlová implementace, datová kompatibilita a všechny101regrese zachované. Původní uživatelská kontrola na zařízení je oddělené ověření, ne nahrazena mockem.

## 13. Stav, pravidla, undo, obnova a ukládání rozehraného zápasu

- PR13a formální stav a identity, neměnné snímky;13b8-ball/simple pravidla;13c9/10-ball/detailed a break evidence;13d14.1/ghost/winner-table;13eundo/redo/korekce;13fresume/disk/cloud backup;13gshotclock/heartbeat/stream publikace. Každé další dělení podle skutečné velikosti diffu.
- Závislosti: A1/A2, data10 a pravidlové adaptéry turnajů12. UI nesmí zapisovat přímo mimo jediný vlastník stavu. Canonical detailedPlay a FC actor/rack reference zůstávají současný kontrakt.
- Rizika: sportovní regrese, duplicitní strky/poty, nekonzistence pořadí akcí a undo, ztracený nejnovější snapshot, nerozlišená známá nula a neznámý údaj, cizí účet se dostane k editaci, přepnutí OBS na jiný stream.
- Ověření: tabulkové nezávislé příklady a akční sekvence, každá disciplína, Team/Doubles, quickfinish/RESAFE/inference/pushout/foul, score→undo→reload→Auth→resume, pending identity, více zařízení/mocků a ETag, přesná izolace UID+matchId, PNG/XLSX parita.
- Dokončení: jednotný reducer/engine a vlastník persistence/prostředků, bez paralelních starých těl. Automatické obnovování nebo jiné nové chování vyžaduje samostatné zadání. Žádná migrace uložených dat v mechanickém přesunu.

## 14. Bootstrap, navigace, styly a závěrečný úklid

- PR14a explicitní sestavení závislostí a inicializace;14b navigace/mount/unmount;14c CSS po obrazovkách se zachováním specificity a pořadí;14d odstranění prokazatelně nepoužívaných adaptérů a závěrečný inventář. Mazání archivu/test-modular není automatickou součástí.
- Závislosti: hotoví vlastníci7–13, A1/A2, seznam všech DOM kořenů a assetů, mobilní wrapper/Pages bootstrap.
- Rizika: dvojí init, pořadí scriptů, ztracené globals používané v HTML, scope style regrese a FOUC, nedostupná závislost vyvolá tichý fallback.
- Ověření: čisté spuštění/reload/404 každého modulu, desktop/mobil, offline/login/navigation, všechnyexporty a disciplíny, dlouhý provoz a stabilní počty prostředků. Vizuální přesun bez redesignu.
- Dokončení: malý composition root, explicitní lifecycle, žádné inline duplikáty, testy autoritativní produkční větve, zdokumentované veřejné API a postup návratu. Historické experimenty se rozhodnou zvlášť podle jejich významu a zachování důkazů.

## Samostatné úkoly mimo přesuny

- **F1 — odstranění PDF:** zvlášť schválit UI/klávesové odkazy/závislosti/jsPDF a chování starých odkazů. PNG a Pushout XLSX zachovat. Neoptimalizovat ani odstraňovat PDF implicitně v7.
- **F2 — archivní cache:** zvlášť navrhnout kapacitu, IndexedDB/selektivní cache, offline/recovery a možnosti zálohy; žádné automatické mazání uživatelských dat. Nemíchat do10 prostým přejmenováním loaderů.
- **F3 — výkon B:** samostatně po měření určit, zda blokuje výpočet, DOM, fonty nebo rasterizace. Modulový přesun sám tento úkol neuzavírá.

Každý bod potřebuje samostatný přezkoumatelný PR a výslovné schválení vydání. Tato roadmapa nepovoluje sloučení nebo nasazení žádné etapy.

Viz [controller7b](federal-report-controller-stage-7b.md), navazující samostatné PR na7a pro společné nevydané106.

29.10.2026: etapa7a+7b společně nasazena106, merge2b8edcf, nikoli oddělené verze. [Ověření, meze a návrat](deployment-v4.51.106.md). Etapa8 ani další oblast nezahájena.

29.10.2026: zahájena8a, společný produkční reader/koordinátor Livescore, kandidát107 zmain106. [Rozsah, cleanupzápisy, měření a návrat](livescore-reader-stage-8a.md). UIrenderery zůstávají případná8b; oblast9 nezahájena.
