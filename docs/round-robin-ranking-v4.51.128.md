# Každý s každým – v4.51.128

Dominik, 2. 12. 2026. Kandidát z main 4e09029, nenasazeno.

## Vyhodnocení

Počet výher oddělí první skupiny. U shody se počítá minitabulka: výhry, rozdíl racků; při rozdělení se znovu vyhodnotí pouze stále shodné podskupiny. Pokud minitabulka nic neoddělí, následuje celkový rozdíl racků a celkový počet vyhraných racků. Zbylá shoda nemá místo. Pořadí vložení řádků slouží pouze zobrazení, nikoli sportovnímu rozlišení. Pořadatel může zadat výsledek tempa nebo ručně seřadit nerozhodnou skupinu. Tempo se neměří aplikací.

Ikonka ⓘ se zobrazí jen při stejném počtu výher v dané skupinové tabulce. Její text vzniká ve stejném výpočtu (včetně skóre jediného vzájemného zápasu), nikoli odhadem ve view. Konečná tabulka, detail série a její body používají tentýž výsledek. Nevyřešená místa nebo rozhodnutí čekající na kontrolu nevytvoří medaili ani body; ostatní jednoznačná místa zůstávají platná. U více nezávislých skupin se nevymýšlí srovnání napříč skupinami: společné pořadí musí potvrdit pořadatel.

## Historie a ruční opravy

Nové turnaje groups používají verzi pravidel 1. Existující turnaje bez značky (včetně rozpracovaných, aby se nespustila skrytá změna jejich kontraktu) zůstávají na dosavadní cestě. Po dohrání nabídnou explicitní potvrzení nových pravidel nebo plnou ruční opravu. Potvrzení upozorní na dopad na sérii. Bez něj se žádné historické pořadí ani body nemění. Toto je záměrná kompatibilní hranice, nikoli automatická migrace.

Plné ruční pořadí používá manualPlaces; historická struktura svůj existující manualPlaces. Audit obsahuje důvod, datum, UID, původní a nové pořadí i automatickou referenci. Návrat k automatice s potvrzením smaže aktivní ruční pořadí/rozhodnutí, zachová audit. Skóre zápasů se nemění. Po opravě skóre nesouhlasí scoreKey: rozhodnutí je nutné znovu potvrdit, do té doby nevytvoří umístění/body. Potvrzení jedné shody nepotvrdí jiná neověřená rozhodnutí. Archivní turnajová data ani playoffRevisionHistory se nepřepisují.

## Zápis a ověření

Cílený GET /tournaments/{id} s ETag při otevření i potvrzení; kontrola oprávnění, relace a úplného původního stavu; jediný podmíněný PUT a readback. Konflikt, ztráta identity nebo neověřený ACK nevyvolá automatický retry, rollback ani archivní GET. Ostatní zapisovací cesty/staré klienty tento PR nepřepisuje: zůstává jejich omezení souběhu. Návrat revertem celého PR v dalším vydání bez obnovy dat.

11 cílených Node testů: dvojice, kruh, částečná minitabulka, pořadí kritérií, nerozhodná shoda, tempo/ruční/auto, neplatnost po opravě, historická kompatibilita, více skupin, oprávnění/ETag/relace, vysvětlení. Browser skutečné aplikace 1440/390: ovládání ikony, 4 skutečné mockované If-Match PUT, body série, skóre, audit, reload, nepřístupné ovládání pro cizí účet a žádný GET celého archivu. Živé Auth/Rules ani fyzický mobil nebyly ověřeny. Starý lounska-round-robin-browser skončil stejným timeoutem ODEBRAT na main i kandidátu; jeho kontrolu nezamlčujeme ani neupravujeme nesouvisející autoritu sérií.
