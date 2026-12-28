const clean = value => String(value ?? "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#039;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
const normalize = value => clean(value).toLocaleLowerCase("fr").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const stopWords = new Set(["et","si","le","la","les","un","une","des","du","de","demain","aujourd","hui","notre","nos","monde","serait","seraient","que","quoi","comment","pourquoi","est","ce","se","son","sa","ses","dans","sur","avec","sans","plus","moins","disparait","disparaitre","disparaissait","disparition","impact","impacts","consequence","consequences"]);
const topicRules = [
  {id:"moon",test:/\b(lune|lunar|moon|satellite naturel)\b/i,label:"Lune : gravité, marées et équilibre terrestre",terms:["Lune","Moon","lunar","marée","tide","gravité","gravity","rotation terrestre","éclipse","axe terrestre","Earth rotation","ocean tides","axial tilt","day length"],primary:["lune","moon","lunar","maree","tide","earth rotation","axe terrestre","rotation terrestre"],wiki:["Lune influence marées Terre","marées terrestres attraction gravitationnelle","rotation de la Terre axe inclinaison","absence de la Lune conséquences Terre"],openAlex:["Moon influence Earth tides ocean rotation","Earth tides lunar gravitational force","Earth rotation axial tilt Moon influence","lunar influence ocean tides Earth"]},
  {id:"mars",test:/\b(mars|martien|martienne)\b/i,label:"Mars : planète, atmosphère et exploration",terms:["Mars","atmosphère","eau","gravité","exploration"],primary:["mars","martien","martienne"],wiki:["Mars planète atmosphère eau","exploration Mars rover"],openAlex:["Mars atmosphere water planetary science","Mars exploration planetary geology"]},
  {id:"dino",test:/\b(dinosaure|dinosaures|dinosaur)\b/i,label:"Dinosaures : paléontologie et extinction",terms:["dinosaure","dinosaur","fossile","crétacé","extinction"],primary:["dinosaure","dinosaur","fossile","cretace"],wiki:["dinosaures fossiles extinction Crétacé","paléontologie dinosaures"],openAlex:["dinosaur fossils Cretaceous extinction","dinosaur paleontology"]},
  {id:"volcano",test:/\b(volcan|volcans|volcanique)\b/i,label:"Volcanisme : géologie et risques naturels",terms:["volcan","volcanique","magma","éruption","tectonique"],primary:["volcan","volcanique","magma","eruption"],wiki:["volcan magma éruption fonctionnement","volcanisme tectonique plaques"],openAlex:["volcanic eruptions magma tectonics","volcanology volcanic activity"]},
  {id:"climate",test:/\b(climat|climatique|réchauffement|rechauffement)\b/i,label:"Climat : atmosphère, océans et changements",terms:["climat","atmosphère","océan","température","carbone"],primary:["climat","climatique","atmosphere","ocean"],wiki:["climat atmosphère océans effet de serre","changement climatique causes"],openAlex:["climate change atmosphere ocean temperature","climate system greenhouse effect"]},
  {id:"ai",test:/\b(intelligence artificielle|\bia\b|machine learning|apprentissage automatique)\b/i,label:"Intelligence artificielle : modèles et usages",terms:["intelligence artificielle","IA","machine learning","algorithme","réseau neuronal"],primary:["intelligence artificielle","machine learning","algorithme"],wiki:["intelligence artificielle apprentissage automatique","réseau neuronal machine learning"],openAlex:["artificial intelligence machine learning neural networks","AI algorithms applications"]},
  {id:"ocean",test:/\b(océan|océans|ocean|mer|mers)\b/i,label:"Océans : écosystèmes et dynamique marine",terms:["océan","ocean","courants marins","biodiversité","écosystème"],primary:["ocean","oceans","marin","marine"],wiki:["océan courants marins écosystèmes","océanographie biodiversité marine"],openAlex:["ocean currents marine ecosystems biodiversity","oceanography marine science"]}
];
function analyzeTopic(query){
  const rule=topicRules.find(item=>item.test.test(query));
  const tokens=normalize(query).split(/[^a-z0-9]+/).filter(word=>word.length>2&&!stopWords.has(word));
  if(rule)return {...rule,queriesWiki:rule.wiki,queriesOpenAlex:rule.openAlex};
  const terms=[...new Set(tokens)].slice(0,7);
  const base=terms.join(" ");
  return {id:"general",label:terms.length?"Axes de recherche : "+terms.join(" · "):"Recherche générale",terms,primary:terms,queriesWiki:[base],queriesOpenAlex:[base]};
}
function scoreText(title,summary,topic){
  const t=normalize(title),s=normalize(summary);
  let score=0,matched=[];
  for(const term of topic.terms||[]){
    const key=normalize(term);
    if(!key)continue;
    if(t.includes(key)){score+=4;matched.push(term);}
    else if(s.includes(key)){score+=1.25;matched.push(term);}
  }
  for(const term of topic.primary||[]){
    const key=normalize(term);
    if(key&&(t.includes(key)||s.includes(key)))score+=1.5;
  }
  return {score,matched:[...new Set(matched)]};
}
async function wikipediaSearch(query,topic){
  const requests=topic.queriesWiki.map(async searchText=>{
    const params=new URLSearchParams({action:"query",list:"search",srsearch:searchText,srlimit:"8",srprop:"snippet",format:"json",origin:"*",utf8:"1"});
    const response=await fetch("https://fr.wikipedia.org/w/api.php?"+params);
    if(!response.ok)throw new Error("Wikipédia indisponible");
    const data=await response.json();
    return (data.query?.search||[]).map(item=>({title:item.title,summary:clean(item.snippet),url:"https://fr.wikipedia.org/?curid="+item.pageid}));
  });
  const settled=await Promise.allSettled(requests);
  const unique=new Map();
  settled.forEach(result=>{if(result.status==="fulfilled")result.value.forEach(item=>unique.set(item.url,item));});
  const candidates=[...unique.values()].map(item=>{
    const relevance=scoreText(item.title,item.summary,topic);
    return {...item,...relevance,provider:"Wikipédia FR",sourceType:"Encyclopédie",detail:"Article encyclopédique — à recouper avec des sources spécialisées.",dateLabel:"Date de publication non fournie",whyRelevant:relevance.matched.length?"Le titre ou l’extrait mentionne : "+relevance.matched.slice(0,4).join(", ")+".":"Piste générale à examiner."};
  }).sort((x,y)=>y.score-x.score);
  const strict=candidates.filter(item=>item.score>=4&&(topic.id==="general"||item.matched.some(term=>(topic.primary||[]).map(normalize).includes(normalize(term)))));
  const selected=strict.length?strict:candidates.slice(0,5).map(item=>({...item,relevanceLevel:"À vérifier",whyRelevant:"Cette page a été renvoyée par une recherche thématique liée au sujet, mais son lien exact avec la question doit être confirmé."}));
  return selected.slice(0,8).map(item=>({...item,relevanceLevel:item.relevanceLevel||"Correspondance repérée"}));
}
function abstractFromIndex(index){
  if(!index)return "";
  const words=[];
  Object.entries(index).forEach(([word,positions])=>positions.forEach(position=>{words[position]=word;}));
  return words.filter(Boolean).join(" ").slice(0,3500);
}
async function openAlexSearch(topic){
  const requests=topic.queriesOpenAlex.map(async searchText=>{
    const params=new URLSearchParams({search:searchText,"per-page":"12",select:"id,doi,title,publication_year,authorships,primary_location,open_access,abstract_inverted_index"});
    const response=await fetch("https://api.openalex.org/works?"+params);
    if(!response.ok)throw new Error("OpenAlex indisponible");
    const data=await response.json();
    return data.results||[];
  });
  const settled=await Promise.allSettled(requests),unique=new Map();
  settled.forEach(result=>{if(result.status==="fulfilled")result.value.forEach(item=>unique.set(item.id,item));});
  const candidates=[...unique.values()].map(item=>{
    const abstract=abstractFromIndex(item.abstract_inverted_index);
    const relevance=scoreText(item.title,abstract,topic);
    const authors=(item.authorships||[]).slice(0,3).map(author=>author.author?.display_name).filter(Boolean).join(", ");
    const landing=item.doi||item.primary_location?.landing_page_url||item.id;
    return {provider:"OpenAlex · recherche scientifique",sourceType:"Publication scientifique",title:item.title||"Publication sans titre",summary:abstract?abstract.slice(0,360)+(abstract.length>360?"…":""):(authors?"Auteurs : "+authors:"Publication scientifique référencée."),url:landing,detail:[item.publication_year?"Année : "+item.publication_year:"Année non précisée",authors?"Auteurs : "+authors:""].filter(Boolean).join(" · "),dateLabel:item.publication_year?String(item.publication_year):"Date non précisée",...relevance,whyRelevant:relevance.matched.length?"Le titre ou le résumé contient des notions liées à : "+relevance.matched.slice(0,4).join(", ")+".":"Correspondance à vérifier."};
  }).sort((x,y)=>y.score-x.score);
  const strict=candidates.filter(item=>item.score>=4&&(topic.id==="general"||item.matched.some(term=>(topic.primary||[]).map(normalize).includes(normalize(term)))));
  const selected=strict.length?strict:candidates.slice(0,5).map(item=>({...item,relevanceLevel:"À vérifier",whyRelevant:"Cette publication a été renvoyée par une recherche scientifique liée au sujet, mais son lien exact avec la question doit être confirmé."}));
  return selected.slice(0,8).map(item=>({...item,relevanceLevel:item.relevanceLevel||"Correspondance repérée"}));
}

const moonAxes=[
 {id:"gravity",label:"1. Gravité et marées",description:"Ce qui changerait dans les océans et les forces exercées sur la Terre.",terms:["Lune","Moon","lunar","marée","tide","gravité","gravity","ocean tides","tidal force"],primary:["lune","moon","lunar","maree","tide"],wiki:["marée terrestre attraction Lune","force de marée système Terre Lune"],openAlex:["lunar gravitational force ocean tides Earth","Earth ocean tides Moon gravitational influence"],sites:["nasa.gov","noaa.gov"]},
 {id:"balance",label:"2. Équilibre et axe de la Terre",description:"Le rôle de la Lune dans la stabilité de l’inclinaison de l’axe terrestre, à long terme.",terms:["Lune","Moon","lunar","axe terrestre","obliquité","axial tilt","stability","rotation terrestre"],primary:["moon","lunar","axe terrestre","axial tilt","obliquite"],wiki:["Lune stabilisation inclinaison axe Terre","obliquité terrestre stabilité axe"],openAlex:["Moon stabilizing Earth's obliquity axial tilt","Earth obliquity stability lunar influence"],sites:["nasa.gov","esa.int"]},
 {id:"rotation",label:"3. Rotation et durée des journées",description:"Les échanges d’énergie entre la Terre et la Lune et l’évolution de la durée du jour.",terms:["Lune","Moon","lunar","rotation terrestre","durée du jour","day length","tidal braking","freinage des marées"],primary:["moon","lunar","rotation","day length","tidal"],wiki:["freinage des marées rotation Terre Lune","durée du jour évolution marées lunaires"],openAlex:["lunar tidal braking Earth rotation length of day","Earth Moon angular momentum tidal evolution"],sites:["nasa.gov","esa.int"]},
 {id:"life",label:"4. Vie et écosystèmes",description:"Les habitats côtiers, les organismes soumis aux marées et les rythmes naturels.",terms:["Lune","Moon","lunar","marée","intertidal","écosystème","coastal","organismes marins"],primary:["moon","lunar","maree","intertidal","ecosystem","coastal"],wiki:["écosystème estran marées organismes marins","rythmes biologiques marées espèces marines"],openAlex:["intertidal ecosystems lunar tidal rhythms marine species","coastal ecosystems tidal cycles marine organisms"],sites:["noaa.gov","nasa.gov"]}
];
function axisTopic(axis){return {...axis,id:"moon",queriesWiki:axis.wiki,queriesOpenAlex:axis.openAlex};}
function axisSuggestions(axis){
 const q=axis.terms.slice(0,6).join(" ");
 return axis.sites.map(site=>({provider:site.toUpperCase(),sourceType:"Recherche sur un site institutionnel",title:"Explorer les ressources "+site.toUpperCase()+" — "+axis.label,summary:"Recherche ciblée sur le site institutionnel. Il s’agit d’une page de résultats, pas d’un article déjà vérifié.",url:"https://duckduckgo.com/?q="+encodeURIComponent("site:"+site+" "+q),dateLabel:"Recherche à effectuer",whyRelevant:"Piste institutionnelle à ouvrir, puis à vérifier selon le contenu et la date de publication."}));
}

function classifyAxisSource(source,axis){
 const title=normalize(source.title),body=normalize(source.summary),all=title+" "+body;
 const has=terms=>terms.some(term=>all.includes(normalize(term)));
 const titleHas=terms=>terms.some(term=>title.includes(normalize(term)));
 const rules={
  gravity:{core:["maree","tide","gravitation","gravitational","tidal force"],moon:["lune","moon","lunar"],direct:()=>titleHas(["maree","tide","tidal force"])&&has(["lune","moon","lunar","gravitation"])},
  balance:{core:["obliquite","obliquity","axial tilt","inclinaison","stability","stabilite"],moon:["lune","moon","lunar"],direct:()=>has(["obliquite","obliquity","axial tilt"])&&has(["lune","moon","lunar"])},
  rotation:{core:["rotation","length of day","day length","tidal braking","freinage","angular momentum"],moon:["lune","moon","lunar","earth-moon"],direct:()=>has(["rotation","length of day","day length","tidal braking","freinage"])&&has(["lune","moon","lunar","earth-moon"])},
  life:{core:["intertidal","ecosystem","ecosystems","marine","coastal","organism"],moon:["lune","moon","lunar","tide","maree"],direct:()=>has(["intertidal","ecosystem","ecosystems","marine","coastal"])&&has(["lune","moon","lunar","tide","maree"])}
 };
 const rule=rules[axis.id];if(!rule)return {...source,relevanceLevel:"À vérifier",relevanceRank:3};
 const coreCount=rule.core.filter(term=>all.includes(normalize(term))).length;
 const lunar=rule.moon.some(term=>all.includes(normalize(term)));
 let relevanceLevel="À vérifier",relevanceRank=3;
 if(rule.direct()){relevanceLevel="Directement pertinente";relevanceRank=1;}
 else if(coreCount>=2||(coreCount>=1&&lunar)){relevanceLevel="Complémentaire";relevanceRank=2;}
 return {...source,relevanceLevel,relevanceRank,whyRelevant:relevanceLevel==="Directement pertinente"?"Le titre ou le résumé relie explicitement les notions centrales de cet axe.":relevanceLevel==="Complémentaire"?"Cette source éclaire une notion utile de cet axe, mais ne traite pas directement le scénario de disparition de la Lune.":"La recherche l’a repérée par proximité thématique ; vérifie le lien réel avant de l’utiliser."};
}

async function searchMoonDossier(){
 const axes=await Promise.all(moonAxes.map(async axis=>{
  const topic=axisTopic(axis);
  const settled=await Promise.allSettled([wikipediaSearch(axis.label,topic),openAlexSearch(topic)]);
  const wiki=settled[0].status==="fulfilled"?settled[0].value:[];
  const papers=settled[1].status==="fulfilled"?settled[1].value:[];
  const unique=new Map();
  [...papers.slice(0,4),...wiki.slice(0,3)].forEach(source=>{if(source.url&&!unique.has(source.url))unique.set(source.url,source);});
  const sources=[...unique.values()].map(source=>classifyAxisSource(source,axis)).sort((a,b)=>a.relevanceRank-b.relevanceRank||b.score-a.score);
  return {id:axis.id,label:axis.label,description:axis.description,sources,suggestions:axisSuggestions(axis)};
 }));
 return {axes,topicLabel:"Dossier Lune : quatre angles complémentaires",searchTerms:[...new Set(moonAxes.flatMap(axis=>axis.terms))].slice(0,16),sources:axes.flatMap(axis=>axis.sources),suggestions:axes.flatMap(axis=>axis.suggestions)};
}

function institutionalSuggestions(topic){
  if(topic.id!=="moon"&&topic.id!=="mars")return [];
  const query=(topic.terms||[]).slice(0,5).join(" ");
  return [
    {provider:"NASA",sourceType:"Recherche sur un site officiel",title:"Rechercher dans les ressources de la NASA",summary:"Ouvre une recherche ciblée sur le site officiel de la NASA. Les pages affichées sont à sélectionner et à vérifier manuellement.",url:"https://duckduckgo.com/?q="+encodeURIComponent("site:nasa.gov "+query),dateLabel:"Portail de recherche",whyRelevant:"La NASA publie des dossiers scientifiques et des ressources sur l’exploration spatiale."},
    {provider:"ESA",sourceType:"Recherche sur un site officiel",title:"Rechercher dans les ressources de l’ESA",summary:"Ouvre une recherche ciblée sur le site officiel de l’Agence spatiale européenne. Ce lien mène à des résultats de recherche, pas à une source déjà vérifiée.",url:"https://duckduckgo.com/?q="+encodeURIComponent("site:esa.int "+query),dateLabel:"Portail de recherche",whyRelevant:"L’ESA apporte un autre point de vue institutionnel européen sur les sciences spatiales."}
  ];
}
export async function searchResearch(query){
  const topic=analyzeTopic(query);
  if(topic.id==="moon")return searchMoonDossier();
  const settled=await Promise.allSettled([wikipediaSearch(query,topic),openAlexSearch(topic)]);
  const sources=settled.flatMap(result=>result.status==="fulfilled"?result.value:[]);
  const unique=new Map();
  sources.forEach(source=>unique.set(source.url,source));
  const ranked=[...unique.values()].sort((a,b)=>b.score-a.score);
  if(!ranked.length&&!institutionalSuggestions(topic).length)throw new Error("Aucune source pertinente disponible");
  return {sources:ranked,suggestions:institutionalSuggestions(topic),topicLabel:topic.label,searchTerms:[...new Set(topic.terms||[])].slice(0,8)};
}
