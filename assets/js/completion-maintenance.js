// Same-origin recovery-only entry. No Auth, Firebase, writes, release or replay.
(function(){'use strict';
const status=document.getElementById('status'),list=document.getElementById('receipts');
const local=LocalPersistenceRepository.create({storage:()=>localStorage,keys:{completion:'bc_rybarna_match_completion_v1'}});
const repository=CompletionPersistenceRepository.create({readOnly:true,indexedDB:()=>indexedDB,legacy:{ids:()=>local.listCompletionIds(),read:id=>local.readCompletionRaw(id)}});
let generation=0;
async function refresh(){
 const current=++generation;list.replaceChildren();status.textContent='Načítání…';
 try{await repository.ready();const entries=repository.ids().map(id=>{const raw=repository.read(id),value=JSON.parse(raw);if(value.version!==1||value.attemptId!==id||!value.id||!value.owner?.uid||value.snapshot?.id!==value.id||!['NOT_COMMITTED','COMMITTED','UNKNOWN'].includes(value.primary?.state))throw Error('COMPLETION_INVALID_RECORD');return {raw,value};});
 if(current!==generation)return;
 for(const {raw,value} of entries){const card=document.createElement('article'),title=document.createElement('strong'),info=document.createElement('p'),button=document.createElement('button');title.textContent=value.id+' — '+value.primary.state;info.textContent='Vlastník (místní UID): '+value.owner.uid+' · profil: '+(value.owner.profileId||'neuveden')+'. Pouze export, zápis i pokračování jsou blokované.';button.type='button';button.textContent='EXPORTOVAT ÚPLNÝ ZÁZNAM';button.addEventListener('click',()=>{if(current!==generation)return;let url;try{url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='Poolcitadlo-completion-maintenance-'+String(value.attemptId).replace(/[^a-zA-Z0-9_-]/g,'_')+'.json';document.body.append(a);try{a.click();}finally{a.remove();}status.textContent='Stažení bylo zahájeno. Zkontrolujte soubor ve Stažených souborech; serverový stav se nezměnil.';const release=url;setTimeout(()=>URL.revokeObjectURL(release),60000);url=null;}catch(e){if(url)URL.revokeObjectURL(url);status.textContent='Export se nezdařil. Evidence nebyla smazána. Stránku ponechte otevřenou.';}});card.append(title,info,button);list.append(card);}
 status.textContent=entries.length?'Místní evidence: '+entries.length+' záznamů. Všechny akce kromě exportu jsou blokované.':'V tomto profilu není completion evidence. To nedokazuje dokončení ani stav serveru, jiných profilů nebo zařízení.';
 }catch(e){if(current!==generation)return;list.replaceChildren();status.textContent='Evidenci nelze bezpečně načíst. Nepokračujte ve hře ani v downgrade. Kód: '+(e.storage?e.message+': '+e.storage.name:'COMPLETION_INVENTORY_ERROR');}
}
document.getElementById('refresh').addEventListener('click',refresh);
addEventListener('pagehide',()=>{generation++;repository.close();});addEventListener('pageshow',e=>{if(e.persisted)refresh();});refresh();
})();
