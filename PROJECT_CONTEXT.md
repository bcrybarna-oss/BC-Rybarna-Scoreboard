# G1A – turnajové mutace v4.51.160 (kandidát)

PR114 doplnění Controlled UNKNOWN Resolution: modální přehled patří konkrétnímu UID/profilu a generaci; při změně identity se zavře. GET se používá pouze k porovnání, nikdy jako důkaz původního PUT. Po výslovném souhlasu a opětovném GET/oprávnění provede IDB atomický přechod přesně shodné operace UNRESOLVED→RELOAD_REQUIRED, jen jedna karta uspěje. Žádné cloudové mutace. Trvalou bariéru odstraní pouze nové cílené načtení oprávněného vlastníka po ručním uzavření; stará odpověď ani collection GET nestačí. Opožděný původní ACK nesmí bariéru smazat ani publikovat starý návrh. Uzavření neodvolává a nepotvrzuje původní PUT. Bez doložených oprávnění nad existujícím serverovým turnajem zůstává blokované, včetně chybějícího cíle po nejasném DELETE. Historický popis části1 níže zachován.

Navazující draft z PR113/93f795c (17. 12. 2026) mění pouze životnost UNKNOWN: `TournamentMutationPersistence`, oddělená IDB `bc-rybarna-tournament-mutations-v1`/operations, klíč tournamentId. Strict transakce s atomickou rezervací a nezávislým readbackem před HTTP; whitelisted metadata operationId/owner UID+profil/metoda/ETag/čas, celý přesný serverový návrh kvůli unknown polím. Žádné credentials. Neuzavřený záznam po startu znamená konzervativní UNKNOWN, i když proces skončil před odesláním; žádné GET-based potvrzení nebo replay. ACK nejdřív zaznamená úspěch a invaliduje stará čtení, pak podmíněně uzavře lokální evidenci před JSON. Selhání uzavření zachová blokaci bez popření známého ACK. B nevidí návrh A, ale stejný turnaj zůstává blokovaný; jiné turnaje nejsou tímto záznamem blokované. Nedostupná/nečitelná evidence zastaví všechny turnajové mutace, export RAM návrhu zůstává dostupný. MatchCompletion a jeho DB nejsou použity ani změněny. Starší popis RAM-only níže patří základnímu PR113.

Aplikace vlastní tournamentMutationJobs/Drafts a vstupní kopie s generační identitou; TournamentWriteRepository zůstává transport a před JSON oznamuje přímý HTTP ACK. Všechny aktivní tournament PUT/DELETE musí mít registrovanou operaci a If-Match. Kolekční a cílené read publication kontrolují write revision; samotný render neopravuje serverový model. Známý ACK neznamená neúspěšný zápis kvůli pozdějšímu JSON/cache selhání. UNKNOWN blokuje další zápis pro daný turnaj v aktuální stránce; návrhy jsou oddělené podle UID/profilu, bez replay či nového persistentního žurnálu. Návrhy lze exportovat; reload není zrušení PUT.

Staré klienty tento klientský kód nezastaví. Detail hranic, dočasných blokací a cutover: docs/tournament-mutations-g1a.md. Původní MatchCompletion, IDB v1, LS v1 a recovery zůstávají autoritativní pro dokončování zápasů. Nejde o atomickou změnu zápasu a turnaje. Optimalizace velké globální cache je samostatná etapa.

Kalendář používá úzký app-owned bridge pro čtení a vlastní registraci. Výjimka z manažerské kontroly dovoluje jen přidání právě propojeného účastníka do registrations (plus updatedAt), při shodě celého zdrojového modelu a ETag; neumožňuje jiné úpravy ani DELETE.

Výslovná rekonstrukce z archivu čte MatchesReadRepository bez repair/publication vedlejších účinků, mění pouze oddělený turnajový návrh a ukládá jej jedním G1A CAS. Automatické render/load volání reconcile nic neopravuje. Samostatný editor historicalStructure zůstává blokovaný; vytvoření může vyžadovat i zápis vazby do série.

PR112 (12.12.2026): skutečný autorizovaný GET produkčních Rules/instance potvrzuje nezměněné B; žádná herní data nečtena/nezměněna. Kompletní lock/restore a revizní manifest pouze soukromě; lock blokuje oba match granty včetně confirmations/admin. RTDB engine24 PASS/0 FAIL; aktuální Rules endpoint nemá ETag, nutný čerstvý SHA preflight + klid publisherů + úplný readback. Čtyři samostatné souhlasy a GO/STOP viz docs/completion-controlled-cutover.md. NO MERGE, bez publikace Rules/merge/deploymentu; riziko staré karty po odemčení se musí výslovně přijmout.

PR112 doplnění server gate (11.12.2026): návrhový oddělený signed write-session gate ověřen pouze v lokálním RTDB Rules enginu (13 scénářů), všechny match/confirmation granty, CAS a historie zachované. Současný klient159 zatím capability nezískává; sdílený Auth token by mohl použít i158. Bez issueru/izolace nebo přijatého provozního cutover zůstává NO MERGE. Návrh/rollback: docs/completion-server-gate-feasibility.md. Produkční kód/Rules/data nezměněny.

Doplnění PR112 (11.12.2026): skutečný souběh karet v158/v159 prokazuje nebezpečný PUT staré karty přes IDB UNKNOWN. Připraven read-only maintenance vstup assets/completion-maintenance.html: LS1+IDB1, plný raw export, žádná Firebase/Auth komunikace, replay ani release. Provozní cutover/maintenance vyžaduje ukončení všech starých karet včetně uspaných/PWA a evidované potvrzení vlastníků zařízení; technický gate není implementován. Runbook a fyzický iPhone checklist: docs/completion-release-rollback.md. NO MERGE do potvrzení provozních podmínek; Safari stále neověřen.

# Durabilní completion — kandidát v4.51.159

CompletionPersistenceRepository je app-owned IndexedDB transport jen pro plné v1 completion receipts (raw JSON + attemptId/matchId, unique matchId index). Staré LS receipts se čtou bez migrace, explicitní povolené odstranění zachovává readback. IDB strict transaction complete a nová readonly transakce musí prokázat snapshot i UNKNOWN/sending stav před PUT; MatchCompletion/writer proto čekají na async bariéry. HTTP200 ihned zaznamená COMMITTED a invaliduje staré collection čtení před čekáním na lokální persist, JSON či navazující doménové kroky nemění primární ACK důkaz. Žádný automatický replay/fallback do LS po neprůkazném IDB inventáři.

Mirror pro sync find/list se hydratuje před operací a invaliduje po změně; jeden BroadcastChannel posílá pouze signál changed, žádná data/identity. Pagehide zavírá DB/channel, pageshow hydratuje; generační kontrola před/po awaits. Nový transport nepřesouvá ani nemaže aktivní pointer/map/recovery. Diagnostika jen whitelist backend/phase/name/chars, skutečný export na explicitní kliknutí i mimo inert editor, bez tvrzení úspěchu při chybě. LocalPersistenceRepository API a serverové schéma/Rules beze změny.

Přechod/rollback je blokující provozní rozhodnutí:158 nevidí IDB receipts. Nutný reload starých karet stejného profilu a kompatibilní rollback zachovávající nový čtecí adaptér/export/UNKNOWN guard. Fyzický Safari/iPhone a eviction neověřeny; neprůkazný inventář/strict blokují dokončení. Viz docs/completion-durable-storage.md. Žádný merge/deployment ani další modularizace.

# Matches download — kandidát v4.51.158

MatchesReadRepository může od MatchesLoadController dostat cacheScope tvořený celou secureSeriesIdentity a write revision. V RAM vlastní nejvýše jeden úplný immutable UTF-8 snapshot původních syrových JSON dat a ETag. Nesdílí mutable publikované modely. Single-flight celé operace, normalizace/repair/confirmation/cache/UI a guardy zůstávají controlleru/aplikaci. Každý opakovaný read autorizuje a ověří aktuální ETag přes GET print=silent s X-Firebase-ETag:true (204, prázdné tělo). Shodný ETag dovolí čerstvé dekódování úplných dat, odlišný/missing ETag vede k plnému GET; HTTP/Auth/JSON chyby se neskrývají starými daty. Chybějící ETag nebo selhání alokace nedovolí použití cache. Žádná perzistence, TTL či nový timer/listener.

Scope zahrnuje relaci i revizi: confirmed match write/delete/confirmation nadále invalidují loader, další read proto načte celý archiv; remote změna se projeví přes ETag každého obnovovacího readu. By-id transport se nemění. První read/reload/změna účtu plný GET; neukládá se credential do scope/diagnostiky. Cache stojí velikost celého JSON v bajtech, nikoli přidané kopie UNDO modelů. Viz docs/matches-download-optimization.md pro měření a omezení. Návrat revertem kódu v novém vydání, bez zásahu do dat. PR109/93 a11c2/12 mimo rozsah.

# Completion/recovery incident — kandidát v4.51.157

Lokální ukazatel/mapa slouží resumable hře, finální plný model vlastní MatchCompletion. saveDeviceActiveMatch neukládá endedAt kandidáta; poslední bezpečná aktivní kopie proto nezmizí při autosave/logout/cloud refresh před ověřením completion kopie. Nejde o označení serverového úspěchu ani automatické playing obnovení. renderMatch po synchronizaci completion UI skončí u zablokovaného ID, aniž edit lock zamění za foreign owner. discardForeignLocalActiveMatch u pending/inventory error pouze odpojí runtime a zachová disk; běžná Auth/ownership větev je původní.

UNKNOWN/COMMITTED se neodemykají, žádné opakování PUT; při quota/denied/readback zůstává dokončení blokované. Nejnovější stav bez úspěšné lokální persistence může být pouze v RAM/exportu, reload zachovává jen poslední bezpečnou kopii/journal. Staré ended lokální záznamy se nemigrují, nemění ani automaticky nezviditelňují. Kapacita recovery12×full+UNDO a oddělené stale zdroje zůstávají zdokumentovaným starším problémem, žádná automatická redukce/mazání. Viz docs/match-completion-storage-incident.md. PR109 ani11c2/12 se nemění.

# Results/player histories — kandidát v4.51.156 /11b3

ResultsHistoryRenderer je jediná app-owned instance. Nové tournamentResultCardHtml/seriesResultCardHtml dostávají původní předpočítané lokální hodnoty; playerHistoryFilterHtml/playerHistoryCardHtml/myStatsFactLineHtml dostávají existující filter/facts a již vybrané identity/formátované hodnoty. seriesStandingsHtml dostává vypočtené standings, původní default výpočet v adaptéru zachován. historicalSeriesResultHtml má explicitní lazy placementsText callback: původní sort a výběr výsledků zůstávají aplikaci ve stejném pořadí vyhodnocení. Pět explicitních helperů propojuje původní formátování, history notice, evidence badge a živou permission podmínku (canManageSeries). Žádný nový výpočet ani přístup ke globálním datům či prostředkům.

Konzumenti: renderResultsTournaments/renderResultsSeries, renderPlayerMatchHistory, myStatsFactLine→renderMyStats, renderSeriesModal a existující refresh série/history notice. Doménové výpočty, sort, sezóny/filtry, player selection, summary/title textContent, cloud readiness, DOM/event/lifecycle zůstávají v index.html.11b je dokončena v přijatém rozsahu; komplexní turnajové/history editory patří doménové orchestraci12, statistické obrazovky a jejich kombinované tabulky11c nebyly přesunuty. Návrat revertem celého PR v dalším vydání bez datové migrace.

# Match detail presentation — kandidát v4.51.155 /11b2

ResultsHistoryRenderer nadále jediná app-owned instance. Nové matchDetailHtml(m) vrací {title,result,body}; statBox, winnerTableStatsCard, ghostRackTimelineHtml a ghostFullEventLogHtml mají jediná produkční těla v modulu. Původní veřejné helpery jsou tenké adaptéry, takže ostatní konzumenti včetně exportů zachovávají tentýž výstup. Jedenáct výslovných callbacků propojuje původní doménové karty/row helpery/evidence; interní volání mezi přesunutými šablonami jsou přímá. Žádný nový prostředek, listener, data cache či přepočet.

openMatchStatsCard ponechává statsCardMatch/isCurrent, Team rack modely a jejich doménové karty, DOM publikaci, tlačítka, tournamentWouldFinishWithMatch a modal lifecycle. Výpočetní funkce (normal/14.1/Ghost/WT statistiky, historické průměry, momentum a partial/unknown interpretace) zůstávají beze změny aplikaci/ResultsSelectors/FederalStatistics. Nejde o nový statistický model ani optimalizaci. Zbývající výsledkové/player-history šablony patří11b3;11c nezahájena. Návrat revertem celého PR v dalším vydání bez migrace.

# Results/history rendering — kandidát v4.51.154 /11b1

Jedna app-owned ResultsHistoryRenderer instance vzniká před loadData, závislosti výslovně předané: původní formátovací/domain helpery a živé permission callbacks. historyListHtml dostává již vybraný/řazený seznam; vrací původní HTML bez DOM/data/Firebase/časovačů/listenerů/cache. Tři sdílené HTML helpery (matchFormatBadgesHtml, winnerTableHistoryHtml, winnerTableProgressHtml) mají jediná těla v modulu a původní aplikační adaptéry, takže je stejně používají historie, detail i další stávající konzumenti. Winner-table rows a statistické definice se nepřesouvají ani nekopírují.

Aplikaci zůstávají raw archive filter a sort (historie oprávněně obsahuje i jiné stavy než completedRealMatchFacts), ResultsSelectors výpočty, DOM assignment, aktuální práva, navigace a všechny veřejné inline action handlery. Nový renderer nerozhoduje o serverových oprávněních. canAdminConfirm/canCorrectMatch jsou přesné původní podmínky v aplikaci; isAdmin/canResume i jejich volací pořadí zachovány. Žádný nový přepočet či prostředek.

11b1 je samostatně použitelná. Zbývající11b2 detailové šablony a11b3 další výsledkové/player-history části se zatím neimplementují; controller/zápisy/exporty zůstávají původní.11c nezačata. Návrat revertem bez migrace.

# Results selectors — kandidát v4.51.153 /11a

Jediná app-owned ResultsSelectors instance vzniká před loadData. Metody completedRealMatchFacts(data,forElo), playerMatchHistoryFacts(data,pid), playerAggregate(data,pid), playerAggregateByDiscipline(data,pid,discipline), matchEvidenceMode a aggregateDetailedTags nemají vlastní data/cache/DOM/cloud ani prostředky.13 explicitních závislostí zachovává původní tournament/ELO/handicap/name pravidla; uid zůstává externí legacy fallback pro záznam bez ID. Aplikace dál vlastní modely, filtry/sezóny, UI, render a orchestraci, FederalStatistics zůstává samostatná autorita.

Konzumenti: globalEloGames→calculateEloRatings/playerEloTimeline; buildTournamentStats; playerDevelopmentEligibility/playerRollingDevelopment/renderPlayerDevelopment; renderPlayers/renderPlayerMatchHistory; renderMyStats/myStatsForm/myStatsRecentMatches; renderH2H; evidence badge/karty. Původní veřejné funkce delegují se stejnými podpisy. Interní volání mezi přesunutými funkcemi probíhají přímo v modulu, bez druhé implementace či dalších průchodů. Žádné sloučení obecných definic s FC a žádná oprava stávajících sportovních rozdílů.

Etapa10 je po main PR104 dokončena v přijatém rozsahu, nikoli nový serverový protokol/archivní cache/Auth provider či řešení všech dříve evidovaných omezení. Návrat revertem11a bez datové migrace;11b/11c nezačaty.

# User mapping HTTP transport — kandidát v4.51.152 /10g5

Jedna app-owned secureUserMapping instance má explicitní url/databaseUrl/now/fetch. claim/user vrací původní raw Response/Promise s původními method/Content-Type/JSON/no-store; readClaims/readUsers zachovávají collection GET včetně timestampu jen u users; removePlayerLink explicitně zachová odlišnou encoded UID/token URL a DELETE bez přidaných headers/cache/body. prepareUser zachytí původní URL/credential pro GET a navazující PUT s odlišnými headers bez cache. Žádná interní Auth, decode, HTTP interpretace, DOM, cache, časovače, retry nebo obecné veřejné REST API.

V aplikaci zůstává autorizace a operation.check před/po HTTP/JSON, všechny chybové kontrakty, admin401/403 fallback/cache/finalizer, role, přiřazování a žádosti. Schválení stále provede původní player write→user GET→doménový merge→user PUT→claim PUT; unknown user/claim pole i částečné úspěchy zachovány. Registrace/login/logout/provider a ostatní repository moduly se nemění. Žádná nová atomická/transakční nebo generační politika. Návrat revertem bez migrace; etapa11 nezahájena.

# Presence HTTP transport — kandidát v4.51.151 /10g4

Jedna app-owned PresenceRepository má pouze explicitní fetch závislost. write(ctx,path,method,body) zachovává původní ctx.db/token URL, Content-Type a JSON body včetně DELETE; read(ctx,signal) původní no-store GET se signálem. Vrací původní Promise/Response a propaguje původní synchronní/network chyby, bez dekódování JSON, interpretace HTTP či nové validace. Token se neukládá ani neloguje. Pouze dva původní fetch adaptéry v presence bootstrapu delegují.

