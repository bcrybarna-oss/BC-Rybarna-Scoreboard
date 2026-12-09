# Dokončení zápasu – kontrakt 10f2a-2 / v4.51.143

Zadavatel Dominik, 9. 12. 2026. Základ origin/main7015cb4e15180c09054df832604016a77bc2629c/v142 (merge PR94). Oprava M8/M9, bez MatchesWriteRepository,10f2b/10f3, produkčního I/O a změny serverových Rules/schématu. PR93/14.1 zůstává samostatný nedotčený draft.

## Primární výsledek

persistFinishedMatch() vrací sdílenou Promise s {entry,done,persistenceError,current}. entry je kopie lokální stvrzenky, current ověřuje původní runtime identity context; do storage ani exportu se funkce neukládá. Všichni tři produkční konzumenti (winnerClose, matchStatsClose, autoFinalizeTournamentMatch) používají explicitní done. Nejde o truthy náhradu původního booleanu.

| entry.primary.state | Důkaz | Chování |
| --- | --- | --- |
| NOT_COMMITTED | Match fetch nebyl zahájen, nebo přišlo jednoznačné odmítnutí400/401/403/404/412/422. | Žádný automatický retry. Lze výslovně obnovit místní hru až po ověření její kopie a bezpečném uvolnění evidence. |
| COMMITTED | Přijatý HTTP2xx primárního PUT. | JSON decode, místní cache, soutěž nebo cleanup tento stav nemění. |
| UNKNOWN | Fetch mohl odejít; chybí jednoznačný ACK, případně přišla neurčitá serverová chyba (včetně5xx). | Žádný druhý dokončovací PUT, automatické odemčení ani autosave. Pouze kontrola a export. |

sendStarted rozlišuje předodesílací odmítnutí od překročení hranice fetch; není důkazem doručení paketu. UNKNOWN se zapisuje a ověřuje ještě před voláním fetch. Pád přesně mezi tímto zápisem a fetch může po reloadu konzervativně ponechat UNKNOWN i bez skutečného odeslání. Síťový TypeError/Abort/offline po zahájení fetch není důkaz neprovedení. Odeslaná operace není změnou účtu odvolaná.

secureMatchRequest má pouze volitelné důkazové callbacks writeEvidence.sending/responded. Původní HTTP endpointy, metody, hlavičky, body a chyby ostatních volajících zůstávají. U dokončení saveSecureMatch zachová úspěch po HTTP2xx i při vadném JSON; publikuje přesnou odesílanou kopii a zaznamená decode diagnostiku. Běžné ne-dokončovací volání si ponechává původní decode error contract. Existující serverWriteConfirmed z PR94 nadále znamená skutečný ACK, nikoli odhad z GET.

## Oddělené kroky a životnost

entry.stages má local, tournament, league a cleanup. Hodnoty NOT_RUN/RUNNING/OK/MEMORY_ONLY/FAILED/UNKNOWN popisují pouze daný krok. RUNNING po reloadu je nedokončené potvrzení, nikoli pokyn něco zopakovat. local může být MEMORY_ONLY pro celý archivní DB cache, i když samostatná obnovitelná kopie dokončení byla před PUT ověřena. Velký archiv se kvůli této kopii nezapisuje.

Po COMMITTED následuje turnajový fresh read + původní ETag/If-Match write, případně původní ligová operace a poté cleanup. Chyba/412 zastaví další kroky, uchová stvrzenku a uzamčený zápas; nevrací se k playing. HTTP odmítnutí etapy se odlišuje od neurčitého výsledku. Žádné automatické opakování neatomického match+soutěž workflow.

done=true vyžaduje potvrzený primární zápis, všechny potřebné kroky a ověřené odstranění vlastní lokální stvrzenky. Nepotřebné soutěžní kroky zůstávají NOT_RUN. Úspěšné lokální kopie se neuchovávají jako druhý archiv. Konzumenti po opuštění zápasu uvolní i runtime job; test30cyklů prokazuje návrat na0 jobů. Nedokončené záznamy nemají TTL ani automatické mazání.

Cleanup mění jen aktivní mapový záznam a ukazatel konkrétního dokončovaného ID, ověřuje readback a nepřepisuje ukazatel jiné nově otevřené hry. Nedohraný výsledek si zachová původní resumable kopii, statistiky a UNDO, včetně původního odstranění události ručního ukončení. Nejde o změnu obecných D5 storage funkcí. Heartbeat/časovače a navigace novější hry se nevypínají. Úspěch odstranění LIVE a existujícího podmíněného stream cleanupu se samostatně kontroluje, jejich transportní protokoly se neposilují.

