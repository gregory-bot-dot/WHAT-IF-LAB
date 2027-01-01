import test from "node:test";
import assert from "node:assert/strict";
import {prepareAngusMission,fetchAngusMission,advanceAngusMission,getMissionAdvanceAction,isAngusJobActive} from "../js/angus-missions.js";
const base="https://ai-hub-proxy.pasquet-gregory.workers.dev/api/v1/apps/what-if-lab/missions";
test("la préparation, l'historique et l'avancement transitent par AI HUB",async t=>{
  globalThis.window={ANGUS_AUTH:{getIdToken:async()=>"firebase-token"}};
  const calls=[];
  t.mock.method(globalThis,"fetch",async(url,opts)=>{
    calls.push([url,opts.method,opts.headers.Authorization]);
    if(url.endsWith("/job")){
      if(opts.method==="POST"){assert.deepEqual(JSON.parse(opts.body),{});return Response.json({status:"success",job:{status:"queued"}},{status:202});}
      return Response.json({status:"success",job:{status:"running"},canRecover:false});
    }
    if(url.endsWith("/events"))return Response.json({events:[{id:"event"}],stepEvents:[{id:"step"}]});
    if(url.endsWith("/plan")){
      assert.match(JSON.parse(opts.body).message,/Lune/);
      return Response.json({mission:{id:"m-1"}});
    }
    return Response.json({mission:{id:"m-1"}});
  });
  assert.equal((await prepareAngusMission({title:"La Lune"})).mission.id,"m-1");
  const history=await fetchAngusMission("m-1");
  assert.deepEqual(history.events,[{id:"event"}]);
  assert.deepEqual(history.stepEvents,[{id:"step"}]);
  assert.equal(history.job.status,"running");
  assert.equal((await advanceAngusMission("m-1")).job.status,"queued");
  assert.deepEqual(calls, [
    [base+"/plan","POST","Bearer firebase-token"],
    [base+"/m-1/job","GET","Bearer firebase-token"],
    [base+"/m-1","GET","Bearer firebase-token"],
    [base+"/m-1/events","GET","Bearer firebase-token"],
    [base+"/m-1/job","POST","Bearer firebase-token"],
  ]);
});
test("aucune requête sans session ANGUS",async t=>{
  globalThis.window={ANGUS_AUTH:{getIdToken:async()=>null}};
  t.mock.method(globalThis,"fetch",async()=>assert.fail("appel inattendu"));
  await assert.rejects(prepareAngusMission({title:"Test"}),/ANGUS n’est pas connecté/);
});
test("une erreur de la passerelle n'entraîne pas une seconde création directe",async t=>{
  globalThis.window={ANGUS_AUTH:{getIdToken:async()=>"firebase-token"}};
  let count=0;
  t.mock.method(globalThis,"fetch",async()=>{count++;return Response.json({status:"error",message:"ANGUS inaccessible"},{status:502});});
  await assert.rejects(prepareAngusMission({title:"Test"}),/ANGUS inaccessible/);
  assert.equal(count,1);
});

test("reprise temporaire : réutilise la mission existante sans refaire la recherche",async t=>{
  const mission={id:"m-1",status:"failed",steps:[
    {id:"research",status:"completed",requiredPermissions:["prepare"],dependsOn:[]},
    {id:"script",status:"failed",requiredPermissions:["prepare"],dependsOn:["research"],error:"Fournisseur IA: provider temporarily unavailable (HTTP 502)."}
  ]};
  assert.equal(getMissionAdvanceAction(mission).kind,"retry");
  globalThis.window={ANGUS_AUTH:{getIdToken:async()=>"firebase-token"}};
  const calls=[];
  t.mock.method(globalThis,"fetch",async(url,opts)=>{calls.push([url,opts.method,JSON.parse(opts.body)]);return Response.json({status:"success",job:{status:"queued"}},{status:202});});
  await advanceAngusMission(mission.id,getMissionAdvanceAction(mission));
  assert.deepEqual(calls,[[base+"/m-1/job","POST",{retryStepId:"script"}]]);
  mission.steps[1].requiredPermissions=["modify"];
  assert.equal(getMissionAdvanceAction(mission),null);
  mission.steps[1].requiredPermissions=["prepare"];
  mission.steps[1].error="Vérification refusée";
  assert.equal(getMissionAdvanceAction(mission),null);
});
test("une mission déjà terminée ou en cours ne propose pas de reprise",()=>{
  assert.equal(getMissionAdvanceAction({status:"completed",steps:[]}),null);
  assert.equal(getMissionAdvanceAction({status:"running",steps:[{status:"running"}]}),null);
});

test("le refus documentaire final propose la correction sans contourner les permissions",()=>{
  const mission={id:"m-1",status:"failed",steps:[
    {id:"research",status:"completed",requiredPermissions:["prepare"],dependsOn:[]},
    {id:"final",title:"Vérification finale et livraison",status:"failed",requiredPermissions:["prepare"],toolIds:["web.search"],dependsOn:["research"],error:"Vérification refusée : Sources non officielles"}
  ]};
  assert.equal(getMissionAdvanceAction(mission).kind,"revision");
  mission.steps[1].requiredPermissions=["modify"];
  assert.equal(getMissionAdvanceAction(mission),null);
  mission.steps[1].requiredPermissions=["prepare"];
  mission.steps[1].title="Autre étape";
  assert.equal(getMissionAdvanceAction(mission),null);
});

