# PR112 — serverová ochrana před starým writerem (v159, pouze důkaz)

**NO MERGE. Produkční kód/Rules/data beze změny.** Výchozí head97562fc nad main41e6b06/v158. Privátní schválené operation Rules B porovnány strukturálně s uloženým skutečným readbackem publikace: shodné. Nejde o nový odběr aktuálních živých Rules; před případným nasazením je nutná nová autorizovaná kontrola revize. Produkce se v tomto úkolu nečetla.

## Varianty a doporučení

| Varianta | Reálná záruka | Dopad / rozhodnutí |
|---|---|---|
| Verze v HTML/payloadu, převzaté pole snapshotu, BroadcastChannel | Nezastaví starý writer; server vidí stejný oprávněný požadavek. ETag ověřuje revizi dat, nikoli verzi ani durabilitu klienta. | Zamítnuto. DELETE nelze chránit pouze validací nového obsahu. |
| Claim na celém účtu / sdílený refresh token | Starý klient může po token refresh získat stejné oprávnění. | Zamítnuto jako rozlišení klientů. |
| **Oddělená serverem vydaná write-session capability + AND gate na všech match write grantech** | Token bez capability je odmítnut nezávisle na payloadu, včetně DELETE a administrátora. Stávající doménová autorizace zůstává další nutnou podmínkou. | Nejmenší prokázaná Rules hranice; vyžaduje nový důvěryhodný issuer a izolaci write credentials. Zatím jen emulator PoC, ne hotová ochrana klienta159. |
| Kontrolované okno, dočasný úplný serverový lock `/matches` včetně confirmations | Po aktivaci/readbacku blokuje klientské match mutace všech verzí. Nezastaví Admin SDK a neodvolá již přijaté požadavky. | Menší vývoj, dočasná nedostupnost ukládání/potvrzení. Po odemčení již **nerozlišuje** uspanou158; přijmout jen s evidovaným ukončením klientů a výslovným přijetím zbytkového rizika. |

## Přesná minimální serverová hranice

Soukromá Rules B mají root write=false a žádný povolující grant na celé kolekci matches. Dvě povolovací větve (celý matchId a confirmations/uid) byly v soukromé kopii obaleny **AND** podmínkou ověřující serverem podepsanou capability protokolu159 v Auth tokenu a oddělený custom sign-in provider. Originální podmínky, validace i ostatní větve zůstaly přesně zachované. Nezveřejňujeme skutečné Rules ani privilegované výjimky. Pouhé false na rodiči nestačí proti povolujícímu potomkovi; gate musí být ve všech grantech. `.validate` nenahrazuje `.write` při mazání.

Gate nevyžaduje pole ani migraci historických zápasů. GET a ETag zůstávají beze změny; raw PUT/DELETE/confirmation formáty také. Platný If-Match projde pouze s capability a původním oprávněním; zastaralý ETag stále412. Gate není CAS a nenahrazuje existující CAS ani MatchCompletion bariéru.

**Potřebná navazující změna, zde NEIMPLEMENTOVANÁ:** ověřený backend issuer musí zkontrolovat skutečné Auth UID/email/relaci a vydat krátkodobé, samostatné write oprávnění (nikoli `setCustomUserClaims` pro celý účet). Nový klient jej smí držet jen v oddělené paměťové write-session, nikdy ve sdíleném localStorage/IndexedDB, stávajícím cloudRefreshToken/cloudIdToken ani běžné Firebase Auth persistence. Starý158 umí stávající uložený refresh token použít; sdílení nového tokenu by gate zrušilo. Každý nový reload si musí oprávnění získat znovu až po IDB/LS hydrataci. Také confirmation workflow dnes vynucuje refresh běžného Auth — muselo by dostat oddělenou write-session autorizaci. Expirace/revokace/refresh/role změny potřebují oddělené skutečné Auth ověření; žádný automatický replay odmítnutého/nejasného zápisu.

Jde o oddělení **nezměněného starého klienta**, nikoli o vzdálenou atestaci JavaScriptu nebo důkaz skutečné durabilní kopie na disku. Emulátor explicitně dokládá, že starý transport s předanou novou credential uspěje. Backend endpoint nesmí spoléhat pouze na oznámené číslo HTML. Úmyslně upravený klient může požádat o novou session; uživatelská oprávnění proto nadále vynucují původní Rules. Pokud je požadován důkaz důvěryhodnosti klienta i proti takovému uživateli, tato minimální varianta nestačí — vyžaduje zvláštní model atestace/gateway, nikoli nenápadný patch tohoto PR.

## Inventář cest a důkaz

Veškeré PUT/DELETE do matches/{id} vedou přes MatchesWriteRepository: saveSecureMatch, deleteSecureMatch, dokončení, active-backup save/remove, historický metadata repair, administrativní opravy/merge a cílené mazání recovery. Potvrzení mají vlastní PUT do confirmations/{uid}; gate je i tam. Existující serverový match grant platí i pro PATCH a vnořené child zápisy. Ověřen parent/root PUT a multipath PATCH bez obejití. LIVE/stream, turnaje, ligy a jiné domény nejsou tímto gate chráněny ani měněny — nejde o globální odstavení celé staré aplikace.

