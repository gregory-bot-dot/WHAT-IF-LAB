import {renderScenario,generateScenario} from "./scenario.js?v=8";
import {getFinalAngusResult,renderResultDetails,buildResultHtml,formatRawResult,resultContent} from "./angus-result.js?v=1";
import {renderProduction,buildProductionPackage} from "./production.js?v=2";
import {universes,ideas as legacyIdeas} from "./data.js";
import {generateIdeas,generateDiscovery,titleKey} from "./idea-generator.js?v=3";
import {DIRECTIONS,NARRATIONS,ENDINGS,defaultDirection,normalizeDirection,normalizeEvidence,angusCreativeRequest,buildStoryMessage,normalizePassage,normalizeFinal} from "./creative-workshop.js?v=1";
import {searchResearch} from "./research.js";
import {prepareAngusMission,fetchAngusMission,advanceAngusMission,getMissionAdvanceAction,isAngusJobActive} from "./angus-missions.js?v=10";

const toast=document.querySelector("#toast");
const homeContent=document.querySelector("#home-content");
const workspace=document.querySelector("#workspace");
let toastTimer;
let generator={topic:"",universe:"",duration:60,busy:false,error:"",notice:""};
let searchTerm="";
const STORAGE_KEY="what-if-lab-v1";
const readStore=()=>{try{return JSON.parse(localStorage.getItem(STORAGE_KEY))||{favorites:[],projects:[]};}catch{return {favorites:[],projects:[]};}};
const saveStore=data=>localStorage.setItem(STORAGE_KEY,JSON.stringify(data));
function addHistory(project,type,description){
 project.history=Array.isArray(project.history)?project.history:[];
 project.history.unshift({id:Date.now().toString(36),type,date:new Date().toISOString(),description});
 project.updatedAt=new Date().toISOString();
}
function normalizeProjects(store){
 store.projects.forEach(project=>{
  if(!Array.isArray(project.history))project.history=[{id:"legacy-"+project.id,type:"project_created",date:project.createdAt||new Date().toISOString(),description:"Projet existant intégré à l’historique."}];
  if(typeof project.archived!=="boolean")project.archived=false;
  if(!project.updatedAt)project.updatedAt=project.createdAt||new Date().toISOString();
 });
 store.projects.forEach(project=>{if(!Array.isArray(project.versions))project.versions=[];});
 return store;
}
const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const allIdeas=()=>[...legacyIdeas,...(readStore().generatedIdeas||[])];
const getIdea=id=>allIdeas().find(item=>item.id===id);
const ideaDuration=idea=>idea.durationSeconds?idea.durationSeconds+" s":idea.duration+" min";
const universeNames=idea=>idea.universes.map(id=>universes.find(u=>u.id===id)?.name).filter(Boolean);
function notify(message){toast.textContent=message;toast.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("show"),2400);}
function openWorkspace(page){
 const renderers={explore:renderExplore,ideas:renderIdeas,projects:renderProjects,history:renderHistory};
 workspace.dataset.page=page;
 const render=renderers[page];
 if(!render)return;
 homeContent.hidden=true;workspace.hidden=false;
 document.querySelectorAll(".nav-item").forEach(button=>button.classList.toggle("active",button.dataset.page===page));
 render();
 window.scrollTo({top:0,behavior:"smooth"});
}
function showHome(){
 workspace.dataset.page="home";
 workspace.hidden=true;homeContent.hidden=false;
 document.querySelectorAll(".nav-item").forEach(button=>button.classList.toggle("active",button.dataset.page==="home"));
 window.scrollTo({top:0,behavior:"smooth"});
}
function header(kicker,title,copy){return `<div class="workspace-head"><div><span class="eyebrow">${esc(kicker)}</span><h1>${esc(title)}</h1><p>${esc(copy)}</p></div><button class="back-button" data-page="home" type="button">← Accueil</button></div>`;}
function renderAngusMission(project){
 const final=getFinalAngusResult(project.angusMissionDetails?.mission);
 const result=project.angusMission;if(!result&&!final)return "";
 if(final)return '<section class="research-focus angus-mission-card"><span class="detail-label">MISSION ANGUS TERMINÉE</span><p>'+esc(final.title)+'</p><div class="card-actions"><button class="small-button primary angus-view-button" data-open-dossier="'+esc(project.id)+'">Lire le résultat</button><button class="small-button" data-view-angus="'+esc(project.id)+'">Voir le suivi</button></div></section>';
 const mission=result.mission||{},missionId=mission.id||project.angusMissionId;
 const clarification=result.clarification?(typeof result.clarification==="string"?result.clarification:(result.clarification.question||"ANGUS demande une précision.")):"";
 return '<section class="research-focus angus-mission-card"><span class="detail-label">MISSION ANGUS</span><p>'+esc(mission.title||result.status||result.metadata?.stage||"Mission préparée")+'</p>'+(missionId?'<small>Mission : '+esc(missionId)+'</small>':"")+(clarification?'<p>'+esc(clarification)+'</p>':"")+(missionId?'<button class="small-button primary angus-view-button" data-view-angus="'+esc(project.id)+'">Voir la mission dans WHAT IF LAB</button>':"")+'</section>';
}
function ideaCard(idea){
 const store=readStore(),saved=store.favorites.includes(idea.id);
 return `<article class="library-card"><span class="detail-label">${esc(universeNames(idea).join(" · "))}</span><h3>${esc(idea.title)}</h3><p>${esc(idea.hook)}</p><div class="card-meta"><span class="meta-pill">${esc(ideaDuration(idea))}</span><span class="meta-pill">Visuel : ${esc(idea.visual)}</span><span class="meta-pill">${esc(idea.format)}</span></div><div class="card-actions"><button class="small-button primary" data-detail="${esc(idea.id)}">Voir la fiche</button><button class="small-button" data-favorite="${esc(idea.id)}">${saved?"★ Enregistrée":"☆ Garder"}</button></div></article>`;
}
function renderIdeas(){
 const store=readStore(),saved=allIdeas().filter(i=>store.favorites.includes(i.id)&&[i.title,i.hook].join(" ").toLowerCase().includes(searchTerm.toLowerCase()));
 workspace.innerHTML=header("TON LABORATOIRE","Mes idées",saved.length+" idée(s) enregistrée(s) sur cet appareil.")+`<div class="toolbar"><input class="search-field" id="idea-search" placeholder="Rechercher une idée…" value="${esc(searchTerm)}" aria-label="Rechercher une idée"></div><div class="library-grid">${saved.length?saved.map(ideaCard).join(""):`<div class="empty-state">Aucune idée enregistrée ne correspond. Crée des idées ou garde tes suggestions préférées.</div>`}</div>`;
}
function renderExplore(){
 const store=readStore(),generated=store.generatedIdeas||[],latest=(store.latestIdeaIds||[]).map(id=>generated.find(i=>i.id===id)).filter(Boolean);
 const options=universes.map(u=>'<option value="'+esc(u.id)+'" '+(generator.universe===u.id?"selected":"")+'>'+esc(u.name)+'</option>').join("");
 workspace.innerHTML=header("STUDIO D’IDÉES","Crée ton prochain sujet","Découvre des sujets concrets inspirés du monde réel, ou propose ta propre idée.")+
 `<form id="idea-generator-form" class="generator-panel"><label for="generator-topic">Ton inspiration (facultative)</label><textarea id="generator-topic" rows="3" maxlength="350" placeholder="Ex. : comment les Romains construisaient leurs routes, pourquoi la Lune influence les marées…">${esc(generator.topic)}</textarea>
 <div class="generator-options"><label>Univers<select id="generator-universe"><option value="">Tous les univers</option>${options}</select></label><label>Durée<select id="generator-duration">${[30,60,90,120,180,300,600].map(n=>'<option value="'+n+'" '+(n===generator.duration?"selected":"")+'>'+n+' s</option>').join("")}</select></label></div>
 <div class="generator-actions"><button class="primary-button" type="submit" ${generator.busy?"disabled":""}>${generator.busy?"ANGUS imagine…":"Générer 5 idées"}</button><button class="small-button" id="generator-surprise" type="button" ${generator.busy?"disabled":""}>Surprends-moi</button><button class="small-button" id="generator-custom" type="button">Création originale</button></div>
 <p class="generator-feedback" role="status" aria-live="polite">${generator.busy?"ANGUS réfléchit. Tu peux consulter tes autres projets.":esc(generator.error||generator.notice||"Les idées sont ancrées dans le réel ; les faits et hypothèses restent à vérifier.")}</p></form>
 <h2>Dernières suggestions</h2><div class="library-grid">${latest.length?latest.map(ideaCard).join(""):'<div class="empty-state">Aucune suggestion générée pour le moment.</div>'}</div>
 ${generated.some(i=>!latest.includes(i))?'<details class="generator-history"><summary>Suggestions précédentes</summary><div class="library-grid">'+generated.filter(i=>!latest.includes(i)).map(ideaCard).join("")+'</div></details>':""}`;
}
function readGeneratorForm(){
 generator.topic=document.querySelector("#generator-topic")?.value??generator.topic;
 generator.universe=document.querySelector("#generator-universe")?.value??generator.universe;
 generator.duration=Number(document.querySelector("#generator-duration")?.value||generator.duration);
}
function refreshGenerator(){if(workspace.dataset.page==="explore"&&!workspace.hidden)renderExplore();}
async function requestIdeas(count=5,{surprise=false}={}){
 if(generator.busy)return;
 readGeneratorForm();
 generator.busy=true;generator.error="";generator.notice="";refreshGenerator();
 try{
  const known=[...allIdeas().map(i=>i.title),...readStore().projects.map(p=>p.title)];
  const result=await (surprise?generateDiscovery:generateIdeas)({topic:surprise?"":generator.topic,universe:generator.universe,duration:generator.duration,count,known});
  const store=readStore(),used=new Set([...legacyIdeas,...(store.generatedIdeas||[]),...store.projects].map(i=>titleKey(i.title)));
  const unique=result.filter(i=>!used.has(titleKey(i.title)));
  if(!unique.length){generator.notice="Aucune proposition nouvelle. Essaie une autre inspiration.";return;}
  store.generatedIdeas=[...unique,...(store.generatedIdeas||[])];store.latestIdeaIds=unique.map(i=>i.id);saveStore(store);
  generator.notice=unique.length+" nouvelle(s) idée(s) sauvegardée(s)."+(surprise&&!unique[0]?.evidence?.length?" Wikipédia indisponible ou sans résultat : piste réaliste à documenter.":"");
 }catch(error){generator.error=error.message||"Impossible de générer les idées.";}
 finally{if(workspace.dataset.page==="explore")readGeneratorForm();generator.busy=false;refreshGenerator();}
}
function createCustomIdea(){
 readGeneratorForm();const title=generator.topic.trim().slice(0,180);
 if(!title){generator.error="Écris ton sujet dans le champ d’inspiration.";refreshGenerator();return;}
 const existing=allIdeas().find(i=>titleKey(i.title)===titleKey(title));
 if(existing){generator.error="";createProject(existing.id);return;}
 const store=readStore();
 if(store.projects.some(p=>titleKey(p.title)===titleKey(title))){generator.error="Ce projet existe déjà.";refreshGenerator();return;}
 const idea={id:"custom-"+crypto.randomUUID(),title,hook:title,summary:"Sujet personnel à développer avec ANGUS.",universes:generator.universe?[generator.universe]:[],duration:generator.duration/60,durationSeconds:generator.duration,visual:"À explorer",difficulty:"À évaluer",format:"Sujet libre",origin:"custom",createdAt:new Date().toISOString()};
 try{store.generatedIdeas=[idea,...(store.generatedIdeas||[])];saveStore(store);createProject(idea.id);}catch{generator.error="Impossible de sauvegarder ce sujet sur cet appareil.";refreshGenerator();}
}
function renderDetail(id){
 const idea=getIdea(id);if(!idea)return openWorkspace("explore");
 const tags=universeNames(idea).join(" · ");
 workspace.innerHTML=header("FICHE IDÉE","Une piste à creuser","Prends le temps d'explorer le sujet avant de lancer la production.")+`<article class="detail-panel"><span class="detail-label">${esc(tags)} · ${esc(idea.format)}</span><h2>${esc(idea.title)}</h2><p>${esc(idea.hook)}</p><p>${esc(idea.summary)}</p>${idea.realityBasis?`<p><b>Point de départ réel :</b> ${esc(idea.realityBasis)}</p>`:""}${idea.hypothesis?`<p><b>Hypothèse :</b> ${esc(idea.hypothesis)}</p>`:""}${evidenceHtml(idea.evidence)}<div class="detail-facts"><div class="detail-fact"><b>${esc(ideaDuration(idea))}</b><small>Durée visée</small></div><div class="detail-fact"><b>${esc(idea.visual)}</b><small>Potentiel visuel</small></div><div class="detail-fact"><b>${esc(idea.difficulty)}</b><small>Recherche</small></div></div><div class="card-actions"><button class="small-button primary" data-create-project="${esc(idea.id)}">Développer cette idée</button><button class="small-button" data-favorite="${esc(idea.id)}">${readStore().favorites.includes(id)?"★ Enregistrée":"☆ Garder dans mes idées"}</button><button class="small-button" data-page="explore">← Retour aux idées</button></div></article>`;
}
function renderProjects(){
 workspace.dataset.page="projects";
 const projects=normalizeProjects(readStore()).projects.filter(project=>!project.archived);
 workspace.innerHTML=header("ESPACE DE PRODUCTION","Mes projets",projects.length+" projet(s) sauvegardé(s) sur cet appareil.")+`<div class="card-actions"><button class="small-button primary" data-import-project="true">Importer un projet JSON</button><input id="project-import-file" type="file" accept=".json,application/json" hidden></div><div class="library-grid">${projects.length?projects.map(project=>{const idea=getIdea(project.ideaId);return `<article class="project-card"><span class="project-status">${esc(project.status)}</span><h3>${esc(project.title)}</h3><p>${esc(idea?.hook||"Projet personnel")}</p><label class="detail-label" for="status-${esc(project.id)}">AVANCEMENT</label><select id="status-${esc(project.id)}" data-status="${esc(project.id)}"><option ${project.status==="À explorer"?"selected":""}>À explorer</option><option ${project.status==="Recherche"?"selected":""}>Recherche</option><option ${project.status==="Scénario"?"selected":""}>Scénario</option><option ${project.status==="Storyboard"?"selected":""}>Storyboard</option><option ${project.status==="Prêt à produire"?"selected":""}>Prêt à produire</option></select>${renderAngusMission(project)}<div class="card-actions">${(project.angusMissionId||project.angusMission?.mission?.id||project.angusMissionDetails?.mission?.id)?"":`<button class="small-button primary" data-prepare-angus="${esc(project.id)}">Préparer avec ANGUS</button>`}${project.angusPreparationError?'<section class="angus-execution-alert" role="alert"><b>ANGUS n’a pas pu préparer la mission</b><p>'+esc(project.angusPreparationError)+'</p><small>Le problème reste affiché ici. Tu peux réessayer après correction.</small></section>':""}<button class="small-button primary" data-creative-project="${esc(project.id)}">Atelier créatif</button><button class="small-button" data-research-project="${esc(project.id)}">Recherche documentaire</button><button class="small-button" data-scenario-project="${esc(project.id)}">Scénario vidéo</button><button class="small-button" data-project-history="${esc(project.id)}">Historique</button><button class="small-button" data-save-version="${esc(project.id)}">Créer version</button><button class="small-button" data-show-versions="${esc(project.id)}">Versions (${(project.versions||[]).length})</button><button class="small-button" data-export-project="${esc(project.id)}">Exporter</button><button class="small-button" data-archive-project="${esc(project.id)}">Archiver</button><button class="small-button" data-detail="${esc(project.ideaId)}">Voir l'idée</button><button class="small-button" data-delete-project="${esc(project.id)}">Supprimer</button></div></article>`;}).join(""):`<div class="empty-state">Aucun projet pour le moment.<br>Ouvre une fiche idée et choisis « Créer un projet ».</div>`}</div>`;
}

