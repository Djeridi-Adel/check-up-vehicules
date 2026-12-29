// src/js/admin/administratif.js
// Page « Administratif » : un écran d'accueil à grosses cartes (comme l'accueil des agents)
// puis la rubrique choisie : Planning des dimanches ou Formulaires.
// Chaque rubrique n'est chargée qu'à sa première ouverture.

import { initPlanningDimanches } from "./planning-dimanches.js";
import { initFormulaires } from "./formulaires/index.js";

let initialise = false;

export function initAdministratif() {
  if (initialise) return; // onAuthStateChanged peut se redéclencher
  initialise = true;

  document.getElementById("adm-loading").classList.add("hidden");
  document.getElementById("adm-app").classList.remove("hidden");

  const accueil = document.getElementById("vue-accueil");
  const vues = {
    planning: { section: document.getElementById("vue-planning"), charge: false, init: () => initPlanningDimanches() },
    formulaires: { section: document.getElementById("vue-formulaires"), charge: false, init: () => initFormulaires(document.getElementById("vue-formulaires")) }
  };

  const afficher = (nom) => {
    accueil.classList.toggle("hidden", nom !== "accueil");
    Object.entries(vues).forEach(([cle, v]) => v.section.classList.toggle("hidden", cle !== nom));
    window.scrollTo(0, 0);
    if (vues[nom] && !vues[nom].charge) { vues[nom].charge = true; vues[nom].init(); }
  };

  accueil.querySelectorAll("[data-vue]").forEach((b) => b.addEventListener("click", () => afficher(b.dataset.vue)));
  document.addEventListener("click", (e) => { if (e.target.closest("[data-retour]")) afficher("accueil"); });
  afficher("accueil");
}
