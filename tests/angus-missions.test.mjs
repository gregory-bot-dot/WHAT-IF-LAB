import test from "node:test";
import assert from "node:assert/strict";
import {prepareAngusMission,fetchAngusMission,advanceAngusMission} from "../js/angus-missions.js";
const base="https://ai-hub-proxy.pasquet-gregory.workers.dev/api/v1/apps/what-if-lab/missions";
test("la préparation, l'historique et l'avancement transitent par AI HUB",async t=>{
  globalThis.window={ANGUS_AUTH:{getIdToken:async()=>"firebase-token"}};
  const calls=[];
  t.mock.method(globalThis,"fetch",async(url,opts)=>{
    calls.push([url,opts.method,opts.headers.Authorization]);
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
  await advanceAngusMission("m-1");
  assert.deepEqual(calls, [
    [base+"/plan","POST","Bearer firebase-token"],
    [base+"/m-1","GET","Bearer firebase-token"],
    [base+"/m-1/events","GET","Bearer firebase-token"],
    [base+"/m-1/advance","POST","Bearer firebase-token"],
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
