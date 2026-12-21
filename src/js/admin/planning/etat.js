// src/js/admin/planning/etat.js
// État local du planning (miroir de Firestore) + helpers d'affectation et d'éligibilité.

import { parseISO, addDays, fmtShort } from "./dates.js";

export const state = { competences: [], postes: [], agents: [], periode: { debut: "", fin: "" }, dimanches: {} };

export function getRelevantSaturdays() {
  // Uniquement les dimanches de la période en cours (sinon tout l'historique, 2026 compris, s'affiche)
  const { debut, fin } = state.periode;
  const dates = Object.keys(state.dimanches).filter((d) => parseISO(d).getDay() === 0 && (!debut || !fin || (d >= debut && d <= fin)));
  if (dates.length === 0) return [];
  const set = new Set();
  dates.forEach((sun) => { set.add(addDays(sun, -1)); set.add(addDays(sun, 6)); });
  return Array.from(set).sort();
}

// ---------- helpers état ----------
export function agentObj(id) { return state.agents.find((a) => a.id === id); }
export function agentLabel(id) { const a = agentObj(id); return a ? a.initiales : "(supprimé)"; }
export function competenceNom(id) { const c = state.competences.find((c) => c.id === id); return c ? c.nom : ""; }
export function posteObj(id) { return state.postes.find((p) => p.id === id); }
// Affectations d'un jour : { posteId: [agentId|null, …] } (ancien format : un seul agentId).
// Effectif requis par poste : { posteId: n } (1 par défaut) — ex. 2 balayeuses le même jour.
export function effectifPoste(s, pid) { return Math.max(1, parseInt((s.effectifs || {})[pid], 10) || 1); }
export function creneauxPoste(s, pid) {
  const v = (s.affectations || {})[pid];
  const brut = Array.isArray(v) ? v : (v ? [v] : []);
  return Array.from({ length: effectifPoste(s, pid) }, (_, i) => brut[i] || null);
}
export function agentsDuPoste(s, pid) { return creneauxPoste(s, pid).filter(Boolean); }
export function enregistrerCreneaux(s, pid, creneaux) {
  s.affectations = s.affectations || {};
  s.affectations[pid] = creneaux.some(Boolean) ? creneaux : null;
}
export function retirerAgentDuJour(s, agentId) {
  Object.keys(s.affectations || {}).forEach((pid) => {
    const c = creneauxPoste(s, pid);
    if (c.includes(agentId)) enregistrerCreneaux(s, pid, c.map((x) => (x === agentId ? null : x)));
  });
}
export function agentEstAffecte(s, agentId) {
  return Object.keys(s.affectations || {}).some((pid) => creneauxPoste(s, pid).includes(agentId));
}
export function totalAffecteCount(agentId) {
  return Object.values(state.dimanches).filter((s) => agentEstAffecte(s, agentId)).length;
}
export function affectesCeDimanche(dateISO) {
  const s = state.dimanches[dateISO];
  const out = new Set();
  Object.keys(s.affectations || {}).forEach((pid) => creneauxPoste(s, pid).forEach((id) => id && out.add(id)));
  return out;
}

// ---------- éligibilité ----------
export function estEnConges(agent, dateISO) {
  // Périodes de congés (nouveau modèle)
  const enPeriode = (agent.conges || []).some((p) => dateISO >= p.debut && dateISO <= p.fin);
  if (enPeriode) return true;
  // Compatibilité avec l'ancien modèle (dimanches cochés un par un)
  return (agent.vacances || []).includes(dateISO);
}
// Agents qui ne sont pas en congés ce dimanche-là
export function agentsPresents(dateISO) {
  return state.agents.filter((a) => !estEnConges(a, dateISO)).map((a) => a.id);
}
export function checkBaseEligibilite(agentId, dateISO) {
  const raisons = [];
  const agent = agentObj(agentId);
  if (!agent) return raisons;
  if (estEnConges(agent, dateISO)) raisons.push("en congés cette semaine");
  if (parseISO(dateISO).getDay() === 0) { // règle des samedis travaillés : uniquement pour un dimanche
    const satAvant = addDays(dateISO, -1);
    const satApres = addDays(dateISO, 6);
    const travailles = agent.samedisTravailles || [];
    if (travailles.includes(satAvant)) raisons.push(`travaille le samedi précédent (${fmtShort(satAvant)})`);
    if (travailles.includes(satApres)) raisons.push(`travaille le samedi suivant (${fmtShort(satApres)})`);
  }
  return raisons;
}
export function checkPosteEligibilite(agentId, dateISO, poste) {
  const raisons = checkBaseEligibilite(agentId, dateISO);
  const agent = agentObj(agentId);
  if (poste.competenceId && agent && !(agent.competences || []).includes(poste.competenceId)) {
    raisons.push("compétence manquante : " + competenceNom(poste.competenceId));
  }
  if (agent && (agent.restrictions || []).includes(poste.id)) raisons.push("restriction sur ce poste");
  return { eligible: raisons.length === 0, raisons };
}
