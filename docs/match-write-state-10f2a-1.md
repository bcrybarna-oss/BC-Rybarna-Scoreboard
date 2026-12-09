# Zápisy zápasů – 10f2a-1 / v4.51.142

Dominik, 9. 12. 2026. Samostatná oprava identity a lokálních pokračování, nikoli MatchesWriteRepository. Základ origin/main dc4dc90263ea6b5870e31be51c7691f3b1e8a9b4 (v4.51.141). PR93 / 14.1 zůstává samostatný draft; jeho kód nebyl převzat. Žádné produkční Firebase operace, merge ani deployment.

## Důkazy a rozsah

Původní lokální audit doložil 21 nebezpečných pořadí v 16 skupinách. Jeho report sám nebyl považován za důkaz: testy znovu spouštějí neměnné původní funkce a původní controller proti stejným mockům jako kandidáta. Fixture tests/fixtures/match-write-main-dc4dc90.json byla nezávisle porovnána s git objektem mainu: všech13 těl, controller a SHA256 celého index.html 718c92596232a68174c3ef71db02a41f9c6b7b16c6d22a46d56a306510bc8cc8 souhlasí. Tracked zdroje před zahájením byly čisté; starší untracked output/ není součástí PR.

| Nález auditu | Výsledek této etapy |
| --- | --- |
| M1 – čekající Auth použije novou identitu | Opraveno: context před Auth a credential URL; generace, UID, přihlášení, role, profil a ověření e-mailu. |
| M2 – opožděné ACK/JSON publikuje do nové relace | Opraveno v match transportu a save/delete publikaci/cache/UI. Již odeslaný zápis není odvolán. |
| M3 – vlastní potvrzovací dialog pokračuje pod B | Opraveno: stejný context přes čekání na rozhodnutí; úklid při změně identity. |
| M4 – inbox ACK/chybová větev zasáhne dialog B | Opraveno: context přes Auth/lookup/ACK a navazující UI, vlastněná busy tlačítka a odložený dialog. |
| M5 – starý DELETE odstraní lokální záznam B | Opraveno: kontrola před publikací a v přímých volajících/catch větvích. |
| M6 – collection GET přepíše potvrzený zápis/smazání | Opraveno: revize MatchesLoadController zneplatní staré čtení; starý finalizer neuvolní novější single-flight. |
| M7 – backup GET→PUT přepíše novější dokončení jiného zařízení | Otevřeno, protokol mimo rozsah; žádný nový CAS. |
| M8 – potvrzený match PUT + odmítnutý tournament write odemkne zápas | Otevřeno a záměrně zachováno; characterization test dokládá původní false/odemčení. |
| M9 – ztracené ACK a odemčení při nejasném výsledku | Otevřeno: neznámý serverový výsledek, žádný retry/rollback; dosavadní výsledek dokončení zachován. |
| M10 – starý finalize catch/finally odemkne zápas B | Opraveno: context a vlastník busy/finally; B může zahájit vlastní dokončení. |
| M11 – starý ACK spustí další turnajovou fázi pod B | Opraveno před vstupem do další fáze a po čekání. Vnitřní jinodoménové writery nejsou tímto prohlášeny za opravené. |
| M12 – vnější profilový guard nezabrání vnitřní match publikaci | Opraveno na hranici saveSecureMatch; původní D1/D2 a PlayersWriteRepository zachovány. |
| M13 – odmítnutý servisní DELETE skryje archiv a vytvoří tombstone | Opraveno: lokální archiv/recovery/tombstone jen po potvrzeném DELETE; dílčí LIVE chyba se dál hlásí jako dílčí. |
| M14 – opožděný skutečný lookup obnoví staré UID | Opraveno volitelným contextem lookup/token helperů pro potvrzení; jejich ostatní volání mají původní kontrakt. |
| M15 – selhaný backup GET se potlačí a následuje PUT | Otevřeno, původní protokol zachován. |
| M16 – cleanup GET→DELETE může smazat mezitím dokončený stav | Otevřeno, původní protokol zachován. |

## Co se nemění

Zachovány endpointy, metody, hlavičky, cache/no-store, payloady včetně neznámých polí, návratové hodnoty platné relace a původní HTTP chyby. Nové odmítnutí zastaralé operace používá MATCHES_IDENTITY_CHANGED; serverWriteConfirmed na context chybě pouze zaznamenává již přijaté úspěšné ACK, neodvozuje výsledek při výpadku. Žádné retry, rollback, žurnál, Rules, schema, ETag protokol ani sportovní změny.

