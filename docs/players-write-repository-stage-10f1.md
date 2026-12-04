# 10f1 — PlayersWriteRepository, kandidát v4.51.141

Zadavatel: Dominik, 4. 12. 2026. Základ `74433a5f70f5476bccb66d3f17c6dfa490afabb1` / v4.51.140, merge PR #91. Před prací čisté tracked zdroje, pouze dřívější untracked `output/`. Žádný merge, deployment ani produkční Firebase.

## Inventář a hranice

| Cesta / volající | Transport po přesunu | Vlastník orchestrace a stavu |
|---|---|---|
| `saveSecurePlayer`, `deleteSecurePlayer` | `securePlayerRequest` → jediná app-owned `securePlayersWriter.write` → `/players/{id}` PUT/DELETE | Aplikace: context, mapa, publikace a render po ACK. |
| Přímý PUT migrace a admin create | Stejný `write`, původní payload/URL/headers/no-store | Aplikace: zachycené vstupy, fronta, `/users`, UI, catch/finally. |
| Placeholder, legacy promotion, admin claim/repair/hidden/release/merge, onboarding, de/reaktivace, profilový editor | Přes stávající `saveSecurePlayer`; bez změny call sites | Aplikace: celý D1/D2 workflow. Hashy 27 pojmenovaných funkcí ověřují nezměněná těla, včetně Auth a jiných writerů. |
| Send/accept/decline/cancel/counter/played výzev | `challengeActions.write` serializuje jako dříve; `writePrepared` pouze `markSent` → stejné PUT → raw Response | MatchChallengeActions nadále vlastní autorizaci, vlastní ticket, bariéru, deduplikaci, ACK/error/unknown, refresh a publikaci. Žádná druhá autorizace, serializace, decode ani nová bariéra. |
| `/players` collection GET a by-id GET při `linkTournamentGuest` | PlayersReadRepository beze změny; by-id GET zůstává v `securePlayerRequest`, pouze nemutační větev | Aplikace / existující reader. GET není součástí 10f1. |
| `/users`, `/profileClaims`, matches/tournaments/league/series/appData | Nepřesunuto ani neopravováno | Stávající aplikace a moduly, původní kontexty/oprávnění. |

Repository je stateless. Explicitní závislosti: `authorize`, `url`, `fetch`, `beginWrite`. Jediná instance vzniká za securePlayersReader a před bootstrapem; vlastní produkční script načten před hlavní aplikací, při chybě není fallback. Jediný HTTP sender obou profilových write cest je v novém modulu. Původní mutační fetch těla v index.html odstraněna; orchestrace nepřesunuta do skrytého callbacku.

`write` zachovává check → options/JSON → beginWrite → Auth → check → credential URL/fetch → HTTP check → check(true) → JSON → check(true) → finally/release. Chyby NO_AUTH, PLAYER_SECURE_status, síť/decode i PLAYER_SESSION_CHANGED/serverWriteConfirmed zachovány. Context vytváří aplikace; repository nemá vlastní generaci, profilovou mapu, tokeny, DOM, persistence, polling, retry ani rollback.

## Důkazy a testy

- Neměnná fixture `tests/fixtures/players-write-main-74433a5.json`: baseline source SHA256 `459ebafeda5e904d0f6b4cf903a6aa6278f9b4e8b79a87106bdf075938bbc768`. Obsahuje přesné původní transporty a hash inventář nedotčených workflow. Historická D1/D2 fixture zůstává původní.
- Nová baseline/candidate parita kontroluje skutečné metody/URL/headers/JSON, pořadí efektů, návraty a chyby PUT/DELETE/GET; 401/403/412, Auth false/throw, síť/ztracené ACK, JSON decode a neobvyklé JSON. Pending Auth/ACK/JSON × B/A→B→A/logout/role/profil/ověření/generace, nested bariéry/čekající read, raw challenge Response a přesné serializované bytes. Všech 44 PR #91 testů nyní používá skutečný nový modul.
- Browser baseline/kandidát: skutečná aplikace a moduly, 1440/1280/390, editor, admin repair, migrace, účet/opožděné ACK, quota/denied a reload. Za viewport 6 mockovaných PUT a 0 jiných mutací/page errors. Players reader desktop/mobil včetně lifecycle a souběhu; challenges reader/actions; mock manuální/automatická Auth recovery. První rozšířený běh měl timeout readiness editoru na1280; samostatný1280 a celé baseline/candidate opakování prošly bez prodloužení timeoutu. Příčina prvního timeoutu neprokázána, diagnostika při dalším selhání zachována.
- Celá produkční Node sada 627 PASS / 0 FAIL / 3 SKIP (tři privátní backup-fixture kontroly bez lokálních podkladů), release gate a diff-check PASS. Stream controls/isolation/lag a všechny tři mobilní sady PASS odděleně od Node. Experimentální sada 28 PASS / 2 původní FAIL (nedostupná identita neodpojí; zbytkové UID opravňuje), core i experimentální testy shodné s main. Historický audit odstraněného žurnálu neopakován, není produkční PASS.

## Omezení, návrat, další etapa

Strukturální přesun neopravuje nový protokol: odeslaný PUT může dokončit, ztracené ACK se neopakuje ani neověřuje shodou GET. Celoprofilový PUT a vícekrokové workflow zůstávají neatomické. Samostatné match/tournament/league writery včetně jejich volání z merge/promotion mají dřívější rizika mimo tuto etapu. Živé Auth/Rules a fyzická zařízení neověřeny; veškeré browserové zápisy zachyceny v izolovaných mockách.

Návrat revertem celé 10f1 v novém vydání, bez datové migrace/vracení dat. 10f2 lze teprve samostatně zadat po vyřešení či výslovném omezení vlastního identity kontraktu match writerů; připravenost tohoto profilového přesunu není potvrzením jejich bezpečnosti. 10f2/10f3 nezahájeny.
