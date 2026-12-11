# Durabilní evidence dokončení — v4.51.159

Dominik,11.12.2026. Kandidát/draft; žádný merge, deployment nebo produkční Firebase operace. Baseline origin/main41e6b06/v158 po PR111. PR109 a ostatní práce nedotčeny.

## Reprodukce a přesná příčina

Starý MatchCompletion.persist zapisoval plný JSON completion záznamu přes LocalPersistenceRepository do localStorage a synchronně porovnal readback. Při prvním selhání se vrací před work(), tedy před Auth/prepare/sending/PUT. Stav zůstává NOT_COMMITTED, sendStarted=false, httpStatus=null, stages NOT_RUN. Obecný code(e) DOM chybu potlačil na OPERATION_FAILED; diagnostics zůstaly prázdné. Samotné staré exporty proto **nedokazují**, zda šlo o quota, denial, write/readback nebo nedostupné UUID; tyto příčiny nyní rozlišujeme. Žádné skutečné incidentní soubory v Git.

Syntetický skutečný Winner Table model má40 racků,163 událostí s meta.undoSnapshot,425 000B celkem,347 000B UNDO. Nové Node reprodukce všech4 storage chyb na baseline selhaly na chybějící konkrétní diagnostice, kandidát prochází. Skutečný app browser1440/390 nad stejným vstupem a plným localStorage: baseline0 PUT/NOT_COMMITTED → kandidát1 PUT/COMMITTED/done=true. Rack history, wins, scores,163 events a všechny UNDO stringy jsou přesně shodné.

V Chromium kvótě bylo uložených8 z12 pokusů o recovery kopii a3 aktivní zápasy; další4 recovery zápisy původní kód odmítl. Měřeno5 241 855 znaků klíčů/hodnot, nikoli odhad fyzického diskového místa. Nelze tvrdit, že všech12 kopií bylo skutečně uloženo. Druhý test má řízené plné syntetické localStorage a **nativní IndexedDB engine**:36 recovery kopií (12×3),3 aktivní zápasy a pointer zabírají17 000 929 znaků (~34,00MB v UTF-16 odhadu). Completion přidá425 299 znaků do IndexedDB a **0 zápisů do localStorage**. Všechny původní lokální hodnoty zůstávají beze změny. JSON/UTF-16 objem není fyzická spotřeba úložiště.

## Implementace a bariéra

CompletionPersistenceRepository je úzký explicitně propojený transport: IndexedDB databáze bc-rybarna-completion-v1, receipts keyed attemptId, unique index matchId. Ukládá původní úplný v1 receipt jako raw JSON, stabilní ID a matchId; owner/profile, skóre, racky, statistiky a UNDO zůstávají v plném receipt. Nikoli tokeny/credentials. Staré localStorage v1 záznamy se slučují do inventáře pouze čtením; explicitní uvolnění ověřeného NOT_COMMITTED používá jejich původní remove/readback. Automatická migrace ani replay se neprovádí. Kolize a poškozený/neprůkazný inventář blokují operaci.

Před novým dokončením se inventář hydratuje. Synchrónní find/list používají načtený mirror; loading/error fail-closed. Nový záznam, připravený payload i UNKNOWN/sendStarted stav musí projít readwrite transakcí s ověřeným durability=strict, **transaction complete**, novou readonly transakcí a přesným porovnáním raw JSON. Pouhé request success ani zápis do RAM nestačí. Teprve potom se může spustit primární PUT.

MatchCompletion operace nyní čekají na asynchronní persist/prepare/sending/stage/finish/release. MatchesWriteRepository čeká před dispatch a znovu kontroluje relaci. HTTP ACK se ihned zachytí do primary; při200 zůstává COMMITTED i při selhání lokálního potvrzení nebo JSON. Dosavadní read revision invalidace proběhne ihned po platném ACK **před čekáním na lokální persist**, aby starý collection GET nemohl publikovat během čekání. HTTP endpointy/metody/hlavičky/payloady/Auth/If-Match a chybové výsledky zůstávají původní.

Jedna app-owned DB connection a BroadcastChannel bez osobních údajů zneplatňují mirror po změně v jiné kartě. Unique index transakčně odmítne druhý nový pokus pro stejný match ID. Zápis rozlišuje první create a následující update, takže starý čekající pokus nesmí po explicitním uvolnění v jiné kartě znovu vytvořit smazaný journal. Stará generace nesmí po readbacku pokračovat do nového účtu; už odeslaný cloudový požadavek není odvolán. Pagehide zavře connection/channel, pageshow znovu hydratuje; starý finalizer nesmí přepsat novou instanci. Deadlines jsou omezené a uklízené. Žádný polling/retry nového PUT.

## Co se nemaže a co je blokované

**Žádné automatické přesouvání, zkracování nebo mazání aktivního pointeru, active map či recovery**. localStorage nedává CAS mezi kartami; původně zvažované uvolnění pointeru proto není součástí opravy. Stávající cleanup po potvrzeném dokončení zůstává původní. Původní růst12×full+UNDO a tiché chyby aktivního autosave nejsou tímto přesunuty do IDB ani opraveny; zůstávají samostatným starším omezením. Aktuální plná kopie se ověřuje při dokončování. Lokální receipt se odstraňuje jen při původním ověřeném dokončení nebo explicitním povoleném návratu; UNKNOWN se neuvolňuje ani neopakuje.

