## Dokončení přijatého rozsahu — 10. 12. 2026

Etapy10a–10g5 jsou po PR104/v4.51.152 na main dokončené v přijatých hranicích. Repositories/read controllery/persistence a malé doménové transporty mají jedinou produkční implementaci. Neznamená to nový Auth provider, transakční/idempotentní serverový protokol, změnu archivní cache/Rules nebo odstranění samostatně evidovaných omezení; tyto úkoly zůstávají oddělené.

Navazuje pouze11a/v4.51.153: obecné ResultsSelectors bez zásahu do datové vrstvy.11b/11c nejsou zahájeny. Produkční data a PR93 nedotčeny. Historická evidence níže zachována.

## Aktualizace 10. 12. 2026 —10g5, kandidát v4.51.152

UserMappingRepository přebírá jen HTTP pro users/profileClaims: konkrétní záznamy, collection GET, auxiliary playerId DELETE a připravenou dvojici user GET→PUT se stejnou URL. Public API není obecný REST framework. Jedna instance a explicitní url/databaseUrl/now/fetch; Auth/current/permission/error/decode, přiřazení/schvalování,401/403 fallback, cache/UI a doménová orchestrace nadále v aplikaci. Žádná operace mimo schválený rozsah nepřesunuta; žádný nový retry/Rules/schéma/role nebo Auth provider.

12 parity/source/workflow testů vůči přesnému main3a13a95 a existující profile identity/browser regrese; produkční978 PASS/0 FAIL/3 SKIP, release/diff, profilový browser1440/1280/390 a mapping browser1440/390 s přesnou shodou requestů/payloadů main/kandidát PASS; GitHub CI viz PR. Dosavadní optional-operation/no-context a neatomické player→user→claim limity zachovány, nikoli nově vyřešeny. Živé Auth/Rules a fyzické telefony neověřeny. Historické experimentální/legacy vady odděleně. Bez produkce/merge/deploymentu, PR93 nedotčen; etapa11 nezahájena. Návrat revertem celého PR v dalším vydání bez migrace. Historie níže zachována.

## Aktualizace 10. 12. 2026 —10g4, kandidát v4.51.151: pouze presence

Připravená PresenceRepository přebírá jen dva raw HTTP callbacky, jediná instance a explicitní fetch. OnlinePresence lifecycle/render/context, heartbeat30s/render5s/warmup5s, osm listenerů, payloady, visible/admin/neaktivita a pozvánky zůstávají beze změny. Žádný nový Auth provider, cache, retry či prostředek.14 parity/source +10 původních presence Node testů, produkční966 PASS/0 FAIL/3 SKIP, release/diff a browser1440/390 s přesnou PNG shodou main/kandidát PASS; GitHub CI viz PR. Historické experimentální/legacy problémy odděleně.

Hranice podle povoleného rozdělení: user mapping ponechán na10g5. clearUserPlayerLink, profileClaims, admin user read/PUT/collection a vlastní userRecordRequest mají více odlišných Auth/current/error cest a doménových kroků; jejich současný přesun by rozšířil kontrolu mimo malý presence PR. Neimplementováno a nezahájeno; žádné změny přiřazení/rolí/Rules/schématu. Návrat revertem celého PR v dalším vydání bez migrace. Bez produkce/merge/deploymentu, PR93 nedotčen; historie níže zachována.

## Aktualizace 10. 12. 2026 —10g3, kandidát v4.51.150

StreamLivescoreRepository převzala pouze zbylé HTTP LIVE/stream transporty včetně veřejného overlay GET. LivescoreReader vlastní stávající single-flight, autorizované obnovy a platnost výsledků; nic z něj se nepřesouvá znovu. Aplikace dál řídí publikaci, payloady, oprávnění, stale výběr/cleanup, ETag/matchId rozhodnutí, UI/OBS a všechny prostředky. Repository bez globálního data/credentials/DOM/časovačů; clearTarget zachová credential URL preflightu i conditional clear. Veřejný overlay má vlastní explicitní read-only instanci téhož modulu.

35 main/kandidát parity/source testů +22 původních cílených Node testů, existující stream/Livescore browser regrese; produkční952 PASS/0 FAIL/3 SKIP a release/diff PASS; GitHub CI viz PR. Zachována původní no-context/UID-only omezení, ACK a neatomická okna; žádná nová politika, retry nebo protokol. Živé Auth/Rules a fyzické telefony neověřeny. Historické experimentální/legacy vady odděleně. Bez produkce/Rules/merge/deploymentu; PR93 nedotčen,10g4 nezačata. Návrat revertem celého PR v dalším vydání bez migrace. Historie níže zachována.

## Aktualizace 10. 12. 2026 —10g2, kandidát v4.51.149

ReportsWriteRepository převzala pouze primary report mutace a mirror PUT/DELETE. Jediná app-owned instance, explicitní závislosti a fail-fast import, žádný fallback. READ/own-admin lifecycle, whitelist payloadu, oprávnění, formuláře a rozhodnutí o mirroru zůstávají aplikaci. Zachována původní Auth/context/credential posloupnost, null při JSON chybě primary, true z mirror PUT a404 úspěch mirror DELETE.51 parity testů vůči main a4968a8 +19 existujících testů, browser1440/390/320 PASS; produkční917 PASS/0 FAIL/3 SKIP a release/diff PASS; finální CI viz PR.

Známá hranice: bez requestContext chybí nová generační ochrana, primary/mirror nejsou atomické. Přesun nepřidává novou politiku, retry ani rollback. Staré own/admin browser sady FAIL na počtu globálních prostředků shodně baseline/kandidát (8 vs1 a10 vs3), zbytek těchto sad neproveden; cílený writer browser odděleně PASS. Živé Auth/Rules a fyzické telefony neověřeny. Návrat revertem v novém vydání bez migrace. Bez produkce/merge/deploymentu, PR93 nedotčen a10g3 nezačata; historie níže zachována.

