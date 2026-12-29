// src/js/admin/formulaires/compte-rendu.js
// Compte rendu d'entretien de recadrage.

import { banniere, infos, titre, ligne, puce, caseLigne, tableau, cellule, g, i,
  fmtDate, valeur, accord, aujourdhui, paragraphes } from "./modele.js";
import { el, section, champ, zone, civilite, caseSimple, choix, liste } from "./ui.js";

export const compteRendu = {
  id: "compte-rendu-recadrage",
  icone: "🗣️",
  titre: "Compte rendu d'entretien de recadrage",
  description: "Versé au dossier administratif de l'agent, signé en deux exemplaires.",
  public: "Responsable d'exploitation uniquement",
  fichier: "Compte_Rendu_Recadrage",
  sujetMail: "Compte rendu d'entretien de recadrage",

  valeursInitiales: () => ({
    dateEntretien: aujourdhui(),
    civilite: "M.", agentNom: "", grade: "",
    encadrant1Civ: "M.", encadrant1: "", qualite1: "Responsable d'exploitation",
    encadrant2Civ: "M.", encadrant2: "",
    faits: [{ date: "", heure: "", description: "" }],
    precedentes: false, precedentesType: "orales", precedentesDate: "",
    explications: "", difficultes: "",
    noteService: "",
    objectifs: [{ texte: "" }],
    delaiSuivi: "", responsable: "", dateLu: "", refusSigner: false, temoin: ""
  }),

  nomFichier: (v) => [v.dateEntretien, v.agentNom].filter(Boolean).join("_"),

  rendreFormulaire(v) {
    return el("div", {},
      section("Entretien",
        champ(v, "dateEntretien", "Date de l'entretien", { type: "date" })),
      section("1. Participants",
        el("div", { class: "fm-grille" }, civilite(v, "civilite", "Agent concerné"), champ(v, "agentNom", "Nom et prénom de l'agent"), champ(v, "grade", "Grade")),
        el("div", { class: "fm-grille" }, civilite(v, "encadrant1Civ", "Encadrant présent"), champ(v, "encadrant1", "Nom et prénom"), champ(v, "qualite1", "Qualité")),
        el("div", { class: "fm-grille" }, civilite(v, "encadrant2Civ", "2e encadrant (facultatif)"), champ(v, "encadrant2", "Nom et prénom (chef d'équipe)"))),
      section("2. Rappel factuel des manquements constatés",
        liste(v, "faits", {
          modele: () => ({ date: "", heure: "", description: "" }), ajout: "+ Ajouter un fait", min: 1,
          rendreItem: (f, idx) => el("div", {},
            el("div", { class: "fm-grille" }, champ(f, "date", `Fait n° ${idx + 1} — date`, { type: "date" }), champ(f, "heure", "Heure", { type: "time" })),
            zone(f, "description", "Description précise du fait", { rows: 3,
              placeholder: "ex : prise de pause non autorisée à [lieu] en dehors du créneau défini, constatée par M. X selon fiche de constat du [date]" }))
        }),
        caseSimple(v, "precedentes", "Rappeler que ces faits s'inscrivent dans la continuité de précédentes observations restées sans effet durable"),
        choix(v, "precedentesType", [{ valeur: "orales", label: "orales" }, { valeur: "écrites", label: "écrites" }, { valeur: "orales et écrites", label: "orales et écrites" }], "cr-prec"),
        champ(v, "precedentesDate", "Date des observations écrites (facultatif)", { type: "date" })),
      section("3. Explications et observations de l'agent",
        zone(v, "explications", "Réponses de l'agent (résumé objectif)", { rows: 4,
          placeholder: "ex : L'agent a reconnu la prise de pause hors créneau en invoquant une fatigue passagère…" }),
        zone(v, "difficultes", "Demande ou difficulté matérielle exprimée par l'agent (facultatif)", { rows: 2 })),
      section("4. Rappel des obligations et attentes de la hiérarchie",
        champ(v, "noteService", "Date de la note de service citée", { type: "date" }),
        el("p", { class: "fm-note", text: "Les trois rappels d'obligations (horaires, matériel, autorité hiérarchique) sont repris tels quels dans le document." }),
        liste(v, "objectifs", {
          modele: () => ({ texte: "" }), ajout: "+ Ajouter un objectif", min: 1,
          rendreItem: (o, idx) => champ(o, "texte", `Objectif de redressement n° ${idx + 1}`,
            { placeholder: "ex : Respecter 100 % des créneaux horaires de travail et de pause dès le lendemain" })
        }),
        champ(v, "delaiSuivi", "Point d'étape dans un délai de", { placeholder: "ex : 15 jours, 1 mois" })),
      section("Signatures",
        champ(v, "responsable", "Responsable d'exploitation (nom, prénom)"),
        champ(v, "dateLu", "Date de « Lu et pris connaissance »", { type: "date" }),
        caseSimple(v, "refusSigner", "L'agent a refusé de signer (en présence d'un témoin)"),
        champ(v, "temoin", "Nom du témoin (si refus de signer)"),
        el("p", { class: "fm-note", text: "Les signatures se font à la main après impression." }))
    );
  },

  construire(v) {
    const civ = v.civilite || "M.";
    const e = accord(civ);
    const agent = `${civ} ${valeur(v.agentNom, 24)}`;
    const date = v.dateEntretien ? fmtDate(v.dateEntretien) : valeur("", 20);
    const faits = (v.faits || []).filter((f) => f.date || f.heure || (f.description || "").trim());
    const objectifs = (v.objectifs || []).map((o) => (o.texte || "").trim()).filter(Boolean);

    const blocs = [
      banniere("COMPTE RENDU D'ENTRETIEN DE RECADRAGE"),
      infos([
        ["COLLECTIVITÉ / ÉTABLISSEMENT :", ["Ville de Valence"]],
        ["DIRECTION / SERVICE :", ["Direction Domaine Public - Service Propreté Urbaine"]],
        ["DATE :", [date]],
        ["OBJET :", [`Compte rendu de l'entretien de recadrage du ${date}`]]
      ]),
      titre("1. Participants à l'entretien"),
      puce(g("Agent concerné : "), `${agent}, Grade : ${valeur(v.grade, 20)}, affecté${e} au service Propreté Urbaine`),
      puce(g("Encadrant(s) présent(s) : "),
        `${v.encadrant1Civ || "M."} ${valeur(v.encadrant1, 24)}, Qualité : ${valeur(v.qualite1, 24)}` +
        ((v.encadrant2 || "").trim() ? ` et ${v.encadrant2Civ || "M."} ${v.encadrant2.trim()}, Chef d'équipe` : " et éventuellement M./Mme ……………, Chef d'équipe")),
      titre("2. Rappel factuel des manquements constatés"),
      ligne(`Le présent entretien a été organisé à la suite des faits suivants, constatés dans l'exercice des fonctions de ${agent} :`)
    ];
    (faits.length ? faits : [{ date: "", heure: "", description: "" }]).forEach((f) => {
      const h = f.heure ? f.heure.replace(":", " h ") : "…… h ……";
      blocs.push(puce(g(`Le ${f.date ? fmtDate(f.date) : "……………"} à ${h} : `)));
      blocs.push(ligne(...paragraphes(f.description).flatMap((p, idx) => (idx ? ["\n", p] : [p])), (f.description || "").trim() ? "" : valeur("", 70)));
    });
    if (v.precedentes) {
      blocs.push(ligne(i(`Il a été rappelé à l'agent que ces faits s'inscrivent dans la continuité de précédentes observations ${v.precedentesType || "orales"}${v.precedentesDate ? ` en date du ${fmtDate(v.precedentesDate)}` : ""} restées sans effet durable.`)));
    }
    blocs.push(
      titre("3. Explications et observations de l'agent"),
      ligne(`Invité${e} à s'exprimer sur chacun des points évoqués ci-dessus, ${agent} a apporté les éléments suivants :`)
    );
    const expl = paragraphes(v.explications);
    if (expl.length) expl.forEach((p) => blocs.push(puce(p))); else blocs.push(puce(valeur("", 80)));
    const diff = paragraphes(v.difficultes);
    if (diff.length) diff.forEach((p) => blocs.push(puce(g("Demande ou difficulté exprimée : "), p)));
    else blocs.push(puce(valeur("", 80)));
    blocs.push(
      titre("4. Rappel des obligations professionnelles et attentes de la hiérarchie"),
      ligne(`La hiérarchie a rappelé à ${agent} les règles applicables au sein du service, telles que précisées dans la note de service du ${v.noteService ? fmtDate(v.noteService) : "……………"} et le Code général de la fonction publique :`),
      puce(g("1. Respect strict des horaires et des pauses : "), "Les pauses doivent impérativement être prises aux heures prévues par le règlement du service. Tout arrêt non autorisé est proscrit."),
      puce(g("2. Entretien rigoureux du matériel et des véhicules : "), "Le contrôle au départ, le nettoyage complet du véhicule en fin de poste et le signalement immédiat de toute casse ou anomalie sont obligatoires."),
      puce(g("3. Respect de l'autorité hiérarchique et des collègues : "), "Les consignes des chefs d'équipe doivent être appliquées sans contestation sur le terrain, dans un climat de respect mutuel et de courtoisie."),
      ligne(g("Objectifs de redressement attendus immédiatement :"))
    );
    if (objectifs.length) objectifs.forEach((o, idx) => blocs.push(puce(i(o + (idx < objectifs.length - 1 ? " ;" : ".")))));
    else blocs.push(puce(valeur("", 80)), puce(valeur("", 80)));
    blocs.push(
      ligne(g(`Suivi : Un point d'étape sera effectué dans un délai de ${valeur(v.delaiSuivi, 14)} afin d'évaluer l'évolution de la manière de servir de l'agent.`)),
      titre("5. Suites envisagées en cas de récidive"),
      ligne(`${agent} a été informé${e} que le présent compte rendu sera versé à son dossier administratif individuel.`),
      ligne(`Il lui a été clairement indiqué qu'en l'absence d'amélioration immédiate ou en cas de nouveau manquement à ses obligations professionnelles, l'autorité territoriale engagera une procédure disciplinaire à son encontre.`),
      ligne(g(`Fait à Valence, en deux exemplaires originaux, le ${date}`)),
      tableau({
        colonnes: [45, 55],
        entete: [{ t: "Signature du Responsable d'exploitation" }, { t: "Signature de l'agent (précédée de « Lu et pris connaissance le " + (v.dateLu ? fmtDate(v.dateLu) : "[Date]") + " »)" }],
        lignes: [[
          cellule([ligne(valeur(v.responsable, 24)), ligne(" "), ligne(" "), ligne(" ")]),
          cellule([ligne(i("La signature atteste uniquement de la remise du document.")),
            caseLigne(v.refusSigner, `L'agent a refusé de signer (en présence d'un témoin${(v.temoin || "").trim() ? " : " + v.temoin.trim() : ""})`), ligne(" "), ligne(" ")])
        ]]
      })
    );
    return { enTete: "Compte rendu d'entretien de recadrage — Service Propreté Urbaine", blocs };
  }
};
