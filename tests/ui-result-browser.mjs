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
 localStorage.setItem("what-if-lab-v1",JSON.stringify({favorites:[],projects:[${JSON.stringify(project)}]}));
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