Po pádu mezi úspěšným cleanupem nedohraného zápasu a odstraněním stvrzenky lze ručně zvolit POKRAČOVAT V NEDOHRANÉM ZÁPASE. Je to povoleno jen pro COMMITTED + incomplete + cleanup OK, po ověření původní resumable kopie; nevytváří druhý dokončovací PUT. UNKNOWN ani potvrzený kompletní zápas tato akce neodemkne.

## Lokální formát a oddělení účtů

Jediná app-owned MatchCompletion instance vlastní stvrzenky a in-process single-flight; není to nový datový transport zápasů. LocalPersistenceRepository má čtyři úzké raw operace navíc: listCompletionIds, readCompletionRaw, writeCompletionRaw a removeCompletion. Původních13 raw metod zůstává beze změny. Nový modul nemá cloud, credentials, DOM, listenery, polling ani retry.

Každý pokus má samostatný klíč bc_rybarna_match_completion_v1:<náhodné lokální UUID>. Neexistuje společný přepisovaný index ani pole všech kopií. Jiný pokus proto nepřepíše nebo nesmaže tuto kopii. Před PUT se ověřuje přesná shoda setItem/getItem celého záznamu. Poškozený/nečitelný záznam se automaticky nepřepisuje ani nemaže. Když není dostupná bezpečná lokální kopie nebo UUID, před PUT se zastaví a zůstane možnost exportu z paměti.

Záznam obsahuje výhradně version, attemptId, id, owner {uid,profileId}, createdAt, úplný snapshot odesílaného herního modelu, primary {state,sendStarted,httpStatus}, stages a omezenou diagnostiku. Metadata se skládají explicitně; session tokeny, refresh tokeny, hesla ani objekt Auth nejsou součástí. Neznámá herní pole snapshotu se zachovávají. Lokální metadata nejsou přidávána do snapshotu, data.matches, appData ani žádného Firebase payloadu.

Single-flight a blokace opakování používají vlastníka UID + globální matchId; změna profilu nesmí obejít starý UNKNOWN. Původní profil zůstává auditním údajem. Stará generace nesmí odesílat další požadavek ani publikovat/cacheovat/UI působit do nové relace. Přijaté ACK staré operace může zůstat důkazem v jejím runtime objektu; do storage nové relace se nezapisuje. Disk pak může zůstat konzervativně UNKNOWN. Po reloadu je nutný aktuálně přihlášený, ověřený vlastník a současné oprávnění k zobrazení snapshotu; uložená role či profil neslouží jako autorizace. Účet B nevidí kopie A a může dokončit jiný zápas. Stejný globální matchId s nevyřešeným pokusem jiného účtu se na daném zařízení znovu neposílá.

## Plné úložiště, reload a export

Při quota/denied/readback chybě před PUT zůstává NOT_COMMITTED a0 match požadavků. Nehlásí se úspěšná záloha. Po zahájení PUT nezdařená aktualizace stvrzenky nemaže předchozí kopii ani důkaz ACK v paměti. Po reloadu se využije poslední skutečně uložený stav; není-li tam ACK, zůstane UNKNOWN. Žádná automatická změna na playing. Nečitelný inventář evidence blokuje i obnovení/ukládání playing kopie, protože bez přečtení nelze vyloučit nejasné dokončení. Obecné pokračování/UNDO/časovače/autosave jsou pro nevyřešené ID blokované, sportovní výpočty a UNDO snapshoty se nemění.

Dialog a trvalé upozornění jsou oddělené podle identity. EXPORTOVAT LOKÁLNÍ KOPII vytváří JSON se snapshotem a stvrzenkou; obsahuje osobní údaje hráčů, UID a statistiky. Hláška potvrzuje jen vyžádání stažení, nikoli uložení souboru do zařízení. Selhání exportu zůstává viditelné. Dočasný anchor se odstraní a object URL se uvolní se zpožděním60s; již zahájené stažení se neruší změnou relace.

NOT_COMMITTED lze vrátit ke hře pouze explicitním potvrzením, po ověření nové resumable lokální kopie a zrušení právě tohoto bezpečně ukončeného pokusu. Čekající operace, nejasná záloha, cizí pokus ani UNKNOWN takto uvolnit nelze. Nejde o automatický retry. Není povolené uvolnění starým NOT_COMMITTED dialogem, pokud mezitím přišel ACK či operace stále čeká.

## Ruční řešení částečného výsledku

