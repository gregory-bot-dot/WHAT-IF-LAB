import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {spawnSync} from "node:child_process";
import assert from "node:assert/strict";

const root=resolve(import.meta.dirname,".."),temp=mkdtempSync(join(tmpdir(),"whatif-result-"));
try{
 const content="**Dossier corrigé**\n\n## Script (60 s)\n| Temps | Voix-off | Type | Source |\n|---|---|---|---|\n| 0–6 s | Et si la Lune disparaissait demain ? | Introduction | – |\n| 6–13 s | Les nuits seraient plus sombres. | Hypothèse | https://example.com/source |\n\n## Storyboard\n| Scène | Durée | Visuel |\n|---|---|---|\n| 1 | 0–6 s | Animation de la Terre |\n\n## Sources\nhttps://example.com/source";
 const result={content,provider:"groq",model:"openai/gpt-oss-20b",verification:{status:"passed",provider:"gemini",model:"gemini-helium",feedback:"Contrôle effectué."}};
 const project={id:"test-mission",title:"Et si la Lune disparaissait demain ?",status:"Prêt à produire",angusMissionId:"test",angusMissionDetails:{mission:{id:"test",status:"completed",title:"Et si la Lune disparaissait demain ?",objective:"Vidéo 60 s",steps:[{id:"final",title:"Vérification finale et livraison",status:"completed",result}]}},history:[]};
 const mock=`<script>
 localStorage.setItem("what-if-lab-v1",JSON.stringify({favorites:["moon-001"],projects:[${JSON.stringify(project)}]}));
 window.fetch=()=>{throw Error("No external call expected")};
 Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{window.copiedText=text;}}});
 const create=URL.createObjectURL.bind(URL);URL.createObjectURL=blob=>{window.exportBlob=blob;return create(blob)};
 document.addEventListener("click",event=>{const a=event.target.closest("a[download]");if(a){event.preventDefault();window.exportName=a.download}});
 </script>`;
 const checks=`<script type="module">
 (async()=>{
 const check=(ok,message)=>{if(!ok)throw Error(message)};
 document.querySelector('nav [data-page="projects"]').click();
 document.querySelector('[data-open-dossier]').click();
 check(document.querySelector(".dossier-page"),"missing reading page");
 check(document.querySelectorAll("#dossier-reading-content .dossier-row").length===3,"missing scenes");
 check(document.querySelector("#dossier-reading-content").innerText.includes("gemini-helium"),"missing verifier model");
 check(!document.querySelector(".dossier-technical").open,"JSON expanded by default");
 check(document.documentElement.scrollWidth<=innerWidth,"horizontal overflow");
 document.querySelector("[data-copy-dossier]").click();await Promise.resolve();await Promise.resolve();
 check(window.copiedText.includes("Les nuits seraient plus sombres"),"copy omitted text");
 document.querySelector("[data-download-dossier]").click();
 check(window.exportName.endsWith(".html"),"not an HTML export");
 check((await window.exportBlob.text()).includes("Les nuits seraient plus sombres"),"download omitted text");
 document.querySelector(".dossier-technical").open=true;
 document.querySelector("[data-export-dossier-json]").click();
 check(window.exportName.endsWith(".json"),"not a JSON export");
 check(JSON.parse(await window.exportBlob.text()).result.content.includes("Storyboard"),"original content missing");
 document.querySelector("[data-back-mission]").click();
 check(document.querySelector(".dossier-ready"),"missing completed result card");
 document.querySelector(".dossier-ready [data-open-dossier]").click();
 check(document.querySelector(".dossier-page"),"unable to reopen dossier");
 document.querySelector('nav [data-page="ideas"]').click();
 check(document.querySelector(".library-card").innerText.includes("Lune"),"legacy favorite missing");
 document.querySelector('nav [data-page="explore"]').click();
 check(document.querySelector("#idea-generator-form"),"missing generator");
 const initialTopic=document.querySelector("#generator-topic"),initialUniverse=document.querySelector("#generator-universe"),initialDuration=document.querySelector("#generator-duration");
 initialTopic.click();check(initialTopic.isConnected,"click replaced inspiration field");initialTopic.focus();check(document.activeElement===initialTopic,"inspiration cannot receive focus");
 initialTopic.value="Inventions réelles";initialTopic.dispatchEvent(new Event("input",{bubbles:true}));
 initialUniverse.click();check(initialUniverse.isConnected,"click replaced universe selector");initialUniverse.value="history";initialUniverse.dispatchEvent(new Event("change",{bubbles:true}));
 initialDuration.click();check(initialDuration.isConnected,"click replaced duration selector");
 window.ANGUS_AUTH={getIdToken:async()=>"mock-session"};
 let calls=0;
 window.fetch=async(url,request)=>{
  calls++;check(url.endsWith("/api/v1/requests"),"unexpected endpoint");
  check(request.headers.Authorization==="Bearer mock-session","missing token");
  const prompt=JSON.parse(request.body).message;check(prompt.includes("Inventions réelles")&&prompt.includes("history")&&prompt.includes("90 secondes"),"generator lost input or selected options");
  return Response.json({status:"success",message:JSON.stringify({ideas:[{title:"Et si la Lune avait une sœur ?",hook:"Une deuxième lune",summary:"Étudier les effets possibles",universes:["space"]}]})});
 };
 document.querySelector("#generator-duration").value="90";
 document.querySelector("#idea-generator-form").requestSubmit();
 await new Promise(resolve=>setTimeout(resolve,30));
 check(calls===1,"unexpected generator call count");
 check(document.querySelector(".library-card").innerText.includes("90 s"),"duration missing");
 document.querySelector(".library-card [data-favorite]").click();
 document.querySelector(".library-card [data-detail]").click();
 document.querySelector("[data-create-project]").click();
 const saved=JSON.parse(localStorage.getItem("what-if-lab-v1"));
 check(saved.projects.length===2&&saved.projects.some(p=>p.id==="test-mission"),"original project lost");
 check(saved.projects[0].durationSeconds===90,"duration not carried to project");
 check(saved.generatedIdeas.length===1&&saved.favorites.length===2,"generated ideas not stored");
 document.querySelector('nav [data-page="explore"]').click();
 document.querySelector("#generator-topic").value="Une idée personnelle";
 document.querySelector("#generator-custom").click();
 check(JSON.parse(localStorage.getItem("what-if-lab-v1")).projects.some(p=>p.title==="Une idée personnelle"),"custom subject not created");
 check(calls===1,"custom subject unexpectedly called ANGUS");
 check(document.querySelector("#creative-form"),"missing creative workshop");
 window.fetch=async(url,request)=>{
  check(url.endsWith("/api/v1/requests"),"unexpected workshop endpoint");
  return Response.json({status:"success",message:JSON.stringify({text:"Dans ce monde imaginaire, les pierres roulent.",choices:[{title:"Le désert",description:"Un voyage"},{title:"Les étoiles",description:"Une découverte"}]})});
 };
 const creativeTone=document.querySelector("#creative-tone"),creativeDirectives=document.querySelector("#creative-directives");
 creativeTone.click();check(creativeTone.isConnected,"click replaced creative form");creativeDirectives.click();check(creativeDirectives.isConnected,"click replaced creative directives");
 creativeTone.value="Humoristique et décalée";
 document.querySelector("#creative-directives").value="Un pharaon surpris";
 document.querySelector('[data-creative-action="continue"]').click();
 await new Promise(resolve=>setTimeout(resolve,30));
 check(document.querySelectorAll("[data-creative-choice]").length===2,"missing next choices");
 document.querySelector("[data-creative-choice]").click();
 await new Promise(resolve=>setTimeout(resolve,30));
 const creative=JSON.parse(localStorage.getItem("what-if-lab-v1")).projects.find(p=>p.title==="Une idée personnelle");
 check(creative.creative.chapters.length===2,"creative passages not preserved");
 check(creative.creative.chapters[1].choice.includes("Le désert"),"selected direction not preserved");
 check(creative.versions.length>=2,"creative versions missing");
 document.body.dataset.testResult="PASS";
 })().catch(error=>document.body.dataset.testResult="FAIL "+error.message);
 </script>`;
 const original=readFileSync(join(root,"index.html"),"utf8");
 const html=original.replace("<head>",`<head><base href="${pathToFileURL(root+"/").href}">`)
 .replace(/<script type="module" src="js\/angus-auth\.js[^"]*"><\/script>/,"")
 .replace("<body>","<body>"+mock).replace("</body>",checks+"</body>");
 const fixture=join(temp,"fixture.html");writeFileSync(fixture,html);
 const chrome=process.env.CHROME_BIN||"google-chrome";
 for(const [width,height] of [[390,844],[1280,800]]){
  const run=spawnSync(chrome,["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--disable-background-networking","--allow-file-access-from-files",`--user-data-dir=${join(temp,"profile-"+width)}`,`--window-size=${width},${height}`,"--virtual-time-budget=3000","--dump-dom",pathToFileURL(fixture).href],{encoding:"utf8",timeout:30000,maxBuffer:4*1024*1024});
  assert.equal(run.status,0,run.error?.message||run.stderr);
  assert.match(run.stdout,/data-test-result="PASS"/,run.stdout.match(/data-test-result="[^"]*"/)?.[0]||"fixture failed before checks");
  console.log(`Completed mission reading UI passed at ${width}×${height}`);
 }
}finally{rmSync(temp,{recursive:true,force:true});}