Historický Doubles repair stále vlastní aplikace a používá původní oprávněný PUT. Je označen readRepair, aby sám nezneplatnil svůj collection load; jiný potvrzený zápis ho zneplatní před případným odesláním. Už odeslaný opravný PUT není zrušen. Controller nově posuzuje celý existující identity scope a potvrzenou revizi; stejné platné souběžné požadavky dál sdílejí Promise, včetně čekání na Auth.

Backup a cleanup získaly jen lokální generační guard mezi kroky; GET→PUT/DELETE, fail-open preflight a jejich význam se nemění. Stejná relace s neúspěšným turnajovým zápisem stále vrací false a autoFinalize stále odemyká podle původního kontraktu. Po zneplatnění relace se už neodemkne zápas nového účtu, nevynuluje jeho navigace ani nezahájí další match požadavek.

Turnajové/ligové/LIVE/streamové transporty nebyly plošně zabezpečeny. Vstup do dalších fází a jejich vnější pokračování jsou střeženy, ale vnitřní autorizace a publikace těchto writerů mají samostatné riziko. Například deleteSecureTournament a processLeagueResult potřebují vlastní budoucí audit/opravu; tento PR nepředstírá atomickou operaci mezi větvemi ani dokončení všech workflow napříč doménami. Žádná implementace 10f2a-2/10f2b.

## Ověření

- 64 cílených Node PASS: původní nebezpečné účinky jsou na baseline vyžadovány jako reprodukce, kandidát musí splnit ochranné assertions. Nejde o přepsání historických fixtures nebo oslabení očekávání. Auth/ACK/JSON matice B, A→B→A, logout, nová generace stejného UID, role/profil/ověření; úspěšný token refresh generaci nezneplatní. Skutečné tělo lookup i refresh helperu je testováno s mockovanými endpointy.
- HTTP/error parita save/delete/confirmation pro401/403/412/network/decode, neznámá pole a úspěšné payloady/cache/efekty; backup protokolové characterization testy výslovně neznamenají serverovou bezpečnost. Nula nových automatických opakování a žádný nový síťový endpoint.
- Browser baseline i kandidát1440/390: Auth/ACK, skutečný inbox dialog, DELETE proti starému GET, starý finalize catch/finally. Baseline vady reprodukovány, kandidát PASS, 0 JS errors, všechny požadavky zachyceny. V tomto posledním scénáři jsou renderMatch/autosave/heartbeat nahrazeny záznamovým/no-op adaptérem, aby sportovní render nepřepisoval sledovaný testovací stav; nejde o ověření sportovní logiky tímto reproduktorem.
- Existující match-read-session browser baseline/kandidát desktop/mobil, production-recovery a manuální/automatický recovery-auth browser PASS; vše izolované mocky. Zachovány normalizace, opravy, confirmation/cache a recovery včetně storage quota/denied.
- Mobilní other-disciplines, solo14 a mobile-preview PASS. Stream-controls PASS simple/full včetně skutečného overlay, HTTP403/konflikt/ověření; žádné produkční zápisy. Stream-isolation i stream-lag PASS. Společný shell běh byl po vypsání všech PASS stream-controls ručně ukončen při čekání bez výstupu; zbývající isolation/lag proto proběhly samostatně a prošly. Žádná assertion nebyla vypnuta; finální stream CI se posuzuje nezávisle.
- Kompletní produkční Node sada691 PASS/0 FAIL/3 SKIP; release gate a diff-check PASS. Tři SKIP jsou existující podmíněné kontroly, žádný nový skip. Experiment28 PASS/2 původní FAIL: experimentální core neodpojí uložený zápas při neznámé identitě; zbytkové UID bez autentizace připouští vlastníka. Jejich zdroje jsou proti mainu beze změny a mimo produkční bootstrap. Historický audit odstraněného žurnálu nebyl míchán do akceptační sady.

Živé Auth/Rules, skutečná produkční data, fyzické telefony a konflikty mezi zařízeními nebyly testovány. Mocky je nenahrazují. Návrat revertem celého PR v novém vydání, bez vracení či migrace dat.

Testované produkční zdroje před commitem (tracked změny pouze této etapy; po commitu ověřit čistotu):
- index.html SHA256 83ce376e12a62833151673a55edfb6c72cb710032dd4dbc9f81ec5533af9f9ac
- assets/js/matches-load-controller.js SHA256 ad30bf15169781f769727de23672732bdf2a3f2fddaad116b9cbd5e55b4d2bfb
