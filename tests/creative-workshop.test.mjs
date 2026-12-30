import test from "node:test";
import assert from "node:assert/strict";
import {normalizePassage,normalizeFinal,buildStoryMessage,normalizeEvidence,defaultDirection} from "../js/creative-workshop.js";
import {generateDiscovery} from "../js/idea-generator.js";
const project={title:"Et si les monuments étaient des sphères ?",durationSeconds:60};
test("passage et choix narratifs structurés",()=>{
 const r=normalizePassage(JSON.stringify({text:"Fiction : le monument roule.",choices:[{title:"Le désert",description:"Le voyage commence."},{title:"Le ciel",description:"Un secret se révèle."}]}));assert.equal(r.choices.length,2);
 assert.throws(()=>normalizePassage('{"text":"incomplet"}'),/exploitable/);
 const prompt=buildStoryMessage({...project,creative:{chapters:[r]}},defaultDirection(),"continue","Le désert");
 assert.match(prompt,/le monument roule/);assert.match(prompt,/Le désert/);
});
test("finalisation respecte la durée et ne valide pas les faits",()=>{
 const scene={title:"Ouverture",duration:30,narration:"Dans ce monde imaginaire…",visual:"Un monument",nature:"fiction"};
 const result=normalizeFinal(JSON.stringify({scenes:[scene,scene]}),project,defaultDirection());
 assert.equal(result.scenes[1].end,60);assert.equal(result.status,"brouillon");assert.equal(result.scenes[0].nature,"fiction");
 assert.throws(()=>normalizeFinal(JSON.stringify({scenes:[scene,{...scene,duration:20}]}),project,defaultDirection()),/Durée/);
});
test("découverte conserve seulement les références retournées par ANGUS",async()=>{
 const source={title:"Lune",url:"https://fr.wikipedia.org/wiki/Lune",content:"Extrait",attribution:"Wikipedia",license:"CC BY-SA"};
 const ideas=[{title:"Et si deux lunes ?",hook:"Imagine",summary:"Fiction",universes:["space"]}];
 let calls=0;
 const r=await generateDiscovery({duration:60},{auth:{getIdToken:async()=>"token"},fetchImpl:async(url,request)=>{
  calls++;assert.match(JSON.parse(request.body).message,/WHAT_IF_LAB_DISCOVERY_V1/);assert.match(JSON.parse(request.body).message,/Wikipedia sur /);
  return Response.json({status:"success",message:JSON.stringify({ideas}),metadata:{creativeEvidence:[source,{...source,url:"https://example.com/wiki/Lune"}]}});
 }});
 assert.equal(calls,1);assert.deepEqual(r[0].evidence,[source]);assert.equal(r[0].origin,"angus-discovery");
 assert.deepEqual(normalizeEvidence([{...source,url:"javascript:alert(1)"}]),[]);
});
