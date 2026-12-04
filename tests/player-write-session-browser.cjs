'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8'),origin='https://player-write-isolated.local';
const anchor='  cacheLoad();renderHome();renderNotificationCenter();';
const hook=`
window.playerWriteProbe={
 seed(owner){clearRuntimeCloudIdentity();cloudUid=owner;cloudAuthenticated=true;cloudEmailVerified=true;cloudIdToken='mock-'+owner;cloudTokenExpiresAt=Date.now()+3600000;currentUserPlayerId=owner.toLowerCase();currentUserRole='system_admin';data.players={p:{id:'p',name:owner+' profile',ownerUid:owner,active:true,future:{zero:0,nullable:null}},q:{id:'q',name:'Second'}};data.matches=[];data.tournaments=[];securePlayersReader.syncIdentity();},
 start(name,kind){this.results[name]='pending';const task=kind==='migration'?migratePlayersToSecureBranch():kind==='placeholder'?ensurePlaceholderPlayer('Guest'):saveSecurePlayer(data.players.p);task.then(()=>this.results[name]='fulfilled',e=>this.results[name]=e.message);},
 results:{},
 authWait(){this.savedAuth=ensureCloudToken;ensureCloudToken=()=>new Promise(resolve=>this.releaseAuth=resolve);},
 restoreAuth(){ensureCloudToken=this.savedAuth;},
 editor(){editingPlayerId='p';pendingProfilePhoto='';for(const [id,value]of Object.entries({profileName:data.players.p.name,profileNickname:'',profileClub:'Club',profileNote:'',profileEquipment:'',profileAchievements:''}))$(id).value=value;$('profileUseNickname').checked=false;$('profileModal').classList.add('show');},
 snapshot(){return {players:data.players,modal:$('profileModal').classList.contains('show'),name:$('profileName').value,migration:$('playersMigrationStatus').textContent,reader:securePlayersReader.snapshot()};}
};`;
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'}),calls=[],errors=[],otherWrites=[];let hold=false,pending=[];
  await context.addInitScript(()=>{const ids=[],interval=window.setInterval.bind(window),timeout=window.setTimeout.bind(window);window.setInterval=(...a)=>{const id=interval(...a);ids.push(id);return id;};window.setTimeout=(fn,ms,...a)=>{const id=timeout(fn,ms,...a);if(ms>=1000)ids.push(id);return id;};window.pauseBackground=()=>ids.forEach(id=>{clearTimeout(id);clearInterval(id);});});
  await context.route('**/*',route=>{
   const request=route.request(),u=new URL(request.url());
   if(u.origin===origin){if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:html.replace(anchor,hook+'\n'+anchor)});const file=path.resolve(root,'.'+decodeURIComponent(u.pathname));if(file.startsWith(root+path.sep)&&fs.existsSync(file))return route.fulfill({path:file,contentType:file.endsWith('.js')?'application/javascript':undefined});}
   if(/firebaseio|firebasedatabase|identitytoolkit|securetoken/.test(u.hostname)){
    if(request.method()!=='GET'&&u.pathname.startsWith('/players/')){calls.push({path:u.pathname,body:request.postDataJSON(),auth:u.searchParams.get('auth')});const reply=()=>route.fulfill({contentType:'application/json',body:JSON.stringify(request.postDataJSON())});if(hold){pending.push(reply);return;}return reply();}
    if(request.method()!=='GET')otherWrites.push({path:u.pathname,method:request.method()});
    return route.fulfill({contentType:'application/json',body:'null'});
   }
   return route.abort();
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('dialog',dialog=>dialog.accept());
  try{
   await page.goto(origin);await page.locator('#cloudOfflineBtn').click();await page.evaluate(()=>pauseBackground());
   await page.evaluate(()=>{playerWriteProbe.seed('A');playerWriteProbe.authWait();playerWriteProbe.start('auth','save');});
   await page.evaluate(()=>{playerWriteProbe.seed('B');playerWriteProbe.releaseAuth(true);playerWriteProbe.restoreAuth();});
   await page.waitForFunction(()=>playerWriteProbe.results.auth==='PLAYER_SESSION_CHANGED');assert.equal(calls.length,0);
   hold=true;await page.evaluate(()=>{playerWriteProbe.seed('A');playerWriteProbe.editor();});
   await page.locator('#saveProfile').click();await page.waitForFunction(()=>playerWriteProbe.snapshot().reader.writes===1);while(!pending.length)await new Promise(r=>setTimeout(r,10));
   await page.evaluate(()=>{playerWriteProbe.seed('B');playerWriteProbe.editor();});const fresh=await page.evaluate(()=>playerWriteProbe.snapshot());
   await pending.shift()();await page.waitForTimeout(50);assert.deepEqual(await page.evaluate(()=>playerWriteProbe.snapshot()),fresh);assert.equal(calls.length,1);assert.equal(calls[0].auth,'mock-A');
   await page.evaluate(()=>{playerWriteProbe.seed('A');playerWriteProbe.start('migration','migration');});while(!pending.length)await new Promise(r=>setTimeout(r,10));
   await page.evaluate(()=>{playerWriteProbe.seed('B');document.getElementById('playersMigrationStatus').textContent='B draft';});await pending.shift()();await page.waitForFunction(()=>playerWriteProbe.results.migration==='PLAYER_SESSION_CHANGED');assert.equal(calls.length,2);assert.equal((await page.evaluate(()=>playerWriteProbe.snapshot())).migration,'B draft');
   hold=false;
   for(const failure of ['quota','denied']){
    await page.evaluate(kind=>{Storage.prototype.setItem=function(){throw new DOMException(kind,kind==='quota'?'QuotaExceededError':'SecurityError');};playerWriteProbe.seed('B');playerWriteProbe.start(kind,'save');},failure);
    await page.waitForFunction(kind=>playerWriteProbe.results[kind]==='fulfilled',failure);
   }
   assert.equal(calls.length,4);assert.deepEqual(calls.at(-1).body.future,{zero:0,nullable:null});assert.deepEqual(otherWrites,[]);assert.deepEqual(errors,[]);
   console.log('PASS profile identity/auth/ACK, actual editor, migration queue, quota/denied; '+width+'px; 4 mocked PUT, 0 other mutations, 0 page errors');
  }finally{for(const reply of pending)await reply().catch(()=>{});await context.close();}
 }}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
