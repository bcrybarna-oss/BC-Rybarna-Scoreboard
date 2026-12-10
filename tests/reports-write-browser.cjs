'use strict';
// Isolated production wiring/mutation check; no external request is allowed through.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(process.env.REPORT_WRITE_SOURCE||path.join(root,'index.html'),'utf8');
const hook=`
window.reportWriteTest={login(){clearRuntimeCloudIdentity();cloudUid='synthetic-admin';cloudAuthenticated=true;cloudEmailVerified=true;cloudIdToken='synthetic-token';cloudTokenExpiresAt=Date.now()+86400000;cloudRefreshToken='';currentUserRole='system_admin';document.querySelectorAll('.modal.show').forEach(e=>e.classList.remove('show'));},show:showScreen,submit:submitProblemReport,refresh:loadReportsAdmin};
`;
const html=source.replace(/(<script>\s*\(\(\) => \{)([\s\S]*?)(\}\)\(\);\s*<\/script>)/,(_,a,b,c)=>a+b+hook+c);
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{for(const width of [1440,390,320]){
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width,height:900}}),records={},mirrors={},writes=[],otherWrites=[],errors=[];
 try{await context.route('**/*',async route=>{
  if(require('./helpers/federal-statistics.cjs').serve(route))return;
  const request=route.request(),u=new URL(request.url()),kind=u.pathname,method=request.method();
  if(u.origin==='https://report-write-isolated.local'){
   if(kind==='/')return route.fulfill({contentType:'text/html',body:html});
   const file=path.resolve(root,'.'+kind);if(file.startsWith(root+path.sep)&&fs.existsSync(file))return route.fulfill({body:fs.readFileSync(file),contentType:file.endsWith('.js')?'application/javascript':file.endsWith('.svg')?'image/svg+xml':'image/png'});
  }
  if(!/firebaseio|firebasedatabase/.test(u.hostname))return route.abort();
  const report=kind.match(/^\/reports\/(.+)\.json$/),mirror=kind.match(/^\/reportIndexByUser\/([^/]+)\/(.+)\.json$/);
  if(method!=='GET'){
   const entry={kind,method,body:request.postData()?request.postDataJSON():null};
   if(report||mirror)writes.push(entry);else otherWrites.push(entry);
   const store=report?records:mirrors,id=report?.[1]||mirror?.[2];
   if(id){if(method==='PUT')store[id]=entry.body;if(method==='DELETE')delete store[id];}
  }
  const value=kind==='/reports.json'?records:report?records[report[1]]:kind.startsWith('/reportIndexByUser/')?mirrors:kind==='/players.json'?{}:null;
  return route.fulfill({contentType:'application/json',body:JSON.stringify(value??null)});
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto('https://report-write-isolated.local/');await page.locator('#cloudLoginModal.show').waitFor();
 await page.evaluate(()=>{reportWriteTest.login();reportWriteTest.show('reports');});
 await page.locator('#reportDescription').fill('Synthetic issue for transport parity');await page.evaluate(()=>reportWriteTest.submit());
 assert.equal(Object.keys(records).length,1);const id=Object.keys(records)[0];assert.equal(mirrors[id].description,records[id].description);
 // Server fields outside the mirror whitelist must survive the existing full primary update.
 records[id].future={preserve:[0,false,null]};
 await page.evaluate(async()=>{reportWriteTest.show('admin');await reportWriteTest.refresh();});
 await page.locator('#reportStatus_'+id).selectOption('resolved');
 await page.waitForFunction(()=>document.querySelector('#reportsAdminList')?.textContent.includes('VYŘEŠENO'));
 await page.waitForTimeout(100);
 await page.locator('#reportNote_'+id).fill('Synthetic reply');await page.locator('.report-save-note-btn').click();
 await page.waitForFunction(()=>!document.querySelector('.report-save-note-btn')?.disabled&&document.querySelector('[id^="reportNote_"]')?.value==='Synthetic reply');
 assert.equal(records[id].status,'resolved');assert.equal(records[id].adminNote,'Synthetic reply');assert.deepEqual(records[id].future,{preserve:[0,false,null]});assert.equal(mirrors[id].future,undefined);
 await page.locator('.report-delete-btn').click();await page.waitForFunction(()=>document.querySelector('#reportsAdminList')?.textContent.includes('Žádná hlášení'));
 assert.equal(Object.keys(records).length,0);assert.equal(Object.keys(mirrors).length,0);
 assert.deepEqual(writes.map(r=>r.method),['PUT','PUT','PUT','PUT','PUT','PUT','DELETE','DELETE']);
 for(let i=0;i<writes.length;i+=2){assert.match(writes[i].kind,/^\/reports\//);assert.match(writes[i+1].kind,/^\/reportIndexByUser\/synthetic-admin\//);}
 assert.deepEqual(errors,[]);console.log('PASS reports writer '+width+'px: submit/status/note/delete exactly once, ordered mirrors, fields preserved; unrelated app writes='+otherWrites.length);
 }finally{await context.close();}
 }}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
