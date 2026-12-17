'use strict';
const {onRequest}=require('firebase-functions/v2/https');
const {initializeApp,getApps}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const {createHandler,TEST_PROJECT,TEST_DATABASE}=require('./handler.cjs');
// Not registered by a root firebase.json. Production cannot be enabled by this binding.
exports.updateTournament=onRequest({region:'europe-west1',minInstances:0,maxInstances:1,timeoutSeconds:40,cors:false},createHandler({
  enabled:process.env.TOURNAMENT_GATEWAY_TEST_ENABLED==='true',projectId:process.env.GCLOUD_PROJECT,databaseURL:TEST_DATABASE,fetch:(...args)=>fetch(...args),
  verifyIdToken:(token,checkRevoked)=>{
    if(process.env.GCLOUD_PROJECT!==TEST_PROJECT)throw Error('ISOLATED_PROJECT_REQUIRED');
    const app=getApps().find(a=>a.name==='tournament-gateway-test')||initializeApp({projectId:TEST_PROJECT},'tournament-gateway-test');return getAuth(app).verifyIdToken(token,checkRevoked);
  }
}));