`tests/completion-writer-gate-emulator.cjs` používá skutečný RTDB4.11.2 Rules engine, aktuální repository i nezměněný transport158 z41e6b06, existující lokální harness a syntetická data. **13 PASS /0 FAIL:**

- Baseline obě verze se stejnou Auth úspěšné; shodné method/path/headers/body/cache. Současný neintegrovaný159 s obyčejnou Auth je pod návrhovým gate také odmítnut.
- Starý owner/manager/system-admin: PUT/DELETE/PATCH/child PUT odmítnuté; návrhová159 s capability úspěšná. Create, confirmations a odmítnutí stranger zachované.
- Active-backup podmíněný PUT i DELETE: platný úspěch, starý klient i se správným ETag odmítnut, změna jiným zařízením →412 a dokončený výsledek zůstane.
- Root/collection PUT, multipath PATCH bez obejití; obyčejný refresh, stará epoch, globální account claim na password tokenu a převzatá pole snapshotu gate neobejdou.
- Historická data/unknown fields beze změny, bez backfill. Použita dosavadní Firebase JSON roundTrip sémantika (prázdné kontejnery nejsou RTDB uzly).
- Kontrolní negativní důkaz: předání nové credential starému transportu jej pustí. Rollback lock odmítne oba writery včetně admina, čtení historie zůstává.

Auth je **syntetické emulátorové JWT**, nikoli živý podpis/issuer/obnova tokenu nebo důkaz bezpečnosti jeho izolace v Safari. Nový159 writer v důkazu znamená současný produkční transport s explicitně injektovanou návrhovou credential; takový issuer ani propojení není v klientovi PR112 implementované. Žádné tvrzení, že současný klient pod novými Rules už funguje.

Soukromý audit obsahuje přesné kopie candidate Rules, původní SHA256, výsledky a engine logy mimo Git. Spuštění vyžaduje SERIES_RULES_FILE, COMPLETION_GATE_AUDIT_DIR mimo repo a SERIES_EMULATOR_PORT; URL je pevně loopback a každé volání kontrolované. Žádný nový cloudový prostředek, SDK oprávnění nebo produkční credential.

## Bezpečný postup a návrat

1. Rozhodnout samostatně mezi implementací odděleného issueru/write-session a provozním cutover. Zde se žádná varianta neaktivuje.
2. Pro provozní cutover: nejprve exportovat rozpracované stavy všech klientů a zastavit jejich používání; se samostatným schválením dočasně zamknout **oba** match granty (nikoli jen rodiče), ponechat ostatní Rules. Zaznamenat potvrzení klidu Admin SDK/writerů; lock je nezastaví.
3. Po potvrzené aktivaci locku pořídit schválené čerstvé zálohy/revize, zachovat již odeslané nebo UNKNOWN pokusy bez replay. Ukončit karty/PWA všech zařízení/profilů včetně uspaných; evidované potvrzení vlastníků. Bez toho NO MERGE/STOP. Lock neodvolá dříve přijatý PUT.
4. Samostatně schválený deploy159, hydratace LS+IDB a fyzický iPhone checklist. Uživatelé zatím nehrají. Teprve samostatným schválením odemknout původní oprávnění a uvolnit uživatele. **Zbytkové riziko:** přehlédnutá stará karta po odemčení opět může zapisovat; nulové riziko neprohlašujeme. Nejde o trvalou serverovou version ochranu.
5. Při chybě zastavit používání, zachovat/znovu schválit úplný match lock a kompatibilní maintenance159 čtečku LS1+IDB1. UNKNOWN zůstává blokovaný/exportovatelný. Žádné automatické přehrání, rollback dat, odemknutí UNKNOWN ani slepý downgrade158.
6. U varianty capability při rollbacku nezrušit gate na původní široká oprávnění; místo toho dočasný lock všech match grantů + maintenance. Přijetí již vydané write-session lze zastavit Rules lockem; nelze tím vrátit dříve odeslaný write. Nově uložené zápasy i pending lokální receipts zachovat. Návrat do hry až po nové kompatibilní verzi, ověření a samostatném schválení.

**Závěr: NO MERGE.** Rules část gate je prokázaná, skutečný issuer/izolace tokenů není implementovaná ani ověřená a nebylo přijato zbytkové riziko provozního cutover. PR112 zůstává draft, sportovní/Firebase aplikační kód nedotčen. Fyzický iPhone a aktuální živá revize Rules nejsou v tomto PoC ověřené.

Zdroje návrhu: [cascading Rules](https://firebase.google.com/docs/database/security/core-syntax), [Auth/custom claims](https://firebase.google.com/docs/auth/admin/custom-claims), [custom-token sign-in](https://firebase.google.com/docs/auth/admin/create-custom-tokens), [REST Auth](https://firebase.google.com/docs/database/rest/auth). Claim celého uživatele se šíří při obnově tokenů; nenahrazuje izolovanou write-session.

Aktualizace12.12: [konkrétní příprava match-lock/cutover](completion-controlled-cutover.md), čerstvý skutečný Rules GET, kompletní soukromé varianty a24 další lock/restore emulátorové scénáře. Zde popsaný capability issuer zůstává neimplementovaný.
