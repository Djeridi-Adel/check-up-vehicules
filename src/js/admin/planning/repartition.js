// src/js/admin/planning/repartition.js
// Auto-répartition des volontaires sur les postes.

import { sauvegarderDimanche } from "../../planning-dimanches.js";
import { state, creneauxPoste, enregistrerCreneaux, affectesCeDimanche, checkPosteEligibilite, totalAffecteCount, agentLabel } from "./etat.js";

export async function autoAssign() {
  const sundayDates = Object.keys(state.dimanches).sort();
  for (const sun of sundayDates) {
    const s = state.dimanches[sun];
    s.volontaires = s.volontaires || []; s.affectations = s.affectations || {}; s.postesDesactives = s.postesDesactives || [];
    const actifs = state.postes.filter((p) => !s.postesDesactives.includes(p.id));

    function eligiblesPour(poste) {
      const occupes = affectesCeDimanche(sun);
      return s.volontaires.filter((id) => !occupes.has(id)).filter((id) => checkPosteEligibilite(id, sun, poste).eligible);
    }

    const ordre = [...actifs].sort((a, b) => eligiblesPour(a).length - eligiblesPour(b).length);
    let modifie = false;
    ordre.forEach((poste) => {
      creneauxPoste(s, poste.id).forEach((deja, i) => {
        if (deja) return;
        const candidats = eligiblesPour(poste).map((id) => ({ id, count: totalAffecteCount(id), label: agentLabel(id) }));
        candidats.sort((a, b) => a.count - b.count || a.label.localeCompare(b.label));
        if (candidats.length > 0) {
          const cr = creneauxPoste(s, poste.id);
          cr[i] = candidats[0].id;
          enregistrerCreneaux(s, poste.id, cr);
          modifie = true;
        }
      });
    });
    if (modifie) await sauvegarderDimanche(sun, s);
  }
}
