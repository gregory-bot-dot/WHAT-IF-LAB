const defaults={duration:60,format:"vertical",platform:"TikTok, Reels et Shorts",style:"mixte",narration:"voix-off",tone:"captivant",audience:"grand public"};
const phases=[
 ["Accroche","Ouvrir sur une question forte et une image qui arrête le défilement.","Et si SUJET changeait tout ? Imagine un instant que cette situation devienne réelle."],
 ["Mise en place","Donner le contexte nécessaire, sans surcharger l’introduction.","Pour comprendre ce qui se jouerait, il faut d’abord regarder comment fonctionne la situation aujourd’hui."],
 ["Explication","Présenter le mécanisme principal à partir des sources vérifiées.","Le premier élément à examiner, c’est le mécanisme au cœur du sujet. Voici ce que les sources permettent d’établir."],
 ["Conséquences","Montrer les effets concrets, du plus immédiat au plus large.","Ensuite, les conséquences pourraient se propager à plusieurs aspects de notre quotidien et de notre environnement."],
 ["Nuance","Distinguer faits établis, hypothèses et incertitudes.","Mais attention : tout ne peut pas être affirmé avec certitude. Il faut distinguer les faits documentés des hypothèses."],
 ["Conclusion","Terminer par une idée mémorable et une ouverture.","Alors, que nous apprend cette expérience de pensée ? La réponse est peut-être plus surprenante qu’on ne l’imagine."]
];
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function defaultScenarioSettings(){return {...defaults};}
export function generateScenario(project,settings={}) {
 const config={...defaults,...settings},seconds=Math.max(15,Math.min(600,Number(config.duration)||60));
 const selected=seconds<=30?[phases[0],phases[2],phases[3],phases[5]]:phases;
 const weights=selected.map((_,i)=>i===0?0.16:i===selected.length-1?0.12:0.72/(selected.length-2));
 let remaining=seconds,elapsed=0;
 const visuals=["Image d’ouverture forte liée au sujet, mouvement rapide et titre à l’écran.","Images réelles ou archives pour installer le contexte ; mots-clés animés.","Animation explicative simple, schéma ou comparaison visuelle ; appuyer chaque fait par une source.","Montage alternant exemples concrets, images réelles et séquences animées.","Ralentir le rythme ; afficher clairement « établi », « hypothèse » ou « incertain ».","Retour à une image marquante du début ; question finale à l’écran."];
 const scenes=selected.map((phase,i)=>{
  const duration=i===selected.length-1?remaining:Math.max(3,Math.round(seconds*weights[i]));
  remaining-=duration;const start=elapsed;elapsed+=duration;
  return {id:"scene-"+(i+1),title:phase[0],duration,start,end:elapsed,narration:phase[2].replace("SUJET",project.title||"ce sujet"),visual:visuals[i],transition:i===0?"Entrée dynamique":i===selected.length-1?"Fondu de sortie":"Coupe ou transition fluide"};
 });
 const research=project.research||{};
 const sourceList=research.axes?.length?research.axes.flatMap(axis=>(axis.sources||[]).map(source=>({...source,axisLabel:axis.label}))):(research.sources||[]);
 const researchContext={query:research.query||"",topicLabel:research.topicLabel||"",notes:research.notes||"",sources:sourceList.map(source=>({title:source.title||"Source sans titre",provider:source.provider||source.sourceType||"Source documentaire",url:source.url||"",relevanceLevel:source.relevanceLevel||"À vérifier",axisLabel:source.axisLabel||""})).filter(source=>source.title||source.url),generatedAt:research.updatedAt||null};
 return {settings:config,scenes,researchContext,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),status:"brouillon",notice:"Trame initiale à compléter avec les résultats documentaires. Les sources sont des pistes à consulter : leur présence ne signifie pas que chaque phrase du script est déjà démontrée. Distingue faits établis, hypothèses et points à vérifier."};
}
export function renderScenario(project) {
 const scenario=project.scenario,settings=scenario?.settings||defaults;
 const options=(items,value)=>items.map(item=>'<option value="'+item[0]+'" '+(value===item[0]?"selected":"")+'>'+item[1]+'</option>').join("");
 const sceneHtml=(scenario?.scenes||[]).map((scene,i)=>'<article class="scenario-scene"><div class="scenario-scene-head"><span class="detail-label">SCÈNE '+(i+1)+' · '+String(scene.start).padStart(2,"0")+'–'+String(scene.end).padStart(2,"0")+' s</span><b>'+esc(scene.duration)+' s</b></div><label>Titre de la scène<input data-scene-field="title" data-scene-id="'+esc(scene.id)+'" value="'+esc(scene.title)+'"></label><label>Voix off / texte<textarea data-scene-field="narration" data-scene-id="'+esc(scene.id)+'" rows="3">'+esc(scene.narration)+'</textarea></label><label>Visuel et consignes de réalisation<textarea data-scene-field="visual" data-scene-id="'+esc(scene.id)+'" rows="2">'+esc(scene.visual)+'</textarea></label><label>Transition<input data-scene-field="transition" data-scene-id="'+esc(scene.id)+'" value="'+esc(scene.transition)+'"></label></article>').join("");
 const sources=scenario?.researchContext?.sources||project.research?.axes?.flatMap(a=>(a.sources||[]).map(source=>({...source,axisLabel:a.label})))||project.research?.sources||[];
 const notes=scenario?.researchContext?.notes||project.research?.notes||"";
 let html='<div class="scenario-workspace"><section class="scenario-config"><span class="detail-label">PARAMÈTRES VIDÉO</span><h2>Configurer le scénario</h2><div class="scenario-settings">';
 html+='<label>Durée<select id="scenario-duration">'+options([[15,"15 secondes"],[30,"30 secondes"],[60,"60 secondes"],[90,"1 min 30"],[120,"2 minutes"],[180,"3 minutes"],[300,"5 minutes"],[600,"10 minutes"]],Number(settings.duration))+'</select></label>';
 html+='<label>Format<select id="scenario-format">'+options([["vertical","Vertical · 9:16"],["horizontal","Horizontal · 16:9"],["square","Carré · 1:1"],["auto","Adaptable"]],settings.format)+'</select></label>';
 html+='<label>Plateforme<select id="scenario-platform">'+options([["TikTok, Reels et Shorts","TikTok / Reels / Shorts"],["YouTube","YouTube"],["Instagram","Instagram"],["TikTok","TikTok"],["Autre","Autre"]],settings.platform)+'</select></label>';
 html+='<label>Style visuel<select id="scenario-style">'+options([["mixte","Mélange réel + animation"],["real","Images réelles"],["animation","Animation"],["illustration","Illustrations"],["ai","Visuels générés par IA"]],settings.style)+'</select></label>';
 html+='<label>Narration<select id="scenario-narration">'+options([["voix-off","Voix off narrative"],["none","Sans voix"],["presenter","Présentateur"],["dialogue","Dialogue"]],settings.narration)+'</select></label>';
 html+='<label>Ton<select id="scenario-tone">'+options([["captivant","Captivant"],["pedagogique","Pédagogique"],["documentaire","Documentaire"],["immersif","Immersif"],["humoristique","Humoristique"]],settings.tone)+'</select></label>';
 html+='<label>Public<select id="scenario-audience">'+options([["grand public","Grand public"],["enfants","Enfants"],["ados","Adolescents"],["passionnes","Passionnés"]],settings.audience)+'</select></label></div>';
 html+='<p class="scenario-note">Le changement de durée redistribue les temps des scènes. Tu peux ensuite modifier chaque texte et chaque visuel.</p><button class="small-button primary" id="scenario-generate" type="button">'+(scenario?"Régénérer le scénario":"Générer une première trame")+'</button></section>';
 if(scenario){html+='<section class="scenario-output"><div class="scenario-output-head"><div><span class="detail-label">SCRIPT CHRONOMÉTRÉ</span><h2>'+esc(project.title)+'</h2></div><span class="meta-pill">'+esc(settings.duration)+' s · '+esc(settings.format)+'</span></div><p class="scenario-note">'+esc(scenario.notice||"")+'</p><section class="scenario-evidence"><h3>Dossier documentaire associé</h3><p class="scenario-note">'+(scenario.researchContext?.query?'Recherche : '+esc(scenario.researchContext.query):"Aucune recherche documentaire enregistrée.")+' · '+sources.length+' source(s) conservée(s). Consulte les références avant de valider les affirmations du script.</p>'+(notes?'<p class="scenario-research-notes"><b>Notes du projet :</b> '+esc(notes)+'</p>':"")+(sources.length?'<ul class="scenario-source-list">'+sources.map(source=>'<li><span>'+esc(source.relevanceLevel||"À vérifier")+'</span> · '+(source.url?'<a href="'+esc(source.url)+'" target="_blank" rel="noopener noreferrer">'+esc(source.title)+'</a>':esc(source.title))+(source.axisLabel?' <small>— '+esc(source.axisLabel)+'</small>':"")+'</li>').join("")+'</ul>':"")+'</section><div class="scenario-timeline">'+sceneHtml+'</div><div class="scenario-footer"><span>'+sources.length+' source(s) documentaire(s) disponible(s) à consulter</span><button class="small-button" id="scenario-save-version" type="button">Sauvegarder une version</button></div><button class="small-button primary" id="scenario-back-project" type="button">Retour aux projets</button></section>';}
 return html+'</div>';
}
