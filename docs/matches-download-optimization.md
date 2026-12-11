# Menší přenos archivu zápasů — v4.51.158

Zadavatel Dominik, 11. 12. 2026. Kandidát, bez merge/deploymentu.
Baseline `38a7848180839baa3496863046d0a59870641c1f` / v4.51.157 po PR110.
Tracked zdroje před prací čisté; existující output/ nepřibrán. Soukromý export pouze čten lokálně, žádné produkční Firebase operace.

## Příčina a hranice

loadSecureMatches → MatchesLoadController → MatchesReadRepository.readCollection načítal celý /matches při každé sekvenční obnově. Single-flight slučuje souběh, nikoli další obnovy. Tento archiv je dominantní: lokální kopie284 záznamů má47 071 425B kompaktního JSON; appData5 468B, tournaments357 347B, stream2 742B. Nejde o nový živý inventář nebo potvrzení aktuálního serveru.

Konkrétní konzumenti a spouštěče:
- Přihlášení / profilové workflow: players → matches → tournaments. Měření používá syntetickou ověřenou relaci a skutečný loadSecureMatches, nikoli živý Auth.
- Home: refreshModernDashboardCloud načte players + matches + tournaments mimo kontext vybraného turnaje; v jeho kontextu již používá cílený turnaj (optimalizace PR75 zachována). Také původní bootstrap150/1800ms.
- Results a openResultsSection(history/results-tournaments/results-series): další archivní read; otevření historie znovu je další read.
- Stats/my-stats: běžné vykreslení využívá načtený archiv, v kontextu vybraného turnaje showScreen výslovně obnovuje archiv.
- LIVE: vstup přidává matches/tournaments a vlastní čtení /stream/liveMatches. LivescoreReader si dále ponechává1s tick, obnovu viditelného přehledu/detailu a15s kontrolu mimo něj; veřejná LIVE data nemají UNDO archiv.
- Federal Cup viewer: existující25s obnova pollCloudData + loadSecureMatches. Bez změny frekvence; také zde opakované nezměněné archivní čtení využije ověření ETag.
- Globální appData: původních30s + okamžité načtení/akce; řetězené refreshSecureSeriesView/refreshSecureFederalConfig beze změny. Tato malá větev v dostupné lokální kopii není největší přenos.

Neoptimalizují se jiné endpointy, modely, intervaly ani jejich chybové výsledky. Soukromá data se nezveřejňují.

## Implementace a správnost

Jedna app-owned repository drží nanejvýš jeden úplný immutable UTF-8 snapshot syrového JSON v RAM. Controller předává scope celé generační secureSeriesIdentity + vlastní write revision. Publikované mutable modely nesdílejí snapshot. Před každou další obnovou repository autorizuje, ověří context a provede GET se stávajícím timestamp/no-store a X-Firebase-ETag:true, print=silent. Shodný ETag v204 odpovědi dovolí nové JSON dekódování úplných dat. Změna vyžaduje plný GET; žádné TTL nebo spoléhání na pouhé stáří cache. Cíl URL se sestavuje až po Auth/guardu.

První načtení, reload, jiná relace/generace/role/profil/verified a confirmed write revision jsou plný GET. Dosavadní write/confirmation invalidace se nemění. Změna z druhého zařízení se zjišťuje při každém readu, i když jde jen o změnu existujícího záznamu. Guardy platí před dispatch i po odpovědi/JSON/cache decode; starý finalizer neuvolní novější single-flight. Starý read nedokáže přepsat potvrzený zápis/DELETE. By-id transport nezměněn.

HTTP/Auth/network/JSON chyby se neskrývají použitím starých dat. Missing ETag znamená plný GET, nikoli potvrzení čerstvosti. Selhání volitelné paměťové alokace pouze vypne reuse; úspěšný cloud read nadále pokračuje. Žádné tokeny v cache scope/diagnostice, persistence, retry, listener nebo timer. MatchCompletion/recovery/UNDO i repair PUT a potvrzení zůstávají původní.