OnlinePresence a poolPresenceContext stále vlastní Auth, kontext/epoch, UID/profil/role, payloady, visible/admin/inactivity pravidla, UI/pozvánky, storage a všechny listenery/intervaly/timeouty. Žádné runtime změny této implementace. User mapping zahrnuje clearUserPlayerLink, profileClaims, účtovou administraci a userRecordRequest s odlišnými Auth kontrakty; přesun ponechán na samostatnou10g5, zatím nezahájena. Návrat revertem bez migrace.

# Stream/Livescore HTTP transport — kandidát v4.51.150 /10g3

StreamLivescoreRepository je jediný transport pro stream/liveMatches a stream/users. Hlavní aplikace vlastní jednu instanci s explicitními authorize/url/publicDatabaseUrl/fetch; overlay má samostatnou veřejnou instanci bez Auth, používá pouze readPublic. liveRequest zachovává původní Auth/JSON→null, readLive/readCleanup původní chyby a raw JSON. deleteLiveRecord je transport za existujícími Auth/current/permission kontrolami aplikace. writeState/readPublic vracejí Response a nemění app-owned HTTP/JSON/UI rozhodování. clearTarget zachytí jednu původní credential URL a nabízí původní ETag GET a If-Match PUT; kontrola matchId/vlastníka/ETag/payloadu zůstává clearStreamState.

Žádné vlastní prostředky, životnost, cache, polling nebo retry. LivescoreReader, renderer, OBS/controller, heartbeat, timeouty, legacy binding a cleanup vlastníci zůstávají beze změny. Dosavadní generační/no-context/UID-only limity nejsou opravou transportu vyřešeny. Overlay nyní načítá stejný modul před svým inline bootstrapem, bez paralelního fetch fallbacku. Návrat revertem celého PR v dalším vydání bez migrace;10g4 nezačata.

# Reports mutation transport — kandidát v4.51.149 /10g2

Jedna app-owned secureReportsWriter instance má explicitní authorize/url/fetch/currentToken/token/databaseUrl. ReportsWriteRepository vlastní pouze mutační transport /reports/{id}, PUT a DELETE mirroru /reportIndexByUser/{uid}/{id}. reportRequest pro ne-GET deleguje, GET zůstává původní. writeReportUserMirror zachovává validaci vstupu a whitelist v aplikaci; synchronní buildMirror callback běží až po původní autorizaci a výběru tokenu, zachovává tedy původní časování hodnot i datumových defaultů. deleteProblemReportAction nadále řídí GET→primary DELETE→volitelný mirror DELETE→UI.

Repository nevlastní formuláře, oprávnění, mirror politiku, cache, DOM, listenery ani polling. Zachovává volitelný context a signal bez přidávání kontrol po ACK; no-context workflow nemá novou generační záruku. Mutace vrací dosavadní JSON/null, mirror PUT true a mirror DELETE undefined včetně404; žádné nové retry/rollback ani atomické multi-path sliby. Chyba mirroru po úspěšném primary má původní chování. Návrat revertem bez migrace;10g3 nezačata.

# League mutation transport — kandidát v4.51.148 /10g1

Jedna app-owned secureLeagueWriter instance má explicitní root LEAGUE_CLOUD_ROOT, authorize, url a fetch. write zachovává původní authorize→headers/serializace→suffix/credential URL→fetch→HTTP error→JSON posloupnost pro mutace. leagueCloudRequest pro ne-GET pouze deleguje, zatímco původní GET a jeho timestamp/no-store zůstávají v aplikaci. Liga má vlastní /leagueSever2026, nikoli sdílený series write transport.

Repository nemá data, oprávnění/role, doménové rozhodování, cache/UI, polling/listenery ani lifecycle. Bootstrap GET→admin rozhodnutí→PUT, fixture/confirmation/config payloady a MatchCompletion zůstávají původní. Bez nového generačního contextu či CAS: existující ligové identity/optimistické workflow limity jsou samostatná věc. Návrat revertem bez migrace;10g2 nezačata.

# Tournament write transport — kandidát v4.51.147 /10f3

Jedna app-owned secureTournamentWriter instance s explicitním authorize/url/fetch. write vlastní původní Auth→context check→headers/serializace→fetch→HTTP/text error→JSON→context check posloupnost a návrat {value,etag} pouze při withEtag. GET adaptéru zůstává TournamentReadRepository.

readHistoricalForWrite je specifický původní CAS transport, nikoli náhradní obecný reader: aplikace už autorizovala, GET má původní hlavičky, výsledek vrací value a write callback se stejnou privátně zachycenou URL/ETag. Aplikace mezitím provede původní fingerprint/creationKey/permission kontroly a revizi; následný readback a remember zůstávají v historicalPersist. Žádné extra Auth, tokenové metadata v modelu, lokální cache, DOM, vlastní časovače nebo retry v repository. Legacy generační limity se nezesilují ani neskrývají, produkční authority blokace zůstává. Návrat revertem bez migrace;10g nezačata.

# Match write transport — kandidát v4.51.146 / 10f2b

Jedna app-owned secureMatchesWriter instance za MatchesReadRepository před bootstrapem. MatchesWriteRepository.write vlastní původní operation→Auth→kontrolu→serializaci/If-Match→sending→fetch→ACK→HTTP check→generation→invalidaci→JSON→generation posloupnost. confirm vlastní původní refresh tokenu, skutečný lookup UID a cílený confirmations PUT. Explicitní callbacks předávají současný credential až v původním okamžiku; modul ho neukládá ani neloguje. Žádný vlastní polling, cache, DOM, recovery nebo lifecycle prostředek.

secureMatchRequest a secureMatchConfirmationRequest jsou tenké adaptéry bez fallbacku; GET nadále reader. MatchCompletion, bariéry, UI a doménová orchestrace se nepřesouvají. M1–M16 ochrany a dosavadní limity odeslaných/nejistých zápisů zachovány, žádné nové serverové záruky. Návrat revertem bez migrace;10f3 nezačata.

# Active-backup CAS — kandidát v4.51.145 / 10f2a-4

Jen saveActiveMatchCloudBackupNow a removeActiveMatchCloudBackup vytvářejí generační context withEtag. By-id reader vyžádá X-Firebase-ETag a vrátí {value,etag}; po JSON prověří context. Mutace s tímto příznakem vyžaduje neprázdný expectedEtag a předá jej beze změny v If-Match. Ostatní GET vracejí původní raw JSON, ostatní mutace zůstávají nepodmíněné. Metadata ETag se neukládají do zápasu. Chyba/412 nemá retry/rollback/fallback. Preflight navíc odmítá již dokončené/čekající/opravované výsledky. M15 fail-closed, M8/M9 a generační kontroly zachovány; CAS neřeší nejasný ACK ani ostatní writery. 10f2b nezačata.

# M15 — kandidát v4.51.144 / 10f2a-3

Aktivní cloudová záloha považuje za chybějící záznam pouze úspěšně dekódovaný null z existujícího by-id GET kontraktu. Chyby GET/Auth/decode se již netlumí na null; původní vnější catch vrací false bez PUT a bez lokální publikace. MatchWriteOperation, MatchCompletion a repository rozhraní nezměněny. M7/M16 a budoucí podmíněné zápisy jsou samostatné rozhodnutí; žádné automatické retry/rollback ani změna Rules. 10f2b nezahájena.

# Dokončení zápasu — kandidát v4.51.143 / 10f2a-2

MatchCompletion je jediná app-owned lokální evidence a in-process single-flight dokončení. Čtyři nové raw metody LocalPersistenceRepository obsluhují samostatný prefix/UUID pokusu, bez přepisovaného společného indexu. Metadata owner/primary/stages jsou oddělená od úplného snapshotu; do Firebase se neposílají. Před fetch se ověří kopie a uloží konzervativní UNKNOWN, skutečný HTTP2xx určí COMMITTED před decode. Finishing konzumenti používají explicitní done, nikoli starý boolean; úspěšný primární zápis nepřeklasifikují kvůli soutěži nebo cleanupu. Žádný nový match write transport.

[Kontrakt, per-account/reload ochrany, testy a omezení](docs/match-completion-10f2a-2.md). Plné storage před PUT znamená0 match požadavků a možnost exportu; ACK při pozdější chybě storage není odvolán. UNKNOWN nemá retry/GET-based verified/automatické odemčení. Nevyřešené kopie se nemažou automaticky; zdravé pokusy uvolňují disk i runtime. M7/M15/M16 a jiné doménové transporty nejsou tímto vyřešené. Návrat revertem v novém vydání, exportovat nevyřešené kopie před použitím starého klienta; bez migrace či vracení dat. Nenasazeno,10f2b/10f3 nezačaty.

# Match write context — kandidát v4.51.142 / 10f2a-1

Jediný lokální matchWriteOperation zachycuje secureSeriesIdentity včetně generace a oprávnění; není to nový Auth framework ani zápisový protokol. Předává se přes Auth, match transport, potvrzení a přímé navazující workflow. Úspěšné ACK ve stále platné relaci zneplatní staré collection čtení přes revizi MatchesLoadController; historický repair se sám nezneplatňuje. Owner busy/dialog/finally chrání nový účet před starým dokončením. Ostatní identity/auth volání mají původní kontrakt.

[Úplný rozsah, otevřené nálezy a testy](docs/match-write-state-10f2a-1.md). Pět protokolových/completion skupin zůstává otevřeno; žádná záruka odvolání odeslaných zápisů, atomické multi-domain operace ani ochrany mezi zařízeními. Stejno-relační persistFinishedMatch false a autoFinalize odemčení jsou zachovány a výslovně charakterizovány testem. Žádné MatchesWriteRepository/10f2a-2/10f2b, Rules, schema či sportovní změny. Bez merge/deploymentu/produkce; návrat revertem bez migrace. Dřívější záznamy níže jsou historie.

# PlayersWriteRepository — kandidát v4.51.141 / 10f1

Jedna app-owned stateless instance securePlayersWriter za securePlayersReader, oba před bootstrapem. Explicitní authorize/url/fetch/beginWrite; modul nemá vlastní identity stav, data.players, DOM ani storage. securePlayerRequest u mutací deleguje write: původní serializace před Auth, generační check před credential URL a po ACK/JSON, původní chyby a finally/release. Pouze by-id GET zůstává v index.html. save/delete, playerOperationContext, placeholder/migrace/admin/onboarding a D1/D2 pokračování jsou zdrojově beze změny.

Druhá existující cesta je PUT profilu z výzev. Jeho doménový controller stále autorizuje a vlastní bariéru, serializaci i ACK/unknown; aplikační adaptér provede původní current check a serializaci z dat, writePrepared přesune pouze markSent a raw fetch. Neprovádí nové await/Auth/decode/bariéru ani zpětné odvozování výsledku. Jediný HTTP sender sdílený dvěma přesně odlišenými kontrakty. /users, /profileClaims a další datové domény nepřesunuty. [Inventář a důkazy](docs/players-write-repository-stage-10f1.md). Dřívější bezpečnostní omezení140 nadále platí; nejde o další bezpečnostní opravu nebo 10f2.

# Profilové operace D1/D2 — kandidát v4.51.140

Nejde o přesun writerů do 10f. V index.html je jeden explicitně předávaný playerOperationContext: úplná secureSeriesIdentity včetně cloudSessionGeneration, sticky current/check. securePlayerRequest zachytí JSON před autorizací, předá context ensureCloudToken, sestaví credential URL až po kontrole, znovu ověří ACK/JSON a u mutací vlastní existující PlayersReadRepository.beginWrite/release. Chybový kód nové zneplatněné operace PLAYER_SESSION_CHANGED; serverWriteConfirmed=true označuje přímo přijatý úspěšný write response, nikoli rollback. NO_AUTH, PLAYER_SECURE_status a decode/network chyby platné relace zachovány.

save/delete a bezprostřední profilová UI mají kontrolu ve vlastním pokračování po await, nikoli v dalším asynchronním callbacku. Placeholder catch maže pouze vlastní objekt. Migrační fronta, legacy promotion a jejich stale catch/finally nevykonají další profilový krok. Busy owner promotion/registrovaných účtů nepřepíše nového vlastníka. Registr uživatelů odděluje cache podle stejné identity. Navazující /users a /profileClaims requesty přijímají volitelný context; bez něj se obecný Auth kontrakt nemění. Adopt vlastní identity se používá pouze při synchronním přijetí serverově ověřené vazby nebo vlastní profilové volbě po kontrole původní relace, ne po neověřeném čekání.

Nejde o idempotentní či transakční protokol. Odeslaný požadavek může dokončit pod původní identitou; přepnutí účtu jej nevrací. Ztracený ACK se automaticky neopakuje ani neověřuje shodou GET. Stávající optimistické změny a původní error flow platné relace zachovány. Match/tournament/league writery beze změny: jejich vlastní await-auth/ACK/publication závody zůstávají oddělené riziko i při volání z profilového merge/promotion. Oprava zastaví jejich následné profilové kroky, neslibuje bezpečnost uvnitř těchto jiných writerů. 10f1/10f2/10f3 až na samostatné zadání.

# Active Match Persistence — kandidát v4.51.139 / 10e2

LocalPersistenceRepository nadále má jedinou app-owned instanci. Konfigurace keys rozšířena o activePointer/activeMatches/activeRecovery; tři konstanty přesunuty před instanci, která zůstává před loadData bootstrapem. Nové synchronní metody readActivePointerRaw/writeActivePointerRaw/removeActivePointer/readActiveMatchesRaw/writeActiveMatchesRaw/readActiveRecoveryRaw/writeActiveRecoveryRaw pouze delegují na lazy storage get/set/remove. Úspěch true až po dokončení set/remove, původní výjimky propagují; šest původních 10e1 metod nezměněno. Žádný nový storage transport či serializace.

Aplikaci zůstávají JSON, D5 oddělené catch hranice, read-time set i bez migrace, legacy id/!endedAt/v2 přednost, save m.localUpdatedAt mutace a recovery→pointer→v2 pořadí. Recovery dedupe z scores/events.length/rackNumber/turn, posledních12, filtrování ID/deep copies a zachování ostatních zápasů beze změny. Dvě další odpojení pointeru v persistFinishedMatch a mazání zápasu používají tutéž metodu. Partial write je nadále neatomický, bez retry/rollback; lokální odstranění neznamená smazání samostatného archivního záznamu. Metrics/betterResumable/ownership/cloud backup420/UNDO/herní pravidla mimo přesun. Historické baseline/hash podklady neměněny; guardy dovolí jen přesnou raw substituci. Návrat revertem v novém vydání bez migrace; 10f nezahájena.

# LocalPersistenceRepository — kandidát v4.51.138 / 10e1

assets/js/local-persistence-repository.js se načítá před jedinou localPersistence instancí, vytvořenou po třech konstantách klíčů a před loadData bootstrapem. create({storage:()=>localStorage,keys:{data:DB_KEY,revision:CLOUD_LOCAL_TS_KEY,backup:CLOUD_BACKUP_KEY}}) poskytuje readDataRaw/writeDataRaw, readRevisionRaw/writeRevisionRaw a readBackupRaw/writeBackupRaw. Lazy storage lookup až při operaci; raw getItem výsledek beze změny, setItem úspěch true pouze po dokončení. Výjimky propaguje synchronně; žádný JSON, data copy, cleanup, síť, timer nebo fallback uvnitř modulu.

Všech 44 přímých operací tří klíčů v index.html nyní deleguje, včetně controller cache callbacků a doménových zápisů. Původní guards window.localStorage, serializace, try/catch, warning/toast a retry zůstávají ve stejných aplikačních funkcích. writeLocalWithoutCloudSync dál zachovává aktivní zápas, normalizuje model, posune RAM a až po úspěšném DB zápisu zkusí diskovou revizi s původním cloudTs||Date.now(); saveData naopak markuje lokální změnu i při neúspěšném DB zápisu. cloneForBackup/restore a fotografie pouze v backup payloadu zůstávají aplikaci. Oprava D5, aktivní match/recovery klíče, jejich 12 kopií a odvozený historický draft nejsou přesunuty ani upraveny. Žádná nová persistence garance při plném storage ani atomický multi-key zápis. Návrat revertem 10e1 v novém vydání bez datové migrace; 10e2/10f nezahájeny.

# D5 — kandidát v4.51.137, samostatná oprava před 10e

loadDeviceActiveMatches zachovává původní hlavní read/parse fallback. Uvnitř úspěšné větve zachytí samostatně volitelný legacy get/parse a samostatně read-time setItem; selhání těchto kroků nemůže zahodit už načtenou v2 mapu. Původní pokus o persistenci se provede i pro nezměněnou mapu. Legacy id/!endedAt a v2 přednost shodného ID, struktura mapy a všechny klíče se nemění. Žádné mazání, normalizace, cloudový fallback ani nový engine; get/save/remove/recovery a ochrany vlastníka zůstávají původní. Úspěšný návrat mapy neznamená úspěch její persistence a D5 není opravou nedostatku kapacity. Historická baseline funkce/hash zůstává samostatnou fixture, kandidátní hash je výslovně schválenou výjimkou v existujícím 10a guardu. 10e se tímto nezahajuje. Návrat revertem v novém vydání bez změny dat.

