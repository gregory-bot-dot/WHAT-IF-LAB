import test from "node:test";
import assert from "node:assert/strict";
import {buildIdeasMessage,normalizeIdeas,generateIdeas,IDEAS_API,titleKey} from "../js/idea-generator.js";
const idea=(title)=>({title,hook:"Accroche",summary:"Angle",universes:["space","invalid"],visual:"Élevé",difficulty:"Accessible"});
const raw=(...ideas)=>JSON.stringify({ideas});
test("normalise les suggestions et évite les doublons connus et internes",()=>{
 let i=0;
 const result=normalizeIdeas(raw(idea("Et si la Lune disparaissait ?"),idea("Deux lunes"),idea("Deux lunes !"),idea("Autre sujet"),{title:"Invalide"}),{known:["La Lune disparaissait"],duration:90,idFactory:()=>String(++i)});
 assert.equal(result.length,2);assert.equal(result[0].id,"ai-1");assert.equal(result[0].durationSeconds,90);assert.deepEqual(result[0].universes,["space"]);
});
test("accepte JSON entouré de balises et refuse réponse invalide",()=>{
 assert.equal(normalizeIdeas("\x60\x60\x60json\n"+raw(idea("Une idée"))+"\n\x60\x60\x60",{count:1}).length,1);
 assert.throws(()=>normalizeIdeas("Erreur"),/illisible/);
 assert.throws(()=>normalizeIdeas("{}"),/liste/);
});
test("prompt demande une seule réponse et évite les actions",()=>{
 const message=buildIdeasMessage({count:1,duration:90,known:["Mars"]});
 assert.match(message,/Nombre : 1/);assert.match(message,/90 secondes/);assert.match(message,/Mars/);assert.match(message,/Aucune action/);
 assert.equal(titleKey("Et si la Lune ?"),"la lune");
});
test("appelle ANGUS une fois avec le token Firebase et valide le résultat",async()=>{
 let calls=0;
 const out=await generateIdeas({count:1},{auth:{getIdToken:async()=>"test-token"},fetchImpl:async(url,request)=>{
 calls++;assert.equal(url,IDEAS_API);assert.equal(request.headers.Authorization,"Bearer test-token");assert.equal(request.method,"POST");
 return Response.json({status:"success",message:raw(idea("Sujet neuf"))});
 }});
 assert.equal(calls,1);assert.equal(out.length,1);
});
test("erreurs et absence de connexion ne provoquent aucun nouvel appel",async()=>{
 await assert.rejects(generateIdeas({}, {auth:{getIdToken:async()=>null},fetchImpl:()=>assert.fail("Unexpected call")}),/Connecte/);
 await assert.rejects(generateIdeas({}, {auth:{getIdToken:async()=>"x"},fetchImpl:async()=>Response.json({status:"error",message:"Quota atteint"},{status:429})}),/Quota atteint/);
});

test("les idées privilégient des faits réels et des hypothèses plausibles",()=>{
 const message=buildIdeasMessage({topic:"Les Romains",universe:"history",duration:90});
 assert.match(message,/ancrés dans le monde réel/);assert.match(message,/phénomène observable/);assert.match(message,/hypothèses? plausibles?|plausibles/);assert.match(message,/Évite les objets qui parlent/);
 const result=normalizeIdeas(raw({...idea("Les routes romaines"),realityBasis:"Des voies romaines existent encore.",hypothesis:""}));
 assert.equal(result[0].realityBasis,"Des voies romaines existent encore.");
});