Firebase dokumentuje [GET print=silent /204 a ETag](https://firebase.google.com/docs/reference/rest/database). Kombinace ověřena v existujícím Firebase RTDB Emulator4.11.2 na syntetické izolované větvi: plný200 a silent204 mají stejný ETag, prázdné tělo, Access-Control-Expose-Headers:ETag. Žádná nová Rules nebo datová projekce/index.

## Měření před/po

Jednotka MB=1 000 000B. Měří se těla nekomprimovaného JSON, nikoli účet Firebase, komprese nebo HTTP/TLS/preflight overhead. Bez skutečné sítě není latency/billing měření.

| Scénář | GET /matches před → po | Tělo před → po |
|---|---:|---:|
| První načtení lokálního archivu284 zápasů |1 →1 |47,071425 →47,071425MB |
|10 sekvenčních nezměněných čtení |10 →10 |470,714250 →47,071425MB (−90 %) |
|Login → Home → Results → History → Stats → My Stats → LIVE → History (browser fixtures) |6 →6 |30 720 →5 120B (−83,33 %) |
|Stejných6 archivních čtení při47MB archivu, odvozeno |6 →6 |282,428550 →47,071425MB |
|Obnova po změně serverového ETag |1 →2 |plný JSON → malý probe + plný JSON |
|Potvrzený zápis / změna identity / reload |1 →1 |plný JSON beze změny |

V uvedené navigaci login/Home/Results/History/LIVE/návratHistory každý1 archivní GET, Stats/My Stats0; ostatní skutečné routy zachyceny v output/matches-download/browser.json. Původní appData polling a LIVE heartbeat/timery neměněny.20 současných volání včetně čekání na Auth má1 Promise/1 GET.

V lokální10-read zkoušce vznikly identické284 modely se stejným SHA256 všech polí a pořadí `465cb489ab5efab7f64d6dba89636f65b800c29bc93293abb8328af6e37b9021`. UNDO ani neznámá pole nejsou vynechána. Odhad paměti: navíc47 071 425B ArrayBuffer; test drží stále jediný snapshot. Node retained heap přibližně163→162MB, external2,5→49,5MB. První read100→266ms, opakované přibližně87–111→115–140ms (GC výkyvy259/272ms). Jde o výměnu CPU/RAM za datové přenosy, ne výkonovou optimalizaci. Fyzický iPhone, jeho paměťový tlak a živý Firebase HTTP transport nebyly měřeny.

## Ověření a návrat

-17 nových cílených Node testů: úplná data, immutable reuse, single-flight20, remote update, write revision, A/B/A i role/profil/verified/logout, Auth/JSON/probe zpoždění, finalizer,401/403/offline/decode, null/empty/unknown, missing ETag, allocation failure a zachování signed zero/non-finite dekódovaných hodnot (bez cache, nikoli nová validace odpovědi).
- Existující read/repository/controller/performance, recovery, MatchCompletion a veškeré produkční Node regrese:1030 PASS/0 FAIL/3 SKIP lokálně (GitHub bez soukromých podkladů další1 SKIP). Tři dřívější celé-source hash testy dovolují pouze novou náhradu verze158→157; neměnné fixtures a assertions zachovány.
- Nový skutečný browser harness1440/390: přesná HTML a data dotčených obrazovek včetně partial/historických/Singles/Doubles/Team fixtures; read po syntetickém write, A/B/A, reload, opakování bez nových intervalů/JS chyb. Všechny požadavky routované, bez živého Auth/Rules.
- Existující match-read-session browser desktop/mobil a stream-controls simple/full/overlay/mobile/orientation/320px PASS,0 page errors.
- Release gate a diff-check PASS. GitHub standardní CI viz PR, žádné kontroly nevypnuté.
- Experimentální sada28 PASS/2 FAIL: reload bez identity nesplňuje detach-without-delete; stale UID bez Auth nesplňuje owner authorization. Stejné dva baseline main vady ([run48761866371](https://github.com/bcrybarna-oss/BC-Rybarna-Scoreboard/actions/runs/48761866371)), experimentální zdroje/testy nezměněny. Celý regression workflow kvůli experimentu není zelený. Historický journal audit se neopakuje ani nevydává za test současného kódu. Legacy browser vady/PR109 PNG nejsou opravovány ani nově přetestovány.

PR109/93 beze změny;109 následně vyžaduje samostatný rebase/version bump. Návrat revertem celého tohoto PR v novém vydání bez migrace či vracení dat; obnoví původní vyšší download. Žádná data nebo Rules se zde nemění.11c2 a12 se nezahajují.
