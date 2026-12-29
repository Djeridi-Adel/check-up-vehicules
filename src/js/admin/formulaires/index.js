// src/js/admin/formulaires/index.js
// Onglet « Formulaires » de la page Administratif : liste, saisie, aperçu, impression, Word, mail.
// Aucune donnée n'est enregistrée : tout vit en mémoire dans cette page et disparaît à la fermeture.

import { ficheConstat } from "./fiche-constat.js";
import { compteRendu } from "./compte-rendu.js";
import { grilleEvaluation } from "./grille-evaluation.js";
import { el } from "./ui.js";
import { htmlDocument, imprimer, telechargerWord, envoyerParMail, nomFichierDoc } from "./envoi.js";
import { DESTINATAIRE_PAR_DEFAUT } from "./config.js";

const DOCUMENTS = [ficheConstat, compteRendu, grilleEvaluation];

export function initFormulaires(racine) {
  const afficherListe = () => {
    racine.replaceChildren(
      el("button", { type: "button", class: "fm-btn adm-retour", "data-retour": "", text: "← Administratif" }),
      el("div", { class: "fm-intro", text: "Remplissez le formulaire, puis imprimez-le (PDF), téléchargez-le en Word ou envoyez-le par mail. Rien n'est enregistré : les informations saisies disparaissent dès que vous quittez ou rechargez cette page." }),
      el("div", { class: "fm-cartes" }, DOCUMENTS.map((d) => {
        const b = el("button", { type: "button", class: "fm-carte" },
          el("span", { class: "fm-carte-icone", text: d.icone }),
          el("span", { class: "fm-carte-titre", text: d.titre }),
          el("span", { class: "fm-carte-desc", text: d.description }),
          el("span", { class: "fm-badge" + (d.public.startsWith("Responsable") ? " fm-badge-resp" : ""), text: "👤 " + d.public }));
        b.addEventListener("click", () => ouvrir(d));
        return b;
      })));
  };

  const ouvrir = (def) => {
    const v = def.valeursInitiales();
    const etat = el("div", { class: "fm-etat", "aria-live": "polite" });
    const dire = (msg) => { etat.textContent = msg; if (msg) setTimeout(() => { if (etat.textContent === msg) etat.textContent = ""; }, 6000); };
    const occupe = async (btn, fn) => { btn.disabled = true; try { await fn(); } catch (e) { console.error(e); dire("⚠️ " + (e.message || "Une erreur est survenue.")); } finally { btn.disabled = false; } };

    const retour = el("button", { type: "button", class: "fm-btn", text: "← Formulaires" });
    retour.addEventListener("click", () => { if (confirm("Quitter ce formulaire ? Les informations saisies seront perdues.")) afficherListe(); });

    const bApercu = el("button", { type: "button", class: "fm-btn", text: "👁 Aperçu" });
    const bImprimer = el("button", { type: "button", class: "fm-btn fm-btn-primaire", text: "🖨️ Imprimer / PDF" });
    const bWord = el("button", { type: "button", class: "fm-btn", text: "📄 Word" });
    const bMail = el("button", { type: "button", class: "fm-btn", text: "✉️ Envoyer par mail" });
    const bVider = el("button", { type: "button", class: "fm-btn", text: "🗑 Vider" });
    const dest = el("input", { type: "email", placeholder: "Envoyer à (adresse mail, facultatif)", value: DESTINATAIRE_PAR_DEFAUT, autocomplete: "off" });

    bApercu.addEventListener("click", () => occupe(bApercu, async () => apercu(def, v)));
    bImprimer.addEventListener("click", () => occupe(bImprimer, async () => { await imprimer(def.construire(v)); }));
    bWord.addEventListener("click", () => occupe(bWord, async () => { await telechargerWord(def.construire(v), nomFichierDoc(def, v, "docx")); dire("✓ Fichier Word téléchargé."); }));
    bMail.addEventListener("click", () => occupe(bMail, async () => {
      const r = await envoyerParMail(def.construire(v), { nom: nomFichierDoc(def, v, "docx"), sujet: def.sujetMail, destinataire: dest.value });
      if (r === "mailto") dire("✓ Fichier téléchargé : joignez-le au mail qui s'ouvre.");
      else if (r === "partage") dire("✓ Document partagé.");
    }));
    bVider.addEventListener("click", () => { if (confirm("Vider tout le formulaire ?")) ouvrir(def); });

    racine.replaceChildren(
      el("div", { class: "fm-entete" }, retour, el("h2", { text: `${def.icone} ${def.titre}` })),
      def.rendreFormulaire(v),
      el("div", { class: "fm-actions" }, el("div", { class: "fm-mail" }, dest, bMail), bApercu, bWord, bImprimer, bVider, etat)
    );
    window.scrollTo(0, 0);
  };

  async function apercu(def, v) {
    const doc = def.construire(v);
    const fermer = el("button", { type: "button", class: "fm-btn", text: "✕ Fermer" });
    const imp = el("button", { type: "button", class: "fm-btn fm-btn-primaire", text: "🖨️ Imprimer / PDF" });
    const corps = el("div", { class: "doc-overlay-corps" }, el("div", { class: "doc-apercu" }));
    corps.firstChild.innerHTML = await htmlDocument(doc);
    const ov = el("div", { class: "doc-overlay" }, el("div", { class: "doc-overlay-barre" }, el("strong", { text: "Aperçu — " + def.titre }), imp, fermer), corps);
    fermer.addEventListener("click", () => ov.remove());
    imp.addEventListener("click", async () => { await imprimer(doc); });
    document.body.append(ov);
  }

  afficherListe();
}