# AppDataSyncController — kandidát v4.51.136 / 10d2

assets/js/app-data-sync-controller.js se načítá před jedinou appDataSync instancí. create(explicitní adaptéry) → upload(), initialMerge(), synchronní applyPoll(cloud,cloudTs). Controller vlastní rozhodování, původní clone/projekce, pořadí GET/ETag→FC adopt→backup→merge/cache→conditional write→timestamp/status a catch/finally. Aplikace vlastní model/publish, FC normalizaci, mergeDataObjects, local persistence/runtimeRev, permissions/Auth, status/render a write(payload,etag) s původním fetch PUT a chybou CLOUD_WRITE_status. syncBusy/setSyncBusy a setApplying odkazují na jediné původní cloudSyncInProgress/cloudApplyingRemote, žádné kopie v controlleru.

Poll apply zachovává backup před applying=true a synchronní chyby s finally resetem. Initial merge zachovává aktivní secure series/FC cestu bez GET /appData, legacy +1500 hranici a empty-cloud true návrat bez závěrečného start. Upload/poll projekce odstraňuje leagues, initial ji neodstraňuje. Původní upload payload zachovává remote FC/default, updatedAt max(now,remoteTs+1), vypouští pět legacy polí a nastavuje currentMatch=null. Nejde o nové zachování unknown root polí. CloudRefresh nadále vlastní jediné 30s/700ms obnovy, single-flight, signal a generační ticket, +500 revizi a UI callbacky; read repository a ostatní domény beze změny. Legacy upload nemá tento ticket: baseline/candidate mock ukazuje pokračování po zpožděné autorizaci při změně účtu. Tato historická hranice není opravena ani zesílena, vyžaduje samostatné rozhodnutí. Návrat revertem 10d2 v novém vydání bez migrace; 10e/10f nezahájeny.

# AppDataReadRepository — kandidát v4.51.135 / 10d1

assets/js/app-data-read-repository.js se načítá před jedinou secureAppDataReader instancí. create({url,now,fetch}) vrací read({timestamp,withEtag,signal,url,httpError,current,beforeFetch}) → {value,etag}. Výchozí URL je cloudUrl('appData') z aktuálních credentials, timestamp je volitelný, cache no-store; read zachovává syrové JSON včetně null/empty/primitiv a neznámých polí. ETag je beze změny nebo null, není-li v odpovědi; bez požadavku na ETag je undefined. HTTP chyba standardně CLOUD_READ_status, legacy FC dodává původní zprávy. Síťová/JSON chyba zůstává původní objekt. Žádné tokeny v diagnostice/perzistenci repository.

CloudRefresh má místo fetch/url jediný read callback. Po vlastní autorizaci sestaví repository URL/options, zavolá beforeFetch (původní FC/series side refresh) a odešle GET. Optional current zachovává původní kontrolu mezi fetch a HTTP/JSON; lifecycle controller znovu kontroluje platnost po decode před apply/success. Start/stop/refresh/dispose, single-flight, AbortSignal, 30s/700ms, +500 revize a UI callbacky beze změny. Legacy saveFederalConfig předává již zachycené URL, aby conditional PUT použil přesně tutéž adresu. Ostatní autorizační/merge/projekční/write hranice zůstávají v index.html. Všech pět aplikačních raw GET cest přepojeno bez fallbacku; explicitní PUT se nepřesouvá. Návrat revertem 10d1 v novém vydání bez změny dat. 10d2/10e nezahájeny.

# TournamentLoadController — kandidát v4.51.134 / 10c2

assets/js/tournament-load-controller.js se načítá před jednou app-owned secureTournamentLoader instancí. Explicitní identity/authorityEnabled/coverage/readCollection/publish/tournaments/normalize/repair/canRepair/repairWrite/repairError/cache/render/notices/renderHistory adaptéry; žádný přímý DOM/storage/credentials/datový globál v controlleru. loadSecureTournaments pouze deleguje. Coverage objekt a jeho identitní reset zůstávají kvůli ostatním konzumentům v aplikaci; controller vlastní latest/pending/completed/failed/ids životní cyklus celé operace, ne další paralelní stav.

Přesná posloupnost raw → current → publish → app normalizace/repair → cache → sekvenční await repair PUT s contextem → current/render → úspěšná evidence → catch/finally je zachována. Normalizace zůstává v původním aplikačním prostředí i kvůli shodnému chování primitivních/neobvyklých JSON hodnot; chyby repair/cache/render jsou potlačeny ve stejných hranicích. D3 ticket platí v obou režimech; aktivní latest guard a identity-only UI finally umožňují staršímu stejnorelacovému požadavku uvolnit pending. Žádné nové časovače, listenery, retry nebo single-flight; právě odeslaný PUT není odvolatelný. Původní loader není fallback, pouze nezávislá hashovaná testovací baseline. Návrat revertem 10c2 v novém vydání bez migrace; 10d nezahájena.

# Oprava D3 — kandidát v4.51.133

loadSecureTournaments pořídí vždy JSON snapshot secureSeriesIdentity (UID, authenticated, email verification, role, profile, generation). identityCurrent kontroluje jeho shodu bez závislosti na SERIES_AUTHORITY_ENABLED; current navíc v aktivním režimu zachovává původní coverage identity/latest sequence. ReadCollection a každý repair PUT dostávají tentýž current context. Neplatný ticket se z kolekční orchestrace vrací jako TOURNAMENTS_SESSION_CHANGED; platné NO_AUTH/HTTP chyby zůstávají původní.

finally vždy uvolní pending svého starého evidence objektu, ale UI obslouží jen ve stejné identitě. Nepoužívá k tomu samotný latest guard, protože starší požadavek stejné relace musí po dokončení uvolnit pending a umožnit zobrazení již potvrzené nejnovější historie. Neaktualizuje ids/failed ani UI nové relace. Platné čtení zachovává payloady, normalizaci, repair/cache/render; repository i cílená Map/WeakSet/ETag cesta jsou beze změny. D3 odstraněna v obou klientských režimech podle cílených mock testů, bez nového protokolu či další modularizace. Návrat revertem opravy v novém vydání bez vracení dat; 10c2 nyní nezačíná.

# TournamentReadRepository — kandidát v4.51.132 / 10c1

Jedna app-owned secureTournamentReader se načítá produkčním script tagem, bez fallbacku. Explicitní authorize/url/now/fetch; readCollection zachovává no-store a &t=timestamp, syrový JSON a optional context. readById zachovává GET headers včetně volitelného X-Firebase-ETag/if-match, návrat value nebo {value,etag}, HTTP text do 160 znaků a původní NO_AUTH/session chyby. Credential URL vzniká až po autorizaci. Repository nemá DOM/storage/timery/polling/retry ani mutace.

secureTournamentRequest má pouze GET delegaci; všechny jeho ostatní řádky zůstávají stejné. readSecureTournament, loadSecureTournament, tournamentReads/WeakSet, secureSeriesIdentity, managerUids, save/delete a historie/coverage nezměněny. Kolekční loader pouze nahradil inline GET jedinou delegací; původní orchestrace je nezávisle hashově porovnána s baseline. D3 zůstává explicitní v kompatibilním režimu vypnuté autority: bez contextu není stale kolekční odpověď blokována. Zapnutý režim zachovává evidence/latest guard, cílené čtení scope/generaci a superseded kontrolu. Nová repository tuto starou vadu neopravuje; samostatně rozhodnout/opravit před 10c2. Návrat revertem celého 10c1 v dalším vydání bez datové migrace.

# MatchesLoadController — kandidát v4.51.131 / 10b2

Nový assets/js/matches-load-controller.js vlastní pending job a single-flight celé kolekční operace; rezervuje Promise před read/authorize a ruší pouze svůj finalizer. Identity UID/generation a authenticated jsou explicitní gettery, readCollection deleguje stávající repository. Controller řídí přesnou posloupnost raw → publikace → historický repair → normalizace → případný oprávněný repair PUT → cache → timer 80 ms → render → návrat aktuální kolekce. Timer stále kontroluje původní ticket a autentizaci. Nemá přímý přístup k DOM, storage, credentials ani datovým globálům.

Aplikaci zůstávají úzké adaptéry publish/matches, repair/normalize, admin/filter/write/error, cache/schedule/confirm/render. Default status i efektivní confirmation jsou v normalizačním adaptéru, aby se nezměnila ani dosavadní práce s neobvyklým JSON při odlišné strict-mode sémantice modulu. Repository a všechny by-id/save/delete/confirmation funkce jsou stejné jako main. readSecureMatches a stará proměnná single-flight nejsou paralelně ponechány. Načítá se jediná instance bez fallbacku; chybějící modul zastaví bootstrap s explicitní chybou. Návrat revertem celého 10b2 v novém vydání bez datové migrace; 10c se nezahajuje.

# MatchesReadRepository — kandidát v4.51.130 / 10b1

assets/js/matches-read-repository.js se načítá před hlavním skriptem, bez fallbacku; chybějící modul zastaví bootstrap s explicitní chybou. Jedna app-owned secureMatchesReader dostává authorize/authenticated/url/now/fetch. readCollection vrací syrový JSON po původní D4 kontrole ticketu před GET a po JSON; readById zachovává stávající optional readContext, headers, cache a chyby MATCH_SECURE. Credential URL se sestaví až po autorizaci těsně před GET. Modul nevlastní DOM, storage, timer ani listener, nedělá normalizaci nebo RTDB mutace a nevytváří druhý generační mechanismus.

loadSecureMatches má nadále původní jediný single-flight celé aplikační operace včetně normalizace a publikace; identitu vlastní cloudSessionGeneration/UID. readSecureMatches deleguje pouze transport a ponechává kontrolu před publikací, metadata repair a oprávněný PUT, confirmation, cache a render. secureMatchRequest deleguje GET; všechny mutační větve jsou původní. Životnost bfcache/pagehide a předchozí moduly se nemění, repository nemá vlastní prostředky k úklidu. Testové VM adaptéry instalují stejnou produkční instanci; historický hashovaný baseline fixture slouží pouze testům. Další 10b2 (orchestrace) zůstává nezahájena. Návrat revertem celého 10b1 v novém vydání bez migrace či vracení dat.

# UI vysvětlení pořadí — kandidát v4.51.129

Důvod rozhodnutí se ve view skládá ze standardního selectu nebo vlastního textového inputu do původního řetězce rrOrderReason. Ukládací funkce a model se nemění. Ikonka ⓘ předává původní vysvětlení do vlastního informačního modal-card přes textContent; bez systémového alertu. Modal vlastní své lokální obsluhy zavření, Escape a návratu fokusu a při zavření se odstraní. Potvrzení zápisu a ostatní oblasti jsou beze změny.

# Pořadí groups — kandidát v4.51.128

Nové čisté skupinové turnaje nesou roundRobinRanking.version=1; hybridní generátor tuto značku odstraní, takže groups_sko/groups_dko používají původní logiku. Group rows obsahují place/unresolved a vysvětlení přímo z rekurzivního řešení minitabulky. RoundRobinOverallStandings a oba placement entrypoints používají stejný výsledek, série jej dále nepřetřiďuje. Nerozhodné nebo zneplatněné místo se neexportuje jako umístění a nezíská body. U více samostatných skupin je celkové pořadí pouze explicitní ruční.

Ruční konečné pořadí používá existující model manualPlaces (historicalStructure.manualPlaces pro historický editor); metadata drží scoreKey, dílčí rozhodnutí a audit důvodu/UID/času/starého/nového/referenčního pořadí. ScoreKey se váže na skupiny, hráče a výsledky. Po změně výsledků se ruční rozhodnutí zneplatní pro výpočet, zůstává k ověření; potvrzení jedné shody nepotvrdí jiné staré shody. Existující turnaje bez verze si uchovají předchozí vyhodnocení, dokud pořadatel výslovně neaktivuje nová pravidla bezpečným zápisem konkrétního turnaje. Žádná automatická historická migrace ani oprava bodů.

Nové order handlery čtou pouze konkrétní turnaj, ověřují oprávnění a úplný otevírací stav, používají If-Match, následný readback a ochranu relace. Jediný probíhající save a zablokování dialogu po neověřeném výsledku brání slepému retry. Nejde o nový serverový protokol; ostatní staré zapisovací cesty nezískávají ETag automaticky. Cache, Firebase Rules, přenosové optimalizace a ostatní sportovní formáty se nemění.

# Přiřazení hosta — kandidát v4.51.127

Aktivní ruční seed pořadí, skupinové seedOrder a checkin používají po přiřazení nové ID. playoffRevisionHistory je archiv a nepřepisuje se; současné editory z něj aktivní stav neobnovují. Ověřeno pozdější přenasazení nad přemapovanými skupinami, bez návratu hosta. Syntetický prefix manual_tournament_ nezastupuje ověření cíleným GET.

Existující openGuestAssign/guestAssignConfirm zpřístupňuje detail turnaje pouze oprávněnému přihlášenému správci. linkTournamentGuest znovu ověří oprávnění na čerstvém cíleném serverovém modelu, existenci cílového profilu a nepřítomnost duplicitního/aktivního účastníka. Použije původní replaceTournamentParticipantId na úplné kopii čerstvého turnaje a saveSecureTournament s If-Match, následně ověří celý výsledek readbackem. Vlastní datový formát, Rules ani bodovací algoritmy nezměněny.

Vazby scoreboardMatchId a známé lokální odkazy se kontrolují výhradně cílenými GET. Chybějící samostatný záznam se nevytváří; existující záznam s původní identitou nebo konfliktní vazbou blokuje celou operaci před PUT. Žádná transakce přes turnaj/zápasy se nepředstírá. relinkHistoricalGuestMatches se použije pouze na místní pohled po ověřeném serverovém výsledku; neukládá se jím archiv. Nejasný ACK a potvrzený PUT s neúspěšným readbackem mají rozdílné zprávy a blokují další potvrzení v otevřeném dialogu. Již odeslaný PUT nelze odvolat zavřením UI. Identita/generace a kontext dialogu brání dokončení staré operace v novém UI; souběžná potvrzení sdílejí jednu Promise. Optimalizace PR #75 zachována, žádný GET celé /matches ani /appData writer.

# Cílené turnajové obnovy — kandidát v4.51.126

readSecureTournament sdílí pouze probíhající GET konkrétního ID a vrací serverový ETag. Identitu (včetně generace) kontroluje před požadavkem i po JSON; změna místního turnaje během čtení odmítne publikaci. loadSecureTournament publikuje serverový model bez načítání samostatných zápasů. WeakSet označuje tyto modely a jejich potvrzené kopie, aby je render/reconcile nezměnil podle staršího lokálního archivu. Žádná nová persistence nebo serverová metadata. Explicitní rekonstrukce načte původní úplné kolekce a používá původní sportovní algoritmy.

persistFinishedMatch uloží samostatný zápas původní cestou, načte cílený turnaj a aplikuje výsledek na čerstvý model. Podmíněný turnajový PUT použije ETag; 412, nedostupný ETag nebo nejasný výsledek nevyvolá automatický retry ani potvrzení úspěchu. Již shodný hotový výsledek se znovu neaplikuje. Existující nechráněné celoturnajové PUT jiných operací/starých klientů zůstávají omezením; tato etapa je nepřepisuje. Dokončovací dialogy už neobnovují celou historii. Foreground vyžaduje archiv pouze na archivních/výsledkových/statistických obrazovkách, jinde obnovuje turnajová data. FC, Livescore polling, 30s appData, série a zálohy zápasů jsou beze změny.

# Přepočet ELO podle délky a skóre — nasazeno v4.51.125 RC

