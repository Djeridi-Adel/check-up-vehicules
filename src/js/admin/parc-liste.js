import { auth } from "../firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import {
  creerVehicule,
  importerDepuisCheckup,
  lierAutomatiquement,
  listerVehiculesCheckupNonLies
} from "../parc.js";
import { chargerTableauParc } from "./tableau-parc.js";
import { initRecapParc, chargerRecapParc } from "./recap-parc.js";

let initialise = false;

function initialiserOnglets() {
  document.querySelectorAll(".onglet").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".onglet").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      const onglet = btn.dataset.onglet;
      document.getElementById("vue-parc-liste").classList.toggle("hidden", onglet !== "parc");
      document.getElementById("vue-recap").classList.toggle("hidden", onglet !== "recap");

      // Le récap est recalculé à chaque ouverture pour refléter les derniers changements
      if (onglet === "recap") chargerRecapParc();
    });
  });
}

function initialiser() {
  if (initialise) return;
  initialise = true;

  const inputNom        = document.getElementById("parc-nom");
  const inputInventaire = document.getElementById("parc-inventaire");
  const inputImmat      = document.getElementById("parc-immat");
  const inputType       = document.getElementById("parc-type");
  const btnAjouter      = document.getElementById("parc-ajouter");
  const btnImport       = document.getElementById("parc-importer");

  btnAjouter.addEventListener("click", async () => {
    const nom = inputNom.value.trim();
    if (!nom || !inputInventaire.value.trim()) {
      alert("Le nom et le numéro d'inventaire sont obligatoires (l'immatriculation est facultative).");
      return;
    }
    btnAjouter.disabled = true;
    try {
      await creerVehicule({
        nom,
        immatriculation: inputImmat.value.trim(),
        numeroInventaire: inputInventaire.value.trim(),
        type: inputType.value.trim()
      });
      inputNom.value = inputInventaire.value = inputImmat.value = inputType.value = "";
      await chargerTableauParc();
    } catch (e) {
      console.error(e);
      alert("Erreur lors de l'ajout.");
    } finally {
      btnAjouter.disabled = false;
    }
  });

  btnImport.addEventListener("click", async () => {
    btnImport.disabled = true;
    try {
      const liaisons = await lierAutomatiquement();
      const restants = await listerVehiculesCheckupNonLies();
      const intro = liaisons > 0
        ? `${liaisons} véhicule(s) lié(s) à leur fiche du parc (même identifiant).\n\n`
        : "";

      if (restants.length === 0) {
        alert(intro + "Tous les véhicules du check-up sont liés à une fiche du parc.");
      } else {
        const noms = restants
          .map((v) => `• ${v.nom} (${[v.numeroInventaire, v.immatriculation].filter(Boolean).join(" · ") || "sans identifiant"})`)
          .join("\n");
        const ajouter = confirm(
          `${intro}${restants.length} véhicule(s) du check-up n'ont pas de fiche correspondante :\n\n${noms}\n\n` +
          `Les ajouter au parc ?\n(Si l'un existe déjà dans le parc sous un autre identifiant, ` +
          `annulez et liez-le avec ✏️ pour éviter un doublon.)`
        );
        if (ajouter) {
          const n = await importerDepuisCheckup();
          alert(`${n} véhicule(s) importé(s).`);
        }
      }
      await chargerTableauParc();
    } catch (e) {
      console.error(e);
      alert("Erreur lors de l'opération.");
    } finally {
      btnImport.disabled = false;
    }
  });

  chargerTableauParc();
  initRecapParc();
  initialiserOnglets();
}

onAuthStateChanged(auth, (user) => {
  if (!user) {
    window.location.href = "admin.html";
    return;
  }
  document.getElementById("parc-loading").classList.add("hidden");
  document.getElementById("parc-app").classList.remove("hidden");
  initialiser();
});