Při IDB quota/denial/abort/timeout/mismatch, chybějícím strict durability nebo neprůkazném starém inventáři se neodesílá dokončovací PUT. IDB je nová autorita receipts: při její nedostupnosti se neprovádí slepý fallback do LS, který by mohl obejít skrytý UNKNOWN. Stejně tak nelze ignorovat zákaz čtení starého LS inventáře, i když IDB funguje. UI nabízí export plné aktuální kopie i při zablokovaném editoru a před vytvořením receipt; chyba exportu nesmí tvrdit, že záloha existuje.

Diagnostika obsahuje pouze whitelist backend/phase/name/serialized chars a bezpečný kód; nikoli původní error message, stack, token nebo snapshot. Export na výslovné kliknutí obsahuje celý zápas, není součástí diagnostických logů. Browser test skutečně stáhne a načte syntetický soubor; chyba URL/download přípravy zobrazí neúspěch.

## Safari a durabilita

[MDN transaction durability](https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/transaction) popisuje strict jako upřednostnění zápisu na persistentní médium před complete; [durability property](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction/durability) je napříč enginy dostupná odkvětna2024. Starší/nepodporovaný engine je odmítnut, nikoli tiše oslaben na relaxed. [WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/) výslovně negarantuje dostupnou kapacitu a popisuje eviction. IDB obchází malou Web Storage kvótu, nikoli plný disk, zákaz ukládání, uživatelské smazání dat nebo privátní režim. Strict+readback není absolutní záruka proti OS/power-loss nebo pozdějšímu odstranění úložiště.

Ověřen Chromium se skutečným IDB a simulovanými storage chybami; není to simulovaný WebKit ani fyzický iPhone. Safari/iOS, jeho private režim, ITP/eviction a skutečný incidentní telefon jsou neověřené. Žádné tvrzení o přesné kvótě konkrétního iPhone.

## Testy a kompatibilní návrat

-9 nových Node storage/schema/generačních/async bariérových kontrol včetně ACK-invalidation testu; baseline/candidate pro konkrétní diagnostiku, immutable rekonstrukce celého indexu proti main a původní HTTP parity.
- Nový app browser1440/390: plná kvóta se3 aktivními zápasy,1 skutečný mockovaný PUT; změna identity/reload/UNKNOWN bez replay, IDB quota/abort/readback, skutečný export a export error. Nativní storage browser:36 recovery kopií, druhá instance/souběh, starý v1 receipt, identity při readbacku, close/reopen.
- Existující match-completion browser1440/390/320: první storage bariéry, pending/reload, explicitní návrat a nový opravený pokus právě jednou,403/412/UNKNOWN/decode200, liga/turnaj a CAS active-backup regrese, bez overflow a JS chyb. Node M1–M16 zachovány. Stream-controls PASS. Produkční Node1039 PASS/0 FAIL/3 SKIP lokálně, release/diff PASS; GitHub CI viz PR. Původní manual/automatic Auth recovery browser (mock endpoints) odhalil přechodný offline detach při hydrataci: ownerless offline snapshot nyní zůstává uzamčený v RAM, po hydrataci se vykreslí; právo editace se neobchází. Obě Auth recovery cesty a běžný recovery browser PASS. Navazující test7af22ee FAIL → kandidát PASS omezuje offline render na skutečné odemčení po hydrataci; běžná notifikace jiné karty již znovu nevykreslí rozpracovanou detailní akci.
- Historické hash fixtures zůstávají neměnné; nový izolovaný source helper vrací pouze schválené completion seams/verzi. Změny harnessů čekají na skutečnou async bariéru, nemění expected výsledek nebo HTTP chyby.
- Dvě historické experimentální vady, historický audit odstraněného journalu a nesouvisející legacy browser vady nejsou opravovány ani vydávány za zelené produkční testy.

**NO MERGE / draft do uzavření přechodu klientů a návratu.** Skutečná v158 hledá receipts jen v LS a nevidí nový IDB UNKNOWN. Musí být ukončené/reloadované staré otevřené karty stejného prohlížečového profilu před používáním nové evidence; nespoléhat na to, že nové Rules nebo pouhý deploy starou kartu zastaví. Mezi různými zařízeními nebyla ani původní lokální evidence sdílená; serverový souběhový protokol se nemění.

Návrat nesmí být slepý deploy v158 při pending IDB záznamech. Bezpečná varianta je kompatibilní maintenance/read-only klient zachovávající nový inventář, plný export a blokaci UNKNOWN; případně downgrade až po prokazatelném uzavření/exportu všech pending pokusů. Izolovaný test ověřuje starý read-only MatchCompletion nad novým načteným adaptérem, nikoli nezměněný v158 klient. Žádná automatická konverze nejasných záznamů do playing, import, cloudový rollback nebo vracení dat. Před vydáním je nutné schválit a zajistit tento provozní postup; fyzické iPhone ověření doporučeno.

## Doplnění blokujících podmínek PR112

Konkrétní maintenance vstup a skutečné old/new tab důkazy viz [release/rollback runbook](completion-release-rollback.md). Nový readOnly režim stejného repository odmítá obě mutační metody a neinstaluje chybějící databázi. Normální klient nepoužívá tento volitelný režim. Provozně uzavřený cutover zatím není potvrzen, proto zůstává NO MERGE.
