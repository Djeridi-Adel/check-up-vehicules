// src/js/admin/formulaires/grille-evaluation.js
// Grille d'évaluation de la manière de servir.

import { banniere, infos, titre, ligne, puce, tableau, cellule, g, i,
  fmtDate, valeur } from "./modele.js";
import { el, section, champ, zone, civilite, choix, liste } from "./ui.js";

const CRITERES = [
  { id: "A", titre: "A. Respect des horaires et assiduité", detail: "(Ponctualité à la prise de poste, respect strict des créneaux de pause, absence d'arrêts injustifiés)" },
  { id: "B", titre: "B. Qualité d'exécution des missions", detail: "(Respect des feuilles de route et circuits, soin et efficacité des interventions sur le terrain)" },
  { id: "C", titre: "C. Entretien et préservation du matériel", detail: "(Contrôle au départ, tenue du carnet de bord/appli, lavage et rangement systématiques en fin de poste)" },
  { id: "D", titre: "D. Respect des règles d'hygiène et de sécurité", detail: "(Port obligatoire des EPI, respect du Code de la route, signalement immédiat des incidents)" },
  { id: "E", titre: "E. Obéissance hiérarchique et posture", detail: "(Application sans contestation des consignes du chef d'équipe, acceptation des remarques)" },
  { id: "F", titre: "F. Relations de travail et sens du service public", detail: "(Respect et courtoisie envers les collègues, l'encadrement et les usagers sur la voie publique)" }
];
const ECHELLE = "Échelle d'appréciation : 1 = Insuffisant / À redresser | 2 = À améliorer / Irrégulier | 3 = Satisfaisant / Conforme aux attentes | 4 = Très satisfaisant / Exemplaire";