test("une mission en file ou en cours ne peut pas être relancée",()=>{
  const mission={status:"planned",steps:[{id:"one",status:"ready",requiredPermissions:["prepare"],dependsOn:[]}]};
  for(const status of ["queued","running"]){
    assert.ok(isAngusJobActive({status}));
    assert.equal(getMissionAdvanceAction(mission,{job:{status}}),null);
  }
  assert.equal(getMissionAdvanceAction(mission,{jobError:"indisponible"}),null);
  assert.equal(getMissionAdvanceAction(mission,{job:{status:"completed"}}).kind,"advance");
});
test("la reprise d'un traitement interrompu est explicite et ne duplique pas le POST",async t=>{
  globalThis.window={ANGUS_AUTH:{getIdToken:async()=>"firebase-token"}};
  const action=getMissionAdvanceAction({status:"running",steps:[{status:"running"}]},{canRecover:true});
  assert.equal(action.kind,"recover");
  let count=0;
  t.mock.method(globalThis,"fetch",async(url,opts)=>{
    count++;assert.equal(url,base+"/m-1/job");assert.deepEqual(JSON.parse(opts.body),{recover:true});
    throw Error("connexion interrompue");
  });
  await assert.rejects(advanceAngusMission("m-1",action),/connexion interrompue/);
  assert.equal(count,1);
});
test("si le suivi de file est indisponible, les résultats et l'historique restent lisibles",async t=>{
  globalThis.window={ANGUS_AUTH:{getIdToken:async()=>"firebase-token"}};
  t.mock.method(globalThis,"fetch",async(url)=>{
    if(url.endsWith("/job"))return Response.json({status:"error",message:"File indisponible"},{status:503});
    if(url.endsWith("/events"))return Response.json({events:[{id:"event"}]});
    return Response.json({mission:{id:"m-1",status:"completed"}});
  });
  const result=await fetchAngusMission("m-1");
  assert.equal(result.jobError,"File indisponible");assert.equal(result.mission.status,"completed");
  assert.deepEqual(result.events,[{id:"event"}]);
});

test("la recherche documentaire en échec de citation peut être reprise seule",async t=>{
  const mission={id:"mission-volcans",status:"failed",steps:[
    {id:"cadrage",status:"completed",requiredPermissions:["prepare"],dependsOn:[]},
    {id:"recherche",title:"Recherche documentaire",status:"failed",requiredPermissions:["prepare"],toolIds:["web.search"],dependsOn:["cadrage"],error:"Vérification refusée : Le résultat ne cite aucune source avec une référence [Source N]."},
    {id:"script",status:"pending",requiredPermissions:["prepare"],dependsOn:["recherche"]}
  ]};
  const action=getMissionAdvanceAction(mission);
  assert.equal(action.kind,"revision");assert.equal(action.retryStepId,"recherche");
  globalThis.window={ANGUS_AUTH:{getIdToken:async()=>"firebase-token"}};
  t.mock.method(globalThis,"fetch",async(url,opts)=>{
    assert.equal(url,base+"/mission-volcans/job");assert.deepEqual(JSON.parse(opts.body),{retryStepId:"recherche"});
    return Response.json({status:"success",job:{status:"queued"}},{status:202});
  });
  await advanceAngusMission(mission.id,action);
  mission.steps[1].requiredPermissions=["modify"];
  assert.equal(getMissionAdvanceAction(mission),null);
  mission.steps[1].requiredPermissions=["prepare"];
  mission.steps[0].status="failed";
  assert.equal(getMissionAdvanceAction(mission),null);
});

test("le script en échec de citation peut être repris sans rejouer la recherche",async t=>{
  const mission={id:"mission-script",status:"failed",steps:[
    {id:"research",status:"completed",requiredPermissions:["prepare"],dependsOn:[]},
    {id:"script",title:"Création du contenu",description:"Script de 30 s et storyboard de 4 séquences",status:"failed",requiredPermissions:["prepare"],toolIds:["web.search"],dependsOn:["research"],error:"Vérification refusée : Le résultat contient une référence de source inconnue."},
    {id:"final",status:"pending",requiredPermissions:["prepare"],dependsOn:["script"]}
  ]};
  const action=getMissionAdvanceAction(mission);
  assert.equal(action.kind,"revision");assert.equal(action.retryStepId,"script");
  globalThis.window={ANGUS_AUTH:{getIdToken:async()=>"firebase-token"}};
  t.mock.method(globalThis,"fetch",async(url,opts)=>{
    assert.equal(url,base+"/mission-script/job");assert.deepEqual(JSON.parse(opts.body),{retryStepId:"script"});
    return Response.json({status:"success",job:{status:"queued"}},{status:202});
  });
  await advanceAngusMission(mission.id,action);
  mission.steps[1].requiredPermissions=["modify"];
  assert.equal(getMissionAdvanceAction(mission),null);
  mission.steps[1].requiredPermissions=["prepare"];
  mission.steps[0].status="failed";
  assert.equal(getMissionAdvanceAction(mission),null);
});