function importProjectFile(file){
 if(!file)return;
 if(file.size>5*1024*1024){notify("Fichier trop volumineux (maximum 5 Mo).");return;}
 file.text().then(raw=>{
  let payload;try{payload=JSON.parse(raw);}catch{notify("Ce fichier JSON est illisible.");return;}
  const incoming=payload?.project;
  if(payload?.format!=="WHAT-IF-LAB-PROJECT"||!incoming||typeof incoming!=="object"||typeof incoming.title!=="string"||typeof incoming.id!=="string") {notify("Ce fichier ne correspond pas à un export WHAT IF LAB.");return;}
  const store=normalizeProjects(readStore());
  const originalId=incoming.id,duplicate=store.projects.some(project=>project.id===originalId);
  const imported=JSON.parse(JSON.stringify(incoming));
  if(duplicate)imported.id=Date.now().toString(36)+"-import";
  imported.history=Array.isArray(imported.history)?imported.history:[];
  imported.versions=Array.isArray(imported.versions)?imported.versions:[];
  imported.archived=Boolean(imported.archived);
  addHistory(imported,"project_imported",duplicate?"Projet importé avec un nouvel identifiant (doublon détecté).":"Projet importé depuis un fichier JSON");
  store.projects.unshift(imported);
  try{saveStore(store);}catch(error){notify("Stockage insuffisant sur cet appareil : import non enregistré.");return;}
  renderProjects();notify(duplicate?"Projet importé sans remplacer l’original.":"Projet importé avec succès.");
 }).catch(()=>notify("Impossible de lire ce fichier."));
}
function createProjectVersion(project,label="Version manuelle"){
 const snapshot=JSON.parse(JSON.stringify(project));delete snapshot.versions;
 project.versions=Array.isArray(project.versions)?project.versions:[];
 project.versions.unshift({id:Date.now().toString(36),date:new Date().toISOString(),label,snapshot});
 project.versions=project.versions.slice(0,15);
 addHistory(project,"version_created",label+" sauvegardée");
}
function exportProject(projectId){
 const project=getProject(projectId);if(!project)return;
 const payload={format:"WHAT-IF-LAB-PROJECT",version:1,exportedAt:new Date().toISOString(),project};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
 const url=URL.createObjectURL(blob),link=document.createElement("a");
 link.href=url;link.download="what-if-lab-"+project.id+".json";
 document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 const store=readStore(),saved=store.projects.find(p=>p.id===projectId);if(saved){addHistory(saved,"project_exported","Projet exporté au format JSON");saveStore(store);}
 notify("Export JSON préparé.");
}
function renderVersions(projectId){
 const project=getProject(projectId);if(!project){renderProjects();return;}
 const versions=project.versions||[];
 workspace.innerHTML=header("SAUVEGARDE","Versions du projet",project.title)+`<div class="history-list">${versions.map((version,index)=>`<article class="history-entry"><small>${esc(new Date(version.date).toLocaleString("fr-FR"))}</small><h3>${esc(version.label)}</h3><p>Version ${versions.length-index} · sauvegarde indépendante</p><button class="small-button primary" data-restore-version="${esc(version.id)}" data-version-project="${esc(projectId)}">Restaurer cette version</button></article>`).join("")||`<div class="empty-state">Aucune version enregistrée. Crée une première sauvegarde depuis le projet.</div>`}</div><div class="card-actions"><button class="small-button" data-page="projects">← Retour aux projets</button></div>`;
}
function renderHistory(projectId=null){
 const projects=normalizeProjects(readStore()).projects;
 const events=projects.flatMap(project=>(project.history||[]).map(item=>({...item,projectId:project.id,projectTitle:project.title,archived:project.archived}))).filter(item=>!projectId||item.projectId===projectId).sort((x,y)=>new Date(y.date)-new Date(x.date));
 const title=projectId?(projects.find(p=>p.id===projectId)?.title||"Historique du projet"):"Historique général";
 const entries=events.map(item=>"<article class=\"history-entry\"><small>"+esc(new Date(item.date).toLocaleString("fr-FR"))+"</small><h3>"+esc(item.description)+"</h3><p>"+esc(item.projectTitle)+"</p></article>").join("");
 const archived=projects.filter(project=>project.archived);
 const archiveCards=archived.map(project=>"<article class=\"project-card\"><h3>"+esc(project.title)+"</h3><button class=\"small-button primary\" data-restore-project=\""+esc(project.id)+"\">Restaurer</button><button class=\"small-button\" data-project-history=\""+esc(project.id)+"\">Historique</button></article>").join("");
 workspace.innerHTML=header("HISTORIQUE",""+title,events.length+" événement(s) enregistré(s).")+(projectId?"":"<h2>Archives</h2>"+(archiveCards||"<p>Aucun projet archivé.</p>"))+"<div class=\"history-list\">"+(entries||"<p>Aucun événement enregistré.</p>")+"</div><button class=\"small-button\" data-page=\"projects\">Retour aux projets</button>";
}
const creativeBusy=new Set(),creativeErrors=new Map();
function evidenceHtml(raw){
 const sources=normalizeEvidence(raw);return sources.length?'<details class="generator-history"><summary>Inspiration encyclopédique · '+sources.length+' source(s)</summary>'+sources.map(s=>'<article class="library-card"><a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.title)+'</a><p>'+esc(s.content)+'</p><small>'+esc(s.attribution)+' · '+esc(s.license)+'</small></article>').join("")+'<p>Ces extraits sont des pistes, pas une validation scientifique.</p></details>':"";
}
function renderCreative(id){
 const project=getProject(id);if(!project)return openWorkspace("projects");
 workspace.hidden=false;homeContent.hidden=true;workspace.dataset.page="creative";workspace.dataset.creativeProject=id;
 const c=project.creative||{},d=normalizeDirection(c.direction),chapters=c.chapters||[],last=chapters.at(-1),busy=creativeBusy.has(id);
 const opts=(values,selected)=>values.map(v=>'<option '+(selected===v?"selected":"")+'>'+esc(v)+'</option>').join("");
 workspace.innerHTML=header("ATELIER CRÉATIF",project.title,"Choisis la direction, puis façonne ton histoire avec ANGUS.")+evidenceHtml(project.evidence)+
 '<form id="creative-form" class="generator-panel"><label>Direction<select id="creative-tone">'+opts(DIRECTIONS,d.tone)+'</select></label><label>Narration<select id="creative-narration">'+opts(NARRATIONS,d.narration)+'</select></label><label>Fin<select id="creative-ending">'+opts(ENDINGS,d.ending)+'</select></label><label>Directives personnelles<textarea id="creative-directives" rows="3" maxlength="1000">'+esc(d.directives)+'</textarea></label><small>Mode réalisateur : écris passage par passage. Mode automatique : prépare directement le dossier.</small><div class="generator-actions"><button type="button" class="primary-button" data-creative-action="continue" '+(busy?"disabled":"")+'>'+ (last?"Continuer":"Commencer l’histoire")+'</button><button type="button" class="small-button" data-creative-action="final" '+(busy?"disabled":"")+'>'+ (last?"Finaliser script + storyboard":"Mode automatique")+'</button>'+(last?'<button type="button" class="small-button" data-creative-action="rewrite" '+(busy?"disabled":"")+'>Réécrire le dernier passage</button>':"")+'</div><p role="status" class="generator-feedback">'+esc(busy?"ANGUS écrit…":creativeErrors.get(id)||"Brouillon créatif, à vérifier avant publication.")+'</p></form>'+
 chapters.map((chapter,i)=>'<article class="library-card"><small>Passage '+(i+1)+'</small><p style="white-space:pre-wrap">'+esc(chapter.text)+'</p></article>').join("")+
 (last?'<h2>Quelle direction pour la suite ?</h2><div class="library-grid">'+last.choices.map((choice,i)=>'<article class="library-card"><h3>'+esc(choice.title)+'</h3><p>'+esc(choice.description)+'</p><button class="small-button primary" data-creative-choice="'+i+'" '+(busy?"disabled":"")+'>Choisir cette suite</button></article>').join("")+'</div>':"")+
 '<div class="card-actions">'+(project.scenario?'<button class="small-button primary" data-scenario-project="'+esc(id)+'">Voir le storyboard</button><button class="small-button" data-creative-production="'+esc(id)+'">Dossier de production</button>':"")+'<button class="small-button" data-show-versions="'+esc(id)+'">Versions</button><button class="small-button" data-page="projects">Retour aux projets</button></div>';
}
async function runCreative(action,choiceIndex){
 const id=workspace.dataset.creativeProject;if(!id||creativeBusy.has(id))return;
 let store=normalizeProjects(readStore()),project=store.projects.find(p=>p.id===id);if(!project)return;
 const direction=normalizeDirection({tone:document.querySelector("#creative-tone")?.value,narration:document.querySelector("#creative-narration")?.value,ending:document.querySelector("#creative-ending")?.value,directives:document.querySelector("#creative-directives")?.value});
 const previous=project.creative||{},choice=previous.chapters?.at(-1)?.choices?.[choiceIndex],directive=choice?choice.title+" : "+choice.description:"";
 try{project.creative={...previous,direction,chapters:previous.chapters||[]};saveStore(store);}catch{creativeErrors.set(id,"Stockage indisponible.");renderCreative(id);return;}
 creativeBusy.add(id);creativeErrors.delete(id);renderCreative(id);
 try{
  const data=await angusCreativeRequest(buildStoryMessage(project,direction,action,directive));
  const result=action==="final"?normalizeFinal(data.message,project,direction):normalizePassage(data.message);
  store=normalizeProjects(readStore());const saved=store.projects.find(p=>p.id===id);if(!saved)return;
  createProjectVersion(saved,"Avant "+(action==="final"?"finalisation":action==="rewrite"?"réécriture":"nouveau passage"));
  if(action==="final"){saved.scenario=result;saved.status="Storyboard";}
  else{const chapters=[...(saved.creative?.chapters||[])];if(action==="rewrite"&&chapters.length)chapters.pop();chapters.push({...result,direction,choice:directive,date:new Date().toISOString()});saved.creative={...saved.creative,direction,chapters};}
  addHistory(saved,"creative_"+action,directive||("Atelier créatif : "+action));saveStore(store);
 }catch(e){creativeErrors.set(id,e.message||"ANGUS indisponible.");}
 finally{creativeBusy.delete(id);if(workspace.dataset.page==="creative"&&workspace.dataset.creativeProject===id)renderCreative(id);}
}
function renderScenarioPage(projectId){const project=getProject(projectId);if(!project){renderProjects();return;}workspace.dataset.page="scenario";workspace.dataset.scenarioProject=projectId;workspace.innerHTML=header("ATELIER DE CRÉATION","Scénario vidéo","Transforme ton dossier documentaire en script et storyboard.")+renderScenario(project);}
function renderProductionPage(projectId){const project=getProject(projectId);if(!project?.scenario){renderScenarioPage(projectId);return;}workspace.dataset.page="production";workspace.dataset.scenarioProject=projectId;workspace.innerHTML=header("ATELIER DE CRÉATION","Dossier de production","Brief de fabrication structuré pour VIDEO-STUDIO.")+renderProduction(project);}
function getProject(id){return normalizeProjects(readStore()).projects.find(project=>project.id===id);}

function renderAngusDossierPage(projectId){
 const project=getProject(projectId),mission=project?.angusMissionDetails?.mission;
 const final=getFinalAngusResult(mission);
 if(!project||!final){renderAngusMissionPage(projectId);return;}
 workspace.dataset.page="angus-dossier";workspace.dataset.angusMissionProject=projectId;
 const title=mission.title||project.title||"Dossier ANGUS";
 workspace.innerHTML=header("RÉSULTAT DE LA MISSION",/vérification finale|livraison|dossier final/i.test(final.title)?"Dossier final":"Résultat","")+
 '<section class="dossier-page"><div class="dossier-heading"><span class="angus-status-pill done">Mission terminée</span><h2>'+esc(title)+'</h2><p>'+esc(final.title)+'</p></div>'+
 '<div class="dossier-actions"><button class="small-button primary" data-copy-dossier="'+esc(projectId)+'">Copier le texte</button><button class="small-button" data-download-dossier="'+esc(projectId)+'">Télécharger le dossier</button><button class="small-button" data-back-mission="'+esc(projectId)+'">Retour au suivi</button></div>'+
 '<p class="dossier-action-status" id="dossier-action-status" role="status" aria-live="polite"></p>'+
 '<div id="dossier-reading-content">'+renderResultDetails(final.result)+'</div>'+
 '<details class="dossier-technical"><summary>Données originales (JSON)</summary><button class="small-button" data-export-dossier-json="'+esc(projectId)+'">Exporter les données JSON</button><pre>'+esc(formatRawResult(final.result))+'</pre></details></section>';
 window.scrollTo({top:0,behavior:"smooth"});
}
function downloadAngusDossier(projectId,json=false){
 const project=getProject(projectId),mission=project?.angusMissionDetails?.mission,final=getFinalAngusResult(mission);
 if(!final)return;
 const title=mission.title||project.title||"Dossier ANGUS";
 const raw=json?JSON.stringify({title,stepTitle:final.title,result:final.result},null,2):buildResultHtml(title,final.result);
 const url=URL.createObjectURL(new Blob([raw],{type:json?"application/json":"text/html;charset=utf-8"}));
 const link=document.createElement("a");
 const filename=String(title).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,80)||"dossier-angus";
 link.href=url;link.download=filename+(json?".json":".html");
 document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function copyAngusDossier(projectId){
 const status=document.querySelector("#dossier-action-status");
 const final=getFinalAngusResult(getProject(projectId)?.angusMissionDetails?.mission);
 if(!final||!status)return;
 const text=document.querySelector("#dossier-reading-content")?.innerText||resultContent(final.result);
 try{
  if(!navigator.clipboard?.writeText)throw new Error("clipboard unavailable");
  await navigator.clipboard.writeText(text);
  status.textContent="Dossier copié.";
 }catch{
  const area=document.createElement("textarea");area.value=text;area.setAttribute("readonly","");area.style.position="fixed";area.style.opacity="0";document.body.appendChild(area);
  area.focus();area.select();area.setSelectionRange(0,area.value.length);
  let copied=false;try{copied=document.execCommand("copy");}catch{}area.remove();
  status.textContent=copied?"Dossier copié.":"Copie indisponible : tu peux télécharger le dossier ou sélectionner le texte.";
 }
}
function getAngusApprovalInfo(missionData,nextAction=null){
 const steps=Array.isArray(missionData?.mission?.steps)?missionData.mission.steps:[];
 const step=steps.find(item=>item.id===nextAction?.stepId)||steps.find(item=>item.status==="awaiting_approval")||steps.find(item=>(item.requiredPermissions||[]).some(permission=>permission==="modify"||permission==="sensitive"));
 if(!step)return null;
 const permissions=Array.isArray(step.requiredPermissions)?step.requiredPermissions:[];
 if(step.status!=="awaiting_approval"&&!permissions.some(permission=>permission==="modify"||permission==="sensitive")&&!["approval_required","action_execution_required"].includes(nextAction?.action))return null;
 return {stepId:step.id,title:step.title||"Étape sans titre",status:step.status,permissions,skills:Array.isArray(step.skillIds)?step.skillIds:[],reason:permissions.includes("sensitive")?"Cette étape est classée comme sensible.":permissions.includes("modify")?"Cette étape demande une permission de modification.":"ANGUS a placé cette étape en attente d’approbation."};
}
function renderAngusMissionPage(projectId){
 const project=getProject(projectId),missionData=project?.angusMissionDetails;
 if(!project){renderProjects();return;}
 if(!missionData?.mission){
  workspace.dataset.page="angus-mission";workspace.dataset.angusMissionProject=projectId;
  workspace.innerHTML=header("ESPACE DE MISSION","Suivi du projet",project.title)+
   '<p class="angus-execution-note" role="status">'+esc(project.angusExecutionError||"Chargement du suivi ANGUS…")+'</p><div class="angus-dashboard-actions"><button class="small-button" data-refresh-angus="'+esc(projectId)+'">↻ Actualiser le suivi</button><button class="small-button" data-page="projects">← Retour aux projets</button></div>';return;
 }
 const mission=missionData.mission,steps=Array.isArray(mission.steps)?mission.steps:[];
 const final=getFinalAngusResult(mission);
 const statusLabels={draft:"Brouillon",planned:"Planifiée",awaiting_approval:"En attente d’approbation",awaiting_input:"En attente de réponse",running:"En cours",paused:"En pause",completed:"Terminée",failed:"Échec",cancelled:"Annulée",pending:"En attente",ready:"Prête",needs_input:"Réponse nécessaire",skipped:"Ignorée"};
 const statusClass={completed:"done",running:"active",ready:"ready",awaiting_approval:"waiting",awaiting_input:"waiting",failed:"error",paused:"waiting",planned:"waiting"};
 const done=steps.filter(step=>["completed","done","success"].includes(step.status)).length;
 const progress=steps.length?Math.round(done/steps.length*100):0;
 const stepsById=new Map(steps.map(step=>[step.id,step]));
 const completedStatuses=["completed","done","success"];
 const stepHint=step=>{
  if(step.status==="awaiting_approval")return "Approbation nécessaire avant démarrage.";
  if(step.status==="needs_input")return "Une réponse est nécessaire pour poursuivre.";
  if(step.status==="pending"&&Array.isArray(step.dependsOn)&&step.dependsOn.length){
   const waitingOn=step.dependsOn.map(id=>stepsById.get(id)).filter(dependency=>dependency&&!completedStatuses.includes(dependency.status));
   if(waitingOn.length){
    const approval=waitingOn.some(dependency=>dependency.status==="awaiting_approval");
    return (approval?"En attente de l’approbation de : ":"En attente de la fin de : ")+waitingOn.map(dependency=>dependency.title).join(" · ");
   }
  }
  return "";
 };
 const stepHtml=steps.map((step,index)=>{
  const label=step.status==="ready"?"Prête à démarrer":statusLabels[step.status]||step.status||"État inconnu";
  const stateClass=statusClass[step.status]||"pending";
  const hint=stepHint(step);
  return '<details class="angus-step-card" '+(index===0?'open':"")+'><summary><span class="angus-step-number">'+String(index+1).padStart(2,"0")+'</span><span class="angus-step-main"><b>'+esc(step.title||"Étape sans titre")+'</b><small>'+esc(label)+'</small>'+(hint?'<small class="angus-step-reason">'+esc(hint)+'</small>':"")+'</span><span class="angus-step-indicator '+stateClass+'"></span><span class="angus-step-chevron">⌄</span></summary><div class="angus-step-content"><p>'+esc(step.description||"Aucune description disponible.")+'</p>'+(Array.isArray(step.dependsOn)&&step.dependsOn.length?'<div class="angus-step-dependencies"><b>Dépendances</b><ul>'+step.dependsOn.map(id=>{const dependency=stepsById.get(id);return dependency?'<li>'+esc(dependency.title)+' — '+esc(statusLabels[dependency.status]||dependency.status||"État inconnu")+'</li>':"";}).join("")+'</ul></div>':"")+(step.result!==undefined?'<div class="angus-step-result"><b>Résultat</b>'+(final?.stepId===step.id?'<button class="small-button primary dossier-step-button" data-open-dossier="'+esc(projectId)+'">Lire le dossier</button>':renderResultDetails(step.result))+'</div>':"")+(step.error?'<p class="angus-error">'+esc(step.error)+'</p>':"")+(Array.isArray(step.questions)&&step.questions.length?'<div class="angus-step-questions"><b>Précisions demandées</b><ul>'+step.questions.map(q=>'<li>'+esc(q)+'</li>').join("")+'</ul></div>':"")+'</div></details>';
 }).join("");
 const events=[...(missionData.events||[]),...(missionData.stepEvents||[])].sort((a,b)=>new Date(b.created_at||b.createdAt||0)-new Date(a.created_at||a.createdAt||0));
 const eventHtml=events.map(item=>'<article class="angus-event"><span class="angus-event-dot"></span><div><small>'+esc(item.created_at||item.createdAt?new Date(item.created_at||item.createdAt).toLocaleString("fr-FR"):"Date non précisée")+'</small><b>'+esc(item.event_type||item.type||"Événement de mission")+'</b><p>'+esc([item.from_status&&("De : "+item.from_status),item.to_status&&("Vers : "+item.to_status),item.step_id&&("Étape : "+item.step_id),item.description].filter(Boolean).join(" · "))+'</p></div></article>').join("");
 const job=missionData.job,jobActive=isAngusJobActive(job);
 const executionError=project.angusExecutionError||missionData.jobError||(job?.status==="failed"?job.error:"")||"";
 const action=project.angusExecutionError?null:getMissionAdvanceAction(mission,missionData);
 const jobNote=job?.status==="queued"?(job.outcome==="retry_scheduled"?"En attente de la prochaine reprise automatique.":"Mission placée dans la file d’attente."):job?.status==="running"?"ANGUS travaille en arrière-plan.":job?.status==="interrupted"?"Traitement interrompu. Actualise le suivi avant de reprendre.":"";

 const syncInfo=project.angusLastSync? "Dernière actualisation : "+new Date(project.angusLastSync).toLocaleString("fr-FR"):"";
 const approvalInfo=project.angusApprovalRequired||getAngusApprovalInfo(missionData);
 const status=mission.status||"unknown",statusLabel=statusLabels[status]||status;
 const updated=mission.updatedAt?new Date(mission.updatedAt).toLocaleString("fr-FR"):"Non précisée";
 workspace.dataset.page="angus-mission";workspace.dataset.angusMissionProject=projectId;
 workspace.innerHTML=header("ESPACE DE MISSION","Suivi du projet","Les recherches et les avancées d’ANGUS, directement dans WHAT IF LAB.")+
 '<section class="angus-dashboard-hero"><div class="angus-dashboard-top"><span class="angus-kicker">MISSION DOCUMENTAIRE</span><span class="angus-status-pill '+(statusClass[status]||"pending")+'">'+esc(statusLabel)+'</span></div><h2>'+esc(mission.title||project.title)+'</h2><p class="angus-dashboard-subtitle">Mission liée à ton projet WHAT IF LAB</p><div class="angus-progress-block"><div class="angus-progress-label"><b>Progression</b><span>'+done+' / '+steps.length+' étape(s) terminée(s)</span></div><div class="angus-progress-track"><span style="width:'+progress+'%"></span></div></div><div class="angus-dashboard-meta"><span>'+steps.length+' étapes prévues</span><span>Mis à jour le '+esc(updated)+'</span></div></section>'+
 (final?'<section class="dossier-ready"><div><h3>Résultat disponible</h3><p>Consulte le dossier produit par ANGUS, ses sources et son rapport de vérification.</p></div><button class="small-button primary" data-open-dossier="'+esc(projectId)+'">Lire le résultat</button></section>':"")+
 '<div class="angus-dashboard-actions"><button class="small-button primary" data-advance-angus="'+esc(projectId)+'" '+(action?"":"disabled")+'>'+esc(action?.label||(jobActive?"ANGUS travaille en arrière-plan…":"Aucune étape à reprendre"))+'</button><button class="small-button" data-refresh-angus="'+esc(projectId)+'">↻ Actualiser le suivi</button><button class="small-button" data-page="projects">← Retour aux projets</button></div><p class="angus-execution-note">Actualiser consulte le suivi sans appel IA. Une fois lancée, la mission continue côté ANGUS même si tu quittes cette page. Les actions sensibles restent soumises à approbation.</p>'+(jobNote?'<p class="angus-execution-note" role="status">'+esc(jobNote)+'</p>':"")+(syncInfo?'<p class="angus-execution-note" role="status">'+esc(syncInfo)+'</p>':"")+
 (executionError?'<section class="angus-execution-alert" role="alert"><b>ANGUS n’a pas pu poursuivre la mission</b><p>'+esc(executionError)+'</p><small>Le message reste affiché ici. Après correction, utilise le bouton de reprise si ANGUS l’autorise.</small></section>':"")+
 (approvalInfo?'<section class="angus-execution-alert" role="status"><b>Approbation requise par ANGUS</b><p>Étape concernée : '+esc(approvalInfo.title)+' ('+esc(approvalInfo.stepId)+').</p><p>Motif : '+esc(approvalInfo.reason)+'</p><p>Permissions demandées : '+esc(approvalInfo.permissions.join(", ")||"non précisées")+'</p><small>Cette étape reste bloquée. Les permissions sensibles ne sont pas contournées.</small></section>':"")+
 '<section class="angus-objective-card"><span class="angus-kicker">OBJECTIF DE LA MISSION</span><p>'+esc(mission.objective||"Aucun objectif détaillé.")+'</p></section>'+
 '<section class="angus-plan-section"><div class="angus-section-heading"><div><span class="angus-kicker">FEUILLE DE ROUTE</span><h2>Plan de travail</h2></div><span class="angus-count-pill">'+steps.length+' étapes</span></div><p class="angus-section-hint">Ouvre une étape pour consulter son détail et ses éventuels résultats.</p>'+(stepHtml||'<div class="empty-state">ANGUS n’a pas encore détaillé les étapes de cette mission.</div>')+'</section>'+
 (mission.result!==undefined&&!final?'<section class="angus-plan-section"><div class="angus-section-heading"><h2>Résultat de la mission</h2></div>'+renderResultDetails(mission.result)+'</section>':"")+
 '<section class="angus-plan-section"><div class="angus-section-heading"><div><span class="angus-kicker">JOURNAL DE BORD</span><h2>Historique</h2></div><span class="angus-count-pill">'+events.length+' événements</span></div>'+(eventHtml?'<div class="angus-event-list">'+eventHtml+'</div>':'<div class="empty-state">Aucun événement enregistré pour le moment.</div>')+'</section>';
}
const angusRequestsInFlight=new Set();
function viewingAngus(projectId){
 return !workspace.hidden&&workspace.dataset.page==="angus-mission"&&workspace.dataset.angusMissionProject===projectId;
}
function redrawAngus(projectId){
 if(!viewingAngus(projectId))return;
 const open=Array.from(workspace.querySelectorAll(".angus-step-card"),el=>el.open);
 renderAngusMissionPage(projectId);
 workspace.querySelectorAll(".angus-step-card").forEach((el,i)=>{if(i<open.length)el.open=open[i];});
}
function saveAngusSync(projectId,missionId,data){
 const store=normalizeProjects(readStore()),saved=store.projects.find(item=>item.id===projectId);
 if(!saved||saved.angusMissionId&&saved.angusMissionId!==missionId)return;
 const previous=saved.angusMissionDetails;
 // Keep the last known job when its endpoint is temporarily unavailable.
 if(data.jobError && previous?.job)data.job=previous.job;
 for(const step of data.mission?.steps||[]){
  const old=previous?.mission?.steps?.find(item=>item.id===step.id);
  if(old&&old.status!==step.status&&["completed","failed","needs_input"].includes(step.status)){
   addHistory(saved,"angus_step_processed",(step.title||"Étape ANGUS")+" · "+(step.status==="completed"?"terminée":step.status==="failed"?"échec":"précisions nécessaires"));
  }
 }
 saved.angusMissionDetails=data;
 saved.angusLastSync=new Date().toISOString();
 saved.angusMissionId=missionId;
 saved.angusApprovalRequired=getAngusApprovalInfo(data);
 delete saved.angusExecutionError;
 saveStore(store);
}
function saveAngusError(projectId,message){
 const store=normalizeProjects(readStore()),saved=store.projects.find(item=>item.id===projectId);
 if(saved){saved.angusExecutionError=message;saveStore(store);}
}
async function advanceProjectWithAngus(projectId,button=null){
 const project=getProject(projectId),missionId=project?.angusMissionDetails?.mission?.id||project?.angusMissionId;
 const action=project&&!project.angusExecutionError&&getMissionAdvanceAction(project.angusMissionDetails?.mission,project.angusMissionDetails);
 if(!missionId||!action||angusRequestsInFlight.has(projectId))return;
 angusRequestsInFlight.add(projectId);
 if(button){button.disabled=true;button.textContent="Envoi à ANGUS…";button.setAttribute("aria-busy","true");}
 try{
  const result=await advanceAngusMission(missionId,action);
  const store=normalizeProjects(readStore()),saved=store.projects.find(item=>item.id===projectId);
  if(saved){
   if(result.job){
    saved.angusMissionDetails={...saved.angusMissionDetails,job:result.job,canRecover:false};
    if(!result.alreadyActive)addHistory(saved,"angus_job_queued","Mission envoyée à ANGUS en arrière-plan");
   }
   delete saved.angusExecutionError;
   saveStore(store);
  }
  redrawAngus(projectId);
  saveAngusSync(projectId,missionId,await fetchAngusMission(missionId));
 }catch(error){
  saveAngusError(projectId,"Impossible de confirmer le lancement : "+(error.message||"connexion interrompue")+". Actualise le suivi avant de relancer.");
  // A lost response is not proof of failure; never repeat a POST automatically.
  try{
   const data=await fetchAngusMission(missionId);
   if(isAngusJobActive(data.job)||data.mission?.status==="completed")saveAngusSync(projectId,missionId,data);
  }catch{}
 }finally{angusRequestsInFlight.delete(projectId);redrawAngus(projectId);}
}
async function loadAngusMission(projectId,button=null,{automatic=false}={}){
 const project=getProject(projectId),missionId=project?.angusMissionId||project?.angusMissionDetails?.mission?.id||project?.angusMission?.mission?.id;
 if(!missionId||angusRequestsInFlight.has(projectId))return;
 angusRequestsInFlight.add(projectId);
 const originalLabel=button?.textContent||"↻ Actualiser le suivi";
 if(button){button.disabled=true;button.textContent="Actualisation en cours…";button.setAttribute("aria-busy","true");}
 try{
  saveAngusSync(projectId,missionId,await fetchAngusMission(missionId));
  if(viewingAngus(projectId))redrawAngus(projectId);
 }catch(error){
  saveAngusError(projectId,"Actualisation impossible : "+(error.message||"ANGUS ne répond pas.")+" Les résultats enregistrés sont conservés.");
  if(viewingAngus(projectId))redrawAngus(projectId);
  else if(!automatic)notify("Actualisation impossible. Les informations enregistrées sont conservées.");
 }finally{
  angusRequestsInFlight.delete(projectId);
  if(button?.isConnected){button.disabled=false;button.textContent=originalLabel;button.removeAttribute("aria-busy");}
 }
}
function refreshVisibleAngus(force=false){
 if(document.hidden||workspace.hidden||workspace.dataset.page!=="angus-mission")return;
 const id=workspace.dataset.angusMissionProject,project=getProject(id),details=project?.angusMissionDetails;
 if(details&&(force||isAngusJobActive(details.job)||details.mission?.steps?.some(step=>step.status==="running")))loadAngusMission(id,null,{automatic:true});
}
setInterval(()=>refreshVisibleAngus(),12000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshVisibleAngus(true);});
window.addEventListener("pageshow",()=>refreshVisibleAngus(true));
async function prepareProjectWithAngus(projectId){
 const existing=getProject(projectId);
 if(existing?.angusMissionId||existing?.angusMission?.mission?.id||existing?.angusMissionDetails?.mission?.id){return loadAngusMission(projectId);}
 const button=document.querySelector('[data-prepare-angus="'+CSS.escape(projectId)+'"]');
 if(button){button.disabled=true;button.textContent="Préparation en cours…";}
 try{
  const store=normalizeProjects(readStore()),project=store.projects.find(item=>item.id===projectId);
  if(!project)throw new Error("Projet introuvable sur cet appareil.");
  const result=await prepareAngusMission({...project,hook:getIdea(project.ideaId)?.hook||project.hook||"",summary:project.summary});
  project.angusMission=result;
  delete project.angusPreparationError;
  if(result.mission?.id)project.angusMissionId=result.mission.id;
  addHistory(project,"angus_mission_prepared","Mission préparée avec ANGUS"+(result.mission?.id?" · "+result.mission.id:""));
  saveStore(store);renderProjects();notify("ANGUS a préparé la mission. Rien n’a été exécuté.");
 }catch(error){
  const latest=normalizeProjects(readStore()),saved=latest.projects.find(item=>item.id===projectId);
  if(saved){saved.angusPreparationError=error.message||"Impossible de préparer la mission avec ANGUS.";saveStore(latest);renderProjects();}
  else notify(error.message||"Impossible de préparer la mission avec ANGUS.");
 }
}
function renderResearch(projectId){
 const project=getProject(projectId);if(!project){renderProjects();return;}
 const idea=getIdea(project.ideaId),research=project.research||{};
 workspace.dataset.page="research";workspace.dataset.researchProject=projectId;
 const renderSource=source=>`<article class="source-card"><div class="source-meta"><span>${esc(source.sourceType||source.provider)} · ${esc(source.provider)}</span><span>${esc(source.dateLabel||"Date non précisée")}</span></div><h4><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.title)}</a></h4><p>${esc(source.summary||"Aucun résumé disponible.")}</p><p class="source-why"><b>Pourquoi cette source ?</b> ${esc(source.whyRelevant||"À examiner avant de la retenir.")}</p><small>${esc(source.detail||"")}</small></article>`;
 const axes=research.axes||[];
 const tierNames=["Directement pertinentes","Complémentaires","À vérifier"];
 const resultsHtml=axes.length?axes.map(axis=>{
  const sources=axis.sources||[];
  const buckets=[1,2,3].map(rank=>({rank,label:tierNames[rank-1],items:sources.filter(source=>(source.relevanceRank||3)===rank)}));
  return `<section class="research-axis"><div class="research-axis-head"><div><span class="detail-label">AXE DOCUMENTAIRE</span><h3>${esc(axis.label)}</h3><p>${esc(axis.description||"")}</p></div><span>${sources.length} source(s)</span></div>${buckets.map(bucket=>bucket.items.length?`<div class="research-tier tier-${bucket.rank}"><h4>${bucket.label} <span>${bucket.items.length}</span></h4><div class="research-results">${bucket.items.map(renderSource).join("")}</div></div>`:"").join("")||`<div class="empty-state">Aucune source remontée pour cet axe. Les pistes institutionnelles restent disponibles ci-dessous.</div>`}${(axis.suggestions||[]).length?`<div class="research-suggestions"><p>Pistes institutionnelles à vérifier</p>${axis.suggestions.map(source=>`<article class="source-card suggestion-card"><div class="source-meta"><span>${esc(source.provider)} · recherche de site</span><span>${esc(source.dateLabel)}</span></div><h4><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.title)}</a></h4><p>${esc(source.summary)}</p></article>`).join("")}</div>`:""}</section>`;
 }).join(""):(research.sources||[]).length?(research.sources||[]).map(renderSource).join(""):`<div class="empty-state">Lance une recherche pour constituer ton dossier documentaire.</div>`;
 const total=axes.length?axes.reduce((sum,axis)=>sum+(axis.sources||[]).length,0):(research.sources||[]).length;
 workspace.innerHTML=header("DOSSIER DOCUMENTAIRE","Recherche","Rassemble des sources à examiner avant d'écrire le scénario.")+`
 <div class="research-panel"><div class="research-topic"><span class="detail-label">SUJET DU PROJET</span><h2>${esc(project.title)}</h2><p>${esc(idea?.hook||"")}</p></div>
 <form class="research-search" id="research-form"><label class="detail-label" for="research-query">QUE VEUX-TU APPROFONDIR ?</label><div class="research-search-row"><input class="search-field" id="research-query" value="${esc(research.query||project.title)}" placeholder="Ex. conséquences sur les marées"><button class="small-button primary" id="research-submit" type="submit">Lancer la recherche</button></div></form>
 <div class="research-focus">${research.topicLabel?`<span class="detail-label">STRUCTURE DU DOSSIER</span><p>${esc(research.topicLabel)}</p>`:""}${(research.searchTerms||[]).length?`<small>Notions explorées : ${esc(research.searchTerms.join(" · "))}</small>`:""}</div>
 <div class="research-sources-head"><h3>Sources documentaires</h3><span>${total} résultat(s)</span></div><div class="research-axis-list">${resultsHtml}</div>
 <div class="research-notes"><label class="detail-label" for="research-notes">NOTES ET ANALYSE</label><p class="research-help">Sépare les faits confirmés, les hypothèses et les points qui demandent encore une vérification. Les résultats trouvés ne sont pas automatiquement considérés comme vrais.</p><textarea id="research-notes" rows="7" placeholder="Faits à vérifier :\nHypothèses :\nQuestions ouvertes :\nSources à consulter en priorité…">${esc(research.notes||"")}</textarea><span class="research-saved" id="research-saved">${research.updatedAt?"Dossier sauvegardé":"Les notes seront sauvegardées automatiquement."}</span></div>
 <div class="card-actions"><button class="small-button primary" data-save-version="${esc(projectId)}">Créer une version</button><button class="small-button" data-export-project="${esc(projectId)}">Exporter le projet</button><button class="small-button" data-back-projects="true">← Retour aux projets</button></div></div>`;
}
async function runResearch(projectId){
 const query=document.querySelector("#research-query")?.value.trim();if(!query)return notify("Saisis un sujet de recherche.");
 const button=document.querySelector("#research-submit");if(button){button.disabled=true;button.textContent="Recherche…";}
 const results=document.querySelector(".research-results");if(results)results.innerHTML='<div class="empty-state">Recherche dans les sources ouvertes…</div>';
 try{
  const result=await searchResearch(query);
  const store=readStore(),project=store.projects.find(item=>item.id===projectId);if(!project)return;
  project.research={...(project.research||{}),query,axes:result.axes||[],sources:result.sources,suggestions:result.suggestions,topicLabel:result.topicLabel,searchTerms:result.searchTerms,updatedAt:new Date().toISOString()};
  addHistory(project,"research_completed","Recherche documentaire mise à jour : "+query);
  saveStore(store);renderResearch(projectId);
  notify(result.sources.length?"Recherche affinée. Vérifie les sources avant de retenir une information.":"Aucune source documentaire pertinente ; consulte les pistes officielles proposées.");
 }catch(error){if(results)results.innerHTML='<div class="empty-state">La recherche n’a pas abouti. Réessaie dans un instant.</div>';notify("Impossible de joindre les sources pour le moment.");}
}

