'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),{create}=require('../assets/js/matches-load-controller.js');
const baseline=require('./fixtures/matches-load-main-d064182.json');assert.equal(crypto.createHash('sha256').update(baseline.source).digest('hex'),baseline.sha256);
const clone=x=>JSON.parse(JSON.stringify(x)),tick=()=>new Promise(setImmediate);
function harness(old=false,{quota=false,renderError=false,admin=true}={}){
 const events=[],timers=[],cache=[],puts=[];let matches=[{id:'cached'}],raw={empty:null,m:{id:'m',futureField:{values:[0,null,false]}}};
 const c={cloudSessionGeneration:0,cloudUid:'A',cloudAuthenticated:true,data:{other:'preserved'},console:{warn:()=>events.push('repair-error')}};
 Object.defineProperty(c.data,'matches',{enumerable:true,get:()=>matches,set:value=>{events.push('publish');matches=value;}});
 c.secureMatchesReader={readCollection:async context=>{events.push('read');assert.equal(context.current(),true);return raw;}};
 c.applyKnownHistoricalMatchMetadataRepairs=items=>{events.push('repair');items[0].metadataCompatibilityRepair='MR_DOUBLES_2026_09_19';return true;};
 c.applyEffectiveConfirmationStatus=m=>{events.push('normalize:'+m.status);m.confirmationState='pending';};
 c.currentUserIsSystemAdmin=()=>{events.push('admin');return admin;};
 c.secureMatchRequest=async(id,method,m,context)=>{events.push('repair-put');assert.equal(context.current(),true);puts.push(clone(m));};
 c.localStorage={setItem:(key,value)=>{events.push('cache');if(quota)throw Error('QuotaExceededError');cache.push({key,value});}};c.DB_KEY='db';
 c.setTimeout=(fn,ms)=>{events.push('schedule:'+ms);timers.push(fn);};c.maybeShowPendingResultConfirmation=()=>events.push('confirmation');
 c.window={renderModernHome:()=>{events.push('render');if(renderError)throw Error('render unavailable');}};
 let load;
 if(old){vm.createContext(c);vm.runInContext(baseline.source,c);load=()=>c.loadSecureMatches();}
 else{const controller=create({identity:()=>({generation:c.cloudSessionGeneration,uid:c.cloudUid}),authenticated:()=>c.cloudAuthenticated,readCollection:ctx=>c.secureMatchesReader.readCollection(ctx),publish:items=>{c.data.matches=items;},matches:()=>c.data.matches,repair:items=>c.applyKnownHistoricalMatchMetadataRepairs(items),normalize:m=>{if(m.status==null)m.status='complete';c.applyEffectiveConfirmationStatus(m);},isAdmin:()=>c.currentUserIsSystemAdmin(),repairCandidates:items=>items.filter(m=>m?.metadataCompatibilityRepair==='MR_DOUBLES_2026_09_19'),repairWrite:(m,context)=>c.secureMatchRequest(m.id,'PUT',m,context),repairError:e=>c.console.warn(e),cache:()=>c.localStorage.setItem(c.DB_KEY,JSON.stringify(c.data)),schedule:(fn,delay)=>c.setTimeout(fn,delay),confirm:()=>c.maybeShowPendingResultConfirmation(),render:()=>c.window.renderModernHome()});load=()=>controller.load();}
 return {c,load,events,timers,cache,puts,result:()=>clone({matches:c.data.matches,events,cache,puts})};
}
test('current-main parity: exact publication/repair/default status/normalization/PUT/cache/80ms/render/return order',async()=>{
 for(const opts of [{},{quota:true},{renderError:true},{admin:false}]){const before=harness(true,opts),after=harness(false,opts);const a=await before.load(),b=await after.load();await tick();assert.deepEqual(clone(b),clone(a));assert.deepEqual(after.result(),before.result());assert.deepEqual(after.events,['read','publish','repair','normalize:complete','admin',...(opts.admin===false?[]:['repair-put']),'cache','schedule:80','render']);before.timers[0]();after.timers[0]();assert.deepEqual(after.result(),before.result());assert.equal(b,after.c.data.matches);}
});
test('deferred confirmation is rejected after A→B→A or logout, including when cache is unavailable',async()=>{
 for(const old of [true,false])for(const logout of [true,false]){const h=harness(old,{quota:true});await h.load();if(logout)h.c.cloudAuthenticated=false;else{h.c.cloudSessionGeneration+=2;h.c.cloudUid='A';}h.timers[0]();assert.equal(h.events.includes('confirmation'),false);assert.equal(h.cache.length,0);assert.equal(h.c.data.matches[0].status,'complete');}
});
test('production owns one controller with thin public adapter; no old orchestration fallback or ambient effects',()=>{
 const html=fs.readFileSync('index.html','utf8'),src=fs.readFileSync('assets/js/matches-load-controller.js','utf8');assert.equal((html.match(/MatchesLoadController.create\(/g)||[]).length,1);assert.match(html,/function loadSecureMatches\(\)\{return secureMatchesLoader.load\(\);\}/);assert.doesNotMatch(html,/function readSecureMatches\(|let secureMatchesLoad=/);assert.ok(html.indexOf('assets/js/matches-load-controller.js')<html.indexOf('const secureMatchesLoader='));assert.doesNotMatch(src,/\bdata\b|localStorage|document\.|window\.|fetch\(|cloudIdToken|cloudUid|cloudSessionGeneration/);assert.match(src,/Promise.resolve\(\).then/);assert.match(src,/if\(pending===job\)pending=null/);assert.match(src,/o.schedule\(/);
});