Nasazeno 1. 12. 2026 na zadání Jaroslava přes [PR #76](https://github.com/bcrybarna-oss/BC-Rybarna-Scoreboard/pull/76), merge `3cd2414e83c4504c5c9db2c6a9b638ecbfba40e5`. [GitHub Pages 46688824646](https://github.com/bcrybarna-oss/BC-Rybarna-Scoreboard/actions/runs/46688824646) a veřejný index.html ověřeny.

`replayElo` chronologicky přepočítává nezaokrouhlené hodnoty od 1500 stejnou funkcí pro aplikaci i oddělený ligový žebříček. Body získané vítězem se odečtou poraženému. U 14.1 platí původní K = 32. U 8/9/10-ball se zohledňuje plánované Race to a rozdíl skóre vzhledem k jeho součtu. Zaokrouhlují se pouze zobrazené hodnoty.

Historie používá uložené `target` nebo `raceTo` včetně odkazu na turnaj či ligu. Pokud u turnajového zápasu chybí, použije se jeho konfigurace kola, fáze nebo celého turnaje. Pro ligové dvouhry platí Race to 3. U samostatného zápasu z počítadla bez cíle lze použít skóre vítěze pouze při explicitním dokončení a doloženém začátku i konci. Tento postup vychází z automatického ukončení po dosažení cíle. Ručně zapsaný rackový výsledek bez doloženého cíle zůstává ve výsledcích a statistikách bez vlivu na ELO. Výsledek pod cílem a výsledek, kde cíle dosáhli oba, se do ELO nepromítá. Historický turnaj se zařadí podle data konání. V rámci dne se použije uložené pořadí časů zápisů, pokud je dostupné, a poté klíč zápasu. Starší souhrnné importy v sériích zůstávají podkladem pro body a výsledky série. ELO vychází z archivních zápasů a turnajové struktury.

Klíčem turnajového zápasu je turnaj a pozice v pavouku. Pokud pozice odkazuje na zápas z počítadla, po jeho smazání se kopie v pavouku do ELO nevrací. Oprava potvrzená v turnaji má pro ELO přednost před původním skóre z počítadla. Archivy, herní statistiky, Firebase Rules a autorita `/tournamentSeries` se tím nemění.

# Globální obnova a místní cache — nasazeno v4.51.124 RC (Dominik, 28. 11. 2026)

PR #74 je nasazený jako merge 70d6edf; rozsah ověření je v PROJECT_STATUS.md. Starší kandidátní záznamy níže jsou historické.

CloudRefresh nadále vlastní jeden globální interval, nově 30 s. Úvodní 700ms obnova, explicitní refresh, single-flight, identity a visibility ochrany zůstávají původní. Série a FC se dál obnovují ze svých autorit při globálním čtení; /tournamentSeries není nahrazena /appData. Livescore a 25s FC archiv mají nezměněné vlastní intervaly.

loadSecureSeries ukládá DB_KEY jen při změně obsahu. persistSecureSeriesCache sdílí tuto cestu s potvrzenou publikací série; chyba místní cache nezneplatní potvrzený cloudový výsledek. Samostatný seriesCacheStatus přežije ostatní zprávy o operacích a zmizí pouze po úspěšném zápisu tímto helperem. Ruční tlačítko opakuje jen místní zápis aktuálních dat, nikoli cloudovou operaci. Nezměněné neúspěšně uložené série automaticky nespouštějí další serializaci. Stav není perzistován ani vydáván za potvrzení recovery zálohy; problém kapacity archivu a tiše selhávajících záloh zůstává samostatný.

Aktualizace Dominik 25.11.2026: scripts/series-production-migration.cjs přidává produkční vstup nad stejnou sekvencí migrátoru; výchozí offline plan, explicitní projekt/URL, soukromé read/write approvals. Transport načítá existující CLI identitu, kontroluje IAM fail-closed a nikdy neukládá/neprintuje credentials; ETag create-only, žádný retry/root writer. Raw privátní receipts + nezávislý scripts/series-migration-verify.py umožní úplné ověření druhému kontrolujícímu. Nejde o automaticky zajištěnou nezávislou úschovu ani důkaz klidu privilegovaných writerů. Historická tvrzení o chybějícím transportu níže jsou tímto nahrazena; produkční operace/aktivace stále nepovoleny. [Kontrakt](docs/series-production-migration.md).

# Varianta B — kandidát v4.51.123 RC, izolovaná implementace 25. 11. 2026

Aktivovaná série používá pouze potvrzenou aktuální kolekční evidenci turnajů pro upozornění na chybějící historii. Stav pending/error/ready patří relaci a není ukládaný do cache. Starší souběžná nebo cizí odpověď se nepublikuje; původní chování loaderu při vypnuté autoritě je porovnáno s baseline. Cílené notice/standings sloty zachovají rozepsané nastavení. Produkční migrační autorizace je jen specifikace, bez credential provideru/transportu. Viz docs/series-cutover-readiness.md.

Důvěryhodná migrace se připravuje odděleným Node nástrojem scripts/series-trusted-migration.cjs, omezeným na loopback/demo emulátor. Nevkládá výjimku do operation Rules ani neaktivuje autoritu; přímý ACK + readback se odlišuje od pozdější GET shody, fsync audit brání automatickému opakování po restartu. Kontroly zdrojového a cílového ETag nejsou atomická transakce a nenahrazují klid všech writerů. [Kontrakt a testy](docs/series-trusted-migration.md).

Schválená B nahrazuje dosavadní blocker úplného globálního freeze: jedna app-owned FederalConfigRepository vlastní child GET/ETag PUT /appData/data/federalCup2026. Root write grant neexistuje, generický upload se v novém režimu neplánuje; FC i série čtou v existujícím poll lifecycle nezávisle na root updatedAt a root.data. [Úplný datový tok, oprávnění a matice](docs/global-writers-variant-b.md). FC model/normalizace/statistiky zůstávají původní, no-root archiv/recovery/stream writy se nepřesouvají. Cache failure po ACK není cloudový neúspěch. Identita/role/profile/generace a čtecí/write revize chrání nové UI, timeout a nejasný PUT nemají retry nebo GET receipt. Odeslaný request nelze odvolat; nejistota nepřežije restart. `SERIES_AUTHORITY_ENABLED=false` dál brání aktivaci nové autority. B operation Rules a migration-lock jsou místní soukromé návrhy; žádná publikace/migrace/produkční čtení. 10b1 nezahájena.

# Prezentační sloty SKO — nasazeno v4.51.122 RC

Pro pevné pavouky se seedSlots vytváří `fixedKnockoutRoundPositions` dočasný model sloučených pozic zápasů, volných losů a budoucích náhledů. Používá uložený slot; původní pole se neřadí ani nepřepisují. Detail a modal používají společný layout s CSS řádky odvozenými ze slotu a hloubky kola. SVG spojuje pouze skutečné zdrojové a cílové pozice včetně ručního napojení semifinále. Zápas o třetí místo je mimo postupovou větev. Pro staré pavouky bez slotových metadat zůstává dosavadní seznam uložených zápasů a volných losů, bez vymyšlených spojnic. [Rozsah a ověření](docs/sko-visual-slots-v4.51.122.md).

Nasazeno přes PR #70, merge `f3a503f6fb5122d76e36a044cc6bc2872ae6d4ce`, Pages 45387811562 SUCCESS. Veřejná shoda všech vlastních zdrojů a izolovaná geometrie publikovaného kódu 1440/390/320 jsou v [deployment reportu](docs/deployment-v4.51.122.md). Bez změny dat, algoritmů a Rules; živé Auth a fyzická zařízení neověřeny.

# Nové pevné pozice Skupiny → SKO ve v4.51.121 RC

Nasazená v4.51.121 RC doplňuje do nově vytvářeného hybridního SKO `ko.seedSlots` a číslo `slot` zápasu či BYE v daném kole. Návaznost se odvozuje z těchto pozic a skutečných vítězů. Budoucí větve jsou pouze prezentační náhled. Automatický návrh více skupin omezí rematche pouze výměnami obsazených úvodních pozic; BYE se nepřesouvají a každá výměna striktně snižuje počet rematchů. Ruční pořadí zůstává autoritativní. Česká prezentace používá výhradně VOLNÝ LOS; interní `bye`, `byes` a `seedSlots` se nemění. Staré pavouky bez tohoto označení se dál vyhodnocují původním způsobem, včetně přehrávání historické struktury. [Rozsah, kompatibilita a návrat](docs/hybrid-sko-byes-v4.51.121.md)

Nasazeno přes PR #68, merge `78124feb1c62e23aafccd576f13c3721fd615c09`, Pages 45373366579 SUCCESS; veřejná shoda zdrojů a izolované scénáře publikovaného kódu jsou doložené v [deployment reportu](docs/deployment-v4.51.121.md). Bez migrace dat; živé Auth/Rules a fyzická zařízení neověřeny.

# Streamované tempo 8/9/10-ball jedním klikem — v4.51.120 RC

`streamLagResolved()` identifikuje pouze `deferredLag` v disciplínách 8-ball, 9-ball a 10-ball s platným `lagWinner` a `breaker`. Po `chooseLagWinner` se automaticky nastaví `streamLagLocked=true` a `renderMatch` skryje celý `streamLagControls`. U simple counter již není potřeba `streamLagLock` a `simpleFinishRack` připojí body hned po volbě; starší rozpracované zápasy s vítězem tempa, ale chybějícím lockem, jsou rozpoznány stejně. Při `undo()` se obnoví snapshot s nevyplněným tempem a panel znovu zobrazí. Změna nemění protokol stream overlaye, oprávnění, 14.1 volbu rozstřelujícího ani offline tempo. V `tests/stream-lag-browser.cjs` se testuje produkční UI + izolovaný RTDB REST mock; workflow stream-overlay spouští `npm run test:stream-lag`. Nasazeno v4.51.120 RC přes PR #66, merge `b64715813ae9f5240dc60857c12b1a395c73872b`, [GitHub Pages 44382410084](https://github.com/bcrybarna-oss/BC-Rybarna-Scoreboard/actions/runs/44382410084) build/deploy SUCCESS. Fyzický telefon a reálný stream ještě nejsou ověřeny.

# Ghost 14.1 — okamžitý náběh od v4.51.119 RC

V režimu `solo14GhostMode` je výchozí poloha 14 koulí v trojúhelníku a brejková koule mimo trojúhelník. Výpočtové `ballsOnTable` začíná na 15. Výchozí `openingBreakAvailable14=false` a `isBreakShot=false` (včetně `beginRack`), neinkrementuje se statistika rozstřelů. Původní `openingBreakAvailableForAction14` zůstává beze změny kvůli chráněnému regresnímu kontraktu. Vykreslení i handlery obou úvodních break tlačítek Ghost výslovně odmítají, a to i u starších obnovených záznamů s historickým příznakem `openingBreakAvailable14=true`; funkce klasické 14.1 zůstává dostupná. Pořadí dlaždic v `solo14ScoreRow`: body hráče, koule na stole, Ghost; jen Ghost dlaždice je volitelná. Nové izolační testy `tests/solo14-ghost-start.test.cjs` a rozšířený mobilní browser test ověřují změnu. Nasazeno v4.51.119 RC přes PR #64, commit `bede950d37089df090024fdb57466fcf8b331b53`, Pages 44378476310 build/deploy SUCCESS. Přihlášený živý účet a fyzické zařízení dosud neověřeny.

# Švýcarský systém — globální párování od v4.51.118 RC

Oprava nahrazuje přímé chamtivé vybírání následujícího soupeře za celkové párování v `swissPairRound` s helperem `swissPlanPairs`. Optimalizační priority jsou lexikografické: minimální počet odvet; minimální součet bodových rozdílů; minimální součet rozdílů aktuálního pořadí. Pro sudé pooly do 18 hráčů se spočítá přesné DP přes bitmasky, pro větší pooly Edmondsovo maximální neodvetné párování a lokální zlepšení nákladů. Pokud neexistuje dokonalé neodvetné párování, použije se matematicky nejnižší dosažitelný počet odvet. Liché turnaje používají původní výběr volna. Již uložená rozlosování a výsledky se zpětně nemění. Nasazeno z PR #62 jako `db03051bd33bf213679941a389bfca475546a711`, Pages 44374663443 build/deploy SUCCESS; účty pořadatele, Firebase a fyzická zařízení nebyla samostatně ověřena. Testy: `tests/swiss-pairing.test.cjs` nad skutečným produkčním zdrojem.

# Diagnostika Streamlabs overlaye — v4.51.117 RC

Ovládání streamu dostává volitelné ověření přes stejné veřejné RTDB čtení jako overlay. Po autorizovaném PUT `stream/users/{uid}` kontroluje GET tohoto konkrétního UID bez auth, `active`, `matchId` a `updatedAt` (platné do 20 s, tolerance 5 s do budoucna). Při HTTP 403 hlásí možné nastavení Firebase Rules, při cizím matchId jinou stránku téhož uživatele. Produkční Firebase Rules nejsou verzované v tomto repozitáři a nesmějí se z diagnostiky odvozovat. Stávající streamová datová cesta, publikace, render a oddělení jednotlivých zápasů se nemění. PR #61 sloučen do main jako 86fe8d03ddb9a2846985c9ff12a5848a579fbb1f, GitHub Pages 42888816133 build/deploy SUCCESS; živá Firebase a Streamlabs dosud bez ověření.

# Pořadí Každý s každým v Lounské sérii ve v4.51.116 RC

Od v4.51.116 RC se používá stávající identifikace Lounské série podle normalizovaného názvu a existující vazba turnaje včetně oprávněné historické struktury. Výpočet umístění předává konkrétní sérii do `groupStandings`. V Lounské sérii se po výhrách použijí výhry v minitabulce, rozdíl a počet vyhraných racků, relevantní zaznamenané penalty a nasazení. Konečné pořadí pro Lounskou sérii se nepřerovnává podle fází play-off. Obecný detail, statistiky, historie hráčů a dokončování turnaje používají nastavení samotného turnaje. [Rozsah a ověření](docs/lounska-round-robin-v4.51.116.md)

# Zakládání běžného turnaje ve v4.51.115 RC

Od v4.51.115 RC zůstává příprava i ID rozlosovaného turnaje zachované do ověření cloudového zápisu. Další pokus nejprve čte stejné ID. Stejný obsah potvrdí uložení a chybějící záznam umožní PUT pod stejným ID. Volitelný rozpracovaný pokus se ukládá spolu s prezencí pod dosavadním klíčem návrhu. Když úložiště selže, formulář a pokus zůstanou v paměti otevřené stránky. [Diagnostika a ověření](docs/ordinary-tournament-draw-v4.51.115.md)

Neověřený pokus může uživatel výslovně opustit. Potvrzení uvádí název a ID, aby mohl nejprve dohledat případný zápis v cloudu. Po potvrzení se uvolní místní příprava a její čekající odpovědi už nemohou měnit stav nového pokusu.

# Čtení zápasů po etapě 10b0

Od v4.51.114 RC používá `loadSecureMatches` UID a generaci autentizované relace. Úspěšný sign-in, registrace, vyčištění relace a změna UID ukončují platnost starého čtení. Obnova tokenu ve stejné relaci platnost zachovává. Stejná ochrana platí pro opravný PUT před odesláním a odložené nabídnutí potvrzení. [Záznam nasazení](docs/deployment-v4.51.114.md)

# Nasazeno v4.51.113 RC — etapa10a PlayersReadRepository (Dominik, 5. 11. 2026)

Aktuální verze: **v4.51.113 RC**. PR56 dokumentace merge0933e64, PR57 aplikace merge **86bf7afc9b7ac250ec2a4706fd7948e5514bcbae**. Pages42089799710 SUCCESS; skutečný veřejný index/overlay/repository/MatchChallenges přesně shodný s merge, UI113, desktop/mobil anonymní navigace bez JS chyb a zápisů. Jedna produkční implementace a jedna app-owned instance; Jaroslavova112 zachována. PR55 zůstává otevřený a nezměněný.

Lokálně produkce371/0/0; GitHub release PASS, produkce368/0/3 (soukromé fixtures lokálně PASS), experiment28/2/0, celekFAILURE jen kvůli nezměněnému experimentu. MobilníCI PASS, finální izolované browser/regrese a PNG/PDF/XLSX PASS. Živé Auth/Rules a přihlášené soukromé produkční reporty neověřeny; veřejný smoke je anonymní/offline, nikoli mockovaný. [Nasazení, důkazy a návrat](docs/deployment-v4.51.113.md). D1–D5 a další samostatná omezení zachována.10a uzavřena;10b nezahájena. Následující kandidátní stavy jsou historie.

# Historie přípravy10a — kandidát v4.51.113 RC

Aktuální verze: **v4.51.113 RC**. Produkční základ112 z main22a5bcc, zachovány Jaroslavovy mobilní/14.1 změny. Dominik schválil pouze přesun sdíleného collection čtení hráčů do jediného PlayersReadRepository: stejná app-owned instance, scope/epoch/revision/barrier, URL až před GET, publikace a render v aplikaci. Bez GETbyID/zápisů/pollingu/cache/fallbacku nebo oprav D1–D5. Ověření: produkční Node371 PASS/0 FAIL/0 SKIP lokálně;32 nových baseline/candidate kontraktů a izolované desktop/mobil/browser regrese PASS. [Rozsah, důkazy, omezení a návrat](docs/players-read-repository-stage-10a.md). ŽivéAuth/Rules prostředí chybí, mocky jej nenahrazují. Samostatný [PR57](https://github.com/bcrybarna-oss/BC-Rybarna-Scoreboard/pull/57), implementace42f723e. GitHub release PASS/produkce368 PASS,0 FAIL,3 SKIP/experiment28 PASS,2 FAIL; mobilníCI PASS. Bez merge/deploy; PR55 zatím nesloučený kandidát113, verzi nutno znovu ověřit před vydáním.

# Historie: etapa 10 — mapa datové vrstvy a návrh rozdělení (5. 11. 2026)

Aktuální verze: **v4.51.112 RC**. Dominik: pouze dokumentační návrh z čerstvého origin/main `22a5bcc00126fd998809ea935d298e7b986524b2`. Zachováno celé Jaroslavovo vydání112 (PR54), včetně mobilního ovládání a úvodního breaku14.1/UNDO, i všech13 nasazených modulů. [Mapa, návrh10a–10g a Auth/Rules plán](docs/data-layer-stage-10-plan.md). Doporučená první10a je samostatný PlayersReadRepository ze stávajícího sdíleného readeru; lifecycle modulů a write-barrier9b2 se nepřesouvají k obrazovkám ani nezdvojují. Šest izolovaných reprodukcí dokládá pět stávajících vad D1–D5 a read→repair vedlejší účinek R1; žádná z nich není zde opravena. Aplikace, Rules, cache, data a testové sady beze změny; verze se kvůli dokumentaci nezvyšuje. Nic nesloučeno/nenasazeno. Implementace10a čeká na samostatné schválení. Následující záznamy nasazení zůstávají historie a zdroj dosavadních výsledků.

Draft [PR56](https://github.com/bcrybarna-oss/BC-Rybarna-Scoreboard/pull/56), [CI42081370602](https://github.com/bcrybarna-oss/BC-Rybarna-Scoreboard/actions/runs/42081370602): releasePASS/produkce336PASS,0FAIL,3SKIP/experiment28PASS,2FAIL,0SKIP; celekFAILURE jen kvůli nezměněnému experimentu. Otevřený Jaroslavův PR55 (kandidát113/cloud-readiness počtu zápasů) evidován jako nesloučený souběh, do tohoto PR nepřibírán; před implementací znovu fetch a zachovat jeho stav/testy, bude-li sloučen.

# Nasazeno v4.51.112 RC — mobilní počítadla (Jaroslav, 4. 11. 2026)

**Aktuální zdroj dalšího vývoje je `main` v4.51.112 RC.** [PR #54](https://github.com/bcrybarna-oss/BC-Rybarna-Scoreboard/pull/54) sloučen metodou merge jako `1f1d2d5f835827ce68c88ea9b3c1201618350d3b`; [GitHub Pages 41812770171](https://github.com/bcrybarna-oss/BC-Rybarna-Scoreboard/actions/runs/41812770171) potvrdily build/deploy SUCCESS. Čistě dokumentační commity vydání nemění. Detail testů, omezení a rollback: [docs/deployment-v4.51.112.md](docs/deployment-v4.51.112.md). Výchozí v4.51.111 z 31. 10. 2026 je historie, nikoli aktuální produkce.

**CSS pouze pro mobilní portrait do 700 px a aktivní zápas:**
- `index.html` blok `solo14-mobile-compact-v451112` pro sólo 14.1 s viditelným `#solo14ScoreRow:not(.hidden)`, a `other-disciplines-mobile-compact-v451112` pro ostatní zápasy se skrytým `#solo14ScoreRow.hidden`. Všechno výhradně při `#screen-match.active`; desktop a jiné obrazovky tímto záměrem nesmí být dotčené.
- Třetí blok `opening-break-141-mobile-v451112` rozděluje mobilní utility tlačítka úvodní 14.1 do tří sloupců (UNDO, ÚVODNÍ BREAK OK, FAUL −2); po úvodní fázi zůstává UNDO. Výšky hlavních akcí minimálně přibližně 44px.
- Zobrazení skóre se zkracuje, 8-ball výsledek racku i ostatní herní akce se skládají do sloupců, Ghost 8/9/10 má kompaktní mřížku. Klasická 14.1 neukazuje duplicitní mobilní skóre; historie zůstává dostupná níže. Neměnit kontextovou JS logiku jen kvůli vzhledu.

**Jediná nová herní obsluha je úvodní 14.1:** `openingBreakAvailableForAction14(match)` považuje úvod za aktivní jen při true příznaku, neukončeném zápasu, nulové historii `inningsHistory14`, žádném novém trojúhelníku `reracksInInning14` a výpočtových 15 koulích. `openingBreakOk14` zaznamená legální úvodní rozstřel bez bodové změny; `openingBreakFoul14` smí odečíst 2 body jen v této fázi. Potvrzení náběhu i `+14` stav vypne. Snapshot musí být uložen **před** změnou stavu, aby `UNDO` obnovil úvodní volby; pozdější klik se zablokuje. Aplikace nezjišťuje fyzický kontakt tága a koulí — pokud se po legálním rozstřelu nezaznamená jiná akce, uživatel musí stisknout `ÚVODNÍ BREAK OK`.

**Testy:** `tests/solo14-mobile-layout.test.cjs`, `tests/other-disciplines-mobile-layout.test.cjs`, `tests/solo14-opening-break.test.cjs` v produkční Node CI. Browser izolace bez Firebase/produkčních zápisů: `tests/solo14-mobile-layout-browser.cjs`, `tests/other-disciplines-mobile-layout-browser.cjs` a `tests/mobile-preview-browser.cjs`, workflow `.github/workflows/mobile-scoring-layout.yml`; Chrome 390×844 PASS. Testovací demonstrace `test/solo14-mobile-compact-preview.html` a `test/mobile-other-disciplines-preview.html` jsou **záměrně samostatné simulace** bez produkčního Auth/uložení a nejsou zdrojem skutečné aplikace. Chybná simulovaná akce `JUMP SHOT`/`BANK SHOT` při prvním testování přepínala hráče; opravena pouze ve vzorovém demo, skutečné skórování produkční aplikace už používalo přepínače tagů.

**Ověření a omezení:** PR release PASS, produkční testy 336 PASS / 0 FAIL / 3 SKIP, mobilní browser PASS; dva známé FAIL experimentálního modulu identity přetrvávají (kombinovaný CI FAILURE). Pages workflow SUCCESS, ale aktuální nástroje nedovolily ověřit samostatné veřejné HTTP byty. Bez fyzického iPhonu s přihlášeným ostrým zápasem a nezávislé validace zvětšených písem, výšek, modalů a postupů. V žádném kroku se neměnily Firebase Rules, účetní data ani nativní iOS/Android balíček. Návrat bezpečnou revizí merge s parent1 a novou verzí dle aktuálního `main`; žádný reset, force push ani zásah do produkčních dat.

---

# Nasazeno a ověřeno v4.51.111 RC — etapa9 dokončena v přijatém rozsahu

Aktuální verze: **v4.51.111 RC**. Dominik,31.10.2026: PR53 merge **6fb8c7dd72506376d7e45af421e9f872e937d1e5**, Pages41231980016 success. Veřejných28souborů přesnýSHA256/13modulů/desktop-mobil/dostupnýonline dialog/0JSerrors/0produkčníchzápisů. Publikovanýkód izolovaně presence lifecycle/session/visible-hidden/neaktivita/síť/payloady/VYZVAT/úklid i9a/9b regrese PASS. ReleasePR/mainPASS, produkce325/0/3 vCI (lokálně328/0/0), experiment28/2/0nezměněný; celekFAILURE. Historický žurnálaudit0/2 pouze důkaz odstraněné implementace, mimo současnouprodukci. ŽivýAuth/Rules neověřeny. Odeslanýzápis není stopem odvolaný; serverovélifetime/CAS/unknownpo restartu aRulesověření jsou samostatné úkoly mimo uzavřenouetapu9. [Nasazení, rozsah, omezení a návrat](docs/deployment-v4.51.111.md). Produkčnídata bezezměny, etapa10nezahájena. Následující přípravy jsou historie před schválenýmnasazením.

# Etapa9c — online přítomnost, kandidát v4.51.111 RC

Dominik,31.10.2026: samostatný produkční OnlinePresence, výslovné identity/context/transport/DOM/storage/clock/callback závislosti. Zachována globální životnost, intervaly30s/5s/startup5s, hranice90s/5min/15min a datovýformát. Samostatná ochrana autorizace a opožděných výsledků staré relace; již odeslané zápisy nejsou odvolány. Produkce zůstává110, kandidát111 nesloučen/nenasazen. Produkce328/0/0,10unit a browser desktop/mobil pixelováparita/session/úklid i9a/9b regrese PASS; experiment28/2/0 a historický audit0/2 odděleně. [Rozsah, testy, omezení a návrat](docs/online-presence-stage-9c.md). Rules, cache, výzvovýprotokol ani etapa10 se nemění.

Draft [PR53](https://github.com/bcrybarna-oss/BC-Rybarna-Scoreboard/pull/53), aplikační commit `1fc9d101a3bc322264c0ac77472f6aa7e27d9ac2`. [CI41231612140](https://github.com/bcrybarna-oss/BC-Rybarna-Scoreboard/actions/runs/41231612140): Release PASS, produkce325PASS/0FAIL/3SKIP, experiment28PASS/2FAIL/0SKIP; celéCI FAILURE pouze kvůli oběma nezměněným experimentálním vadám. Následný zápis pouze dokumentační; nesloučeno/nenasazeno.

# Nasazeno a ověřeno v4.51.110 RC — společné9b1 +9b2

Dominik,31.10.2026: PR52 integrován do51 merge32017de; společný merge main **5e14d7948a3f3a1ddcd206de538d412956b5813f**, Pages41229438687 success. Aktuální produkční verze **v4.51.110 RC**. Veřejných27souborů přesnýSHA256/12modulů/desktop-mobil/výzvy+notifikace/navigace/0JSerror/0zápisů. Publikovanýkód izolovaně9b1/9b2/pětzávodů/full+deniedstorage/unknownfronta/A-B/zachovánípolí/startMatch i recovery/turnaje/OBS/PNG/PDF/XLSX PASS. ReleasePR/mainPASS, produkce315/0/3 vCI (lokálně318/0/0), experiment28/2/0nezměněný; celekFAILURE. Historický odstraněnýjournal audit0/2 je pouze auditní důkaz.9a fixture nejprve mobilFAIL0≠4 kvůli prázdnému mock serveru; se správně odděleným readerem consumerPNG/text/payload PASS bez změny očekávání. Nejde o živýAuth/Rules. **Unknown stopka/varování nepřežijí restart; bezpečný serverový protokol zůstává úkol.** Produkčnídata aRules bezezměny,9cnezahájena. [Deployment, výsledky, omezení a návrat](docs/deployment-v4.51.110.md). Níže zachované zákazy a přípravy jsou historie před tímto výslovně schváleným společným vydáním.

# Aktuální zjednodušená9b2 — implementováno, nenasazeno

Dominik,31.10.2026: schválená zjednodušená implementace v existujícím PR52 nad samostatným nezměněným PR51, kandidát **v4.51.110 RC**, produkce **v4.51.109 RC**. Povinný žurnál/reconcile/GET verified odstraněny bez náhrady úložištěm či retry. Pět oprav zachováno; unknown zastaví frontu profilu a drží pravdivé upozornění při navigaci, odděleně A/B. **Po restartu stopka ani upozornění nepřežijí; nejasné zápisy a konflikty zařízení nejsou vyřešené.** Whitelisted vlastní snapshoty/delty, neprůhledná nesouvisející serverová pole zachována při legacy celoprofilovémPUT. Lokální produkce318/0/0, browser desktop/mobil včetně plného/nedostupného storage a exportní regrese PASS. Experiment28/2/0; historický audit odstraněného žurnálu0/2 samostatně; standalone notificationPNG tentokrátPASS, jeho nestabilita neřešená a není vCI. [Kontrakt, testy, omezení a návrat](docs/challenges-stage-9b2-lean.md). Nic nesloučeno/nenasazeno, žádná produkční data/Rules,9c nezahájena. Následující starší návrhy a žurnálová implementace jsou historie, nikoli aktuální kontrakt.

CI aplikačního commitu `1bb090c9ff2c5291aa3ee74e28df493ca20de231`: [run41228939102](https://github.com/bcrybarna-oss/BC-Rybarna-Scoreboard/actions/runs/41228939102) — Release PASS, produkce315PASS/0FAIL/3SKIP (tři soukromé exporty chybí vCI), experiment28PASS/2FAIL/0SKIP. Celý workflow FAILURE jen kvůli oběma nezměněným experimentálním vadám, žádná nová produkční regrese. Tento následný zápis mění pouze dokumentaci.

# Návrh zjednodušení9b2 — bez implementace

Dominik,31.10.2026: [návrh](docs/challenge-write-simplification-proposal.md) zachovává samostatnou9b1 a z52 pouze lokální životnost/pořadíakcí; povinnýžurnál/reconcile mají být po schválení odstraněny beznáhradyretry. Izolovaný experiment7vybranýchkontrolPASS prokazuje oddělitelnost, nikoli hotovouaplikaci. Zbývá schválit hranici unknownupozornění přesreload, whitelist včetněvalidace profilovéobálky a finálníregrese. Dvěprodukčnívady dnešníhožurnálu stáleFAIL, testy aniaplikace nezměněny. [Budoucí serverovýprotokol](docs/challenges-write-conflict-proposal.md) jen návrh, žádná změnaRules/dat. PR51/52 neslučovat aninasazovat, produkce109 a nevydanýkandidát110;9cnezahájena.

# Revize žurnálu9b2 — integrace a nasazení blokovány

Dominik,31.10.2026: pět oprav závodů přijato, ale nový trvalý žurnál není schválen k nasazení. Skutečně plnýlocalStorage blokuje všech6akcí (desktop/mobile,0PUT). GETshoda neprokazuje ukončení původníhoPUT; controller přesto vracíverified a maže potvrzenku. Sender záznam nemá whitelist extra polí. Nové2produkční testy FAIL, ostatních312lokálněPASS; nejde o dvě známé experimentální vady. **Aplikační kód nezměněn, nic nesloučeno/nenasazeno.** [Přesný audit, varianty a doporučení](docs/challenge-journal-review.md). Produkce109, společný nevydanýkandidát110. Historická předání níže nejsou aktuální souhlas s nasazením žurnálu.9c nezahájena.

# Etapa 9b2 — úzký zápisový controller, dosud nevydaný110

MatchChallengeActions vlastní joby/snapshoty vstupů, ticket UID+profil+epoch+scope, frontu pro profil a lokální žurnál nejasných operací. UI předává clone, callbacks jsou platné pouze původní relaci a při zachování konceptu/generace dialogu. Původní persist/canAnswer a mutující action těla odstraněna; obecné saveSecurePlayer/securePlayerRequest zůstávají ostatním funkcím a nejsou fallbackem výzev. MatchChallenges players reader má write revision/barrier, zastaví staréGET i pro stejnéUID a uvolní aktuální čtení po zápisu. Změna identity oddělí bariéry A/B. Trvalý žurnál obsahuje pouze očekávaný list výzvy a vlastníka, žádný celý profil ani credential. Jde o klientskou evidenci pro ověření, nikoli nový serverový protokol. Full Auth A1, Rules, serverové CAS a presence9c se zde neimplementují. Společné nevydané110 s9b1, nic nesloučeno/nenasazeno. [Detaily](docs/challenges-stage-9b2.md).

# Etapa 9b1 — kandidát v4.51.110 RC, produkce zůstává109

Dominik,31.10.2026: nový MatchChallenges vlastní čtení/cache/global startup+interval. Samostatný sdílený players reader používá explicitní identity/ensureToken/request/apply, jediný GET pro souběžné volající a epoch guard. Cache per UID, starý klíč pouze filtrovaně čten. Renderer a serverové whole-profile PUT zůstávají v core; view alias není druhá cache.9a provider/frekvence a9c presence beze změny. Před9b2 stále nutná A1 a schválený konfliktový kontrakt, neprohlašovat writers za bezpečné. [Hranice, mapování, výsledky a návrat](docs/challenges-stage-9b1.md). Nesloučeno/nenasazeno, produkčnídata beze změny. Následující starší stavy zachovávají historii.

# Etapa 9a — nasazeno v4.51.109 RC

Dominik,31.10.2026: PR50 sloučen merge26c98fdc5309bf5b047c6ef91fcb4c1de87e1205, Pages41217198366 success. Veřejná109/25souborů přesnéSHA256/10modulů/centrum desktop-mobil/0JSerrors/0read-statezápisů. Publikovanýkód izolovaně funkčníA-B/payloady/jednaakce/staleclick/scroll/20restartů/úklid,7unit a8a/recovery/streamOBS/PNG/PDF/XLSX PASS. PřísnáPNGparita widgetu FAIL:33pixelů/131376,maxkanál18, stejné2otisky se prohodily mezi108/109; kontrola nezměněna. Mobilnípanel překrývábell stejnějako108, zavření mimo funguje. ReleasePR/mainPASS, produkce285/0/3, experiment28/2/0 nezměněný; celekFAILURE. ŽivýAuth/Rules/privátníprodukčníobsah/fyzickázařízení neověřeny. Produkčnídata neměněna, notifikace neoznačeny. [Výsledky, omezení a návrat](docs/deployment-v4.51.109.md).9b nezahájena. Starší přípravy níže jsou historie před schválením.

# Etapa 8b — nasazeno v4.51.108 RC

Dominik,30.10.2026: PR49 sloučen merge d2ed8be97dfd124713b7e35c3ab986d74b237eca, Pages41110008447 success. Veřejná108/24souborů přesnéSHA256/devětmodulů/reader+renderer/desktop-mobil/navigace/prázdnýLivescore+indikátor/nedostupnýdetail+rychléclose-reopen/0JSerrors. Publikovanýkód izolovaně8a souběh/pozdníodpovědi/A→B/logout/úklid, naplněnýrenderer/14shodnýchPNG/7akcíjednou/bezrůstulistenerů/escapovánístolu+race-to, recovery/streamOBS/PNG/PDF/XLSX PASS. ReleasePR/mainPASS, produkce278/0/3, experiment28/2/0 jednotlivě nezměněný, celéCI FAILURE. ŽiváAuth/Rules/naplněnáprodukčnírelace/fyzickázařízení neověřeny; produkčnídata neměněna ani nemigrována. [Deployment a návrat](docs/deployment-v4.51.108.md). Další část/etapa9 nezahájena. Následující přípravy a zákazy nasazení jsou historie před schválením.

# Etapa 8a — nasazeno v4.51.107 RC

Dominik, 30.10.2026: PR47 sloučen merge bb9b0e06b0c82dd0e4a8a74d48eac41dff0dae0d, Pages41103864524 success. Veřejná v107, 23 souborů přesné SHA256, osm modulů, desktop/mobil, navigace a prázdný Livescore/indikátor/nedostupný detail bez JS chyb. Publikovaný kód izolovaně:3→1GET, indikátor2LIVE mimo přehled, deset cyklů/dialogy/close-reopen/A→B/logout/pozdní odpovědi/úklid a obnova identity PASS s mockem. Release a produkce272/0/3 PASS, experiment28/2/0 FAIL: dvě jednotlivě shodné vady, celé CI FAILURE. Živý Auth a naplněný produkční dialog neověřeny. Samostatná8a nevyžaduje8b, žádná duplicitní implementace. Pro8b zůstává přesun vykreslování seznamu/detailu/indikátoru; nezahájeno. Produkční data neměněna. [Deployment, omezení a návrat](docs/deployment-v4.51.107.md). Starší přípravy a zákazy nasazení níže jsou historie před schválením.

# Etapa7a — renderer, kandidát v4.51.106 RC

**Nasazeno106 (Dominik,29.10.2026):** PR46→PR45 integracee2e5bc6, společný merge do main2b8edcf835748e7526e38e127ad20c791c260937; Pages40945274924success, žádné samostatné vydání7a. Release/prodCI266/0/3PASS, experiment28/2/0FAIL, celekFAILURE bez ignorování. Veřejná106/22souborůSHA256/7modulů/desktop-mobil/navigace/0JSerrors. Publikovanýkód izolovaně: A1/A2/B immediateclose-open, role/session invalidace, skutečnéPNG/PDF/XLSX a úklid PASS; živýAuth/Rules neověřen. Produkčnídata beze změny. [Deploymentreport a návrat](docs/deployment-v4.51.106.md). Další etapa nezahájena. Následující příprava106 je zachovaná historie, zákazy sloučení byly nahrazeny schváleným společným vydáním.


Etapa7b (Dominik,29.10.2026): navazující controller na PR45, společný nevydaný106. Samostatný PR do větve7a; nejprve integrace7b→7a a až po schválení společné vydání do main. Oba reproduktory PASS, ztráta role PASS,23výstupů shodných, Node269/0/0 lokálně, experiment28/2/0; žádné ignorování. [Rozsah, verze, důkazy a návrat](docs/federal-report-controller-stage-7b.md). Nesloučeno/nenasazeno, produkce105/data beze změny.

Dominik,29.10.2026: etapa7 rozdělena dle roadmapy. FederalReportRenderer tvoří HTML/SVG z předaných výsledků/metrik, pouze escapování, stávající formátovač FederalStatistics a callback měření textu. Žádný přístup k datovému globálu, DOM, síti, persistence nebo životnímu cyklu. Core vybírá podklady a volá jedinou šablonu; stará těla odstraněna. CSS, texty, assety, výpočty a exporty neměněny. Dialog/exportní generace, asynchronní úklid a relace jsou výslovně zbývající etapa7b, nikoli druhý paralelní controller. Kandidát106 není nasazen. Produkce105 a data zůstávají beze změny; další oblast roadmapy nezahájena.

# Etapa6 — nasazeno v4.51.105 RC

Dominik,29.10.2026: PR44 sloučen merge2d64a13fb5a07e785820e20dfab974b62d72e71a, Pages40928461240success. Produkční guardy zachovávají disk při pendingAuth a vyžadují Auth pro účetní zápasy; explicitní POKRAČOVAT a ownerless offline režim zachovány. Produkční/experimentální sady jsou oddělené, obě zůstávají vCI i npm test. Release/produkcePASS, dvě experimentální vady nadále viditelněFAIL; experimentální core se vprodukci nenačítá. Veřejná aplikace ověřena, funkční identity/recovery/exporty zvlášť na publikovaném kódu s mockovanými endpointy. Živý Auth test nebyl dostupný a omezení bylo schváleno. Žádná migrace/datový zásah/etapa7. [Nasazení a návrat](docs/deployment-v4.51.105.md). Níže zachovaný historický kontext přípravy105.

# Historie: plán a etapa6 — kandidát v4.51.105 RC

Dominik,29.10.2026: autoritativní [roadmapa6–14](docs/modularization-roadmap.md), včetně samostatné hranice přihlášení/oprávnění, nahrazuje starší plánové návrhy jako aktivní plán; historické doklady níže se zachovávají. [Testové sady](docs/testing.md) nyní rozlišují skutečnou produkci a samostatný starý experiment, přičemž npm test stále zahrnuje vše a selhání se neignorují. [Etapa6](docs/stage-6-test-contracts.md) odděleně opravuje produkční pending identity guard, zachovává pět modulů a skutečné sportovní chování. Produkce104, kandidát105 nesloučen/nenasazen, etapa7 nezahájena. PDF, cache a výkonB jsou samostatné úkoly, ne implicitní součást přesunů.

# Pátá etapa modularizace – nasazeno v4.51.104 RC

Dominik,28.10.2026: AdminReports vlastní pouze admin seznam hlášení: on-demand GET, řazení, rows a DOM,2delegované obsluhy a pagehide. Core předává identitu/oprávnění, transport, renderer helpers a mutační callbacks výslovně. Původní load/render těla odstraněna bez fallbacku. Odchod/logout čistí seznam a abortuje nezdílené čtení; generace chrání novou relaci. Původní mutační workflow zachováno s jedinou integrační pojistkou: text odpovědi zachytit před GET, aby přežil úklid DOM. Žádné nové funkce/cache/PDF/plošnýtest-modular. Po schválení PR43 nasazeno29.10.2026 merge87f898375970cfa3c1a243af5edaf4463c94c36e, Pages40913700775success. Veřejná anonymní produkce a načtení5modulů ověřeny; admin a předchozí scénáře/exporty zvlášť izolovaně na publikovaném HTML+modulech, nikoli živá produkčníAuth/Firebase. Žádná změna produkčníchdat/migrace; další etapa nezahájena. Nasazení, omezení a návrat:docs/deployment-v4.51.104.md. Hranice, důkazy a návrat: docs/admin-reports-modularization-stage-5.md.

# Čtvrtá etapa modularizace – nasazeno v4.51.103 RC

Dominik,28.10.2026: FederalViewer vlastní pouze čtecí orchestrace diváckého přehledu FC (25s interval, pagehide, pending Promise, generace obrazovky/identity). Výslovné závislosti a tenké core adaptéry; původní tělo a trvalý interval odstraněny bez fallbacku. Odchod/logout zneplatní screen-owned dokončení, neabortuje transport sdílený jinými obrazovkami. Původní CloudRefresh/FederalStatistics/OwnReports/Pushout, turnaje101, cache, datové formáty a PDF zůstávají beze změny. Uživatel potvrdil pouze otevření prázdných Mých hlášení v přihlášené102, nikoli práci s existujícími hlášeními. Po schválení PR42 nasazeno28.10.2026 merge4b66ae068fa86b61b1b4e37c14f25bc3f304c3fc, Pages40759055156success. Veřejná anonymní produkce desktop/mobil/4moduly/FC/navigace ověřena; soukromé scénáře, opožděné odpovědi a exporty odděleně izolovaně na publikovaném HTML+modulech, nikoli živá Auth/Firebase relace. Bez změn dat/migrací. Nasazení, omezení a návrat:docs/deployment-v4.51.103.md. Další etapa nezahájena. Rozsah, oddělené funkční opravy, měření a návrat: docs/federal-viewer-modularization-stage-4.md.

# Třetí etapa modularizace – v4.51.102 RC

Dominik,28.10.2026: pouze vlastní hlášení obrazovky reports mají nový produkční OwnReports controller. Vlastní5000ms interval, pagehide listener a jednu pending promise/abort/generaci; core předává identitu, aktivní obrazovku, autorizaci, transport a původní renderer. Originální loop/load těla odstraněna. Stop na odchodu nebo clear identity, volitelný guarded kontext pro původní legacy read/mirror zápis; ostatní report/admin/transakční cesty beze změny. Společná cache97 a moduly98/99, turnaje101, PDF/PNG/Pushout a test-modular se nepřestavují. Uživatel opravu turnajů na svém zařízení dosud nepotvrdil. Nasazeno28.10.2026 merge95da0953a8e67107df3f045b8a63caffa31211a5 / PR41, Pages40749738579success. Veřejné načtení/ovládání a navigace ověřeny, soukromé Auth/Firebase/scénáře pouze izolovaně na publikovaném HTML+modulech. Produkční data nezměněna; další etapa nezahájena. Nasazení, omezení a návrat viz docs/deployment-v4.51.102.md. Viz docs/own-reports-modularization-stage-3.md. Níže zachovaný předchozí kontext.

# Priorita: oprava zakládání turnajů – v4.51.101 RC

Dominik, 27.10.2026: další modularizace pozastavena. Historická příprava používá paměťový návrh i při chybě localStorage; UI výslovně označí omezenou obnovu. Oddělené formuláře/klíče historických a běžných turnajů a FC zachovány. Hybridy sdílejí existující resolver disciplíny a race-to, nové playoffRaceTo je pouze základ play-off, proměnlivá kola mají přednost; staré turnaje bez pole beze změny. Žádná migrace, Firebase Rules nebo výpočetní změny FC; Nasazeno 27.10.2026 merge93f87324c18aa3694afb46694623ff7e3b2c10c6 / PR40, Pages40580177141success. Veřejný web a běžný formulář ověřeny; soukromá historická správa/kvóta/vytváření zápasů odděleně na publikovaném kódu s mockem. Obnova hesla100 zachována. Produkční data beze změny/migrace. Podrobné nasazení, omezení a návrat viz docs/deployment-v4.51.101.md. Viz docs/tournament-setup-v4.51.101.md. Níže zachovaný stav předchozího nasazení.

# Druhá etapa modularizace – v4.51.99 RC

Dominik,27.10.2026: assets/js/cloud-refresh.js spravuje pouze automatické čtecí appData obnovy přihlášené relace. start/stop/refresh/dispose vlastní interval2500ms, jediný úvodní700ms timeout, visibility/pagehide a právěprobíhající fetch; předawaitautorizace rezervujepromise, stop abortuje a zneplatníepochu. Lokální datovýmerge/cache, sdílený matchesloader a oprávnění zůstávají v core; pollingové tělo a staréflagy odstraněny, původní funkce jsou adaptéry. Clear runtime identity zastaví modul i při offline/logout/tokenfail. Volitelný kontext obnovy tokenu je použit pouze tímto pollerem, aby pozdní credentials/error nepřepsaly novou relaci. Ostatní služby a počáteční read/write merge zatím mají starý životnícyklus. PNGjepriorita,XLSXzachován,PDFUI/knihovny nezměněny; odstraněníPDFjeoddělenýúkol. Nasazeno 27.10.2026 merge b5dc71f76364d29d455303566241579e545a6dcb / PR37, Pages40571675729 success. Veřejná aplikace/moduly/navigace ověřeny; cloudové Auth/lifecycle a soukromé exporty odděleně izolovaně, nikoli živá přihlášená produkční relace. Žádná změna dat/migrace. Viz docs/deployment-v4.51.99.md / PROJECT_STATUS.md. Níže je zachovaný předchozí kontext.

# První produkční etapa modularizace – v4.51.98 RC

Dominik,26.10.2026: čisté výpočty FC a reportové modely jsou v jediném `assets/js/federal-statistics.js`, načteném synchronně před inline core. CommonJS a browser používají stejný zdroj, modul nemá přístup ke globálnímu data/match, DOM, persistence, síti ani časovačům. Původní inline těla odstraněna; explicitní bootstrap vazba bez fallbacku. `assets/pushout-xlsx.js` dál pouze zapisuje společný datový model. Šablony, renderer a exportní controller zůstávají v index.html. Životnost cloudových úloh ani starý test-modular se v této etapě nemění. Opravy runtime cloudové revize, sdíleného čtení stejné identity a levného výběru fixture97 zachovány. Jde o oddělení zdroje logiky, nikoli slib zrychlení výpočtů/PDF. Nasazeno26.10.2026 merge4d7a564a7234912a5c8063cd42b2ae3fed8e166d / PR36, Pages40394978008success. Veřejný modul/verze/soubory/FC ověřeny; A1/A2/B aPNG/PDF/XLSX soukromých zápasů ověřeny odděleně s offline kopií, nikoli živou produkčníAuth. Žádná změna dat/migrace. Stav, omezení a návrat viz docs/deployment-v4.51.98.md a PROJECT_STATUS.md. Následuje zachovaný předchozí kontext.

# Poolčítadlo – společný kontext projektu

Produkce v4.51.97 RC / PR35 nasazena26.10.2026 merge6a57a98e53795a29925b2ce1601fa6903aaddd82, Pages40379170626success. Výkonovéopravy aktivní,produkčnídata bezezměny/migrace. Veřejnýweb/hash/navigace/desktop/mobil aA1/A2/B/PNG/PDF/XLSX soddělenou offline kopiídat PASS. PublikovanéHTML izolovaně plnácache/sdílenéčtení:2novérevizeaplikovanéjen2×,max1souběžnýGETmatches;35přechodů/0chyb. Starýexportnítest aktualizován a celýPASS,mainreleasePASS,Nodejen2známéFAIL+3soukroméSKIP. ZachoványlimityreportB~5s a40MBmimocache; živýcloud/Auth/iOS/hodinovýběh/OBS neověřeny. Viz docs/deployment-v4.51.97.md. Níže následuje historie přípravy přednasazením.


Kandidát97 – výkon26.10.2026:40MBexport překračuje localStorage; cloudový aplikovaný timestamp musí být také v paměti stránky, zatímco persistovaný marker lze posunout jen spolu s úspěšnou cache. Jinak poll2,5s opakuje stejný nákladný merge/render. FCvýběr nejnovějšíchfixture/pravidel série je samostatný levný společný krok, statistiky se počítají až v reportech (A1jen svůj zápas). SouběžnéloadSecureMatches pro stejnou relaci sdílí právě běžícíPromise, žádná trvalá cache. Bez změny sportovníchvýpočtů, cloudovýchdat aFirebaseRules; produkčnícore nenačítátest-modular, plošnýpřesun modulů není k opravě nutný. Naměřené limity aověření viz docs/performance-diagnostics-v4.51.97.md. Nesloučeno/nenasazeno, produkce96.


Produkce v4.51.96 RC / PR34 nasazena24.10.2026 merge3e095d702cb0838aaf4a4aa674540234426209f4, Pages40130394877 success. Čtení původních strků a konzervativní rekonstrukce racků aktivní, bez migrací/zápisů. VeřejnéHTML/assety/desktop/mobil a skutečnéPNG/PDF/XLSX na veřejnéURL s izolovanou offline kopií #9 PASS:SK48/94 %/2/4/lose2,CZ12/86 %/1/4/lose3. StandardníFCvýsledky/metrikystran zachovány. Release success,Nodejen2známéFAIL+3soukroméSKIP. ŽiváAuth/Firebase#9/OBS/iOS/Excel neověřeny. Viz docs/deployment-v4.51.96.md. Níže následuje zachovaná historie přípravy před nasazením.


Kandidát96/PR34 – doplnění rackové historie: při chybějícím kanonickém ledgeru lze ownBreakWins/ownBreakLosses doložit úplným surviving_history řetězcem explicitníbreak+legálnígameball+jednobodovéskóre+přeživšíprefixovésnapshoty. Žádné sčítání snapshotů, ukládání/migrace nebo odhad vítězů z celkového skóre. Existující kanonické racky mají vždy přednost; neúplný/konfliktní řetězec či nepodložené faulové/eso/manuální ukončení zůstane unknown. Skutečný #9 tak prokazuje2/4 proti1/4 a prohry2/3, detaily docs/federal-fixture-9-rack-reconstruction.md. Dřívější konstatování nedostupných rackových výsledků níže je historie první diagnózy před úplným prozkoumáním událostí.


Kandidát v4.51.96 RC / PR #34: shared FC API čte původní explicitní detailedPlay z běžného počítadla i po pozdějším doplnění federalCupLink. Čistý adaptér nepřepisuje data/verzi evidence/fromStart; zachovává partial, deduplikaci, neznámé hodnoty a párové vlastnictví. sequential_batch a strokeCount dokládají pokusy, samotný počet koulí ne. Chybějící rackový ledger nelze nahradit odhadem výher při vlastním breaku. Skutečné před/po zálohy #9 potvrzují změnu pouze vazby a oprava výpočtu dává48/51 proti12/14. Produkční opravu vazby provedl uživatel; aplikace96 zatím není sloučena ani nasazena. Viz docs/federal-fixture-9-statistics-diagnosis.md.


Produkce v4.51.95 RC / PR #33 nasazena24.10.2026 merge48706bd65d383e31b80c67a589fddc4de68e1ce0. Export pro Pushout má pouze Pushout a Metadata, Data notes odstraněn bez přesunu poznámek; interní diagnostika a výpočty zachovány. Přímo na neupravené veřejné URL reálné desktop/mobil stažení XLSX s izolovanou offline kopií Singles#3 PASS;2listy/9hodnot/nezměněnéXML a styly/0Firebase a0zápisů. Mainrelease success, Node207/209 pouze známé dvě chyby shodné s předmerge main. Žádná migrace nebo změna produkčních zápasů. Skutečná Auth/Firebase relace/iOS/Excel neověřeny, viz docs/deployment-v4.51.95.md. Následuje zachovaná historie přípravy a starších vydání.

Kandidát v4.51.95 RC (Dominik,24.10.2026): export Pushout používá výhradně shared federalCalculateMatch API s17metrikami (původní13 + missedPots/drySoftBreaks/foulBreaks/ownBreakLosses). Grafické reporty dál zobrazují původních13. Čistý federalPushoutModel a místní assets/pushout-xlsx.js tvoří přesně2listový XLSX (Pushout/Metadata, bez Data notes a bez přesunu poznámek) pro jeden dokončený uložený zápas; názvy/jména jako text, žádné Auth údaje nebo Firebase zápisy. B&R zachovává stávající return-push/soft konvenci. Doubles jsou páry, Team reprezentace, nikoli osobní statistiky. Nesloučeno a nenasazeno, produkce94. Viz docs/pushout-export-v4.51.95.md.

Produkce v4.51.94 RC / PR #32 nasazena23.10.2026 merge1f3def4e40899323209de29190b1d27c8465a67b. Přesné rovné SVG pouze v A1/A2/B, přehled s cloth PNG a dlaždice beze změny. Veřejné HTML/assety/verze/A2export/desktop/mobil PASS; všechny3reporty a6PNG/PDFpárů na publikovaném kódu izolovaně PASS. Bez změny statistik, migrace nebo produkčních zápisů. Mainrelease success, Node198/200 pouze dvě známé chyby shodné s aktuálním předmerge main. Rozsah a omezení skutečného cloudového A1/B/Auth/iOS/OBS viz docs/deployment-v4.51.94.md. Následující produkční a kandidátové poznámky jsou zachovaná historie.

Produkce v4.51.93 RC / PR #31 nasazena23.10.2026 merge990e68e39688e93f13b67496a753bf729417ea9d. Schválená dlaždice se zlatým pohárem, jemné společné vlajky, jedno tlačítko A2, reporty dostupných hodnot bez hvězdiček/popisků aResafe aktivní; explicitní push out pouze pro stavstolu. Žádná migrace produkčních zápasů. Přímý veřejný smoke/asset hash/A2export a izolované A1/A2/B na publikovaném kódu PASS:Singles#3 SK93 %/14,CZ95 %/38 při zachování interní partial. Aktualizovaný celý evidence-browser PASS; mainrelease success,Node198/200 pouze známé dvě chyby. Omezení produkčníAuth/Firebase/OBS/iOS a přesný rozsah viz docs/deployment-v4.51.93.md. Následující kandidátové poznámky jsou zachovaná historie před schválením.

Doladění kandidáta93 / PR #31: velké vlajky jsou PNG1920×1320 ze společných přesných SVG, s širokými nerovnoměrnými záhyby a měkkým šikmým světlem; bez periodických svislých pásů. Rovná malá SVG beze změny. Generátor scripts/render-federal-cloth-assets.cjs. federal-evidence-browser nyní ověřuje známé sekvenční dokončení8koulí jako8úspěšných pokusů a explicitní nulový push out; všechny jeho ostatní scénáře zachovány a PASS. Produkce92, čeká vizuální schválení, žádný merge/deploy.

Kandidát93 (Dominik): FederalCup reportový formatter zobrazuje dostupná procenta/počty i při partial bez hvězdiček; interní coverage/reasons nemění. Unknown zůstává—, známé0/0 zachováno. Push out podle výslovného pravidla nepřidává statistické poty/pokusy; nové potvrzení žádná/vybrané koule (bezNevím) upravuje jen stůl,9/10 sevrací, fyzická nula seukládá. Neurčenýfaul zůstává interněpartial. Přesné sdílené vlajky/maléploché avelkélátkové, společnétlačítkoA2, dlaždice se samostatnýmpohárem/HTMLtextem aResafe; zachovány13metriky,branding,rozměryexportů. Žádná migrace, neslučovat/nenasazovat. Podrobnosti docs/federal-cup-v4.51.93.md.

Produkce v4.51.92 RC / PR #30 nasazena23.10.2026 merge e98cd9ce1b38af4143b08ac343467c98cee3692c. Explicitní nula RESAFE přežívá prázdná pole vcloudu; bezpečný odvod před MISS ve známé rotaci dává jednu kouli = jeden úspěšný pokus sderived původem. Prevence rychlého dokončení neznámého stolu aktivní. Bez migrace hotových zápasů; původní Team1:5 zůstává nezměněný. Přímý veřejný smoke/verze/asset hash/A2export a izolované scénáře na staženém HTML PASS. Main release success, Node194/196 známé dvě chyby. Rozsah a neověřené produkční Auth/Firebase/OBS/iOS: docs/deployment-v4.51.92.md. Následující kandidátové poznámky jsou zachovaná historie před schválením.

Kandidát92 / PR #30: známá nula explicitních pot/escape/break akcí se ukládá číselně, aby přežila odstranění prázdných polí v cloudu. Chybějící/null údaj není nula. Bezpečný odvod před MISS ve známém přesném rotačním stole dle zadavatele znamená jednu kouli = jeden úspěšný pokus, zachovává inferred_pots / derived původ a entry sequential_inference. Jiné neznámé situace ani historické záznamy se automaticky nepřeklasifikují. Prevence rychlého dokončení neznámého stolu zůstává samostatnou částí. Původní Team1:5 není migrován; samostatný plán cílené opravy a testy viz docs/federal-zero-and-miss-v4.51.92.md. Produkce91, neslučovat a nenasazovat.


Produkce v4.51.91 RC / PR #29 nasazena 23.10.2026, merge98cc286de7f77526c37a7bc706156b33630611c7. Reporty A1/A2/B mají sjednocenou hierarchii Pushout Sports (456×62,32 s lokálním SVG ztmavením) → FEDERAL CUP 2026 → podtitulek. Quick-finish známého stolu eviduje jednu kouli jako jeden úspěšný pokus; bez zpětné migrace hotových zápasů. Veřejné soubory bajtově ověřeny, nepřihlášený smoke/A2export PASS; skutečné cloudové A1/B/statistiky, produkční Auth/Firebase a OBS neověřeny. Node189/191 jen dvě známé modularizační chyby; CI není plně zelené. Podrobnosti docs/deployment-v4.51.91.md a docs/federal-pushout-branding-v4.51.91.md.


Tento soubor je hlavní společný kontext pro vývoj aplikace Poolčítadlo. Slouží jako zdroj pravdy pro Jaroslava, Dominika i jejich ChatGPT asistenty.

Povinná pravidla spolupráce jsou v `AGENTS.md`. Před každou prací čti také `REVIZE.md` a `PROJECT_STATUS.md`; aktuální verze, ověřené nasazení, rozpracované body a výsledky testů se udržují v `PROJECT_STATUS.md`. Tento soubor popisuje dlouhodobý kontext a nenahrazuje aktuální stav.

Každá samostatně nasazovaná funkční i vizuální změna povinně zvyšuje `v4.51.X RC` o 1 podle čerstvého vzdáleného main. Jedno vydání může mít více commitů; čistě dokumentační pokračování verzi nemění. Každé vydání má vlastní úplný záznam v REVIZE.md a aktuální PROJECT_STATUS.md. `node scripts/check-release.cjs --base origin/main` a samostatný CI job Release version and revision ověřují zvýšení verze při změně produkčních souborů, konzistenci všech čtyř aktivních míst a evidenci vydání. Podrobnosti a povinné kontroly jsou v AGENTS.md. Historické záznamy se nepřečíslovávají. CI není samo o sobě ochranou větve; nastavení GitHub branch protection se tímto nemění.

## Repozitář a produkce

Kandidát91 (Dominik): pouze nové rychlé akce se známým 9/10-ball stolem používají předpoklad jedna zbývající koule = jeden úspěšný potápěcí strk (pot/sequential_batch). Zachováno B&R versus dohrávka, actor Team a dvojice Doubles. Unknown stav nemá odhad koule/strku; staré dokončené záznamy se nemigrují. Výpočty se nemění. Reportový formatter sdílí krátké 0/0 / procenta / partial* / —; oficiální procenta/sloupce pouze úplná evidence. Doubles nominace má dva neporušené řádky jmen se škálováním. Detaily a stav nové opravy v docs/federal-quick-finish-v4.51.91.md / PROJECT_STATUS.md. Bez merge/deploy, produkce90.


Aktuální nasazení: v4.51.90 RC z externího merge PR #28, fe696f477d37f1f8ad2c99e242c1d789c746071c. Dne 23. 10. 2026 potvrzen úspěšný Pages deployment, přesná shoda veřejného HTML/assetů a bezpečný nepřihlášený smoke test. Rozsah a neověřené přihlášené funkce jsou výslovně v docs/deployment-v4.51.90.md / PROJECT_STATUS.md. Následující popisy kandidáta zachycují historii před sloučením; formulace bez merge/deploy v nich není aktuálním stavem produkce.


Kandidát 90 – poslední funkční revize (Dominik, 23. 10. 2026): nový zápas má výchozí streamEnabled=false. Uživatel může před startem zvolit overlay i v kompaktním nastavení; rozpracovaná volba je jen sessionStorage draft, po úspěšném startu se vymaže. Rozhoduje uložený příznak konkrétního zápasu, během hry se nepřepíná. Nové zapnuté streamy začínají soon; staré záznamy svůj režim zachovávají a bez příznaku jsou bez streamu. Oddělená běžná synchronizace Livescore zůstává, zatímco OBS stream/users se bez zapnutí nepublikuje. Stream panel je v obou počítadlech až za herními akcemi/UNDO/tempo/rozstřel, před událostmi. URL a izolace UID+matchId neměněny.

Nasazování FC porovnává stabilní participant ID jako neuspořádané dvojice, vypisuje souběžně všechny relevantní chyby Slovenska/Česka a před konečným startem ověřuje aktuální pravidla i shodu připravených ID. Dříve spuštěné zápasy lze stále obnovit. Textová reference docs/federal-cup-2026-lineup-rules.md je přepis pravidel dodaných Dominikem, není originální PDF. Schválené reporty/13 výpočtů a exporty se touto revizí nemění; PR #28 bez merge/deploy.


Divácký Federal Cup od zjednodušení kandidáta 90 (Dominik, 23. 10. 2026) používá výhradně grafické reporty: tabule A2, program A1, soupisky B. A1 tlačítko jen pro dostupný dokončený uložený zápas podle stejného výběru jako dialog, včetně hodnocené série; změna dat mezi vykreslením a kliknutím zůstává chráněná kontrolou dialogu. Ruční výsledek bez detailu či neodehraný zápas nemá A1. Staré detailní statistiky a podkladové agregace existují dál pro ostatní části i admin; viewer nemá jejich listener ani starou týmovou tabulku. Soupisky následují přímo po programu. Grafika a výpočty reportů se tím nemění.


Od finální revize kandidáta 90 (Dominik, 23. 10. 2026) je publikovaný list oddělený od technické nápovědy: PNG/PDF neobsahují interní ID/API/zdrojové výpisy, stručná poznámka a část/— zachovávají informaci o úplnosti. Zdroje, identity a pravidla osobních výsledků/výkonu zůstávají v rozbalovacím details dialogu mimo plátno. Mobilní zoom má vlastní posuvnou oblast, takže ovládací tlačítka zůstávají dostupná. Existující FC vstupy a stabilní identity zachovány, minimálně upraveno jen zarovnání/rozestupy/dotyková velikost. Grafika A1/A2/B schválená, ovládání k revizi; bez merge/deploy.

Finální vizuální iterace stejného kandidáta 90: A1/A2 sdílejí dekorativní SVG rámy a dynamický SVG text skóre s měřením šířky, B vlastní kartu a % VÝHER. Metrika escapeSuccess se v reportech jmenuje Úspěšnost úniků z jistot; oba přejmenované texty nemění vzorce. Titulky a ztmavení/vinětace jsou SVG kvůli shodě náhledu a html2canvas. Fotopodklad, výpočty, herní data, synchronizace i stream beze změny. Podrobné porovnání a aktuální stav v docs/federal-reports-stage-3b.md / PROJECT_STATUS.md.

Etapa 3B stejného kandidáta v4.51.90 RC (Dominik): pevná HTML publikace 1920×1080 podle originálů docs/design-references/federal-cup, samostatný fotopodklad bez dat. PNG klientsky html2canvas, PDF jsPDF s celým stejným PNG, žádný další server/ukládání. Mobilní škálování náhledu nemění exportní rozměry; dekódování assetů/fontů, kontrola přetečení a token generace chrání export při zavření/přepnutí. Podrobná omezení a ukázky docs/federal-reports-stage-3b.md. PR #28 zůstává nesloučený a nenasazený; grafika k vizuální revizi.

Kandidát v4.51.90 RC, etapa 3A (Dominik, 22. 10. 2026): reportové vstupy i dialog výhradně uvnitř Federal Cupu, bez nových reportů ostatních soutěží/profilů/počítadel. Všech 13 herních metrik čte původní match/season API, bez druhého výpočtu. Nový oddělený čtecí součet výsledků celých zápasů používá stejné vybrané fixture a stabilní historické nominace (Singles 1, Doubles 2, Team 5 osob); osobní výkon nadále neobsahuje Doubles strky. Hostitel reportu je explicitní reportHost v konfiguraci, 2026 SK, jiný ročník bez něj bez odhadu. Přepínání pořadí je pouze prezentační, SK zůstává červené a CZ modré. Otevření reportu nic neukládá ani nenačítá ze sítě. Podrobnosti a náhledy: docs/federal-reports-stage-3a.md. Kandidát se zatím neslučuje a nenasazuje; grafika/exporty 3B jsou další etapa.

Od v4.51.89 RC (Dominik, PR #27 sloučen a nasazení ověřeno 22. 10. 2026): interní Federal Cup API rozšířeno na 13 metrik (`jumpShots`, `bankShots` typu ratio). Kanonické `detailedPlay.records` mají přednost před souhrnnými čítači a rackovými kopiemi; rozpory zachovají pouze doložené mezisoučty, nikoli úplný výsledek. Historické samotné čítače nedokládají osobního střelce. Historie strků nově čte uložené Jump/Bank atributy přímo; nevytváří druhý ledger. Zrušení navazujícího dialogu ruší značku, undo obnovuje výslovný stav před strkem a pending značka přežije reload. Bez změn skórování, streamu, Rules či grafických exportů; verze je nasazena, podrobnosti a hranice ověření v PROJECT_STATUS.md. Podrobnosti: docs/detailed-counter-evidence.md a docs/federal-statistics-calculation.md.

Od v4.51.87 RC (Dominik, PR #26 sloučen a produkčně ověřen 22. 10. 2026): streamovaný zápas s tempem může běžet před jeho výsledkem. `deferredLag` zachovává tuto volbu při uložení; do zadání výsledku jsou `turn` a `breaker` null, nevzniká rack ani záznam strku a herní akce i hodiny jsou blokované. Tempo lze zadat/opravit v počítadle, s přenesením jediného lagWin a úvodního breaku a s undo snapshotem. V rozšířeném počítadle opravu uzavře první zaznamenaný rozstřel. Jednoduché počítadlo jednotlivé strky nezná: obsluha před fyzickým breakem potvrdí ZAHÁJIT HRU • UZAMKNOUT TEMPO; potvrzení se ukládá a lze je vrátit přes UNDO. Před potvrzením nelze přičítat body. Bez streamu zůstává původní postup, včetně povinného tempa před startem Federal Cupu.

Payload přidává `counterMode`, `lagPending`, `breakerKnown` a nullable skutečné indexy `turn`/`breaker`. Jednoduchý overlay zvýrazňuje skutečného rozstřelujícího aktuálního racku s BREAK; plný zachovává U STOLU podle tahu. Chybějící/neplatná strana neznamená levého hráče. Starší payload bez counterMode zachovává plný režim, pokud obsahuje platný tah. Nové URL mají cache parametr v=14, UID+matchId ani jejich životnost se tempem nemění; staré explicitní a UID-only URL nadále používají izolaci PR #25. Slot stream/users/UID, Rules, oprávnění a čtyři režimy se nemění. Obsluha jednoduchého počítadla musí potvrdit zahájení před fyzickým breakem; bez jednotlivých strků tento okamžik aplikace nepozná. Verze je nasazena; podrobnosti ověření a zbylá omezení jsou v PROJECT_STATUS.md.


- GitHub: `bcrybarna-oss/BC-Rybarna-Scoreboard`
- Produkční větev: `main`
- Hlavní produkční soubor: `index.html`
- Aplikace je v současnosti převážně jedna velká HTML aplikace s JavaScriptem a CSS přímo v `index.html`.
- Změny v `main` mohou ovlivnit reálné používání aplikace.

Doporučený workflow:
Výslovný požadavek zadavatele na přímou práci v main má přednost; i tehdy platí kontroly vzdálených změn, testy a dokumentace podle `AGENTS.md`.
1. vytvořit vlastní branch,
2. implementovat změnu,
3. otestovat desktop i mobil,
4. vytvořit Pull Request,
5. projít diff,
6. až potom merge do `main`.

## Vizuální styl

Poolčítadlo používá černo-zlatý design. Logo Poolčítadla funguje jako Home. Mobilní spodní navigace se během přípravy a samotného hraní zápasu automaticky skrývá, aby nepřekážela.

## Účty, role a Firebase

Aplikace používá Firebase Authentication a Firebase Realtime Database. Od v4.51.100 RC je v přihlašovacím dialogu ZAPOMENUTÉ HESLO?, které anonymně požádá Firebase Authentication o PASSWORD_RESET pro zadaný e-mail, aniž by zasahovalo do existujícího UID, hráčského profilu, historie, oprávnění či zápasů. Odpověď neodhaluje existenci účtu a chyby sítě/limitů se sdělují zvlášť.

Role:
- `player`
- `club_admin`
- `system_admin`

Bezpečnost:
- SYSTEM ADMIN se nesmí dlouhodobě ukládat do `localStorage`.
- Admin refresh token se drží pouze v `sessionStorage`.
- Staré admin tokeny z `localStorage` se při načtení odstraňují.
- Běžní hráči mohou mít dlouhodobější přihlášení.
- Role se nesmí přenášet přes URL.
- Běžný hráč nesmí zapisovat globální `/appData`.
- Cizí aktivní zápas nesmí být editovatelný.

## Hráčské profily

Registrovaný účet může být propojený s hráčským profilem. Podporováno je převzetí existujícího profilu, vytvoření nového profilu a zpětné propojení historických výsledků. Sekce Hráči odděluje Profil a Historii zápasů.

## Herní režimy

- 8-ball
- 9-ball
- 10-ball
- 14.1 nekonečná
- Ghost 8/9/10-ball
- Solo 14.1
- Vítěz na stole pro 3 hráče
- turnajové zápasy

Klasické zápasy podporují Race to, střídavý/vítězův rozstřel, tempo, shot clock, extension, 3-foul rule, faul, faul z breaku, dry break, soft break, safe, miss, runout, break & run, BIH, undo a evidenci konkrétních koulí u 9/10-ball.

## Statistiky a PDF

Od v4.51.83 RC používá společné detailní počítadlo 8/9/10-ball model detailedPlay se strukturovanými záznamy strany, racku, náběhu a známého aktéra. Běžné potopení, break a foul pots jsou oddělené; souhrnné doplnění neudává přesný počet strků. Jistota má vazbu na jednu reakci/únik včetně RESAFE. Jump/bank jsou přepínače jednoho strku s úspěchem/pokusy. MISS nemá důvod ani automatickou jistotu; 2-Way a nechtěná jistota zůstávají pouze v historických statistikách. Odhad nižších koulí používá pouze aktuální náběh v 9/10-ball a při nejistotě nabízí opravu stolu. Starší zápasy nemigruje a chybějící nová evidence je neznámá, nikoli ověřená nula. Team zaznamenává hráče racku, Doubles pouze známou dvojici. Jednoduché počítadlo, 14.1 a Ghost nový model nepoužívají. Podrobnosti, testy a limity jsou v docs/detailed-counter-evidence.md; skutečný stav vydání v PROJECT_STATUS.md.

Po zápase se zobrazuje detailní statistický přehled a PDF REPORT.

Sekce Statistiky obsahuje mimo jiné:
- ELO
- zápasy, výhry/prohry, racky
- break statistiky
- dry/soft break
- faul z breaku
- koule z breaku a průměr
- esa
- break & run
- dohrávky
- jistoty
- úspěšnost jistot
- úspěšnost úniků
- RESAFE
- statistiky 14.1
- vzájemné zápasy
- turnajové statistiky

Má vlastní PDF REPORT.

Sekce Moje statistiky má filtry CELKEM / 8-ball / 9-ball / 10-ball / 14.1 a také vlastní PDF REPORT.

PDF používá `html2canvas` a `jsPDF`.

Exportní tlačítka EXPORT PDF v historii, detailu zápasu, Statistikách a Moje statistiky otevírají společný `openPdfExportDialog`. PDF se pro otevřené okno připraví jednou. Sdílet PDF předává připravený File do systémového sdílení přímo z kliknutí uživatele; Uložit do zařízení samostatně stahuje stejný blob přes `savePdfBlob`. Sdílení nesmí nahradit uložení. Okno zůstává otevřené po obou akcích i jejich zrušení/chybě; zavírá se tlačítkem Zavřít nebo Escape. Pokud není dostupné sdílení souborů, dialog je vysvětlí a ponechá uložení. Textové sdílení jiných částí aplikace je samostatné. Ověření skutečných systémových dialogů, mobilních prohlížečů a nativních aplikací eviduje PROJECT_STATUS.md.

## Ghost

Ghost používá:
- 2 body = čisté dohrání
- 1 bod = dohrání s BIH
- 0 bodů = nedohráno

Sleduje se také dry break, soft break, faul z breaku, eso, koule, na které hráč skončil, a historie racků. Ghost statistiky se nemají míchat s běžnými zápasy.

## 14.1

14.1 má vlastní logiku: skóre, high run, innings, průměr na náběh, MISS, SAFE, fauly, trestné body a 3× foul penalty. Solo 14.1 má vlastní oddělené statistiky.

## Turnaje a série

Podporované formáty zahrnují skupiny, DKO, SKO, švýcarský systém a kombinované formáty.

Turnaje mohou mít:
- skupinovou část
- play-off
- různé disciplíny
- Race to
- pořadí
- dělená místa
- historické výsledky

Je možné zpětně přidávat již odehrané turnaje včetně detailních výsledků.

Od v4.51.81 RC má kompletní historické zadání do série také strukturovanou ruční přípravu skupin/SKO/DKO a skupin → pavouk. Ukládá se jako samostatný zabezpečený turnaj s historicalStructure a vazbou na sérii; rozpracovaný stav nepřináší body. Používá stejné generátory, postup a bodování jako běžné turnaje, pouze bez počítadla/statistických/LIVE zápisů. Podrobnosti, původní pravidla Lounské série, potvrzování dopadu oprav a testy popisuje docs/historical-structured-entry.md. Pro více samostatných skupin bez pavouka je po potvrzení Dominikem povinné ruční konečné pořadí. Původní historické ruční zápasy a pořadí zůstávají alternativou; stará data se nepřepisují.

Nabídka kritérií historické přípravy přebírá options z běžného formuláře `tournamentGroupAdvanceTieRule`: Body / skóre ve skupině (`points`, výchozí), Vzájemný zápas (`head_to_head`). Obě používají původní `groupStandings`; penalty jsou volitelně zapnuté, výchozí vypnuté. Sjednocení popisků nemění uložená pravidla ani dokončené výsledky. Stav nasazení eviduje PROJECT_STATUS.md.

V sekci Série turnajů má být tlačítko `NOVÁ SÉRIE`, ne `Nový turnaj`.

Lounská tour může používat umístění, celkové skóre, vzájemný zápas a dělená místa.

## Liga Sever

Liga Sever má samostatnou logiku pro týmy, zápasy doma/venku, disciplíny, rozhodující dvojice, kapitány, potvrzení výsledků a tabulku ligy.

## Turnajový kalendář

Registrovaný uživatel může zveřejnit flyer, datum, místo, informace, výhry, kontakt a kapacitu. U podporovaných turnajů může být registrace přímo přes Poolčítadlo. Počítá se i s mezinárodními turnaji.

## Pořadatelé turnajů

Turnaj může mít více manager UID. Hlavní pořadatel může přidat dalšího uživatele, který může turnaj spravovat.

## Výzvy k zápasu

Hráči s propojenými účty si mohou posílat výzvy obsahující soupeře, disciplínu, Race to, datum, čas, místo, poznámku a veřejnou/soukromou viditelnost.

Soupeř může:
- přijmout
- odmítnout
- navrhnout jiný termín

Přijatý zápas lze spustit přímo z výzvy.

Na homepage se zobrazuje počet nových výzev, domluvené zápasy a nejbližší zápas.

Plánovaný další krok je centrální centrum upozornění přes zvoneček vpravo nahoře pro nové výzvy, protinávrhy termínu, přijetí/odmítnutí a později další typy notifikací.

## Livescore

Aktivní zápas se publikuje jako veřejný LIVE stav. Veřejný payload nesmí obsahovat celý interní stav zápasu. Může obsahovat jména, skóre, disciplínu, Race to, stav hry a průběh skóre. Cizí rozehraný zápas je pouze ke sledování.

## Stream

Od v4.51.86 RC je OBS adresa vázána na UID + matchId (query i hash), bez automatického hledání cizího streamu. UID-only staré URL se po prvním platném zápase připnou a vazbu uchovají; pro další zápas se používá jeho nová konkrétní URL. Výpadek, jiné matchId nebo stáří 20 sekund znamená nedostupnost. Publikace zůstává na původním stream/users/{uid}, tedy souběh dvou zápasů stejného účtu může snížit dostupnost, ale nesmí převzít obraz. Vymazání streamu kontroluje matchId a ETag/If-Match. Oprávnění se nemění; návrh serverového canStream čeká na schválení. Omezení kompatibility, přesný test a postup pro OBS: docs/stream-isolation.md. PR #25 sloučen a nasazení ověřeno 22. 10. 2026 po Dominikově potvrzení, že přenos neběží; starý otevřený OBS zdroj vyžaduje obnovení.

Od v4.51.85 RC mají jednoduché i rozšířené počítadlo jediný společný panel LIVE / PAUZA / BRZY ZAČÍNÁME / KONEC. Viditelnost určuje pouze streamEnabled, nikoli counterMode. Panel používá původní setStreamMode, publikaci do stream/users/{uid} a původní overlay.html, bez změny protokolu nebo skórování.

Existuje overlay, livescore, obrazovka pauzy a QR kód odkazující na Poolčítadlo. Pauza funguje přímo v aplikaci.

## Administrace

Administrace obsahuje například:
- žádosti o převzetí profilu
- registrované účty
- správu hráčů
- správu zápasů
- správu turnajů
- migrace databáze
- bug reporty
- slučování duplicitních profilů
- opravy profilů
- zálohy dat

JSON export/import byl přesunut ze Statistik do `Administrace → Záloha dat`. Mazání zápasů má být pouze pro administrátora.

## Homepage

Moderní dashboard obsahuje branding Poolčítadla, metriky, rychlé vstupy, žebříček, poslední zápasy, výzvy a domluvené zápasy. Admin sekce se zobrazuje pouze oprávněnému adminovi.

## Pravidla pro další vývoj

Při každé změně:
1. najít existující implementaci,
2. pochopit její datový tok,
3. nevytvářet druhou paralelní implementaci stejné věci,
4. využívat existující helpery,
5. držet konzistentní názvy,
6. testovat desktop i mobil,
7. počítat se staršími uloženými daty,
8. zachovat zpětnou kompatibilitu,
9. ověřit, kdo smí data číst a zapisovat,
10. u Firebase funkcí ověřit vlastnictví objektu a oprávnění.

## Důležitý princip

Poolčítadlo už není jen počítadlo skóre. Je to platforma pro zápasy, hráče, statistiky, turnaje, ligy, výzvy, livescore, stream a komunitní kalendář.

Každá nová funkce má zapadnout do existujícího systému a nemá zbytečně duplikovat už existující řešení.

## Pro ChatGPT asistenty

Při práci na tomto repozitáři:
- nejdřív si přečti tento soubor,
- potom si načti relevantní část `index.html`,
- nedělej zásadní refaktor bez výslovného zadání,
- netvrď, že je něco implementované, dokud změna není skutečně commitnutá,
- při větších úpravách preferuj branch + Pull Request,
- u bezpečnostních změn buď konzervativní.

## Dokončená a nasazená etapa evidence Federal Cupu – v4.51.84 RC

PR #21 sloučen 21. 10. 2026, nasazení v4.51.84 RC ověřeno; etapa 1 uzavřena. Registr účastníků má náhodná neměnná ID, samostatné pořadí a historické snapshoty. Singles/Doubles používají federalEvidence.racks, Team nadále jediný federalTeam.racks. Kanonické strky jsou detailedPlay.records, rackové kopie se nesčítají. Nové FC strky mají evidenceVersion 2, účel a známé/neznámé útočné pokusy i původ potopení; coverage se posuzuje podle ukazatele. B&R zachovává současná pravidla. Staré identity a chybějící statistiky se automaticky nedoplňují. Viz docs/federal-statistics-evidence.md a aktuální stav v PROJECT_STATUS.md.

Doplnění revize PR #21 (21. 10. 2026, Dominik): Konfigurace FC používá výchozí snapshot + atomický ETag/If-Match zápis; obecný appData upload zachová serverový Federal Cup. Obnovení zápasu a render nic neukládají ani nevytvářejí ID. Draft soupisky drží všechny řádky a identity, konflikt vyžaduje obnovení. Řídké RTDB objekty zachovávají indexy. Servisní opravy skóre mají trvalé serviceChanges s oddělenou úplností racků/útoku/koulí a snapshotem undo před opravou. Dvouklientové testy v docs/federal-statistics-evidence.md. Nejde o distribuovaný zámek fixture či editace jednoho zápasu. Produkce, Firebase Rules, report ani rozdělení CI se nemění.

## Výpočetní etapa 2 Federal Cupu – v4.51.88 RC (nasazena a ověřena 22. 10. 2026)

Interní čisté funkce federalCalculateMatch a federalCalculateSeason v nynějším index.html počítají 11 metrik ve společném kontraktu numerator/denominator/count/value/coverage/reasons/components. Zdroje jsou kanonické strky, skutečné racky a průkazné souhrnné nebo rozdílové čítače. Příspěvky Team hráčů se nevydávají za další samostatný týmový výkon; Doubles se jednotlivcům nepřipisuje. Roční agregace vybere jeden dokončený detail na fixture před ručním výsledkem a sčítá zlomky před dělením, respektuje ročník a stabilní ID. Neprovádí zápisy, migraci, čtení globálního stavu ani nový veřejný report/PDF. Přesný kontrakt, 11 vzorců, neúplnost a referenční příklady v docs/federal-statistics-calculation.md. Staré prezentační statistiky a herní pravidla se v této etapě nepřepojují.

Opravy revize PR #22 (Dominik, 22. 10. 2026): osobní Team výpočet přenáší původní detailed coverage; validuje shotIds proti původním kanonickým records i po omezení na racky hráče. Kompatibilní rack.shots není náhradním zdrojem. Neúplnost má rozsah metriky/strany/hráče a pokračuje do ročníku. Známé rackové countery se sčítají i při chybějícím jiném racku, partial má value=null; úspěšné breaky odvozené ze subtraction se nejdřív posuzují po racku. Identické duplicity se nezapočítají dvakrát, konfliktní ID se nevydává za známý strk. Integrace aktuálního main zachovává odložené tempo a streamovou izolaci; rezervovaný break se do provedených nepočítá. Viz docs/federal-statistics-calculation.md a trvalé integrity testy. Žádná nová prezentační nebo exportní etapa.

Etapa 2 uzavřena: PR #22 sloučen jako cc3c78959779c02a21fea222524ce7a187145cad, Pages a veřejná shoda obou HTML v4.51.88 RC ověřeny 22. 10. 2026. Veřejný výpočetní zdroj odpovídá referencím všech 11 metrik a třem opraveným regresím. API zůstává interní; nové reporty a PNG/PDF vyžadují další zadání. Podrobné důkazy, CI se dvěma známými preview selháními a omezení produkční kontroly jsou v PROJECT_STATUS.md/REVIZE.md.

## Kandidát94 – vlajky v exportech

Pouze reportFlag pro A1/A2/B používá společné přesné rovné SVG přímo, bez cloth deformačního filtru/předrasterizovaného PNG. Přehled ponechává cloth PNG. PNG1920×1080 a PDF16:9 se stejnými lossless pixely, bez změny layoutu/statistik. Nesloučeno/nenasazeno; produkce93. Detaily docs/federal-report-flags-v4.51.94.md.

Při foreground v Livescore, jeho otevřeném detailu a Federal Cupu ponecháváme původní úplné čtení: activeLiveMatches kombinuje stream s chráněnými aktivními /matches snapshoty, takže samotné odebrání položky streamu nestačí k odstranění starého rozehraného záznamu. Jejich optimalizace vyžaduje samostatnou analýzu; běžná správa turnaje tyto cesty neotevírá.
