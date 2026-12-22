# G5A – detail zápasu na vyžádání

Jaroslav, 22. 12. 2026 · kandidát v4.51.161 nad [main b5ba512](https://github.com/bcrybarna-oss/BC-Rybarna-Scoreboard/commit/b5ba512e8168ade97f84eff8534a979f729ecbfc). Bez merge a nasazení.

## Co se mění

Ověřený uživatel může otevřít konkrétní uložený zápas podle ID i bez položky v `data.matches`. Historie, přehled hráče, úvodní obrazovka, liga a Federal Cup používají společný vstup `showSavedMatchStats(id)`. Podmínky zobrazení jejich tlačítek zůstávají stejné.

1. Teprve výběr otevře kartu s možností zavření. Dokud čeká na odpověď, nemá model pro export, sdílení ani vrácení akce. Opakované kliknutí na tentýž zápas sdílí rozpracované čtení.
2. Stávající `MatchesLoadController` předá platné ID do `MatchesReadRepository.readById`. Po autorizaci proběhne jeden `GET /matches/{id}.json` s `no-store`. Klíč musí být jediný segment o 1–768 znacích z `A–Z a–z 0–9 _ -`. To zahrnuje UUID i starší ID generovaná aplikací. Případné jiné historické formáty vyžadují ověření.
3. Po dekódování i před otevřením karty musí stále platit výběr, identita, generace relace a revize potvrzených zápisů. Zavření, jiný výběr, navigace, skrytí stránky událostí `pagehide` nebo přechod na rekapitulaci aktuální hry staré čtení zneplatní. Již odeslaný GET může doběhnout.
4. Odpověď musí být objekt se shodným `id`. Na této samostatné kopii se použije dosavadní kompatibilita historické dvojice, výchozí stav a efektivní potvrzení. Detail nic nepublikuje do archivu, neukládá kopii na disk, nespouští opravný PUT ani výzvu k potvrzení. Původní `openMatchStatsCard` používá jediný `ResultsHistoryRenderer` a doplňuje Team racky. PDF, sdílení a kopie ID pracují s otevřeným modelem.
5. Chybějící záznam, odmítnutí přístupu a chyba čtení kartu zavřou se zprávou. Další pokus vyžaduje nové otevření. Online chyba se nikdy nepřekryje lokální kopií. V režimu bez účtu zůstává dřívější místní čtení. Rekapitulace právě hraného zápasu zůstává synchronní.

**G5A nezmenšuje první přenos archivu.** Přihlášení, navigace, seznamy a výpočty používají dosavadní [kolekční čtení a ETag](matches-download-optimization.md). Přímé PDF a sdílení z řádku historie dál používají místní archiv. Vzdálená oprava se proto může v otevřeném detailu projevit dříve než v seznamu nebo v historických průměrech. V tomto kroku se nemění schéma, historické záznamy, ELO, MatchCompletion, recovery ani Rules.

## Ověření a síť

Syntetická data, Chromium 156 a zachycené požadavky. Čísla udávají počet aplikačních GETů a součet nekomprimovaných těl JSON v UTF-8 pro danou cestu. Nezahrnují hlavičky, preflight, TLS, přenos tokenů ani účtování Firebase.

| Scénář | main | G5A |
| --- | ---: | ---: |
| Přihlášení a navigace přes Home, výsledky, historii, statistiky, osobní statistiky, LIVE a zpět do historie, pouze `/matches.json` | 6 GET / 5 120 B | 6 GET / 5 120 B |
| 20 přímých překreslení historie | 0 GET | 0 GET |
| 22 otevření uloženého detailu na jedné šířce, pouze `/matches/{id}.json` | 0 GET | 22 GET / 10 028 B |
| Čtení celé kolekce vyvolaná těmito otevřeními | 0 GET | 0 GET |
| 20 souběžných volání jednoho detailu během autorizace | — | 1 autorizace, 1 GET |
| PDF a sdílení již otevřené karty | 0 dalších GET | 0 dalších GET |

Mimo měřená otevření test pozdrží odpověď přes přechod na jinou obrazovku a ověří, že se karta znovu neotevře. V navigačním testu je archiv pole a pět opakovaných čtení vrací prázdné tělo s ETag. Samostatný Node test používá mapu podle ID a měří souběžně archiv 5 233 B a jediný zápas `single` 405 B. Velikost skutečného detailu závisí i na záznamech událostí a UNDO.

- 16 testů G5A zahrnuje neplatné klíče, chybějící či jiné ID, 401/403/404/500, síť, neplatný JSON, změny identity včetně A → B → A, starou odpověď po potvrzeném zápisu, odchod, nové otevření a souběh s aktuální hrou. Kontrola zdrojů obnoví přesný otisk `index.html` z b5ba512 před staršími kontrolami G2.
- Na 1440, 390 a 320 px se shodují HTML, snímky a počty volání výpočtů pro 10 typů detailu včetně dvojic, Team, 14.1, Ghost, Winner Table, historického a neúplného záznamu. Ověřeny také role a akce správce, vlastníka a jiného hráče. Navigace a relace prošly na desktopu i mobilní šířce.
- Historie, karta načtená podle ID bez lokálního záznamu, klubové a osobní statistiky vytvořily PDF. Stažené bajty se shodovaly s generovaným souborem a souborem předaným simulovanému sdílení. Ověřeno i zrušení a opakování. Fyzický iPhone, živé Auth, produkční data a Rules se netestovaly.

### Opakování

Z kořene repozitáře s Playwrightem a Chromem. Pro test PDF nastavte `PDF_LIB_DIR` na adresář s `html2canvas.min.js` 1.4.1 a `jspdf.umd.min.js` 2.5.2. Lokální běh použil systémový Chromium místo kanálu Chrome.

```sh
node --test tests/match-detail-read.test.cjs
HISTORY_RENDER_BASE=b5ba512 HISTORY_DETAIL_PARITY=1 HISTORY_RESULTS_PARITY=1 node tests/results-history-renderer-browser.cjs
MATCH_DOWNLOAD_BASE=b5ba512 node tests/matches-download-browser.cjs
node tests/match-read-session-browser.cjs
npm run test:pdf
npm run test:federal-report-ui
npm run test:detailed
npm run test:production
npm run test:experimental
```

Metriky jsou v `output/11b1-visual/verification.json` v polích `beforeDetailNetwork` a `detailNetwork` a v `output/matches-download/browser.json`. Při návratu stačí vrátit změnu kódu v novém vydání. G5A nevyžaduje obnovu dat.

## Budoucí kontrakt matchSummaries – pouze návrh

### Zdroj a meze souhrnu

Autoritativní záznam zůstane v `/matches/{matchId}`. Navržený `/matchSummaries/{matchId}` bude odvozený, verzovaný pohled pro historii. Klíč se musí shodovat s ID zdroje. Do historie patří také nedohrané zápasy a zápasy čekající na potvrzení nebo opravu. `playing`, `active` a smazané záznamy se do tohoto pohledu nezařazují. O zařazení a stavu rozhodne stejná logika jako u dnešní historie.

| Pole v1 | Kontrakt |
| --- | --- |
| `schemaVersion`, `matchId`, `sourceRevision` | Číslo 1, ID zdroje, neprůhledná serverová revize zdroje pro kontrolu shody. |
| `startedAtMs`, `endedAtMs`, `sortKey` | UTC milisekundy, neznámý čas v odpovědi jako `null`. Povinný jedinečný řadicí řetězec popsaný níže. |
| `status`, `discipline`, `mode`, `counterMode` | Efektivní stav, disciplína, formát a způsob evidence. Povolené hodnoty dle stávající aplikace, neznámá varianta se neodhaduje. |
| `sides`, `scores`, `winner`, `target` | Jen zobrazitelná jména stran, povolená hráčská ID a skóre podle formátu. Neznámá hodnota se odlišuje od nuly. |
| `badges`, `preview` | Omezený výběr polí pro dnešní řádek, např. handicap, způsob rozstřelu, hodiny, potvrzení, nejvyšší náběh, pořadí a nejvýše pět posledních racků Winner Table. |

Povolit výhradně vyjmenovaná pole, omezit délky textů, počty prvků i celkovou velikost. Žádné celé modely, události, UNDO, detailní statistiky, recovery, tokeny, e-maily, UID potvrzujících ani mapy práv. Texty při vykreslení escapovat. Samotný souhrn neopravňuje k otevření, úpravám, potvrzení, smazání ani pokračování. Oprávnění musí platit při každém požadavku. Pro detail a jeho exporty použít čerstvý model podle ID. Souhrny se nikdy nevkládají do `data.matches`. Historické průměry, ELO, celkové počty a agregace potřebují úplný zdroj nebo samostatně ověřené serverové výpočty.

### Serverová stránka po deseti

Navržený serverový vstup `GET /api/history/matches?limit=10&cursor=…` ověří Firebase ID token, aktuální práva, podporované filtry a velikost stránky. Jinou velikost než deset odmítne. První dotaz vynechá kurzor. Odpověď obsahuje `{items, nextCursor, revision}`, nejvýše deset položek od nejnovější, na konci `nextCursor: null`. Bez nepodloženého celkového počtu.

1. Server vybere jen rozsah, k němuž má čtenář přístup. Firebase Rules nefiltrují jednotlivé potomky při čtení rodiče. Při různých viditelnostech musí mít každý rozsah vlastní autorizovaný index nebo serverové vyhodnocení práv před stránkováním. Nepřenášet celý strom do klienta. Při použití Admin SDK musí server práva vynutit sám.
2. Řadit jako dnešní historii podle začátku zápasu. `sortKey` tvoří třináct číslic UTC milisekund doplněných zleva nulami, podtržítko a `matchId`. Pro chybějící čas použít nulovou časovou složku a příznak neznámého času. Neplatné či mimo rozsah řešit před aktivací při kontrole dat. Shody času rozhodne ID v sestupném lexikografickém pořadí. Klíč v rámci podporovaných ID jednoznačně identifikuje řádek.
3. Navržený RTDB index `.indexOn: ["sortKey"]` vyžaduje samostatné schválení. Server použije `orderBy="sortKey"&limitToLast=11`, výsledek seřadí sestupně podle klíče, protože REST negarantuje pořadí JSON objektu. Vrátí prvních deset. Pokud existuje jedenáctý, kurzor ponese klíč této **první dosud nezobrazené** položky. Další dotaz přidá inkluzivní `endAt="<klíč z kurzoru>"`. Hodnoty dotazu se JSON a URL kódují. Bez offsetu a bez dalšího čtení detailů.
4. Například 21 zápasů se stejným časem a ID `m00` až `m20` dá stránky `m20…m11`, `m10…m01`, `m00`. Kurzory ukazují na `m10` a `m00`. U přesně deseti položek už další stránka není.
5. Neprůhledný serverový kurzor s omezenou platností vázat na uživatele, rozsah práv, filtr, řazení, verzi kontraktu a revizi seznamu. Server kontroluje revizi před i po výběru. Změnu zdroje nebo přístupového rozsahu řešit zneplatněním kurzoru a obnovením první stránky. Neplatný kurzor odmítnout, chybějící oprávnění vrací 401/403 bez dat. Klient zahodí pozdní odpovědi po změně stránky, filtru nebo relace.

### Podmínky budoucího zapnutí

- Zápis pohledu vlastní důvěryhodný server. Po vytvoření, opravě, změně potvrzení i smazání znovu načte platný zdroj. Změnu souhrnu a zvýšení revize musí publikovat společně s kontrolou souběhu. Opakovaná událost nesmí zdvojit záznam, starší událost nesmí obnovit smazaný zápas. Při nejasné čerstvosti nebo oprávnění stránku nevydat.
- Nejdříve ověřit na syntetických datech a emulátoru role, změny oprávnění, odmítnuté a upravené kurzory, 0/1/9/10/11/20/21 položek, shody časů, vložení, opravu a smazání mezi stránkami. Porovnat všechna ID, pořadí, stav, zobrazení formátů, přímé akce, výpočty i PDF proti úplnému archivu. Měřit přenesené bajty, počet GETů a dobu do zobrazení odděleně pro seznam a detail.
- Případné doplnění starších souhrnů vyžaduje schválený plán, kontrolu nanečisto, samostatné povolení k zápisu a ověření shody. Zdrojové zápasy zůstávají nedotčené. Až po ověření úplnosti a oprávnění přepnout seznam samostatným přepínačem s návratem k dosavadnímu čtení. Žádný nový endpoint, index, zápis, migrace ani přepínač nejsou součástí G5A.
