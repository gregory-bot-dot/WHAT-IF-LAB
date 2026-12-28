const clean = value => String(value ?? "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\\s+/g, " ").trim();

async function wikipediaSearch(query) {
  const params = new URLSearchParams({action:"query",list:"search",srsearch:query,srlimit:"6",srprop:"snippet",format:"json",origin:"*",utf8:"1"});
  const response = await fetch("https://fr.wikipedia.org/w/api.php?" + params);
  if (!response.ok) throw new Error("Wikipedia indisponible");
  const data = await response.json();
  return (data.query?.search || []).map(item => ({
    provider:"Wikipédia FR", title:item.title, summary:clean(item.snippet),
    url:"https://fr.wikipedia.org/?curid=" + item.pageid,
    detail:"Article encyclopédique — à recouper avec des sources spécialisées.",
    dateLabel:"Date de publication non fournie"
  }));
}

async function openAlexSearch(query) {
  const params = new URLSearchParams({search:query,"per-page":"6",select:"id,doi,title,publication_year,authorships,primary_location,open_access"});
  const response = await fetch("https://api.openalex.org/works?" + params);
  if (!response.ok) throw new Error("OpenAlex indisponible");
  const data = await response.json();
  return (data.results || []).map(item => {
    const authors = (item.authorships || []).slice(0,3).map(author => author.author?.display_name).filter(Boolean).join(", ");
    const location = item.primary_location?.landing_page_url;
    return {
      provider:"OpenAlex · recherche scientifique", title:item.title || "Publication sans titre",
      summary:authors ? "Auteurs : " + authors : "Publication scientifique référencée.",
      url:item.doi || location || item.id,
      detail:item.publication_year ? "Année : " + item.publication_year : "Année non précisée",
      dateLabel:item.publication_year ? String(item.publication_year) : "Date non précisée"
    };
  });
}

export async function searchResearch(query) {
  const settled = await Promise.allSettled([wikipediaSearch(query),openAlexSearch(query)]);
  const sources = settled.flatMap(result => result.status==="fulfilled" ? result.value : []);
  if (!sources.length) throw new Error("Aucune source disponible");
  return sources;
}