function toggleFavorite(id){
 const store=readStore(),index=store.favorites.indexOf(id);
 if(index>=0)store.favorites.splice(index,1);else store.favorites.push(id);
 saveStore(store);notify(index>=0?"Retirée de tes idées.":"Ajoutée à tes idées.");
 const page=workspace.dataset.page;if(page==="detail")renderDetail(id);else if(page==="ideas")renderIdeas();else if(page==="explore")renderExplore();
}
function createProject(id){
 const idea=getIdea(id);if(!idea)return;
 const store=readStore();if(store.projects.some(p=>p.ideaId===id||titleKey(p.title)===titleKey(idea.title))){notify("Ce projet existe déjà.");renderProjects();return;}
 const project={id:Date.now().toString(36),ideaId:id,title:idea.title,hook:idea.hook,summary:idea.summary,durationSeconds:idea.durationSeconds||60,universe:universeNames(idea).join(" · "),universes:[...idea.universes],ideaFormat:idea.format,realityBasis:idea.realityBasis||"",hypothesis:idea.hypothesis||"",evidence:normalizeEvidence(idea.evidence),status:"À explorer",createdAt:new Date().toISOString(),archived:false,history:[]};addHistory(project,"project_created","Projet créé");store.projects.unshift(project);
 try{saveStore(store);}catch{if(workspace.dataset.page==="explore"){generator.error="Stockage indisponible : projet non créé.";refreshGenerator();}else notify("Stockage indisponible : projet non créé.");return;}
 openWorkspace("projects");renderCreative(project.id);
}
function setPage(page){
 const validPages=["home","explore","ideas","projects","history"];
 if(!validPages.includes(page))return;
 if(page==="home"){showHome();return;}
 searchTerm="";workspace.dataset.page=page;openWorkspace(page);
}
document.querySelector("#surprise-button").addEventListener("click",()=>{setPage("explore");requestIdeas(1,{surprise:true});});
document.addEventListener("click",event=>{
 // Only explicit controls are navigation targets. The workspace itself also has data-page.
 const target=event.target.closest("button, a[data-page]");if(!target)return;
 if(target.dataset.page){setPage(target.dataset.page);return;}
 if(target.dataset.creativeProject){renderCreative(target.dataset.creativeProject);return;}
 if(target.dataset.creativeAction){runCreative(target.dataset.creativeAction);return;}
 if(target.dataset.creativeChoice!==undefined){runCreative("continue",Number(target.dataset.creativeChoice));return;}
 if(target.dataset.creativeProduction){renderProductionPage(target.dataset.creativeProduction);return;}
 if(target.id==="generator-surprise"){requestIdeas(1,{surprise:true});return;}
 if(target.id==="generator-custom"){createCustomIdea();return;}
 if(target.dataset.prepareAngus){prepareProjectWithAngus(target.dataset.prepareAngus);return;}
 if(target.dataset.openDossier){renderAngusDossierPage(target.dataset.openDossier);return;}
 if(target.dataset.backMission){renderAngusMissionPage(target.dataset.backMission);window.scrollTo({top:0,behavior:"smooth"});return;}
 if(target.dataset.copyDossier){copyAngusDossier(target.dataset.copyDossier);return;}
 if(target.dataset.downloadDossier){downloadAngusDossier(target.dataset.downloadDossier);return;}
 if(target.dataset.exportDossierJson){downloadAngusDossier(target.dataset.exportDossierJson,true);return;}
 if(target.dataset.viewAngus){const id=target.dataset.viewAngus;renderAngusMissionPage(id);loadAngusMission(id);return;}
 if(target.dataset.refreshAngus){loadAngusMission(target.dataset.refreshAngus,target);return;}
 if(target.dataset.advanceAngus){advanceProjectWithAngus(target.dataset.advanceAngus,target);return;}
 if(target.dataset.researchProject){renderResearch(target.dataset.researchProject);return;}
 if(target.dataset.scenarioProject){renderScenarioPage(target.dataset.scenarioProject);return;}
 if(target.id==="scenario-generate"){const store=normalizeProjects(readStore()),project=store.projects.find(p=>p.id===workspace.dataset.scenarioProject);if(project){const settings={duration:Number(document.querySelector("#scenario-duration")?.value||60),format:document.querySelector("#scenario-format")?.value,platform:document.querySelector("#scenario-platform")?.value,style:document.querySelector("#scenario-style")?.value,narration:document.querySelector("#scenario-narration")?.value,tone:document.querySelector("#scenario-tone")?.value,audience:document.querySelector("#scenario-audience")?.value};project.scenario=generateScenario(project,settings);addHistory(project,"scenario_generated","Première trame de scénario générée ("+settings.duration+" s)");saveStore(store);renderScenarioPage(project.id);notify("Première trame créée. Tu peux modifier chaque scène.");}return;}
 if(target.dataset.sceneAction||target.id==="scenario-add-scene"){
  const store=normalizeProjects(readStore()),project=store.projects.find(p=>p.id===workspace.dataset.scenarioProject),scenes=project?.scenario?.scenes;
  if(!project||!scenes)return;
  const index=scenes.findIndex(scene=>scene.id===target.dataset.sceneId),action=target.dataset.sceneAction;
  if(target.id==="scenario-add-scene"){scenes.push({id:"scene-"+Date.now(),title:"Nouvelle scène",duration:5,narration:"À rédiger",visual:"Visuel à définir",framing:"Plan à définir",movement:"À définir",sound:"Ambiance à définir",transition:"Coupe"});}
  else if(action==="up"&&index>0)[scenes[index-1],scenes[index]]=[scenes[index],scenes[index-1]];
  else if(action==="down"&&index>=0&&index<scenes.length-1)[scenes[index+1],scenes[index]]=[scenes[index],scenes[index+1]];
  else if(action==="duplicate"&&index>=0){const copy=JSON.parse(JSON.stringify(scenes[index]));copy.id="scene-"+Date.now();copy.title=(copy.title||"Scène")+" (copie)";scenes.splice(index+1,0,copy);}
  else if(action==="delete"&&index>=0){if(scenes.length===1){notify("Un scénario doit conserver au moins une scène.");return;}scenes.splice(index,1);}
  let elapsed=0;scenes.forEach(scene=>{scene.duration=Math.max(1,Number(scene.duration)||1);scene.start=elapsed;elapsed+=scene.duration;scene.end=elapsed;});
  project.scenario.settings.duration=elapsed;project.scenario.updatedAt=new Date().toISOString();
  addHistory(project,"storyboard_edited",target.id==="scenario-add-scene"?"Ajout d’une scène": "Storyboard modifié : "+(action||"action"));
  saveStore(store);renderScenarioPage(project.id);notify("Storyboard mis à jour.");return;
 }
 if(target.id==="scenario-open-production"){renderProductionPage(workspace.dataset.scenarioProject);return;}
 if(target.id==="production-back-scenario"){renderScenarioPage(workspace.dataset.scenarioProject);return;}
 if(target.id==="production-export"){
  const project=getProject(workspace.dataset.scenarioProject);if(!project?.scenario)return;
  const payload=buildProductionPackage(project),blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),link=document.createElement("a");
  link.href=url;link.download="video-studio-"+String(project.id).replace(/[^a-z0-9_-]/gi,"-")+".json";document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  const store=readStore(),saved=store.projects.find(p=>p.id===project.id);if(saved){addHistory(saved,"production_exported","Dossier de production exporté pour VIDEO-STUDIO");saveStore(store);}
  notify("Dossier de production exporté.");return;
 }
 if(target.id==="scenario-save-version"){const store=normalizeProjects(readStore()),project=store.projects.find(p=>p.id===workspace.dataset.scenarioProject);if(project){createProjectVersion(project,"Version du scénario");saveStore(store);notify("Version du scénario sauvegardée.");}return;}
 if(target.id==="scenario-back-project"){openWorkspace("projects");return;}
 if(target.dataset.backProjects!==undefined){openWorkspace("projects");return;}
 if(target.dataset.importProject){document.querySelector("#project-import-file")?.click();return;}
 if(target.dataset.projectHistory){renderHistory(target.dataset.projectHistory);return;}
 if(target.dataset.saveVersion){const store=normalizeProjects(readStore()),project=store.projects.find(p=>p.id===target.dataset.saveVersion);if(project){createProjectVersion(project);saveStore(store);renderProjects();notify("Version sauvegardée.");}return;}
 if(target.dataset.showVersions){renderVersions(target.dataset.showVersions);return;}
 if(target.dataset.exportProject){exportProject(target.dataset.exportProject);return;}
 if(target.dataset.restoreVersion){const store=normalizeProjects(readStore()),project=store.projects.find(p=>p.id===target.dataset.versionProject),version=project?.versions?.find(v=>v.id===target.dataset.restoreVersion);if(project&&version){const versions=project.versions;Object.assign(project,JSON.parse(JSON.stringify(version.snapshot)));project.versions=versions;addHistory(project,"version_restored","Restauration d’une version sauvegardée");saveStore(store);renderVersions(project.id);notify("Version restaurée.");}return;}
 if(target.dataset.archiveProject){const store=normalizeProjects(readStore()),project=store.projects.find(p=>p.id===target.dataset.archiveProject);if(project){project.archived=true;addHistory(project,"project_archived","Projet archivé");saveStore(store);renderProjects();notify("Projet archivé.");}return;}
 if(target.dataset.restoreProject){const store=normalizeProjects(readStore()),project=store.projects.find(p=>p.id===target.dataset.restoreProject);if(project){project.archived=false;addHistory(project,"project_restored","Projet restauré");saveStore(store);renderHistory();notify("Projet restauré.");}return;}
 if(target.dataset.detail){workspace.dataset.page="detail";renderDetail(target.dataset.detail);return;}
 if(target.dataset.favorite){toggleFavorite(target.dataset.favorite);return;}
 if(target.dataset.createProject){createProject(target.dataset.createProject);return;}
 if(target.dataset.deleteProject){const store=readStore();store.projects=store.projects.filter(p=>p.id!==target.dataset.deleteProject);saveStore(store);renderProjects();notify("Projet supprimé.");}
});
document.addEventListener("change",event=>{if(["generator-topic","generator-universe","generator-duration"].includes(event.target.id))readGeneratorForm();if(event.target.id==="project-import-file"){importProjectFile(event.target.files?.[0]);event.target.value="";}});
document.addEventListener("submit",event=>{if(event.target.id==="idea-generator-form"){event.preventDefault();requestIdeas();return;}if(event.target.id==="research-form"){event.preventDefault();runResearch(workspace.dataset.researchProject);}});
document.addEventListener("input",event=>{if(["generator-topic","generator-universe","generator-duration"].includes(event.target.id)){readGeneratorForm();return;}if(event.target.dataset.sceneField){const store=readStore(),project=store.projects.find(p=>p.id===workspace.dataset.scenarioProject),scene=project?.scenario?.scenes?.find(s=>s.id===event.target.dataset.sceneId);if(scene){scene[event.target.dataset.sceneField]=event.target.value;project.scenario.updatedAt=new Date().toISOString();saveStore(store);}}if(event.target.id==="research-notes"){const store=readStore(),project=store.projects.find(item=>item.id===workspace.dataset.researchProject);if(project){project.research={...(project.research||{}),notes:event.target.value,updatedAt:new Date().toISOString()};saveStore(store);const saved=document.querySelector("#research-saved");if(saved)saved.textContent="Notes sauvegardées";}}if(event.target.id==="idea-search"){searchTerm=event.target.value;renderIdeas();const input=document.querySelector("#idea-search");input?.focus();input?.setSelectionRange(searchTerm.length,searchTerm.length);}});
document.addEventListener("change",event=>{
 if(event.target.dataset.sceneField==="duration"){
  const store=normalizeProjects(readStore()),project=store.projects.find(p=>p.id===workspace.dataset.scenarioProject);
  if(project?.scenario){let elapsed=0;project.scenario.scenes.forEach(scene=>{scene.duration=Math.max(1,Math.min(600,Number(scene.duration)||1));scene.start=elapsed;elapsed+=scene.duration;scene.end=elapsed;});project.scenario.settings.duration=elapsed;project.scenario.updatedAt=new Date().toISOString();addHistory(project,"scene_duration_changed","Durée du storyboard ajustée : "+elapsed+" secondes");saveStore(store);renderScenarioPage(project.id);notify("Durées et chronologie recalculées.");}
  return;
 }
 const id=event.target.dataset.status;if(!id)return;const store=readStore(),project=store.projects.find(p=>p.id===id);if(project){const previous=project.status;project.status=event.target.value;addHistory(project,"status_changed","Avancement : "+previous+" → "+project.status);saveStore(store);notify("Avancement mis à jour.");}
});
