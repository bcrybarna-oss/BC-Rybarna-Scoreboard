# v4.51.159 — přechod a údržbový návrat (PR #112)

**NO MERGE do provozního potvrzení níže. Nic zde není schválením deploye.** Základ v158/41e6b06, kandidát v159. Fyzický iPhone dosud neověřen.

## Prokázané hranice

Dvě skutečné stránky v jednom Chrome browser contextu, se společným originem, localStorage a nativním IndexedDB: v159 uloží UNKNOWN; již otevřená v158 jej nevidí a dokáže odeslat další PUT téhož zápasu. Reload jen nové stránky ponechá starou na v158. Test očekává tento nebezpečný výsledek jako důkaz omezení, nikoli jako záruku bezpečného souběhu. Firebase odpovědi/ACK jsou mockované; žádný živý Auth/Rules ani serverový konflikt tím není ověřen. Dvě v159 karty mají atomický unikátní IDB claim: jediný PUT. Lokální ochrana nesdílí stav mezi zařízeními, profily ani storage partitions.

BroadcastChannel není dálkové zastavení staré aplikace. Deploy, nová karta ani její reload nezmění již načtený v158 JavaScript. Příprava nezavádí serverový version gate ani Rules lock. Technická záruka zastavení všech starých writerů proto **neexistuje**. Případný dočasný serverový lock writerů / version gate vyžaduje samostatný návrh a schválení; Rules samy nezastaví privilegované Admin SDK. Neomezený smíšený provoz v158/v159 není bezpečný.

## Historický návrh přechodu bez serverového locku (nahrazen12.12.)

**Aktualizace12.12: aktuální závazný návrh řízeného lock/cutover je [GO/STOP postup](completion-controlled-cutover.md). Následující starší kroky bez serverového locku se samostatně nepoužijí.**

1. Vlastník schválí okno a jmenovitě zajistí nepoužívání aplikace na všech zařízeních/profilech (včetně PWA, soukromých a uspaných karet). Administrativní writery zůstanou v klidu. Nelze-li evidovat všechny uživatele/klienty, STOP; vyžádat samostatně schválený technický lock.
2. **Před zavřením** každé staré karty zachovat případný neuložený zápas/export a dosavadní recovery. UNKNOWN nedokončovat znovu ani neodemykat. Nic nemažeme a neimportujeme. Pokud zachování nelze ověřit, STOP. Poté všechny staré karty/PWA ukončit, nejen přepnout do pozadí nebo obnovit novou kartu.
3. Zaznamenat potvrzení vlastníků jednotlivých zařízení/profilů. Jde o provozní atestaci, nikoli technický důkaz neexistence uspané karty. Teprve samostatně schválený merge/deploy v159. Bez změny Firebase/Rules/dat.
4. Z každého používaného profilu otevřít novou kartu, ověřit v159 a hydrataci evidence. Pending LS v1 i IDB v1 zůstávají blokované podle původního kontraktu. Při chybě úložiště nabídnout export, nikdy neobcházet bariéru. Starou kartu s rozpracovaným zápasem neotevírat souběžně.
5. Projít níže fyzický iPhone, zkontrolovat verzi/zdroje a chyby. Teprve výslovné uvolnění vlastníkem. Návrat starého zařízení musí začít uzavřením starých karet, ne jejich pokračováním. Nelze-li tuto podmínku provozně udržet, NO MERGE a řešit technický gate samostatně.

## Připravená kompatibilní maintenance varianta

V témže nasazení je samostatný vstup `assets/completion-maintenance.html` (relativně k aplikaci, tedy na GitHub Pages `/BC-Rybarna-Scoreboard/assets/completion-maintenance.html`). Zachovat tento v159 HTML a jeho tři JS soubory včetně `CompletionPersistenceRepository`. Nesmí se přesunout na jiný host/origin/profil: cizí úložiště nebude vidět.

Při incidentu znovu zastavit používání a ukončit všechny běžné karty jako při cutover. Otevřít pouze tento maintenance vstup. **Není to vzdálené odstavení běžného indexu**, který zůstává dostupný; stejné provozní omezení platí i při návratu. Není dovoleno jednoduše nasadit v158 nebo smazat IDB. Maintenance je konkrétní recovery-only varianta, nikoli plnohodnotný návrat herních funkcí.

