// Display stored ANGUS results without requesting another generation.
// All model-provided text is untrusted: render a small, escaped Markdown subset.
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[c]));
const completed = status => ["completed","done","success"].includes(status);
const finalTitle = title => /vérification finale|livraison|dossier final|résultat final/i.test(String(title || ""));

export function resultContent(result) {
  if (typeof result === "string") return result;
  if (result && typeof result.content === "string") return result.content;
  return "";
}

export function formatRawResult(result) {
  if (typeof result === "string") return result;
  try { return JSON.stringify(result,null,2) ?? ""; } catch { return String(result ?? ""); }
}

export function getFinalAngusResult(mission) {
  if (!mission || !completed(mission.status)) return null;
  const steps = (Array.isArray(mission.steps) ? mission.steps : [])
    .filter(step => completed(step.status) && resultContent(step.result).trim());
  const finalStep = [...steps].reverse().find(step => finalTitle(step.title));
  if (finalStep) return {title:finalStep.title || "Dossier final",result:finalStep.result,stepId:finalStep.id};
  if (resultContent(mission.result).trim()) return {title:"Résultat de la mission",result:mission.result};
  const last = steps.at(-1);
  // A last step is not necessarily a final dossier; label it accurately.
  return last ? {title:last.title || "Dernière étape terminée",result:last.result,stepId:last.id} : null;
}

function safeUrl(value) {
  try {
    const url = new URL(value);
    return ["https:","http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

function inline(value) {
  const pattern = /\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|`([^`\n]+)`|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>"'\x60]+)/gi;
  const source = String(value ?? "");
  let result = "", start = 0;
  for (const match of source.matchAll(pattern)) {
    result += esc(source.slice(start,match.index));
    if (match[1]) result += "<strong>"+inline(match[1])+"</strong>";
    else if (match[2]) result += "<em>"+inline(match[2])+"</em>";
    else if (match[3]) result += "<code>"+esc(match[3])+"</code>";
    else {
      const original = match[5] || match[6];
      const url = safeUrl(original);
      result += url ? '<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(match[4] || original)+'</a>' : esc(match[0]);
    }
    start = match.index + match[0].length;
  }
  return result + esc(source.slice(start));
}

function tableCells(line) {
  const trimmed=line.trim();
  if (!trimmed.startsWith("|") || !trimmed.endsWith("|")) return null;
  const cells=[];let cell="";
  for(let i=1;i<trimmed.length-1;i++){
    const ch=trimmed[i];
    if(ch==="\\" && trimmed[i+1]==="|"){cell+="|";i++;}
    else if(ch==="|"){cells.push(cell.trim());cell="";}
    else cell+=ch;
  }
  return [...cells,cell.trim()];
}

function tableHeaderAt(lines,i) {
  const headers=tableCells(lines[i] || "");
  const separators=tableCells(lines[i+1] || "");
  return headers && headers.length>1 && separators?.length===headers.length &&
    separators.every(cell=>/^:?-{3,}:?$/.test(cell)) ? headers : null;
}

function renderTable(headers,rows) {
  if(!rows.length) return '<p>'+headers.map(inline).join(" · ")+'</p>';
  return '<div class="dossier-table-cards">'+rows.map(row=>
    '<article class="dossier-row"><h4><small>'+inline(headers[0])+'</small> '+inline(row[0])+'</h4><dl>'+
    row.slice(1).map((cell,i)=>'<dt>'+inline(headers[i+1])+'</dt><dd>'+inline(cell)+'</dd>').join("")+
    '</dl></article>').join("")+'</div>';
}

export function renderResultMarkdown(markdown) {
  const lines=String(markdown ?? "").replace(/\r\n?/g,"\n").split("\n");
  const blocks=[];
  for(let i=0;i<lines.length;){
    const line=lines[i].trim();
    if(!line){i++;continue;}
    if(/^---+$/.test(line)){blocks.push("<hr>");i++;continue;}
    const headers=tableHeaderAt(lines,i);
    if(headers){
      const rows=[];i+=2;
      while(i<lines.length){
        const row=tableCells(lines[i]);
        if(!row || row.length!==headers.length)break;
        rows.push(row);i++;
      }
      blocks.push(renderTable(headers,rows));continue;
    }
    const heading=line.match(/^#{1,6}\s+(.+)$/);
    if(heading){blocks.push("<h3>"+inline(heading[1])+"</h3>");i++;continue;}
    const boldTitle=line.match(/^\*\*([^*]+)\*\*$/);
    if(boldTitle){blocks.push("<h3>"+inline(boldTitle[1])+"</h3>");i++;continue;}
    if(/^[-*+]\s+/.test(line)){
      const items=[];
      while(i<lines.length && /^[-*+]\s+/.test(lines[i].trim())) items.push("<li>"+inline(lines[i++].trim().replace(/^[-*+]\s+/,""))+"</li>");
      blocks.push("<ul>"+items.join("")+"</ul>");continue;
    }
    blocks.push("<p>"+inline(line)+"</p>");i++;
  }
  return blocks.join("");
}

export function renderResultDetails(result) {
  const content=resultContent(result);
  const object=result && typeof result==="object" ? result : null;
  const verification=object?.verification;
  const metadata=[];
  if(object?.provider || object?.model) metadata.push(["Rédaction",[object.provider,object.model].filter(Boolean).join(" · ")]);
  if(verification?.provider || verification?.model) metadata.push(["Vérification",[verification.provider,verification.model].filter(Boolean).join(" · ")]);
  if(verification?.status==="passed") metadata.push(["Statut","Validé par ANGUS"]);
  return '<div class="dossier-readable">'+
    (metadata.length?'<dl class="dossier-meta">'+metadata.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>').join("")+'</dl>':"")+
    (content.trim()?renderResultMarkdown(content):'<pre class="dossier-original">'+esc(formatRawResult(result))+'</pre>')+
    (typeof verification?.feedback==="string" && verification.feedback.trim()?'<aside class="dossier-verdict"><strong>Rapport de vérification ANGUS</strong><p>'+esc(verification.feedback)+'</p></aside>':"")+
    '</div>';
}

export function buildResultHtml(title,result) {
  return '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(title)+'</title><style>'+
    'body{font:16px/1.6 system-ui,sans-serif;color:#14202d;background:#fff;margin:0;padding:24px}main{max-width:780px;margin:auto}h1,h3,h4{line-height:1.25}h1{font-size:clamp(24px,6vw,36px)}h3{margin:28px 0 12px;color:#164e63}h4{margin:0 0 12px;color:#164e63}h4 small,dt{font-size:12px;color:#475569}dd{margin:0 0 10px}p,dd,a,pre{overflow-wrap:anywhere}pre{white-space:pre-wrap}a{color:#075985}hr{border:0;border-top:1px solid #dce5eb;margin:24px 0}.dossier-row,.dossier-verdict,.dossier-meta{border:1px solid #cbd5e1;border-radius:12px;padding:14px;margin:12px 0;break-inside:avoid}.dossier-table-cards{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))}.dossier-row{margin:0}.dossier-meta{display:grid;gap:8px}dt{font-weight:600}@media print{body{padding:0}.dossier-table-cards{display:block}.dossier-row{margin:8px 0}}'+
    '</style></head><body><main><h1>'+esc(title)+'</h1>'+renderResultDetails(result)+'</main></body></html>';
}
