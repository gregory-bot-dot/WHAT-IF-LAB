import {universes,ideas} from "./data.js";

const universeGrid=document.querySelector("#universe-grid");
const toast=document.querySelector("#toast");
const homeContent=document.querySelector("#home-content");
const workspace=document.querySelector("#workspace");
let toastTimer;
let ideaIndex=0;
let activeUniverse="all";
let searchTerm="";
const STORAGE_KEY="what-if-lab-v1";
const readStore=()=>{try{return JSON.parse(localStorage.getItem(STORAGE_KEY))||{favorites:[],projects:[]};}catch{return {favorites:[],projects:[]};}};
const saveStore=data=>localStorage.setItem(STORAGE_KEY,JSON.stringify(data));
const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const getIdea=id=>ideas.find(item=>item.id===id);
const universeNames=idea=>idea.universes.map(id=>universes.find(u=>u.id===id)?.name).filter(Boolean);
function notify(message){toast.textContent=message;toast.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("show"),2400);}
function renderUniverses(){universeGrid.innerHTML=universes.map(item=>`<button class="universe-card" type="button" data-universe="${item.id}"><span class="universe-icon" aria-hidden="true">${item.icon}</span><b>${item.name}</b><small>${item.description}</small></button>`).join("");}
function showIdea(idea){
 const card=document.querySelector("#featured-idea"),tags=universeNames(idea).join(" · ");
 card.querySelector(".visual-label").textContent="QUESTION / "+idea.id.toUpperCase();
 card.querySelector(".tag").textContent=(tags+" · "+idea.format).toUpperCase();
 card.querySelector("h3").textContent=idea.title;card.querySelector("p").textContent=idea.hook;card.dataset.ideaId=idea.id;
}
function surprise(){ideaIndex=(ideaIndex+1)%ideas.length;showIdea(ideas[ideaIndex]);notify("Une nouvelle piste à explorer !");}
function openWorkspace(page){
 homeContent.hidden=true;workspace.hidden=false;
 document.querySelectorAll(".nav-item").forEach(button=>button.classList.toggle("active",button.dataset.page===page));
 if(page==="ideas")renderIdeas();else if(page==="projects")renderProjects();else renderExplore();
 window.scrollTo({top:0,behavior:"smooth"});
}
function showHome(){
 workspace.hidden=true;homeContent.hidden=false;
 document.querySelectorAll(".nav-item").forEach(button=>button.classList.toggle("active",button.dataset.page==="home"));
 window.scrollTo({top:0,behavior:"smooth"});
}
function header(kicker,title,copy){return `<div class="workspace-head"><div><span class="eyebrow">${kicker}</span><h1>${title}</h1><p>${copy}</p></div><button class="back-button" data-page="home" type="button">← Accueil</button></div>`;}
function ideaCard(idea){
 const store=readStore(),saved=store.favorites.includes(idea.id);
 return `<article class="library-card"><span class="detail-label">${esc(universeNames(idea).join(" · "))}</span><h3>${esc(idea.title)}</h3><p>${esc(idea.hook)}</p><div class="card-meta"><span class="meta-pill">${idea.duration} min</span><span class="meta-pill">Visuel : ${esc(idea.visual)}</span><span class="meta-pill">${esc(idea.format)}</span></div><div class="card-actions"><button class="small-button primary" data-detail="${idea.id}">Voir la fiche</button><button class="small-button" data-favorite="${idea.id}">${saved?"★ Enregistrée":"☆ Garder"}</button></div></article>`;
}
function renderIdeas(){
 const store=readStore(),saved=ideas.filter(i=>store.favorites.includes(i.id));
 workspace.innerHTML=header("TON LABORATOIRE","Mes idées",saved.length+" idée(s) enregistrée(s) sur cet appareil.")+`<div class="toolbar"><input class="search-field" id="idea-search" placeholder="Rechercher une idée…" value="${esc(searchTerm)}" aria-label="Rechercher une idée"><button class="filter-button ${activeUniverse==="all"?"active":""}" data-filter="all">Toutes</button></div><div class="library-grid">${saved.length?saved.map(ideaCard).join(""):`<div class="empty-state">Ta bibliothèque est encore vide.<br>Explore les idées et appuie sur « Garder » pour les retrouver ici.</div>`}</div>`;
}
function renderExplore(){
 const filtered=ideas.filter(idea=>(activeUniverse==="all"||idea.universes.includes(activeUniverse))&&(idea.title+" "+idea.hook+" "+universeNames(idea).join(" ")).toLowerCase().includes(searchTerm.toLowerCase()));
 workspace.innerHTML=header("DÉCOUVERTE","Explorer les idées","Des premières pistes pour trouver ton prochain sujet vidéo.")+`<div class="toolbar"><input class="search-field" id="idea-search" placeholder="Rechercher un sujet…" value="${esc(searchTerm)}" aria-label="Rechercher un sujet"><button class="filter-button ${activeUniverse==="all"?"active":""}" data-filter="all">Tout</button>${universes.map(u=>`<button class="filter-button ${activeUniverse===u.id?"active":""}" data-filter="${u.id}">${u.name}</button>`).join("")}</div><div class="library-grid">${filtered.length?filtered.map(ideaCard).join(""):`<div class="empty-state">Aucune idée ne correspond à cette recherche.</div>`}</div>`;
}
function renderDetail(id){
 const idea=getIdea(id);if(!idea)return renderExplore();
 const tags=universeNames(idea).join(" · ");
 workspace.innerHTML=header("FICHE IDÉE","Une piste à creuser","Prends le temps d'explorer le sujet avant de lancer la production.")+`<article class="detail-panel"><span class="detail-label">${esc(tags)} · ${esc(idea.format)}</span><h2>${esc(idea.title)}</h2><p>${esc(idea.hook)}</p><p>${esc(idea.summary)}</p><div class="detail-facts"><div class="detail-fact"><b>${idea.duration} min</b><small>Durée visée</small></div><div class="detail-fact"><b>${esc(idea.visual)}</b><small>Potentiel visuel</small></div><div class="detail-fact"><b>${esc(idea.difficulty)}</b><small>Recherche</small></div></div><div class="card-actions"><button class="small-button primary" data-create-project="${idea.id}">＋ Créer un projet</button><button class="small-button" data-favorite="${idea.id}">${readStore().favorites.includes(id)?"★ Enregistrée":"☆ Garder dans mes idées"}</button><button class="small-button" data-page="explore">← Retour aux idées</button></div></article>`;
}
function renderProjects(){
 const projects=readStore().projects;
 workspace.innerHTML=header("ESPACE DE PRODUCTION","Mes projets",projects.length+" projet(s) sauvegardé(s) sur cet appareil.")+`<div class="library-grid">${projects.length?projects.map(project=>{const idea=getIdea(project.ideaId);return `<article class="project-card"><span class="project-status">${esc(project.status)}</span><h3>${esc(project.title)}</h3><p>${esc(idea?.hook||"Projet personnel")}</p><label class="detail-label" for="status-${esc(project.id)}">AVANCEMENT</label><select id="status-${esc(project.id)}" data-status="${esc(project.id)}"><option ${project.status==="À explorer"?"selected":""}>À explorer</option><option ${project.status==="Recherche"?"selected":""}>Recherche</option><option ${project.status==="Scénario"?"selected":""}>Scénario</option><option ${project.status==="Storyboard"?"selected":""}>Storyboard</option><option ${project.status==="Prêt à produire"?"selected":""}>Prêt à produire</option></select><div class="card-actions"><button class="small-button" data-detail="${esc(project.ideaId)}">Voir l'idée</button><button class="small-button" data-delete-project="${esc(project.id)}">Supprimer</button></div></article>`;}).join(""):`<div class="empty-state">Aucun projet pour le moment.<br>Ouvre une fiche idée et choisis « Créer un projet ».</div>`}</div>`;
}
function toggleFavorite(id){
 const store=readStore(),index=store.favorites.indexOf(id);
 if(index>=0)store.favorites.splice(index,1);else store.favorites.push(id);
 saveStore(store);notify(index>=0?"Retirée de tes idées.":"Ajoutée à tes idées.");
 const page=workspace.dataset.page;if(page==="detail")renderDetail(id);else if(page==="ideas")renderIdeas();else renderExplore();
}
function createProject(id){
 const idea=getIdea(id);if(!idea)return;
 const store=readStore();if(store.projects.some(p=>p.ideaId===id)){notify("Ce projet existe déjà.");renderProjects();return;}
 store.projects.unshift({id:Date.now().toString(36),ideaId:id,title:idea.title,status:"À explorer",createdAt:new Date().toISOString()});
 saveStore(store);openWorkspace("projects");notify("Projet créé et sauvegardé !");
}
function setPage(page){
 if(page==="home"){showHome();return;}
 searchTerm="";activeUniverse="all";workspace.dataset.page=page;openWorkspace(page);
}
renderUniverses();showIdea(ideas[0]);
document.querySelector("#surprise-button").addEventListener("click",surprise);
document.querySelector("#open-featured").addEventListener("click",()=>{const id=document.querySelector("#featured-idea").dataset.ideaId;workspace.dataset.page="detail";homeContent.hidden=true;workspace.hidden=false;renderDetail(id);window.scrollTo({top:0,behavior:"smooth"});});
document.addEventListener("click",event=>{
 const target=event.target.closest("[data-page],button");if(!target)return;
 if(target.dataset.page){setPage(target.dataset.page);return;}
 if(target.dataset.universe){activeUniverse=target.dataset.universe;searchTerm="";workspace.dataset.page="explore";openWorkspace("explore");return;}
 if(target.dataset.filter!==undefined){activeUniverse=target.dataset.filter;workspace.dataset.page="explore";renderExplore();return;}
 if(target.dataset.detail){workspace.dataset.page="detail";renderDetail(target.dataset.detail);return;}
 if(target.dataset.favorite){toggleFavorite(target.dataset.favorite);return;}
 if(target.dataset.createProject){createProject(target.dataset.createProject);return;}
 if(target.dataset.deleteProject){const store=readStore();store.projects=store.projects.filter(p=>p.id!==target.dataset.deleteProject);saveStore(store);renderProjects();notify("Projet supprimé.");}
});
document.addEventListener("input",event=>{if(event.target.id==="idea-search"){searchTerm=event.target.value;renderExplore();const input=document.querySelector("#idea-search");input?.focus();input?.setSelectionRange(searchTerm.length,searchTerm.length);}});
document.addEventListener("change",event=>{const id=event.target.dataset.status;if(!id)return;const store=readStore(),project=store.projects.find(p=>p.id===id);if(project){project.status=event.target.value;saveStore(store);notify("Avancement mis à jour.");}});
