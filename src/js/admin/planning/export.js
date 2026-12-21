// src/js/admin/planning/export.js
// Exports Excel et impressions du planning et de l'équité.

import { state, agentEstAffecte, creneauxPoste, posteObj, agentLabel, competenceNom } from "./etat.js";
import { fmtLong, fmtShort } from "./dates.js";

export function telechargerExcel(nomFichier, feuilles) {
  if (typeof XLSX === "undefined") {
    alert("La bibliothèque d'export Excel n'a pas pu se charger. Vérifie ta connexion et réessaie.");
    return;
  }
  const wb = XLSX.utils.book_new();
  feuilles.forEach(({ nom, lignes }) => {
    const ws = XLSX.utils.aoa_to_sheet(lignes);
    XLSX.utils.book_append_sheet(wb, ws, nom.slice(0, 31));
  });
  XLSX.writeFile(wb, nomFichier);
}

export function exporterPlanningExcel() {
  const sundayDates = Object.keys(state.dimanches).sort();
  const lignes = [["Date", "Poste", "Compétence requise", "Agent (initiales/surnom)", "Nom complet (à compléter)"]];
  sundayDates.forEach((sun) => {
    const s = state.dimanches[sun];
    const actifs = state.postes.filter((p) => !(s.postesDesactives || []).includes(p.id));
    actifs.forEach((poste) => {
      creneauxPoste(s, poste.id).forEach((assignedId) => {
        lignes.push([
          fmtLong(sun),
          poste.nom,
          poste.competenceId ? competenceNom(poste.competenceId) : "",
          assignedId ? agentLabel(assignedId) : "",
          ""
        ]);
      });
    });
  });
  telechargerExcel("planning-dimanches.xlsx", [{ nom: "Planning", lignes }]);
}

export function imprimerPlanning() {
  let area = document.getElementById("pd-print-area");
  if (!area) {
    area = document.createElement("div");
    area.id = "pd-print-area";
    document.body.appendChild(area);
  }

  const sundayDates = Object.keys(state.dimanches).sort();
  let html = `<h1>Planning</h1>`;
  if (state.periode.debut && state.periode.fin) {
    html += `<p class="pd-print-periode">Du ${fmtLong(state.periode.debut)} au ${fmtLong(state.periode.fin)}</p>`;
  }
  html += `<table class="pd-print-table"><thead><tr><th>Date</th><th>Poste</th><th>Agent</th></tr></thead><tbody>`;

  sundayDates.forEach((sun) => {
    const s = state.dimanches[sun];
    const actifs = state.postes.filter((p) => !(s.postesDesactives || []).includes(p.id));
    if (actifs.length === 0) return;
    const places = [];
    actifs.forEach((poste) => creneauxPoste(s, poste.id).forEach((agentId) => places.push({ poste, agentId })));
    places.forEach(({ poste, agentId }, idx) => {
      html += `<tr class="${idx === 0 ? "pd-print-first-row" : ""}">`;
      html += `<td>${idx === 0 ? fmtLong(sun) : ""}</td>`;
      html += `<td>${poste.nom}</td>`;
      html += `<td>${agentId ? agentLabel(agentId) : "—"}</td>`;
      html += `</tr>`;
    });
  });
  html += `</tbody></table>`;

  area.innerHTML = html;
  window.print();
}

// ---------- Équité ----------
export function calculerEquiteAgents() {
  const counts = state.agents.map((a) => {
    const dates = Object.keys(state.dimanches).filter((sun) => agentEstAffecte(state.dimanches[sun], a.id)).sort();
    const details = dates.map((sun) => {
      const s = state.dimanches[sun];
      const pid = Object.keys(s.affectations || {}).find((k) => creneauxPoste(s, k).includes(a.id));
      const p = posteObj(pid);
      return `${fmtShort(sun)} (${p ? p.nom : "?"})`;
    });
    return { agent: a, count: dates.length, details };
  });
  counts.sort((x, y) => y.count - x.count);
  return counts;
}

export function exporterEquiteExcel() {
  const counts = calculerEquiteAgents();
  const lignes = [["Agent (initiales/surnom)", "Nom complet (à compléter)", "Nombre de dimanches", "Détail (date - poste)"]];
  counts.forEach((c) => {
    lignes.push([c.agent.initiales, "", c.count, c.details.join(" ; ")]);
  });
  telechargerExcel("equite-dimanches.xlsx", [{ nom: "Équité", lignes }]);
}

export function imprimerEquite() {
  let area = document.getElementById("pd-print-area");
  if (!area) {
    area = document.createElement("div");
    area.id = "pd-print-area";
    document.body.appendChild(area);
  }

  const counts = calculerEquiteAgents();
  const maxCount = Math.max(1, ...counts.map((c) => c.count));
  let html = `<h1>Équité entre agents — planning des dimanches</h1>`;
  if (state.periode.debut && state.periode.fin) {
    html += `<p class="pd-print-periode">Du ${fmtLong(state.periode.debut)} au ${fmtLong(state.periode.fin)}</p>`;
  }
  html += `<table class="pd-print-table"><thead><tr><th>Agent</th><th>Dimanches</th><th>Répartition</th><th>Détail</th></tr></thead><tbody>`;
  counts.forEach((c) => {
    const pct = Math.round((c.count / maxCount) * 100);
    html += `<tr><td>${c.agent.initiales}</td><td>${c.count}</td>`;
    html += `<td><div class="pd-print-bar-wrap"><div class="pd-print-bar-fill" style="width:${pct}%;"></div></div></td>`;
    html += `<td>${c.details.join(", ") || "—"}</td></tr>`;
  });
  html += `</tbody></table>`;

  area.innerHTML = html;
  window.print();
}
