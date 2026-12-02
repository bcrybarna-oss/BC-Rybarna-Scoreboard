# Přiřazení hosta k profilu – v4.51.127

Zadavatel Dominik, 2. 12. 2026. Cílená úprava existujícího přiřazení; základ main 272112c. Nenasazeno.

## Postup

1. Oprávněný přihlášený správce otevře PŘIŘADIT PROFIL u hosta konkrétního turnaje, zvolí existující profil.
2. Čte se čerstvý turnaj s ETag a cílový profil. Kontrolují se oprávnění, duplicita a rozehraný stav. Známé scoreboardMatchId a případné starší místní odkazy vedou pouze k cíleným GET, nikdy ke čtení celého archivu.
3. Existující samostatný zápas vyžadující změnu ID nebo nesouhlasící vazba znamená STOP bez zápisu. Chybějící samostatný záznam se nevytváří. Pokud samostatný zápas již nese novou identitu a správnou vazbu, není potřeba jej měnit. Tento nástroj není vícecestná migrace.
4. Uživatel výslovně potvrdí jména, cílový profil, turnaj a rozsah. Nahrazení ID běží nad kopií serverového modelu, zachová skóre, pozice, postupy i neznámá pole. Swiss/penalty a identity v korekcích se doplnily k původnímu helperu pro skupiny/SKO/DKO/historické struktury.
5. Jediný If-Match PUT cílového turnaje, následný úplný readback a porovnání původním normalizovaným fingerprintem. Po ověření lokální propojení přes původní relinkHistoricalGuestMatches a překreslení existujícího pořadí série. Žádná změna Rules, bodovacího algoritmu, celé /appData ani zápis /matches.

## Chyby a opakování

403/412 neznamená úspěch a nezmění místní model před potvrzením. Po nejasném ACK se nic neopakuje; ověřené ACK s neúspěšným readbackem se nevydává za vrácený zápis. Dialog pravdivě vysvětlí nejistotu a zakáže další potvrzení; je nutné načíst aktuální turnaj. Pokud už host není přítomen, opakování neprovede nový PUT a nevydává to za důkaz konkrétní minulé operace. Paralelní kliknutí sdílejí Promise; stará relace nesmí změnit nové UI. Neexistuje automatický rollback ani vymazání dat.

## Ověření a omezení

Model Gala není export aktuální produkce: skutečné generátory vytvoří 12 účastníků, dvě skupiny a SKO se šesti postupujícími a třetím místem, celkem 36 dokončených zápasů. Test skutečné aplikace na 1440/390 px porovnává všechna skóre, pořadí zápasů, body obou turnajů a sloučení dvou řádků série na jeden, potvrzení, jediný PUT při dvojím kliknutí, reload a neoprávněné UI. Unit testy pokrývají také duplicitního účastníka, ETag, 403, pozdní odpověď, účet, aktivní snapshot, Swiss/DKO/SKO/historii/korekce a nejasný ACK/readback. Vše jsou izolované mocky, nikoli živé Auth/Rules.

Bez přístupu k aktuálním produkčním datům nelze předem slíbit provedení u konkrétního Gala turnaje: záleží na ověřených samostatných vazbách. Pokud vyžadují další zápisy, UI je musí odmítnout; jejich koordinovaná oprava potřebuje samostatný postup a schválení. Stávající automatická historická propagace hostů se nepřepisuje a tento nový manuální handler ji nepoužívá. Návrat revertem celého PR v novém vydání, bez vracení dat.

Lokální produkční Node sada: 484 PASS / 0 FAIL / 3 SKIP; 7 cílených unit PASS, browser 1440/390 PASS, release gate PASS. Produkční Auth/Rules se tím neprohlašují za ověřené.

## Doplnění podle skutečné struktury Gala (PR #78)

Zadavatel upřesnil 38 ručně zadaných zápasů a 5 skupinových zápasů hosta ve skupině B, bez jeho účasti v play-off. Browserová regrese nyní generuje tuto strukturu (30 skupinových + 8 play-off), včetně syntetických manual_tournament_ odkazů. Nejde o nové čtení produkce: mock vrací u těchto pěti cílených GET null. Prefix ID není důkazem neexistence ani existence serverového zápasu; původní blokace skutečně existujících záznamů vyžadujících opravu je zachována.

Nahrazení identity nyní aktualizuje také manualGroupSeedOrder, manualSeedOrder, skupinové seedOrder a checkin.paidPlayerIds/unpaidPlayerIds. Zachovává jejich pořadí a ostatní údaje. Archiv playoffRevisionHistory zůstává přesně stejný, včetně původních identit. Současný kód jej pouze archivuje/omezuje počet verzí; žádný editor ho neobnovuje do aktivního stavu. Regrese porovnává archiv před/po, všech 38 výsledků, přesně 5 cílených GET, reload a nové nasazení pomocí produkčního startHybridPlayoff nad aktualizovanými skupinami. Staré ID po přenasazení zůstává pouze v historickém archivu. Případná budoucí funkce obnovy archivní revize musí toto rozlišení výslovně řešit.