export const grilleEvaluation = {
  id: "grille-evaluation",
  icone: "📊",
  titre: "Grille d'évaluation de la manière de servir",
  description: "Évaluation annuelle de l'agent : critères notés de 1 à 4, objectifs et besoins de formation.",
  public: "Chefs d'équipe",
  fichier: "Grille_Evaluation_Maniere_Servir",
  sujetMail: "Grille d'évaluation de la manière de servir",

  valeursInitiales: () => ({
    annee: String(new Date().getFullYear()),
    civilite: "M.", agentNom: "", grade: "",
    responsable: "", chef: "",
    notes: {}, obs: {},
    nbFiches: "", recadrage: "", recadrageDates: "", positifs: "",
    objectifs: [{ texte: "" }, { texte: "" }, { texte: "" }],
    formations: [{ texte: "" }],
    dateEntretien: ""
  }),

  nomFichier: (v) => [v.annee, v.agentNom].filter(Boolean).join("_"),

  rendreFormulaire(v) {
    const criteres = CRITERES.map((c) => {
      const proxy = { get note() { return v.notes[c.id] || ""; }, set note(x) { v.notes[c.id] = x; },
                      get obs() { return v.obs[c.id] || ""; }, set obs(x) { v.obs[c.id] = x; } };
      return el("div", { class: "fm-critere" },
        el("h4", { text: c.titre }), el("p", { text: c.detail }),
        choix(proxy, "note", [1, 2, 3, 4].map((n) => ({ valeur: String(n), label: String(n) })), "gr-" + c.id),
        zone(proxy, "obs", "Observations factuelles (dates, constats, points forts ou axes de progrès)", { rows: 2 }));
    });
    return el("div", {},
      section("Agent évalué",
        champ(v, "annee", "Année d'évaluation", { type: "number" }),
        el("div", { class: "fm-grille" }, civilite(v, "civilite", "Agent évalué"), champ(v, "agentNom", "Nom et prénom"), champ(v, "grade", "Grade")),
        el("div", { class: "fm-grille" }, champ(v, "responsable", "Évaluateur : Responsable d'exploitation"), champ(v, "chef", "Évaluateur : Chef d'équipe"))),
      section("1. Évaluation des critères professionnels et comportementaux",
        el("p", { class: "fm-note", text: ECHELLE }), ...criteres),
      section("2. Bilan des incidents ou félicitations sur l'année écoulée",
        champ(v, "nbFiches", "Nombre de fiches de constat d'incident établies sur l'année", { type: "number" }),
        el("div", {}, el("span", { class: "fm-label", text: "Entretien(s) de recadrage réalisé(s)" }),
          choix(v, "recadrage", [{ valeur: "non", label: "Non" }, { valeur: "oui", label: "Oui" }], "gr-recadrage")),
        champ(v, "recadrageDates", "Date(s) des entretiens (si oui)"),
        zone(v, "positifs", "Points positifs / implication particulière à souligner", { rows: 3 })),
      section("3. Objectifs fixés pour l'année à venir",
        liste(v, "objectifs", { modele: () => ({ texte: "" }), ajout: "+ Ajouter un objectif", min: 1,
          rendreItem: (o, idx) => champ(o, "texte", `Objectif ${idx + 1}`) })),
      section("4. Besoins en formation identifiés (sécurité, CACES, permis, techniques de nettoyage…)",
        liste(v, "formations", { modele: () => ({ texte: "" }), ajout: "+ Ajouter un besoin", min: 1,
          rendreItem: (o) => champ(o, "texte", "Besoin en formation") })),
      section("Entretien",
        champ(v, "dateEntretien", "Date de l'entretien", { type: "date" }),
        el("p", { class: "fm-note", text: "Les signatures se font à la main après impression." }))
    );
  },

  construire(v) {
    const civ = v.civilite || "M.";
    const agent = `${civ} ${valeur(v.agentNom, 22)}`;
    const lignesCriteres = CRITERES.map((c) => {
      const note = v.notes[c.id] || "";
      const obs = (v.obs[c.id] || "").trim();
      const caseNote = (n) => cellule([ligne(note === String(n) ? "☒" : "☐")], { align: "center" });
      return [
        cellule([ligne(g(c.titre)), ligne(i(c.detail))]),
        caseNote(1), caseNote(2), caseNote(3), caseNote(4),
        cellule([ligne(obs || " ")])
      ];
    });
    const lignesNonVides = (liste) => (liste || []).map((o) => (o.texte || "").trim()).filter(Boolean);
    const objectifs = lignesNonVides(v.objectifs);
    const formations = lignesNonVides(v.formations);

    const blocs = [
      banniere("GRILLE D'ÉVALUATION DE LA MANIÈRE DE SERVIR"),
      infos([
        ["COLLECTIVITÉ :", ["Ville de Valence – Service Propreté Urbaine"]],
        ["ANNÉE D'ÉVALUATION :", [v.annee ? String(v.annee) : "20____"]],
        ["AGENT ÉVALUÉ :", [`${agent} – Grade : ${valeur(v.grade, 20)}`]],
        ["ÉVALUATEUR(S) :", [`M./Mme ${valeur(v.responsable, 24)} (Responsable d'exploitation)\nM./Mme ${valeur(v.chef, 24)} (Chef d'équipe)`]]
      ]),
      titre("1. Évaluation des critères professionnels et comportementaux"),
      ligne(i(ECHELLE)),
      tableau({
        colonnes: [34, 5, 5, 5, 5, 46],
        entete: [{ t: "Critères d'évaluation" }, { t: "1", align: "center" }, { t: "2", align: "center" }, { t: "3", align: "center" }, { t: "4", align: "center" },
          { t: "Observations factuelles (dates, constats, points forts ou axes de progrès)" }],
        lignes: lignesCriteres
      }),
      titre("2. Bilan des incidents ou félicitations sur l'année écoulée"),
      puce(g("Nombre de fiches de constat d'incident établies sur l'année : "), v.nbFiches !== "" && v.nbFiches != null ? String(v.nbFiches) : "______"),
      puce(g("Entretien(s) de recadrage réalisé(s) : "), `${v.recadrage === "non" ? "☒" : "☐"} Non   ${v.recadrage === "oui" ? "☒" : "☐"} Oui (Date(s) : ${valeur(v.recadrageDates, 30)})`),
      puce(g("Points positifs / Implication particulière à souligner : "), valeur(v.positifs, 50)),
      titre("3. Objectifs fixés pour l'année à venir")
    ];
    if (objectifs.length) objectifs.forEach((o, idx) => blocs.push(ligne(`${idx + 1}. ${o}`)));
    else [1, 2, 3].forEach((n) => blocs.push(ligne(`${n}. ${valeur("", 90)}`)));
    blocs.push(titre("4. Besoins en formation identifiés (sécurité, CACES, permis, techniques de nettoyage…)"));
    if (formations.length) formations.forEach((o) => blocs.push(puce(o))); else [1, 2, 3, 4].forEach(() => blocs.push(puce(valeur("", 90))));
    blocs.push(
      ligne(g(`Date de l'entretien : ${v.dateEntretien ? fmtDate(v.dateEntretien) : "____ / ____ / 20____"}`)),
      tableau({
        colonnes: [50, 50],
        entete: [{ t: "Signature de l'évaluateur" }, { t: "Signature de l'agent (attestant de la tenue de l'entretien)" }],
        lignes: [[cellule([ligne(" "), ligne(" "), ligne(" ")]), cellule([ligne(" "), ligne(" "), ligne(" ")])]]
      })
    );
    return { enTete: "Grille d'évaluation de la manière de servir — Service Propreté Urbaine", blocs };
  }
};
