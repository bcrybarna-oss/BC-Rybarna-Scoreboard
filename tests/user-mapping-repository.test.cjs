'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {topFunction}=require('./helpers/source-functions.cjs'),source=fs.readFileSync('index.html','utf8'),base=require('./fixtures/user-mapping-main-3a13a95.json'),clone=x=>JSON.parse(JSON.stringify(x));
function harness(old,mode='ok'){
 let identity={uid:'A',generation:1,role:mode==='not-admin'?'player':'system_admin',profileId:'a',verified:true},token='before';const calls=[],events=[];
 const users={target:{uid:'target',email:'target@example.invalid',role:'player',future:{keep:[0,false,null]}}},claims={target:{uid:'target',playerId:'p',email:'target@example.invalid',status:'pending',future:{keep:true}}};
 const c={window:{},Date:class extends Date{constructor(...a){super(...(a.length?a:['2026-12-10T12:00:00Z']));}static now(){return 12345;}},FIREBASE_DB_URL:'https://synthetic.invalid',MAIN_ADMIN_EMAIL:'main@example.invalid',cloudUserEmail:'owner@example.invalid',cloudUid:mode==='logout'?'':'A',cloudIdToken:token,currentUserRole:identity.role,currentUserPlayerId:'a',currentUserClubId:'club',
 data:{players:{p:{id:'p',name:'Synthetic',clubId:'club'},q:{id:'q',ownerUid:'inferred'}}},leagueConfigTeams:{one:{captainUid:'captain'}},adminRegisteredUsersIdentity:'',adminRegisteredUsersCache:{},adminRegisteredUsersLoading:false,adminRegisteredUsersGlobalReadDenied:false,
 secureSeriesIdentity:()=>({...identity,uid:c.cloudUid,role:c.currentUserRole}),currentUserIsSystemAdmin:()=>c.currentUserRole==='system_admin',
 ensureCloudToken:async()=>{events.push('authorize');if(mode.startsWith('auth-'))change(mode);return mode!=='no-auth';},cloudUrl:p=>{events.push('url:'+p);return 'https://synthetic.invalid/'+p+'.json?auth='+token;},
 toast:s=>events.push('toast:'+s),confirm:()=>mode!=='cancel',console:{warn:()=>events.push('warn'),error:()=>events.push('error')},saveData:()=>events.push('cache'),renderPlayers:()=>events.push('render'),renderProfileClaimsAdmin:async()=>events.push('admin-refresh'),saveSecurePlayer:async()=>events.push('player-PUT'),invalidateFederalReport:()=>events.push('invalidate'),enforceAdminSessionPersistence:()=>events.push('session-persistence'),refreshAccountUI:()=>events.push('account-ui'),
 fetch:async(url,opts={})=>{calls.push(clone({url,opts}));events.push((opts.method||'GET')+' '+new URL(url).pathname);if(mode==='offline')throw Error('NETWORK');if(mode==='ack-switch')change(mode);
 const status=typeof mode==='number'?mode:mode==='user-put403'&&opts.method==='PUT'&&url.includes('/users/')?403:200,path=new URL(url).pathname,id=path.split('/').at(-1).replace('.json',''),collection=path==='/users.json'?users:claims,store=path.startsWith('/users/')?users:claims;
 if(status<400&&opts.method==='PUT')store[id]=JSON.parse(opts.body);
 return {ok:status<400,status,text:async()=>{if(mode==='text-error')throw Error('TEXT');return 'safe denial';},json:async()=>{events.push('json');if(mode==='decode')throw SyntaxError('INVALID_JSON');if(mode==='json-switch')change(mode);if(mode==='token-json')token='after';if(mode==='new-user'&&path.startsWith('/users/')&&opts.method==='GET')return null;return clone(path==='/users.json'||path==='/profileClaims.json'?collection:store[id]??{uid:id,role:'player',future:{keep:[0,false,null]}});}};
 }};
 function change(m){identity={...identity,generation:identity.generation+1};if(m==='auth-role')c.currentUserRole='player';else if(m!=='auth-aba')c.cloudUid='B';token='after';c.cloudIdToken=token;}
 vm.createContext(c);if(!old){c.window.UserMappingRepository=require('../assets/js/user-mapping-repository.js');const a=source.indexOf('  const secureUserMapping='),b=source.indexOf('\n  });',a);vm.runInContext(source.slice(a,b+6),c);}
 for(const[n,fn]of Object.entries(base.functions)){if(['window.approveProfileClaim','window.rejectProfileClaim'].includes(n)||n==='playerOperationContext'||!c[n])vm.runInContext(old?fn:topFunction(source,n),c);}
 return {c,calls,events,users,claims,result:()=>clone({calls,events,users,claims,players:c.data.players,cache:c.adminRegisteredUsersCache,denied:c.adminRegisteredUsersGlobalReadDenied,loading:!!c.adminRegisteredUsersLoading})};
}
async function compare(action,mode){const results=[];for(const old of [true,false]){const h=harness(old,mode),c=h.c,op=c.playerOperationContext();let value,error;try{
 if(action==='claim')value=await c.profileClaimRequest('target','GET',null,op);
 if(action==='claim-write')value=await c.profileClaimRequest('target','PUT',{uid:'target',future:{keep:[0,false,null]}},op);
 if(action==='user')value=await c.userRecordRequest('GET',null,op);
 if(action==='admin')value=await c.adminUserRecordRequest('target','PUT',{uid:'target',future:{keep:[0,false,null]}},op);
 if(action==='unlink')value=await c.clearUserPlayerLink('target /?','p',op);
 if(action==='claims')value=await c.loadAllProfileClaims(op);
 if(action==='users')value=await c.loadAllRegisteredUsers(false,op);
 if(action==='approve')value=await c.window.approveProfileClaim('target');
 if(action==='reject')value=await c.window.rejectProfileClaim('target');
 if(action==='access')value=await c.ensureUserAccessRecord(true,op);
 }catch(e){error=e.message;}
 results.push(clone({value,error,...h.result()}));if(mode==='ok'&&action==='approve'){assert.deepEqual(h.calls.map(x=>[new URL(x.url).pathname,x.opts.method||'GET']),[['/profileClaims/target.json','GET'],['/users/target.json','GET'],['/users/target.json','PUT'],['/profileClaims/target.json','PUT']]);assert.deepEqual(h.users.target.future,{keep:[0,false,null]});assert.equal(h.users.target.playerId,'p');assert.equal(h.claims.target.status,'approved');}
 if(action==='approve'&&mode==='user-put403'){assert.ok(h.events.includes('player-PUT'));assert.equal(h.claims.target.status,'pending');assert.equal(h.calls.length,3);}
 if(action==='approve'&&mode==='token-json'){const user=h.calls.filter(x=>x.url.includes('/users/'));assert.equal(user[0].url,user[1].url);assert.match(user[0].url,/auth=after/);}
 if(['auth-switch','auth-aba','auth-role','no-auth'].includes(mode))assert.equal(h.calls.length,0);
 }assert.deepEqual(results[1],results[0],action+' '+mode);}
