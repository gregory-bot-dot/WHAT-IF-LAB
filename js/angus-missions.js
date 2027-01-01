const API_URL = "https://ai-hub-proxy.pasquet-gregory.workers.dev/api/v1/apps/what-if-lab/missions/plan";

function clean(value, max = 1800) {
  return String(value ?? "").trim().slice(0, max);
}

export async function prepareAngusMission(project) {
  const auth = window.ANGUS_AUTH;
  if (!auth) throw new Error("Le module de connexion ANGUS n’est pas prêt. Recharge la page.");
  const token = await auth.getIdToken();
  if (!token) throw new Error("ANGUS n’est pas connecté. Connecte-toi puis réessaie.");

  const scenario = project.scenario || {};
  const settings = scenario.settings || {};
  const research = project.research || {};
  const scenes = (scenario.scenes || []).slice(0, 20).map((scene, index) =>
    (index + 1) + ". " + clean(scene.title, 120) + " (" + (Number(scene.duration) || 0) + " s)\n" +
    "Narration : " + clean(scene.narration, 350) + "\nVisuel : " + clean(scene.visual, 250)
  ).join("\n\n");
  const sources = (research.sources || []).slice(0, 12).map(source =>
    "- " + clean(source.title, 180) + " — " + clean(source.url, 300)
  ).join("\n");
  const message = [
    "Prépare une mission documentaire et éditoriale pour le projet WHAT IF LAB suivant.",
    "SUJET : " + clean(project.title, 250),
    "ACCROCHE : " + clean(project.hook || project.summary || "", 700),
    "FORMAT : " + clean(settings.format || "à déterminer", 100),
    "DURÉE : " + (Number(settings.duration) || Number(project.durationSeconds) || 60) + " secondes",
    "PLATEFORME : " + clean(settings.platform || "TikTok / Reels / Shorts", 120),
    "STYLE : " + clean(settings.style || "mixte", 120),
    "TON : " + clean(settings.tone || "captivant", 120),
    "PUBLIC : " + clean(settings.audience || "grand public", 120),
    "QUESTION DE RECHERCHE : " + clean(research.query || "", 500),
    "NOTES DOCUMENTAIRES : " + clean(research.notes || "", 1800),
    "SOURCES DÉJÀ REPÉRÉES :\n" + (sources || "Aucune source fournie."),
    "ÉBAUCHE DE STORYBOARD :\n" + (scenes || "Aucun storyboard fourni."),
    "Attendu : proposer les recherches et sources fiables, distinguer faits établis et hypothèses, puis structurer les prochaines étapes. Ne lance aucune action externe et ne considère pas les éléments fournis comme vérifiés."
  ].join("\n\n");

  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + token,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ message })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.status === "error") {
    const message = data.error || data.message || ("ANGUS a répondu avec le code " + response.status);
    throw new Error(message);
  }
  return data;
}


export async function fetchAngusMission(missionId) {
  const auth = window.ANGUS_AUTH;
  if (!auth) throw new Error("Le module de connexion ANGUS n’est pas prêt. Recharge la page.");
  const token = await auth.getIdToken();
  if (!token) throw new Error("ANGUS n’est pas connecté. Connecte-toi puis réessaie.");
  if (!missionId || String(missionId).length > 128) throw new Error("Identifiant de mission invalide.");
  const base = API_URL.slice(0, API_URL.lastIndexOf("/"));
  const headers = { "Authorization": "Bearer " + token };
  // A failure of the job endpoint must not hide existing mission results.
  let jobDetails;
  try {
    const jobResponse = await fetch(base + "/" + encodeURIComponent(missionId) + "/job", { method: "GET", headers });
    const jobData = await jobResponse.json();
    if (!jobResponse.ok || jobData.status !== "success") throw new Error(jobData.message || "Suivi en arrière-plan indisponible.");
    jobDetails = { job: jobData.job ?? null, canRecover: jobData.canRecover === true };
  } catch (error) {
    jobDetails = { jobError: error.message || "Suivi en arrière-plan indisponible." };
  }
  const missionResponse = await fetch(base + "/" + encodeURIComponent(missionId), { method: "GET", headers });
  const missionData = await missionResponse.json().catch(() => ({}));
  if (!missionResponse.ok || missionData.status === "error") {
    throw new Error(missionData.message || ("ANGUS a répondu avec le code " + missionResponse.status));
  }
  const eventsResponse = await fetch(base + "/" + encodeURIComponent(missionId) + "/events", { method: "GET", headers });
  const eventsData = await eventsResponse.json().catch(() => ({}));
  if (!eventsResponse.ok || eventsData.status === "error") {
    throw new Error(eventsData.message || ("Impossible de récupérer l’historique ANGUS (code " + eventsResponse.status + ")."));
  }
  const events = Array.isArray(eventsData.events) ? eventsData.events :
    Array.isArray(eventsData.items) ? eventsData.items :
    Array.isArray(eventsData) ? eventsData : [];
  const stepEvents = Array.isArray(eventsData.stepEvents) ? eventsData.stepEvents :
    Array.isArray(missionData.stepEvents) ? missionData.stepEvents : [];
  return { ...missionData, events, stepEvents, ...jobDetails };
}