## Aktualizace 9. 12. 2026 —10g1, kandidát v4.51.148

LeagueWriteRepository převzala výhradně mutace leagueCloudRequest do /leagueSever2026. Jedna instance a explicitní root/authorize/url/fetch; GET/timestamp a bootstrapové rozhodnutí zůstávají aplikaci. Transport není sdílený s turnajovými sériemi, žádná doménová workflow se nepřesouvají.37 cílených parity/workflow testů plus stávající completion a desktop/mobil regrese; žádné nové funkční opravy, retry, lifecycle, Rules nebo schéma.

Původní ligový helper nemá generační context, optimistic publication a nejasný ACK zůstávají jeho dosavadní limity. Přesun je neprohlašuje za vyřešené; případná oprava vyžaduje samostatné zadání. Návrat revertem celého PR v dalším vydání bez migrace. Bez produkce/merge/deploymentu,10g2 nezahájena. Experimentální/legacy historical vady neopravovány; historie níže zachována.

## Aktualizace 9. 12. 2026 —10f3, kandidát v4.51.147

TournamentWriteRepository převzala secureTournamentRequest mutace včetně narrow PATCH a historický preflight+CAS PUT. Jedna instance, žádný fallback; ordinary GET dále read repository, historical oprávnění/fingerprint/revize/readback/remember v aplikaci. Specifický prepared historical transport zachová původní URL/credential i odlišné headers a neopakuje Auth. Přesná parita těl/workflow vůči main e30f806,26 cílených testů + existující regrese. Žádné nové opravy, Rules, schéma nebo sportovní změny.

Zaznamenané původní omezení: bez requestContext není nová generační ochrana; legacy historical workflow nemá context a aktuální produkční authority jej nadále blokuje. Jeho případné zabezpečení/odblokování je samostatná změna, nikoli součást přesunu. Návrat revertem celého PR v novém vydání bez datové migrace. Bez produkce/merge/deploymentu,10g nezahájena. Starší evidence níže nezměněna.

## Aktualizace 9. 12. 2026 —10f2b, kandidát v4.51.146

MatchesWriteRepository převzala pouze dvě původní transportní implementace mutací a confirmations. Jeden app-owned writer, explicitní závislosti, žádný paralelní fallback; GET reader a veškerá doména/completion/recovery/cache/UI zůstávají. Přesná parita těl s main5dfffe5 plus25 transportních parity testů; ostatní existující M1–M16 testy přepojeny na skutečný modul. Žádná nová funkční oprava nebo změna protokolu. Dosavadní limity CAS, ACK a ostatních domén zůstávají. Návrat revertem v novém vydání bez datové migrace. Bez produkce/merge/deploymentu,10f3 nezahájena. Historie níže zachována.

## Aktualizace 9. 12. 2026 — M7/M16 / 10f2a-4, kandidát v4.51.145

