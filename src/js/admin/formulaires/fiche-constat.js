// src/js/admin/formulaires/fiche-constat.js
// Fiche de constat d'incident / manquement.

import { banniere, infos, titre, sousTitre, ligne, puce, caseLigne, casesInline, boite, tableau, cellule, cadre, colonnes, g, i,
  fmtDate, fmtHeure, valeur, aujourdhui } from "./modele.js";
import { el, section, champ, zone, cases, choix, caseSimple } from "./ui.js";

const GROUPES = [
  { titre: "Horaires et présence au poste", items: [
    { id: "h1", label: "Retard non justifié à la prise de poste" },
    { id: "h2", label: "Pause prise en dehors des créneaux horaires autorisés ou au-delà de la durée prévue" },
    { id: "h3", label: "Arrêt injustifié du véhicule ou présence hors du secteur d'affectation" },
    { id: "h4", label: "Retour anticipé au dépôt sans autorisation préalable" } ] },
  { titre: "Véhicules et matériel", items: [
    { id: "v1", label: "Défaut de contrôle ou de renseignement du carnet de bord au départ" },
    { id: "v2", label: "Absence de lavage / nettoyage du véhicule ou de la cabine en fin de poste" },
    { id: "v3", label: "Absence de vidage de la benne / cuve ou de rangement du matériel" },
    { id: "v4", label: "Casse, accrochage ou dégradation du véhicule / matériel par négligence" },
    { id: "v5", label: "Non-signalement immédiat d'une panne, d'une casse ou d'un sinistre" } ] },
  { titre: "Exécution du travail et sécurité", items: [
    { id: "e1", label: "Non-respect de la feuille de route ou des consignes d'intervention" },
    { id: "e2", label: "Intervention non conforme / travail volontairement bâclé" },
    { id: "e3", label: "Non-port des Équipements de Protection Individuelle (EPI) obligatoires" } ] },
  { titre: "Comportement et discipline", items: [
    { id: "c1", label: "Refus d'exécuter une consigne donnée par le chef d'équipe" },
    { id: "c2", label: "Propos irrespectueux, agressifs ou injurieux envers le responsable hiérarchique" },
    { id: "c3", label: "Altercation, insultes ou comportement agressif envers un collègue ou un usager" },
    { id: "c4", label: "Autre manquement" } ] }
];

