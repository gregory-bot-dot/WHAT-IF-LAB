import test from "node:test";
import assert from "node:assert/strict";
import {getFinalAngusResult,renderResultMarkdown,renderResultDetails,buildResultHtml,formatRawResult} from "../js/angus-result.js";
const dossier={
 content:"**Dossier corrigé**\n\n## Script\n| Temps | Voix-off | Type | Source |\n|---|---|---|---|\n| 0–6 s | **Introduction** | Hypothèse | https://example.com/source |\n| 6–13 s | Suite | Fait | [Source 2](https://example.com/deux) |\n\n## Storyboard\n- Scène 1\n\n## Sources\nhttps://example.com/deux",
 provider:"groq",model:"openai/gpt-oss-20b",verification:{status:"passed",provider:"gemini",model:"gemini-helium",feedback:"Contrôle effectué."}
};
test("une mission terminée expose en priorité son dossier final et garde le résultat original",()=>{
 const mission={status:"completed",steps:[{id:"research",status:"completed",title:"Recherche",result:{content:"Recherche"}},{id:"final",status:"completed",title:"Vérification finale et livraison",result:dossier}]};
 const final=getFinalAngusResult(mission);
 assert.equal(final.stepId,"final");assert.equal(final.result,dossier);
 assert.equal(getFinalAngusResult({...mission,status:"failed"}),null);
 assert.equal(getFinalAngusResult({...mission,status:"completed",steps:[{status:"failed",title:"Final",result:dossier}]}),null);
});
test("le dernier résultat générique reste identifié par son vrai titre",()=>{
 const final=getFinalAngusResult({status:"completed",steps:[{id:"one",status:"completed",title:"Recherche",result:"Données obtenues"}]});
 assert.equal(final.title,"Recherche");
});
test("les tableaux se transforment en cartes lisibles sans perdre les cellules ni les sources",()=>{
 const html=renderResultDetails(dossier);
 for(const word of ["Script","0–6 s","Introduction","Hypothèse","6–13 s","Suite","Fait","Storyboard","Scène 1","Sources","https://example.com/deux","groq","gemini-helium","Contrôle effectué."])assert.ok(html.includes(word),word);
 assert.match(html,/class="dossier-row"/);assert.match(html,/<dt>Voix-off<\/dt><dd><strong>Introduction<\/strong><\/dd>/);
 assert.doesNotMatch(html,/<pre/);
 assert.equal(JSON.parse(formatRawResult(dossier)).content,dossier.content);
});
test("les tableaux avec barres échappées ou lignes irrégulières ne masquent aucun contenu",()=>{
 const html=renderResultMarkdown("| Temps | Texte |\n|---|---|\n| 1 | a \\| b |\n| 2 | texte supplémentaire | détail |");
 assert.match(html,/a \| b/);assert.match(html,/texte supplémentaire/);assert.match(html,/détail/);
});
test("le contenu et le titre non fiables sont échappés, seuls les liens HTTP(S) sont actifs",()=>{
 const attack='<img src=x onerror=alert(1)>\n<script>alert(1)</script>\n[piège](javascript:alert(1))\nhttps://example.com/ok';
 const html=buildResultHtml("</title><script>bad()</script>",{content:attack,provider:'<img onerror=bad()>'});
 assert.ok(html.includes("&lt;script&gt;"));assert.doesNotMatch(html,/<script|<img|href="javascript:/i);
 assert.match(html,/href="https:\/\/example.com\/ok"/);
 assert.match(html,/<meta name="viewport"/);
});
test("le résultat ne se présente pas comme vérifié si le statut ne le confirme pas",()=>{
 assert.doesNotMatch(renderResultDetails({content:"À vérifier",verification:{status:"failed"}}),/Validé par ANGUS/);
});