export async function advanceAngusMission(missionId, action = {}) {
  const auth = window.ANGUS_AUTH;
  if (!auth) throw new Error("Le module de connexion ANGUS n’est pas prêt. Recharge la page.");
  const token = await auth.getIdToken();
  if (!token) throw new Error("ANGUS n’est pas connecté. Connecte-toi puis réessaie.");
  if (!missionId || String(missionId).length > 128) throw new Error("Identifiant de mission invalide.");
  const base = API_URL.slice(0, API_URL.lastIndexOf("/"));
  const response = await fetch(base + "/" + encodeURIComponent(missionId) + "/job", {
    method: "POST",
    headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(action.kind === "recover" ? { recover: true } : action.retryStepId ? { retryStepId: action.retryStepId } : {})
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.status === "error") {
    throw new Error(data.message || ("ANGUS a répondu avec le code " + response.status));
  }
  return data;
}

export function isAngusJobActive(job) {
  return ["queued", "running"].includes(job?.status);
}

/** Le serveur ANGUS reste seul décideur de la reprise et des permissions. */
export function getMissionAdvanceAction(mission, details = {}) {
  if (details.jobError || isAngusJobActive(details.job)) return null;
  if (details.canRecover === true) return {kind:"recover",label:"↻ Récupérer le traitement interrompu"};
  const steps = Array.isArray(mission?.steps) ? mission.steps : [];
  const safe = step => Array.isArray(step.requiredPermissions) && !step.requiredPermissions.some(p => ["modify","sensitive"].includes(p));
  const dependenciesDone = step => Array.isArray(step.dependsOn) && step.dependsOn.every(id => steps.some(s => s.id === id && s.status === "completed"));
  if (steps.some(s => s.status === "running" || s.status === "needs_input" || s.status === "awaiting_approval")) return null;
  if (mission?.status === "failed") {
    const failed = steps.find(s => s.status === "failed");
    if (failed && safe(failed) && dependenciesDone(failed) && steps.filter(safe).at(-1)?.id===failed.id && /vérification finale|livraison|dossier final/i.test(failed.title||"") && /^Vérification refusée\s*:/i.test(failed.error||"") && Array.isArray(failed.toolIds) && failed.toolIds.every(tool=>tool==="web.search")) return {kind:"revision",retryStepId:failed.id,label:"↻ Corriger et revérifier le dossier"};
    if (failed && safe(failed) && dependenciesDone(failed) && /recherche documentaire|collecte documentaire/i.test(failed.title||"") && /^Vérification refusée\s*:.*(?:référence \[Source N\]|référence de source inconnue|URL absente)/i.test(failed.error||"") && Array.isArray(failed.toolIds) && failed.toolIds.every(tool=>tool==="web.search")) return {kind:"revision",retryStepId:failed.id,label:"↻ Corriger les citations et reprendre la recherche"};
    if (failed && safe(failed) && dependenciesDone(failed) && (/création du contenu/i.test(failed.title||"") || (/script/i.test((failed.title||"")+" "+(failed.description||"")) && /storyboard/i.test((failed.title||"")+" "+(failed.description||"")))) && /^Vérification refusée\s*:.*(?:référence \[Source N\]|référence de source inconnue|URL absente)/i.test(failed.error||"") && Array.isArray(failed.toolIds) && failed.toolIds.every(tool=>tool==="web.search")) return {kind:"revision",retryStepId:failed.id,label:"↻ Corriger les citations et reprendre le script"};
    if (failed && safe(failed) && dependenciesDone(failed) && /(?:provider temporarily unavailable|HTTP\s*(?:429|502|503|504)|Traitement précédent interrompu)/i.test(failed.error || "")) return {kind:"retry",retryStepId:failed.id,label:"↻ Reprendre l’étape en échec"};
    return null;
  }
  if (!["planned","running"].includes(mission?.status) || steps.some(s => s.status === "failed")) return null;
  const ready = steps.filter(s => s.status === "ready" && safe(s) && dependenciesDone(s));
  return ready.length ? {kind:"advance",label:"▶ Démarrer les étapes prêtes ("+ready.length+")"} : null;
}