export const ficheConstat = {
  id: "fiche-constat",
  icone: "⚠️",
  titre: "Fiche de constat d'incident / manquement",
  description: "À transmettre sous 24 h au Responsable d'exploitation.",
  public: "Chefs d'équipe",
  fichier: "Fiche_Constat_Incident",
  sujetMail: "Fiche de constat d'incident / manquement",

  valeursInitiales: () => ({
    date: aujourdhui(), heure: "", lieu: "", vehicule: "",
    agent1: "", agent2: "", temoins: "",
    manquements: [], heureArrivee: "", autreManquement: "",
    description: "", reaction: "", explication: "",
    redacteur: "", dateRedaction: aujourdhui(), refusSigner: false, dateVisa: ""
  }),

  nomFichier: (v) => [v.date, v.agent1].filter(Boolean).join("_"),

  rendreFormulaire(v) {
    const heureArrivee = champ(v, "heureArrivee", "Heure d'arrivée (retard)", { type: "time" });
    const autre = champ(v, "autreManquement", "Précisez l'autre manquement");
    return el("div", {},
      section("1. Identification de l'incident",
        el("div", { class: "fm-grille" }, champ(v, "date", "Date du constat", { type: "date" }), champ(v, "heure", "Heure précise", { type: "time" })),
        champ(v, "lieu", "Lieu / Secteur / Dépôt"),
        champ(v, "vehicule", "Véhicule ou matériel concerné (immatriculation / n°)")),
      section("2. Agent(s) concerné(s) et témoins éventuels",
        champ(v, "agent1", "Nom et prénom de l'agent 1"),
        champ(v, "agent2", "Nom et prénom de l'agent 2 (si équipage)"),
        champ(v, "temoins", "Témoin(s) présent(s) (nom et qualité)")),
      section("3. Nature du manquement constaté",
        ...GROUPES.map((gr) => el("div", { class: "fm-groupe" },
          el("h4", { text: gr.titre }),
          cases(v, "manquements", gr.items))),
        heureArrivee, autre),
      section("4. Description factuelle et brève des faits",
        zone(v, "description", "Faits constatés", { rows: 6,
          aide: "Uniquement les faits constatés et les paroles exactes prononcées le cas échéant, sans jugement personnel." })),
      section("5. Réaction / observations de l'agent (facultatif)",
        choix(v, "reaction", [{ valeur: "reconnait", label: "L'agent reconnaît les faits" }, { valeur: "conteste", label: "L'agent conteste les faits" }], "fc-reaction"),
        zone(v, "explication", "Explication donnée par l'agent sur place", { rows: 3 })),
      section("6. Signatures",
        champ(v, "redacteur", "Rédigé par (nom et prénom du chef d'équipe)"),
        el("div", { class: "fm-grille" }, champ(v, "dateRedaction", "Date de rédaction", { type: "date" }), champ(v, "dateVisa", "Date du visa de l'agent", { type: "date" })),
        caseSimple(v, "refusSigner", "L'agent a refusé de signer le présent constat"),
        el("p", { class: "fm-note", text: "Les signatures et le cadre réservé à la direction restent vides : ils se remplissent à la main après impression." }))
    );
  },

  construire(v) {
    const dateTxt = v.date ? fmtDate(v.date) : "____ / ____ / 20____";
    const heureTxt = v.heure ? fmtHeure(v.heure) : "____ h ____";
    const sel = new Set(v.manquements || []);
    const blocs = [
      banniere("FICHE DE CONSTAT D'INCIDENT / MANQUEMENT"),
      infos([
        ["COLLECTIVITÉ :", ["Ville de Valence"]],
        ["DIRECTION / SERVICE :", ["Direction Domaine Public - Service Propreté Urbaine"]],
        ["TRANSMISSION :", ["Document interne à transmettre sous 24h au Responsable d'exploitation"]]
      ]),
      titre("1. Identification de l'incident"),
      puce(g("Date du constat : "), dateTxt, "\u00A0".repeat(10), g("Heure précise : "), heureTxt),
      puce(g("Lieu / Secteur / Dépôt : "), valeur(v.lieu, 60)),
      puce(g("Véhicule ou matériel concerné (immatriculation / n°) : "), valeur(v.vehicule, 40)),
      titre("2. Agent(s) concerné(s) et témoins éventuels"),
      puce(g("Nom et prénom de l'agent 1 : "), valeur(v.agent1, 50)),
      puce(g("Nom et prénom de l'agent 2 (si équipage) : "), valeur(v.agent2, 50)),
      puce(g("Témoin(s) présent(s) (nom et qualité) : "), valeur(v.temoins, 50)),
      titre("3. Nature du manquement constaté (cocher la ou les cases correspondantes)")
    ];
    // chaque groupe devient une colonne de blocs ; 2 colonnes pour que tout tienne sur la page
    const groupeBlocs = GROUPES.map((gr) => [sousTitre(gr.titre), ...gr.items.map((it) => {
      let runs = [it.label];
      if (it.id === "h1") runs = [`${it.label} (heure d'arrivée : ${v.heureArrivee ? fmtHeure(v.heureArrivee) : "____ h ____"})`];
      if (it.id === "c4") runs = [`Autre manquement : ${valeur(v.autreManquement, 30)}`];
      return caseLigne(sel.has(it.id), ...runs);
    })]);
    blocs.push(colonnes([...groupeBlocs[0], ...groupeBlocs[1]], [...groupeBlocs[2], ...groupeBlocs[3]]));
    blocs.push(
      titre("4. Description factuelle et brève des faits"),
      ligne(i("(Préciser uniquement les faits constatés, les paroles exactes prononcées le cas échéant, sans jugement personnel)")),
      boite(v.description, 4),
      titre("5. Réaction / Observations de l'agent lors du constat (facultatif)"),
      casesInline({ cochee: v.reaction === "reconnait", runs: ["L'agent reconnaît les faits"] }, { cochee: v.reaction === "conteste", runs: ["L'agent conteste les faits"] }),
      ligne("Explication donnée par l'agent sur place :"),
      boite(v.explication, 2),
      titre("6. Signatures et transmission"),
      tableau({
        colonnes: [50, 50],
        entete: [{ t: "Rédigé par (Chef d'équipe)" }, { t: "Visa de l'agent concerné (attestant uniquement de la prise de connaissance)" }],
        lignes: [[
          cellule([ligne(g("Nom et prénom : "), valeur(v.redacteur, 30)), ligne(g("Date : "), v.dateRedaction ? fmtDate(v.dateRedaction) : "____ / ____ / 20____"), ligne(g("Signature :")), ligne(" ")]),
          cellule([caseLigne(v.refusSigner, "L'agent a refusé de signer le présent constat"), ligne(g("Date : "), v.dateVisa ? fmtDate(v.dateVisa) : "____ / ____ / 20____"), ligne(g("Signature :")), ligne(" ")])
        ]]
      }),
      cadre("CADRE RÉSERVÉ À LA DIRECTION / AU RESPONSABLE D'EXPLOITATION", [
        puce("Date de réception : ____ / ____ / 20____" + "\u00A0".repeat(8) + "Visa du Responsable : ________________"),
        ligne(g("Suite donnée :")),
        caseLigne(false, "Classement au dossier de suivi de l'agent"),
        caseLigne(false, "Entretien de recadrage programmé le : ____ / ____ / 20____"),
        caseLigne(false, "Transmission à la DRH pour étude d'une suite disciplinaire")
      ])
    );
    return { enTete: "Fiche de constat d'incident / manquement — Service Propreté Urbaine", blocs };
  }
};