for(const action of ['claim','claim-write','user','admin','unlink','claims','users'])test('main/candidate '+action+' Auth/identity/HTTP/JSON contract parity',async()=>{for(const mode of ['ok',401,403,412,'offline','decode','no-auth','logout','not-admin','auth-switch','auth-aba','auth-role','ack-switch','json-switch'])await compare(action,mode);});
for(const action of ['approve','reject','access'])test('actual '+action+' workflow preserves order, partial writes and UI',async()=>{for(const mode of ['ok','cancel','not-admin','no-auth','auth-switch','auth-aba','auth-role','ack-switch','json-switch','decode','offline','user-put403','token-json','new-user'])await compare(action,mode);});
test('raw transport retains Response/Promise and unusual body fields without Auth or JSON interpretation',async()=>{
 let token='before',calls=[];const response={ok:false,status:403,json(){throw Error('must not decode');}},promise=Promise.resolve(response),r=require('../assets/js/user-mapping-repository.js').create({url:p=>'https://synthetic.invalid/'+p+'?auth='+token,databaseUrl:()=> 'https://synthetic.invalid',now:()=>12345,fetch:(...args)=>{calls.push(args);return promise;}});
 assert.equal(r.user('target','GET',null),promise);assert.equal(r.claim('target','PUT',{future:[0,false,null]}),promise);assert.equal(await r.readClaims(),response);assert.equal(await r.readUsers(),response);assert.equal(await r.removePlayerLink('uid /?','token /?'),response);assert.match(calls[4][0],/users\/uid%20%2F%3F\/playerId.json\?auth=token%20%2F%3F$/);const target=r.prepareUser('target');await target.read();token='after';await target.write({future:[0,false,null]});assert.equal(calls[5][0],calls[6][0]);assert.equal(calls.length,7);assert.equal(calls[6][1].cache,undefined);assert.equal(calls[0][1].cache,'no-store');
});
test('one app-owned module, no resources/domain/Auth provider; original checks and error branches retained',()=>{
 assert.equal((source.match(/UserMappingRepository\.create\(/g)||[]).length,1);assert.ok(source.indexOf('assets/js/user-mapping-repository.js')<source.indexOf('  const secureUserMapping='));assert.match(source,/USER_MAPPING_REPOSITORY_MODULE_UNAVAILABLE/);assert.doesNotMatch(fs.readFileSync('assets/js/user-mapping-repository.js','utf8'),/ensureCloudToken|cloudUid|document\.|setInterval|setTimeout|localStorage|catch\(/);
 for(const n of ['playerOperationContext','ensureUserAccessRecord','window.rejectProfileClaim'])assert.equal(topFunction(source,n),base.functions[n]);
 for(const[n,call]of [['profileClaimRequest','claim(uid'],['adminUserRecordRequest','user(targetUid'],['userRecordRequest','user(cloudUid']]){const old=base.functions[n],a=old.indexOf('    const opts='),b=old.indexOf('\n',old.indexOf('    const r=await fetch(',a));assert.equal(topFunction(source,n),old.slice(0,a)+'    const r=await secureUserMapping.'+call+',method,body);'+old.slice(b));}
});
