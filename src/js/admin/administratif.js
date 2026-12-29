// src/js/admin/administratif.js
// Page « Administratif » : onglets Planning des dimanches et Formulaires.
// Chaque vue n'est chargée qu'à sa première ouverture.

import { initPlanningDimanches } from "./planning-dimanches.js";
import { initFormulaires } from "./formulaires/index.js";

let initialise = false;

export function initAdministratif() {
  if (initialise) return; // onAuthStateChanged peut se redéclencher
  initialise = true;

  document.getElementById("adm-loading").classList.add("hidden");
  document.getElementById("adm-app").classList.remove("hidden");

  const vues = {
    planning: { section: document.getElementById("vue-planning"), charge: false, init: () => initPlanningDimanches() },
    formulaires: { section: document.getElementById("vue-formulaires"), charge: false, init: () => initFormulaires(document.getElementById("vue-formulaires")) }
  };

  const afficher = (nom) => {
    Object.entries(vues).forEach(([cle, v]) => v.section.classList.toggle("hidden", cle !== nom));
    document.querySelectorAll(".adm-tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.vue === nom));
    if (!vues[nom].charge) { vues[nom].charge = true; vues[nom].init(); }
  };

  document.querySelectorAll(".adm-tab-btn").forEach((b) => b.addEventListener("click", () => afficher(b.dataset.vue)));
  afficher("planning");
}