- Čte LS v1 a IDB v1 přes stejné produkční repository v explicitním `readOnly` režimu. Obě mutační API vždy odmítnuta, žádné vytvoření chybějící DB, změna completion řádků, release/replay/import/hraní ani Firebase/Auth request. CSP navíc blokuje síťová spojení.
- Zobrazuje všechny místní vlastníky s jasným označením UID/profilu. **Nedokazuje Auth a není filtrem podle přihlášení**; je určena držiteli daného zařízení. Export obsahuje osobní údaje. Nepoužívat sdílené zařízení bez jeho oprávněného držitele.
- Export každého záznamu zachovává přesný původní raw JSON, celé racky/UNDO a stav. UNKNOWN se nemění. Stažení neoznačujeme jako bezpečně uloženou kopii; operátor musí skutečný soubor otevřít a ověřit. Chyba exportu/čtení je viditelná a není vydávána za prázdnou evidenci. Prázdný inventář neprokazuje stav serveru/jiného zařízení.
- Reload zachová záznamy; URL downloadu není zrušené při kliknutí. Žádné automatické čištění. Při chybě DB či konfliktu LS/IDB STOP, zachovat profil a soubory. Návrat do hry až po jednotlivém oprávněném vyhodnocení serverového stavu; GET shoda nepotvrzuje konkrétní UNKNOWN operaci.

## Fyzický iPhone Safari — krátký checklist

Pouze schválená izolovaná testovací data, skutečný Safari/profil a připravený endpoint mock/test; žádné testovací produkční zápisy.

- [ ] Zapsat iOS/Safari/verzi klienta159. Zavřít všechny v158/PWA karty; ověřit stejné úložiště/origin, nikoli privátní profil.
- [ ] Normální Winner Table dokončení: všechny racky/skóre/UNDO, jediný primární PUT, správný COMMITTED. Zachytit strict transaction complete a nezávislý IDB readback před PUT existujícím browser harness logem/remote inspectorem, ne pouze podle UI úspěchu.
- [ ] Naplnit jen syntetické localStorage v izolovaném profilu. Dokončit cca425kB zápas: IDB plný readback před jediným PUT; recovery se nemění. Při nedostupném IDB i LS žádný PUT a dostupný export. Nemanipulovat s produkční cache.
- [ ] Simulovaný ztracený ACK → UNKNOWN: export stáhnout, otevřít JSON a ověřit všechny racky/UNDO/skóre. Reload, zavření/znovuotevření Safari a změna A→B→A nesmí spustit PUT ani změnit UNKNOWN na playing.
- [ ] Otevřít maintenance ve stejném profilu: LS v1 i IDB v1, úplný export, UNKNOWN bez retry/release; žádná síťová mutace. Po reloadu stejný výsledek. Zkontrolovat 320/390px a Stažené soubory.
- [ ] Skutečně potvrzený výsledek znovu načíst pouze v testovacím prostředí, ověřit přesné skóre/racky a jediný zápis. Vyhodnotit případné Safari storage denial/private/eviction samostatně; emulovaná šířka není fyzický Safari test.

## Stav důkazů

`tests/completion-cutover-browser.cjs`:1440/390/320px, skutečné dvě karty a nativní úložiště, přesné raw exporty LS+IDB, UNKNOWN/reload/A→B→A, souběh1 PUT, maintenance0 externích requestů/0 mutací, obě API read-only, absence DB bez jejího vytvoření, denied inventory/export failure. Síť pouze mock; neposkytuje technický důkaz uzavření všech klientů nebo Safari durabilitu. Existující nativní storage a completion regrese se používají beze změny očekávání. Provozní potvrzení cutover/maintenance a fyzický checklist stále chybí: **NO MERGE**.

Navazující serverová proveditelnost a alternativa dočasného oboustranného match locku: [gate PoC](completion-server-gate-feasibility.md). Jde pouze o izolovaný návrh; současná159 nemá nový issuer. NO MERGE beze změny.
