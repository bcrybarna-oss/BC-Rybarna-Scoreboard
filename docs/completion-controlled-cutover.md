# PR112 / v4.51.159 — připravený řízený cutover (12.12.2026)

**NO MERGE; žádná publikace Rules, změna dat, merge ani deploy.** Nová příprava pokračuje po469715a. Aplikace se nemění. Soukromé kompletní Rules nejsou v Git.

## Ověřené podklady

Dne12.12.2026 načteny autorizovaně pouze metadata správné instance a aktuální produkční Rules. Ověřeny projekt bc-rybarna-scrbrd, instance bc-rybarna-scrbrd-default-rtdb, její ACTIVE stav/URL a dosavadní oprávněná CLI identita/IAM pro čtení; samostatný neinvazivní IAM test potvrdil i oprávnění k budoucí publikaci (žádný Rules PUT). Žádná herní data nebyla čtena nebo měněna. Rules jsou přesně shodné s dříve publikovanými B.

| Soukromý kompletní soubor | SHA256 |
|---|---|
| 01-match-write-lock.json | eebe5c7c58581529ac0812005443f0175a432d8dcb4695c4ee6d457192838534 |
| 02-restore-permissions.json (přesný aktuální originál) | 30a0495063d613c2adc10f3158427ed65115eb698c0d91828da41287cedd2f56 |

Soukromá složka mimo repo: private/firebase/pr112-controlled-cutover-2026-12-12 (v projektovém rodiči). Obsahuje i nezměněný GET snapshot, manifest/revize, emulator výsledky, návrh souhlasů, read-only kontrolní skript a podrobný operátorský postup. Žádné heslo/token/servisní klíč. Skutečné Rules a identita operátora se nezveřejňují.

Lock přepne pouze oba match write granty na false včetně confirmations. Root nemá nadřazený povolující grant, žádný match potomek nezůstává povolený. Ostatní oprávnění/read/validate/indexy a větve jsou strukturálně nezměněné. Restore je bajtová kopie aktuálního celého Rules souboru, nikoli nová autorizační politika.

## GO / STOP checklist pro vlastníka

1. **GO** pouze po schválení údržbového okna, zastavení všech uživatelů/privilegovaných writerů a jiných publisherů Rules; lokální neuložené zápasy bezpečně zachované/exportované, in-flight pokusy vyhodnocené. **STOP** při nejistotě; UNKNOWN neopakovat ani neodemykat.
2. **GO A** jen se samostatným souhlasem publikace locku, ověřeným lokálním hash a bezprostředním autorizovaným GET aktuálních Rules odpovídajícím originálu. Přesná instance/identita, žádný default projekt. **STOP** při driftu/IAM/síti/chybě JSON.
3. Publikovat nejvýše jednou celý schválený lock dosavadním postupem, potom nový GET/readback celé aktivní revize. **STOP** při nejasném ACK či neshodě, žádný automatický retry/restore. Nyní se nic nepublikuje.
4. **GO B** až po doloženém locku, samostatně schválené čerstvé kompletní záloze při klidu writerů, uzavření všech starých karet/PWA/profilů s potvrzením vlastníků zařízení a fyzickém iPhone checklistu na izolovaných datech. Samostatně schválit finální PR head/merge/deploy159; povinné kontroly neobcházet. Ověřit skutečně publikovaný commit/verzi/zdroje a maintenance, zatím neuvolňovat uživatele.
5. **GO C** jen s novým souhlasem pro restore přesného hashe, pokud bezprostřední GET stále odpovídá locku, všechny klienty159/pending LS+IDB a provozní podmínky ověřeny. Restore úplného původního souboru, nový úplný GET/readback. Při jiných Rules **STOP**, starý restore nesmí přepsat cizí novější pravidla.
6. **GO D** pouze po výslovném uvolnění vlastníkem a přijetí rizika přehlédnuté staré karty. Zařízení vstupují nově načtenou159. Samotný deploy ani tento checklist žádný souhlas nenahrazuje.

## Revize, omezení a rollback

Rules GET nevrací ETag. Revizi proto identifikují uchované raw/canonical SHA256, čas, metadata a plný readback. Před publikací kontrola max60s stará; při prodlevě znovu GET. Není to atomické Rules CAS. Nutný klid všech ostatních publisherů mezi před/po kontrolou, jinak STOP. If-Match u herních zápasů zůstává nezměněný a neřeší Rules publikaci.

Žádné produkční mutační probe: aktivaci dokládá přesný read-only readback stejného kompletního souboru ověřeného v emulátoru. Skutečný produkční Auth/Rules deny pokus se neprováděl. Lock chrání match klientské zápisy včetně admina, nikoli Admin SDK, dříve přijatý PUT nebo jiné domény/LIVE. Proto provozní klid zahrnuje celou aplikaci, nejen matches.

Po restore může přehlédnutá158 znovu zapisovat — tato varianta **není trvalý version gate**. Vyžaduje evidované ukončení starých klientů a výslovné přijetí zbytkového rizika. Bez toho NO MERGE. Fyzický iPhone stále vyžaduje checklist z [release/rollback](completion-release-rollback.md).

Při chybě ponechat lock a používat pouze maintenance159 stejného originu/profilu (LS1+IDB1/full export, UNKNOWN bez retry/release). Je-li již odemčeno, zastavit používání, čerstvě ověřit aktuální Rules a vyžádat nové schválení přesného locku; při driftu STOP. Žádné automatické vracení práv, serverových dat nebo verze158. Nové potvrzené výsledky a pending receipts zachovat.

## Důkaz

`tests/completion-match-lock-emulator.cjs`: **24 PASS /0 FAIL**, skutečný RTDB4.11.2 engine, kompletní soukromé lock/restore soubory a syntetické Auth. Owner/manager/system_admin i skutečná privilegovaná e-mailová výjimka (anonymní fixture), confirmations PUT/PATCH/DELETE, POST/create, partial/child, root/collection/multipath, conditional PUT/DELETE, platné200 a konfliktní412 po restore. Za locku žádná změna dat; read/history/ETag zachované; lock→restore→lock s přesnými plnými Rules readbacky a nezměněnou historií. U všech ostatních větví prokázána strukturální shoda. Nejde o živý Auth test nebo Safari storage test. Produkční implementace od469715a nezměněna; dřívější rozsáhlé app regrese nejsou znovu spouštěné bez důvodu.