Úzký CAS pro active-backup PUT/DELETE: opt-in withEtag/expectedEtag, stejný autorizovaný endpoint a payload, chybějící ETag nebo412 znamená STOP bez retry/fallback. Defaultní HTTP kontrakt a ostatní writery nezměněny. [Firebase REST podporuje If-Match pro PUT i DELETE](https://firebase.google.com/docs/database/rest/save-data#section-conditional-requests); nevyžaduje nové Rules nebo schéma. Reprodukce M7/M16 zachována na přesných main funkcích8fc7eec, kandidát odmítá souběžné přepsání/smazání; M8/M9/M15 nadále testovány. Účet/generace se kontroluje před GET, po decode a před mutací.

Překážka M7/M16 těchto dvou cest odstraněna; budoucí10f2b může zachovat explicitní opt-in transportní rozhraní a doménová rozhodnutí v aplikaci. Není tím schváleno její zahájení. Ostatní nepodmíněné match/soutěžní writery, nejasný ACK, idempotence a mezivětvová atomicita zůstávají samostatné limity; žádný nový serverový protokol implementován nebyl. Návrat revertem v novém vydání bez datové migrace, s návratem původního rizika. Bez produkce/merge/deploymentu; historická evidence níže nezměněna.

## Aktualizace 9. 12. 2026 — M15 / 10f2a-3, kandidát v4.51.144

M15 opraven odstraněním potlačení chyb preflight GET; legitimní úspěšný null zůstává zachován. Baseline ea00b5c/v143, jedna funkční řádka + verze a cílené regrese. PR93 a sportovní logika nedotčeny; bez produkce/merge/deploymentu.

M7/M16: mezi kontrolním GET a nepodmíněným PUT/DELETE může jiné zařízení dokončit nebo změnit zápas. Match transport dnes nepředává ETag ani If-Match; existující tournament CAS a streamový conditional clear jsou vzory, nikoli hotová ochrana /matches. Samotná identita, lokální bariéra nebo další GET toto okno nezavře.

Dvě varianty pro samostatné rozhodnutí: (1) doporučený úzký CAS pro tuto konkrétní cestu: GET s ETag, ověřit přípustný aktivní stav, PUT/DELETE jen s If-Match, konflikt412 zastaví bez retry; doplnit chybějící rozhraní a izolovaně prokázat podmíněné mazání. Bez změny schématu či Rules, ale s výslovnou změnou HTTP kontraktu. Nejasný ACK zůstane nejasný. (2) důvěryhodná serverová transakční/idempotentní operace s identitou požadavku: širší infrastruktura a serverový kontrakt, samostatný návrh/opravení. Nyní neimplementováno.

Před10f2b rozhodnout, zda nejprve schválit variantu1, nebo pouze přesunout přesný dosavadní transport s M7/M16 jako výslovně nevyřešenými limity. Doporučeno nejprve úzce opravit M7/M16; přesun je sám neodstraní. Nový obecný framework není potřebný. Starší auditní záznamy níže zůstávají historické.

## Aktualizace 9. 12. 2026 — oprava 10f2a-2, kandidát v4.51.143

Na main7015cb4/v142 navazuje oprava M8/M9 s ověřenou per-attempt lokální kopií a explicitním výsledkem primárního zápisu odděleným od soutěže/cleanupu. [Kontrakt, reload, ověření a návrat](match-completion-10f2a-2.md). Nejde o MatchesWriteRepository. M7/M15/M16 a serverová atomická/idempotentní ochrana zůstávají otevřené;10f2b/10f3 nezahájeny. Bez produkce, merge a nasazení; návrat revertem s uchováním nevyřešených lokálních kopií. Starší plány a evidence níže jsou historie.

## Aktualizace 9. 12. 2026 — pouze oprava 10f2a-1, kandidát v4.51.142

Z main dc4dc90/v141 připravena ochrana identity/lokálního stavu match writerů, nikoli jejich mechanický přesun. [Nálezy M1–M16, testy a zbývající hranice](match-write-state-10f2a-1.md). 11 skupin lokálního stavu opraveno, M7/M8/M9/M15/M16 nezměněny; samostatný budoucí návrh pro completion/backup a mezizařízení. Odeslané zápisy nejsou odvolány. Žádná MatchesWriteRepository ani10f2a-2/10f2b. Návrat revertem bez migrace; nenasazeno. Dosavadní etapy a otevřené samostatné úkoly zůstávají.

## Aktualizace 4. 12. 2026 — 10f1 připravena, kandidát v4.51.141

Z main74433a5/140 oddělen jediný stateless PlayersWriteRepository: běžný profilový write a raw připravený PUT výzev, jedna instance a jeden HTTP sender. D1/D2 context, workflow, publikace a jinodoménové transporty beze změny. 85 cílených Node a baseline/candidate browser1440/1280/390 PASS; kompletní produkční sada627/0/3 a release gate, finální CI v PR. [Inventář, hranice, první neopakovaný timeout a návrat](players-write-repository-stage-10f1.md). 10f2/10f3 nezahájeny; jejich samostatné identity/protokolové riziko neuzavřeno. Bez merge/deploymentu/produkce, návrat revertem bez migrace.

## Aktualizace 4. 12. 2026 — samostatná oprava D1/D2, kandidát v4.51.140

Po sloučení 10e2 (main5a256e4/139) opravena platnost profilové operace i přímo navazující fronty/catch/finally/UI. Čtyři reproduktory baseline prokazují vady, kandidát chrání request/publikaci/placeholder/migraci; 44 cílených Node a izolované desktop/mobil regrese PASS. Původní payloady/Rules a moduly zachovány. Neřeší odeslané zápisy, mezizařízení ani match/tournament/league writery; ty mají samostatné riziko včetně volání z merge/promotion. 10f1/10f2/10f3 nejsou zahájeny. Návrat revertem celého PR v novém vydání bez datové migrace. Podrobnosti v aktuální REVIZE.md/PROJECT_CONTEXT.md; historická D1–D5 tabulka níže zůstává původním auditem.

# Aktuální doplnění 3. 12. 2026 — 10b2, kandidát v4.51.131

Z main d064182 (v4.51.130) připraven jediný MatchesLoadController pro původní load/read orchestrace. App vlastní data a doménové/efektové adaptéry, controller generační single-flight a pořadí celé operace, repository stále pouze transport. Stará těla odstraněna bez fallbacku. Cílené D4, přesná baseline posloupnost a desktop/mobil/reload PASS; Auth/Rules pouze mockované. Návrat revertem celého PR v dalším vydání bez změny dat. PR #55 nedotčený, 10c a další práce nezahájeny. Starší záznamy níže jsou historické.

# Aktuální doplnění 3. 12. 2026 — 10b1, kandidát v4.51.130

Z main 02a4944 (v4.51.129) je připraven pouze MatchesReadRepository: surový collection/by-id GET a autorizace. Aplikaci zůstávají single-flight celé operace, D4 generační ticket, normalizace, historický repair/PUT, confirmation/UI/cache a writers. Jedna instance bez fallbacku a nových prostředků. Baseline/candidate data a chyby shodné, D4 i izolovaný desktop/mobil a FC reload PASS; živé Auth/Rules neověřeny. PR #55 nadále otevřený a nedotčený. 10b2 se nezahajuje. Návrat revertem celého PR v dalším vydání bez změny dat. Následující dřívější návrhy a provozní záznamy jsou historické; tento úzký přesun je nenahrazuje novým auditem.

# Etapa 10 — mapa a návrh datové vrstvy

## Dokončeno 10b0 — nasazeno v4.51.114 RC

PR #58 opravuje D4 kontrolou generace relace před GET i před publikací. Čtení ve stejné relaci dál sdílí Promise. Merge `56469c5` je veřejně ověřený. Etapy 10b1 a 10b2 jsou nezahájené. [Nasazení a výsledky](deployment-v4.51.114.md)

## Nasazeno10a — v4.51.113 RC (5. 11. 2026)

Dominik: PR56 merge0933e64 a PR57 merge86bf7af, Pages42089799710 SUCCESS, veřejné soubory/verze/modul a desktop/mobil navigace ověřeny. [Deployment, CI, oddělení mocků a návrat](deployment-v4.51.113.md). Jediný PlayersReadRepository a app-owned instance, původní factory odstraněna. Produkce371/0/0 lokálně, GitHub368/0/3, release/mobilPASS; experiment28/2 nezměněný a viditelný. ŽivéAuth/Rules a D1–D5 zůstávají samostatné, PR55 otevřený.10a dokončena v přijatém rozsahu;10b nezahájena. Příprava níže je historie.

## Aktuální stav 10a — implementováno a izolovaně ověřeno, kandidát113

Dominik5.11.2026: [PlayersReadRepository — rozsah, výsledky a návrat](players-read-repository-stage-10a.md). Jediný produkční collection reader přesunut celý včetně GET adaptéru; původní factory/export odstraněny, aplikace vlastní jednu instanci a publikaci. Produkční Node371/0/0 lokálně, baseline/kandidát desktop/mobil a32 nových kontraktů PASS. Auth/Rules živě neověřeny; D1–D5 a samostatné úkoly zůstávají. Main22a5bcc/112, PR55 zatím otevřený; před sloučením znovu ověřit jeho cloud-readiness i verzi. Nic nesloučeno/nenasazeno,10b nezahájena. Následující návrhy a záznamy jsou historický kontext.

Zadavatel: **Dominik**. Datum: **5. 11. 2026**. **Pouze návrh, žádná aplikační implementace ani oprava dat.**
Výchozí `origin/main`: `22a5bcc00126fd998809ea935d298e7b986524b2`, čerstvý fetch5.11.; verze **v4.51.112 RC**. Zachován PR54/merge1f1d2d5 a všechny následné listopadové dokumentační opravy. Jaroslavova112 obsahuje mobilní ovládání a skutečnou změnu úvodní fáze14.1 včetně `openingBreakAvailable14` v UNDO; nejde jen o CSS. Nasazení112 je doloženo [předáním112](deployment-v4.51.112.md); toto plánování znovu neověřovalo veřejný web ani živá data. Etapa9 je dokončena v přijatém rozsahu; starý test-modular zůstává mimo produkci.

**Souběžná práce:** otevřený [Jaroslavův PR55](https://github.com/bcrybarna-oss/BC-Rybarna-Scoreboard/pull/55), head4b50f7cabbfc0c77be2fac35bbde4f4b2c2b8e74, kandidát113, řeší konečný počet zápasů až po kompletním cloudGET. Dne5.11. byl nesloučený a není součást tohoto baseline. Nesmí se přepsat nebo přibrat do dokumentačníhoPR. Před implementací čerstvý fetch: pokud mezitím přibude, zachovat dashboardMatchesLoadedUid/dashboardMatchesFailedUid, jejich reset při logoutu, nové testy a tehdejší verzi. Zejména10b nesmí znovu vydávat neúplnou offlinecache za kompletní historii. Auditní výsledky22a5bcc se automaticky nepřenášejí na novější zdroj; nové funkce a scénáře se znovu zkontrolují.

## 1. Současné toky a hranice

Zjednodušený tok: **obrazovka / herní příkaz → aplikační orchestrace → loader/request helper → Auth + REST → Firebase**; zpět **JSON → normalizace/merge → paměť `data` → místní cache + render**. Vedlejší větev obnovuje aktuální zápas z oddělených lokálních snapshotů a chráněného `/matches/{id}`. `data` je pracovní obraz, nikoli jedna autoritativní cloudová databáze. Kolekce jsou oddělené od globální konfigurace.

| Větev a zdroj v tomto main | Čtení a hlavní volající | Zápis / vedlejší účinky |
|---|---|---|
| `/players` — `index.html:8472`, `assets/js/match-challenges.js:createPlayersReader` | `loadSecurePlayers` → jediný sdílený reader: Auth, GET, JSON, publish. Login9368+, auto-init9438+, propojení profilu27389+, dashboard29115, challenge provider29159. | Samotný reader neukládá do RTDB ani localStorage; callback nahradí `data.players` a vykreslí dashboard. Challenge cache se ukládá zvlášť. Instance má generační guard, single-flight a read/write bariéru. |
| `/players/{id}` — `securePlayerRequest`8108, `saveSecurePlayer`8480, `deleteSecurePlayer`8504 | Obecný request přijímá metodu; změny profilů, merge hráčů, guest/import a admin repair jej používají vedle čtecího readeru. | Celoprofilový PUT/DELETE; save následně mění paměť a UI. Výzvy mají samostatný guardovaný controller, ale zapisují stejný profilový kořen; viz níže. |
| `/matches`, `/matches/{id}` — `loadSecureMatches`8413 / `readSecureMatches`8421 / `secureMatchRequest`8377 | Sdílená Promise podle UID. Login, výsledky, statistiky, turnaje, FC viewer, dashboard, návrat stránky; jednotlivý GET i při resume/ověření před backupem. | Seznam aplikuje compatibility opravu historického Doubles a může jako admin odeslat PUT8433; normalizuje confirmation/status, píše DB_KEY, spouští dialog a render. Není čisté čtení. |
| Uložení zápasu — `persistFinishedMatch`14868, `saveSecureMatch`8445 | Příkaz dokončení pořizuje kopii, případně vyžádá potvrzení. | PUT zápasu → místní cache → samostatný save propojeného turnaje → league/FC/challenge dokončení. Není to jedna atomická operace; chyba dalšího kroku nevrací již uložený zápas. `confirmations/{uid}` má zvláštní úzký PUT8239 s ověřením skutečného UID. |
| `/tournaments`, `/tournaments/{id}` —8132–8183 | Login, výsledky, návrat stránky, turnajové obrazovky, dashboard, import a reconcile. | `loadSecureTournaments` normalizuje managerUids, opravuje hybrid waiting state a oprávněným správcem ukládá opravu PUT. Obecný save/delete mění celý záznam, cache a UI; historická cesta používá ETag, score correction PATCH. |
| `/appData` — `CloudRefresh`, `initialCloudMerge`9264, `uploadCloudData`9144 | Globální poll2500ms + startup700ms; login/manual restore a přímý FC refresh30027. FC viewer sdílí poll a matches loader. | Poll sám GET; apply dělá safety backup, merge, místní snapshot/revizi a render. Initial merge může inicializovat či uploadovat cloud jako admin. Upload používá ETag/If-Match a merge; FC editor má vlastní conditional save10360. |
| Série / liga | `tournamentSeries` a deletedTournamentIds jsou součást appData; liga má vlastní `/leagueSever2026` přes `leagueCloudRequest`22302. | `loadLeagueCloud` může jako admin bootstrapovat chybějící větev PUT. Fixtures/config/confirmations mají samostatné zápisy. Přesun turnajové i ligové logiky zůstává jiná etapa než data-access adaptéry. |
| Hlášení | OwnReports čte `/reportsByUser/{uid}`, admin `/reports`; adaptéry7640+. | Legacy hodnota `true` v uživatelském indexu → GET `/reports/{id}` → **mirrorLegacy PUT**. Akce odpověď/stav/smazání a uživatelský mirror jsou v aplikaci; loader proto není všude read-only. |
| Livescore / OBS / přítomnost | LivescoreReader má sdílený read `/stream/liveMatches`, vlastní přehled/dialog/indikátor. OnlinePresence má vlastní read/write řetězec `/presence/{uid}/{device}`. | Livescore navigace/cleanup15234+ může oprávněně DELETE stale LIVE; přítomnost periodicky PUT/DELETE. OBS používá samostatné streamové cesty a UID+matchId. Tyto věci nesmějí získat druhý polling při zavedení repositories. |
| Účty a vazby | `ensureCloudToken`9104; `/users`, `/profileClaims`; token refresh/lookup a spojování profilu. | `ensureUserAccessRecord(true)` vytváří/aktualizuje účet, admin reindex čte i zapisuje; nelze je považovat za neutrální GET. Kompletní přihlášení/roleA1/A2 se nyní nepřesouvají. |

**Přímá REST místa mimo loadery:** `index.html` nadále obsahuje requesty pro výše uvedené kolekce, FC conditional save/refresh, historicalPersist20993, ligu, user/profile claims, stream/cleanup, mirror hlášení a action adapter výzev29325. Auth používá Identity Toolkit a Secure Token POST; token-refresh POST není aplikační RTDB zápis. `overlay.html` má samostatnou veřejnou čtecí cestu. Modulové fetch callbacky pro CloudRefresh/OwnReports/AdminReports jsou explicitní, nikoli nový druhý datastore.

**Co nevyčleňovat jako „čistý read“:** `loadSecureMatches`, `loadSecureTournaments`, `initialCloudMerge`, legacy OwnReports, league bootstrap, Livescore cleanup a `loadDeviceActiveMatches` (lokální legacy migrace přes setItem). Přejmenování na repository nesmí tyto zápisy skrýt ani zrušit. `refreshModernDashboardCloud`/vstup do výsledků také nepřímo spouštějí uvedené operace a reconcile.

## 2. Identita, souběh a zachování polí

- `cloudUrl` sestavuje URL z aktuálního globálního tokenu. Starší `secure*Request` čekají na ensureCloudToken bez zachyceného operačního ticketu. To není stejná záruka jako v9b2/9c. Profilová práva, canManageTournament/Series, vlastnictví rozehraného zápasu a system-admin nejsou totéž co platný token; skutečné serverové omezení jsou Rules, jejichž aktuální kopie v repozitáři chybí.
- Bezpečnější nasazené vzory: PlayersReader má UID+profile/role/ověření scope, epoch/revision a beginWrite bariéru; MatchChallengeActions vlastní UID/profil/generaci a whitelisted deltu; CloudRefresh, hlášení, FC/Livescore a OnlinePresence mají vlastní generační platnost. Zachovat také kontrolu **po JSON decode**, při A→B→A a při změně role stejného UID.
- Všechny obecné celopoložkové PUT mohou přepsat novější souběžné serverové změny. `saveSecurePlayer` negarantuje čerstvou serverovou obálku; `serializeProfile` výzev zachová neznámá pole **aktuálně známé obálky**, není to CAS proti dalšímu zařízení. BeginWrite brání jen starému sdílenému GET, nikoli všem obecným writerům či ostatním zařízením.
- FC save zachová ostatní root/data pole a mění jen federalCup2026 přes If-Match. Generic appData upload vytváří `{updatedAt,data}` a používá merge s pevnou sadou domén; ETag chrání souběh snapshotu, **negarantuje zachování libovolných neznámých polí schématu**. Historical persist má expected fingerprint, revision, ETag, creationKey a následný GET; to není univerzální důkaz dokončení libovolné ztracené operace. PATCH turnajového skóre má užší rozsah; potvrzení zápasu zapisuje jen podvětev UID.
- Mazání: fyzické DELETE hráče/zápasu/turnaje, vedlejší `/users/{uid}/playerId` unlink a lokální tombstones nejsou jedna transakce. Explicitní push deletedMatchIds je v delete flow15434; deletedTournamentIds se v tomto core normalizují a slučují, není to obecná automatická součást každého secure DELETE. Match tombstones se z globálního appData payloadu záměrně vyjímají. Reconcile/import/normalizace nesmí při přesunu znovu oživit smazaný záznam. Zachovat neznámá serverová pole při stávajícím PUT; nové vlastní snapshoty/delty sestavovat whitelisty, nikoli potichu sanitizovat celou existující obálku.

### Odděleně doložené stávající vady — žádná oprava v tomto PR

[Reprodukční audit](audits/data-layer-stage10-baseline.cjs), [výsledek nad main22a5bcc](audits/data-layer-stage10-baseline.json). Šest izolovaných scénářů spouští přesná těla funkcí ve VM s mockovaným I/O, žádné živé Auth/Firebase. Audit potvrzuje chování původního kódu, nepředstavuje test hotové opravy.

| ID | Konkrétní scénář a výsledek | Co z toho nevyvozujeme / návaznost |
|---|---|---|
| D1 | `securePlayerRequest(profileA, PUT)` čeká na autorizaci A; přepnutí B; request odejde s B na hráčeA. | Rules mohou zápis zamítnout; úspěšný produkční cizí zápis nebyl prokázán. Před přesunem writerů samostatně schválit ticket guard; obdobné secureMatch/Tournament helpery mají stejný zdrojový vzor, zde nebyly všechny dynamicky testovány. |
| D2 | ACK již odeslaného `saveSecurePlayer(A)` přijde po přepnutí B a vloží starý profilA do právě aktuální mapy B. | Nejde o odvolání zápisu; oprava je ochrana nového UI/cache, nikoli serverový rollback. |
| D3 | A tournament GET čeká na JSON; B má čerstvý stav; stará odpověďA jej nahradí. Audit nepotřebuje opravný PUT. | Prokázán stale aplikační stav, nikoli obejití Rules. Přesun turnajových loaderů musí předcházet oddělená oprava relace. |
| D4 | Matches GET A zůstane čekat přes A→B→A; UID-only guard jej pustí do nové relaceA. | Potřeba generačního kontraktu; nový účet se stejným UID není stejná operace. |
| D5 | Platná v2 mapa rozehraného zápasu je čitelná, ale read-time setItem při quota error selže a loadDeviceActiveMatches vrátí prázdnou mapu. | Zápis na disku zůstává; jde o ztracený výsledek čtení, nikoli prokázané smazání dat. Samostatně řešit před10e, nezakrýt to migrací. |
| R1 | Load turnajů, mock repair=true a canManage=true, skutečný loader odešle opravný PUT. | Toto je důkaz klasifikace existujícího vedlejšího účinku, ne automaticky chyba opravy turnaje. |

D1–D5 jsou existující vady výchozí112, nikoli regrese navrženého přesunu. Neoslabovat je kvůli parity testům. Větší funkční opravy nebo změny zápisového protokolu vyžadují samostatné zadání; nevkládat je do mechanické10a.

## 3. Místní data, obnova a plné úložiště

| Oblast | Dnešní kontrakt, který se musí zachovat |
|---|---|
| `bc_rybarna_scoreboard_v1` (`DB_KEY`) | Normalizovaný pracovní obraz hráčů/archivu/turnajů/sérií/ligy/FC; currentMatch=null. `saveData` serializuje celek, chybu storage tiše zachytí, označí lokální změnu a případně naplánuje admin upload. Selhání cache tedy není důkaz neúspěšného cloudového zápisu. |
| Revize a safety backup | `cloudRuntimeDataTs` + `bc_rybarna_cloud_local_updated_at`; apply nastaví RAM revizi i při quota error, disková revize se zapisuje až po úspěchu DB_KEY. Tím se stejný cloud znovu nezpracovává v této kartě, ale po reloadu může znovu přijít. Safety backup `bc_rybarna_local_backup_v1` odstraňuje fotky, může také selhat při plném úložišti. |
| Rozehraný zápas / recovery | Klíče device_active_match_v1, device_active_matches_v2 a device_active_match_recovery_v1 oddělené od archivu. D5 dokládá vrácení prázdné mapy při write-time quota chybě uvnitř loadDeviceActiveMatches, i když byla mapa čitelná; nezaměňovat za prázdný archiv. Recovery drží posledních12 snapshotů na zápas s deduplikací; saveDeviceActiveMatch zapisuje více klíčů neatomicky. Plný storage může zabránit obnově po reloadu, nesmí se kvůli tomu mazat archiv. Chráněný cloud resume backup používá GET+PUT do matches, pojistku proti katastrofickému resetu; není CAS. Zůstanou owner/pendingAuth/offline kontrakty105 a nové openingBreakAvailable14/UNDO z112. |
| Turnajové koncepty101 | Běžný check-in draft i `DB_KEY+'_historical_structure_setup'` drží přípravu v paměti, při quota/deniedstorage dovolí pokračovat a viditelně upozorní na ztrátu po reloadu/zavření. Neměnit obě disciplíny/race-to ani FC izolaci. |
| Účet / UI data | Refresh token běžného účtu v localStorage, system-admin session ve sessionStorage dle současného Auth kontraktu; do auditů/logů/fixtures tokeny ani hesla nekopírovat. Challenge cache per UID, read-state notifikací per UID, viditelnost presence globální a device ID v sessionStorage. Nezavádět nové sjednocení klíčů nebo cache. |

Velký export27.10. má dle dosavadního měření40 913 440B/189zápasů/26profilů; nyní nebyl znovu importován ani přeměřen. Je to výchozí lokální fixture pro budoucí porovnání. F2(archivní cache/jiné úložiště), PDF/F1 a blokování reportuB zůstávají samostatné úkoly. Neprovádět automatické legacy migrace navíc; existující normalizaci a již přítomnou kompatibilitu zachovat a označit.

## 4. Doporučené pořadí — každý podbod samostatné nasaditelné PR

Původní obecný návrh10a „společný REST framework jako první“ nahrazuje tento doménový postup. Existující Auth adaptéry používat explicitně; kompletní A1/A2 nezatahovat do read-only části. Žádný druhý transport/fallback a původní těla odstranit ve stejném implementačním PR. Návrat každého přesunu reverzí bez změny dat.

| Část | Rozsah a závislosti | Rizika a ověření / podmínka dokončení |
|---|---|---|
| **10a — PlayersReadRepository, doporučená první** | Pouze společný GET players + už existující createPlayersReader z MatchChallenges; přesné hranice níže. Závislost na současném session/authorize kontraktu9b a read/write bariéře. | Nejmenší již guardovaná cesta bez opravné RTDB mutace. Parita syrových dat, single-flight, barrier, role/A-B-A, bez nových prostředků/PUT a zachované všechny volající. |
| **10b1/10b2 — matches read** | Nejprve surový collection/by-id GET; pak aplikační loader s explicitní normalizací, confirmation/UI/cache a označenou historickou opravou. Ownerless/offline/resume neřešit uvnitř repository. | D4 předem samostatně vyřešit/odsouhlasit. Test stale decode, sdílení, všech13FCmetrik+Pushout/Doubles9, žádný náhradní zápas; parity i přesné oprávněné side-effect PUT. |
| **10c1/10c2 — tournaments read** | GET kolekce/by-id a pak explicitní read→repair→publish orchestrace; série nejsou tatáž větev. Zachovat canManage a již existující zápisy hybrid repair. | D3 samostatná oprava před přesunem orchestrace. Test pending/hybrid/phase config101, roster a score, plný storage,0neoprávněných PUT, stejné zápasy po reloadu. |
| **10d1/10d2 — appData** | Surové čtení/ETag adapter použije CloudRefresh i initial/FC/editor; zvlášť aplikace merge a stávající conditional upload. Vlastnictví pollu zůstává CloudRefresh; žádná druhá revize. | Rozdíly projekcí a bootstrap/write při read. Test RAM/disk revize97, quotas, zachování FC a nesouvisejících polí,412/bezETag, read bez uploadu a explicitní initialize/upload. Žádná nová atomická garance. |
| **10e1/10e2 — local persistence** | Nejprve DB_KEY/revize/safety-backup adaptér s pravdivým výsledkem; pak recovery/serialization transport s nezměněným herním stavem. Zachovat paměťové koncepty, runtimeRev i existující klíče. | D5 vyřešit jako oddělenou opravu před přesunem; neatomické klíče, známá nula/empty-array Firebase, UNDO/112opening flag, disk-full. Test byte/strukturální roundtrip a reload/owner, nedělat IndexedDB/mazání archivu ani nový restore algoritmus. |
| **10f1/10f2/10f3 — stávající writers** | Odděleně profily; zápasy+confirmation+delete; turnaje/historical CAS/PATCH. Až po explicitním identity/request kontraktu a samostatném odsouhlasení oprav D1/D2. UI i sportovní orchestrace zůstává aplikaci. | Whole PUT/souběh a ztracenýACK; zachovat serverová pole, narrow PATCH,412 a chybové výsledky, po ACK nevracet úspěch kvůli refresh chybě, neslibovat rollback. Pravidla/protokol neměnit; konflikty mezi zařízeními zůstávají S1. |
| **10g1… — zbylé doménové adaptéry** | Malá PR zvlášť liga/series, reports, stream/Livescore, presence a user/profile-claim mapování. Přesun transportu, nikoli prostředků modulu9 ani OBS/heartbeat logiky. | Explicitní bootstrap/mirror/delete při read, role i réžie. Zachovat původní intervaly/cleanup/callbacky, endpoints/fields a žádné nové retry. Auth provider a právaA zůstávají samostatná hranice. |

10b/10c se odvíjejí od10a kontraktu, mohou pak postupovat odděleně.10d předchází přesunu appData writerů/sérií;10e předchází větším přesunům game-save ve13.10f není povinný nový serverový protokol. Společné drobné transportní utility vytvářet teprve při doložené duplicite ve skutečně přesunutých doménách; žádný univerzální datastore framework.

## 5. Přesná první implementace10a — zatím jen doporučení

- Jeden produkční `assets/js/players-read-repository.js` s `create(...)`; přesunout **celé** dnešní `MatchChallenges.createPlayersReader` a odpovídající jediný GET players adapter z index8472+. MatchChallenges pak vlastní pouze challenge cache/merge/globální obnovy a používá stejný aplikační `loadSecurePlayers`; nevytváří další reader.
- Návrhové rozhraní: `read()`, `syncIdentity()`, `beginWrite()`→idempotentní release, `dispose()`, `snapshot()` pro testy. `beginWrite` je **bariéra čtení**, ne serverový zápis. Zachovat všechny známé chybové výsledky a rejection semantics, rezervovat Promise před authorize, kontrolovat platnost po JSON a při release staré relace. Žádný GETbyId/save/delete v10a.
- Explicitní závislosti: identity UID+profile/role/ověření scope, authorize(request.current/signal), fetch, playersUrl/clock a publishSnapshot callback. URL/credential se sestaví pouze pro platný ticket těsně před GET, tokeny se neukládají do snapshotů/logů. Repository nemá DOM, časovače/polling, localStorage, herní pravidla, claim repair ani cloudový PUT/PATCH/DELETE; vrací nezkrácenou mapu včetně neznámých serverových polí. Callback v aplikaci při platné relaci aplikuje data a stávající render.
- **Vlastníci se nemění:** existuje jedna app-owned instance securePlayersReader; současné sync místo9045, write barrier9b2 a pagehide/disposal přes `MatchChallenges.onDispose`29159 zůstanou propojené. ChallengeReader stále vlastní své timery, cloud/report/Livescore/presence vlastní své. První PR neprovádí plošný přesun bootstrapu nebo přihlášení.
- Zachovat login/profile repair/dashboard/challenge volající a payloady; obecné securePlayerRequest/saveSecurePlayer a data formáty se zatím nemění. Auth refresh může mít svůj POST, ale read repository nezahajuje RTDB data zápis. Neprohlašovat celý login či navigaci za bez zápisů jen proto, že je jeho players read čistý.
- Hotovo jen při jediné produkčně načítané implementaci bez exportu starého factory/fallbacku, přepojených testech na nový skutečný modul, shodě dat/pohledů a prokazatelně zachované bariéře9b2. Verzi určit **až při implementaci** z tehdejšího main; nynější dokumentační návrh112 nezvyšuje. První návrat je revert celého10a bez dat; staré aktuální behavior se tím obnoví.

## 6. Ověření a potřebné Auth/Rules prostředí

1. **Baseline na přesném aktuálním main:** skutečný nezměněný export jen v izolovanéRAM, struktura+hash dat před/po, počty GET/PUT a prostředků. Stejné vstupy pro obě varianty, nerozdílné sportovní výpočty. Doložené opravy112 se nesmějí vrátit na111, preserve openingBreakAvailable14/UNDO i mobilníCI.
2. **10a unit nad produkčním modulem:** současné read/barrier testy9b přepojit, zachovat nezávislé očekávání; null/empty/malformedJSON,401/403/offline, expirace tokenu, A-B-A/stejnéUID-jinárole, logout během authorize/decode, backend ignorujícíAbort, nestedbarrier a starý release po přepnutí účtu.0RTDBmutací,1GET pro souběh, žádný růst prostředků, žádná tokenová data v metadatech; porovnat nezkrácená serverová pole a nevyrábět nuly.
3. **Browser desktop+mobil:** skutečný nový modul, login/profile/dashboard/výzvy/notifikace/FC a role; pomalá síť, výpadek/obnova, opakovaná navigace, data po změně účtu, full/deniedstorage bez mazání a bez nového povinného žurnálu. Odlišit záměrné globální presence zápisy od requestů10a; fixture izolovat a měřit původce, nikoli potichu zakázat funkci v produkci. Relevantní recovery/turnaje101/stream/export a všechny nové112mobilní/14.1 regrese zachovat. Samotný přesun neprohlašovat za optimalizaci.
4. **Živé Auth/Rules jen testovací infrastruktura:** repozitář nyní neobsahuje firebase.json/.firebaserc/RTDBRules snapshot ani nastavení emulátorů; současné browser mocky testují klienta, ne serverové oprávnění. Je třeba schválený testovací Firebase projekt **nebo** Auth+RTDB emulátory s věrnou autorizovanou kopií stávajících Rules, izolovaným projectID/DB/Auth URL a blokací produkčních hostů. Pravidla neměnit. Syntetické ověřené A/B, neověřený účet, system/club-admin a zrušená/expirující relace, testovací profily a dvě zařízení. Matice allow/deny se odvodí ze skutečných Rules; globální `/players` seznam nesmí dostat nově vymyšlený per-owner filtr. Ověřit i zamítnutí přímého REST s padělanou místní rolí, chyby Auth, logout/refresh a úplnou síťovou stopu bez tokenů. Testovacímu prostředí chybí projekt/Rules; bez nich se tato vrstva vykáže jako **neověřená**, ne jako mockem prokázaná. Před budoucím nasazením nutný explicitní záznam této mezery nebo doplněné ověřeníV1, nikoli tiché tvrzení o shodě oprávnění.
5. **Před PR/release:** čerstvý fetch, release gate, celá produkční Node sada, mobilní112CI a příslušné browser testy. Experimentální dvě vady a historický audit odstraněného žurnálu vykazovat zvlášť, nová selhání neignorovat. Stabilita standalone PNG a mobilníbell zůstávají mimo tento přesun. Samostatná implementační PR, žádná migrace či produkční testovací zápis.

## 7. Co tento návrh ověřil a co zůstává mimo rozsah

Provedena statická mapa výše uvedených aktuálních zdrojů a šest read-only VM reprodukcí. Audit spustit z kořene: `node docs/audits/data-layer-stage10-baseline.cjs` (JSON popisuje stávající vady, nikoli úspěšné opravy). Žádná aplikace, testovací sady, workflow, Rules ani produkční data nebyly změněny. Neprováděn nový browser smoke, zátěžový benchmark nebo živýAuth test; pro dokumentační změnu se neprezentují historické výsledky jako dnešní runtime měření. Předání112 uvádí produkci336PASS/0FAIL/3SKIP, experiment28/2/0 a mobilníChromePASS; aktuální PR CI se uvádí samostatně po pushi.

S1(serverový protokol výzev/unknownpo restartu), S2(serverová lifetimepresence), V1(živéAuth/Rules), F1(PDF), F2(archivnícache) a jednorázové blokováníreportuB zůstávají samostatné nezrealizované úkoly; neztrácejí se přepsáním pořadí10a. V této etapě nic neslučovat ani nenasazovat. K první implementaci10a je teprve určen tento návrh ke schválení.

## Dokumentační PR a CI

[DraftPR56](https://github.com/bcrybarna-oss/BC-Rybarna-Scoreboard/pull/56), dokumentační commit04eff8c. [CI42081370602](https://github.com/bcrybarna-oss/BC-Rybarna-Scoreboard/actions/runs/42081370602): Release PASS, produkce336PASS/0FAIL/3SKIP, experiment28PASS/2FAIL/0SKIP; celekFAILURE pouze kvůli nezměněným preview identity vadám (:50 pendingAuth neoddělí editovatelný zápas, :155 staleUID bezAuth). Tři skips potřebují privátní exporty; tento návrh je nově nespouštěl. Produkční kód/testové sady/CI beze změny. Žádné sloučení ani nasazení.
