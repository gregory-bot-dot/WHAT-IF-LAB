import {universes,ideas} from "./data.js";

const universeGrid=document.querySelector("#universe-grid");
const toast=document.querySelector("#toast");
let toastTimer;
let ideaIndex=0;

function notify(message){
  toast.textContent=message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>toast.classList.remove("show"),2400);
}

function renderUniverses(){
  universeGrid.innerHTML=universes.map(item=>`
    <button class="universe-card" type="button" data-universe="${item.id}">
      <span class="universe-icon" aria-hidden="true">${item.icon}</span>
      <b>${item.name}</b>
      <small>${item.description}</small>
    </button>`).join("");
}

function showIdea(idea){
  const card=document.querySelector("#featured-idea");
  const tags=idea.universes.map(id=>universes.find(u=>u.id===id)?.name).filter(Boolean).join(" · ");
  card.querySelector(".visual-label").textContent="QUESTION / "+idea.id.toUpperCase();
  card.querySelector(".tag").textContent=tags.toUpperCase()+" · "+idea.format.toUpperCase();
  card.querySelector("h3").textContent=idea.title;
  card.querySelector("p").textContent=idea.hook;
  card.dataset.ideaId=idea.id;
}

function surprise(){
  ideaIndex=(ideaIndex+1)%ideas.length;
  showIdea(ideas[ideaIndex]);
  notify("Une nouvelle piste à explorer !");
}

function setPage(page){
  document.querySelectorAll(".nav-item").forEach(button=>{
    button.classList.toggle("active",button.dataset.page===page);
  });
  const messages={
    home:"Tu es sur l'accueil du laboratoire.",
    explore:"L'exploration complète arrive dans la prochaine étape.",
    ideas:"Ta bibliothèque d'idées sera activée dans la prochaine étape.",
    projects:"L'espace projets sera activé dans la prochaine étape."
  };
  if(page!=="home")notify(messages[page]||"Cette rubrique arrive bientôt.");
  else window.scrollTo({top:0,behavior:"smooth"});
}

renderUniverses();
showIdea(ideas[0]);

document.querySelector("#surprise-button").addEventListener("click",surprise);
document.querySelector("#open-featured").addEventListener("click",()=>{
  const idea=ideas.find(item=>item.id===document.querySelector("#featured-idea").dataset.ideaId);
  notify(idea ? "Fiche sélectionnée : "+idea.title : "Fiche en préparation.");
});
document.addEventListener("click",event=>{
  const pageButton=event.target.closest("[data-page]");
  if(pageButton){event.preventDefault();setPage(pageButton.dataset.page);return;}
  const universeButton=event.target.closest("[data-universe]");
  if(universeButton){
    const universe=universes.find(item=>item.id===universeButton.dataset.universe);
    notify("Univers sélectionné : "+universe.name);
  }
});