PROHLÉDNOUT SERVEROVÝ ZÁZNAM spustí jen cílený autorizovaný GET /matches/{id}; zobrazí obsah bezpečně jako text pro ruční porovnání s exportovanou kopií. Porovnejte vlastníka, status, endedAt/updatedAt, skóre, strky/undo, soutěžní link i neznámá pole. Pořadí JSON klíčů nebo RTDB reprezentace null/array nejsou identitou operace. Lokální attemptId se na server neposílá; ID/čas/content shoda tedy není stvrzenkou konkrétního původního PUT. Absence, rozdíl ani shoda nevyvolá verified, změnu UNKNOWN, další PUT či automatický rollback.

U potvrzeného match + neprovedené soutěže používejte ruční aktuální obnovu soutěže a srovnání s uloženým match snapshotem; při konfliktu připravit samostatně schválenou cílenou opravu. Automatické opakování jen soutěžní části není nabídnuto: turnajový CAS vyžaduje aktuální model a řešení případné jiné opravy, liga navíc může mít optimisticky nastavenou místní done větev před chybou zápisu. Lokální náhled turnaje/ligy proto není důkaz cloudového potvrzení. Nic se nevrací na server ani se neodhaduje podle místního pořadí.

## Ověření a omezení

- Přesný main7015cb4 a SHA256 původního indexu ab5093664a328dd28e0a0970d512622193a51c57bf4b5031f15865ba2aa626e2; neměnné původní funkce jsou ve fixtures/match-finish-main-7015cb4.json. Před změnami byla čistá tracked větev, starší untracked output/ se nepřebírá do PR.
- 62 nových cílených Node: baseline M8/M9 skutečně odemkne/autosave po potvrzeném serverovém zápisu, kandidát musí zůstat COMMITTED/UNKNOWN bez odemčení. Úspěch, HTTP401/403/412/5xx, Auth/network/decode,24 identity×phase kombinací,20 souběžných volání/1PUT, místní read/write/readback chyby, reload, per-attempt kopie mezi instancemi, explicitní NOT_COMMITTED/incomplete obnova, nový zápas/ukazatel/heartbeat a opožděná navigace. Stávající PR94 reprodukce zachovány; jen jejich očekávaný výsledek M8/M9 a návratový objekt byly aktualizovány podle zadání.
- Browser skutečné aplikace1440/390/320: UNKNOWN, skutečně stažený a načtený JSON, chyba exportu, GET nemění výsledek, reload/oddělení A/B, quota/denied0PUT, tournament412, decode200, explicitní incomplete pokračování po selhání odstranění stvrzenky a reloadu, neporušené rozměry a0 JS chyb. Soutěžní adaptéry jsou pro UI scénář mockované; existující tournament-targeted-refresh Node nadále ověřuje skutečný ETag writer s mockovaným serverem.
- Produkční Node754 PASS/0 FAIL/3 SKIP; release gate a diff-check PASS. D4, PR94 identity/state baseline/candidate, skutečný reload/recovery a manual/auto Auth mock, mobilní disciplíny/solo14/preview i všechny3 streamové browser regrese PASS. Finální GitHub CI se vykazuje v PR. Živé Auth/Rules ani fyzické telefony nejsou ověřeny mocky. Tři podmíněné soukromé FC exportové kontroly zůstávají SKIP; experimentální dvě identity vady a historický audit žurnálu se nevydávají za produkční PASS.

M7/M15/M16 zůstávají otevřené. Známé právě probíhající lokální zálohy se při dokončení vypořádají před finálním PUT, čekající GET už nesmí začít playing PUT a ztracené ACK během vypořádání zablokuje dokončení. To neřeší starší nejasné požadavky, jiné klienty/zařízení ani serverovou atomickou ochranu. Lokální stvrzenky nešifrují origin storage a nezaručují zachování po smazání dat prohlížeče/zařízení; slouží stejnému důvěryhodnému zařízení jako současná recovery. Per-attempt klíče chrání kopie, nejsou serverovým zámkem nebo idempotency protokolem. Bezpečné UNKNOWN opakování a soutěžní konflikty zůstávají samostatné rozhodnutí.

Návrat: revert celého PR v novém vydání bez vracení serverových dat. Nové lokální klíče nemazat; starší klient jim nerozumí a neumí blokovat UNKNOWN, proto před návratem uchovat/exportovat všechny nevyřešené kopie a nepoužívat starý klient k pokračování těchto ID. Bez automatického rollbacku dat. 10f2b není zahájena ani tímto obecně bezpečnostně odblokována.

Testovaný kandidátní index SHA256: `3865172100f72af58e2c5664c44bc2f70a84cc9199d5a6d909ed62ab9da46741`; nový modul SHA256: `615999ebe3bfb0e79359c0d5c80347aaf2f39d840d903c9d3a2c1e8499b4a1af`. Jde o hashe LF zdrojů před Git commitem; Git SHA kandidáta a CI budou v PR.
