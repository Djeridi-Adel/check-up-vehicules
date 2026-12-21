// src/js/parc.js
// Parc global de véhicules + suivi des pannes, réparations et jours d'immobilisation.
// Les mêmes fonctions servent aux cellules sanitaires (collection "sanitaires").

import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

import { db } from "./firebase.js";

export const COLLECTIONS = { vehicule: "parc", cellule: "sanitaires" };
const INTERVENTIONS     = "interventions";
const VEHICULES_CHECKUP = "vehicules";

// ============================================
// DATES
// ============================================
export function dateVersISO(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function aujourdhuiISO() {
  return dateVersISO(new Date());
}

function parseISO(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

// Nombre de jours entre deux dates, début et fin inclus
export function joursEntre(debutISO, finISO) {
  return Math.round((parseISO(finISO) - parseISO(debutISO)) / 86400000) + 1;
}

// ============================================
// OBJETS (véhicules du parc / cellules)
// ============================================
export async function listerObjets(type) {
  const snapshot = await getDocs(collection(db, COLLECTIONS[type]));
  return snapshot.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.nom || "").localeCompare(b.nom || ""));
}

export async function obtenirObjet(type, id) {
  const snap = await getDoc(doc(db, COLLECTIONS[type], id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function creerVehicule({ nom, immatriculation, numeroInventaire, type, vehiculeCheckupId }) {
  const ref = await addDoc(collection(db, COLLECTIONS.vehicule), {
    nom,
    immatriculation: immatriculation || "",
    numeroInventaire: numeroInventaire || "",
    type: type || "",
    vehiculeCheckupId: vehiculeCheckupId || null,
    disponible: true,
    immobilisations: [],
    dateAjout: serverTimestamp()
  });
  return ref.id;
}

export async function modifierObjet(type, id, champs) {
  await updateDoc(doc(db, COLLECTIONS[type], id), champs);
}

// Modifie un véhicule du parc et répercute nom / identifiants / type
// sur le véhicule du check-up lié (celui que voient les agents).
// Retourne true (synchronisé), false (échec de synchro) ou null (pas de véhicule lié).
export async function modifierVehicule(objet, { nom, immatriculation, numeroInventaire = "", type }) {
  const champs = { nom, immatriculation, numeroInventaire, type };
  await updateDoc(doc(db, COLLECTIONS.vehicule, objet.id), champs);

  if (!objet.vehiculeCheckupId) return null;

  try {
    await updateDoc(doc(db, VEHICULES_CHECKUP, objet.vehiculeCheckupId), champs);
    return true;
  } catch (e) {
    console.warn("Synchronisation avec le véhicule du check-up impossible :", e);
    return false;
  }
}

// Supprime l'objet et toutes ses pannes/réparations
export async function supprimerObjet(type, id) {
  const interventions = await listerInterventions(id);
  for (const i of interventions) {
    await deleteDoc(doc(db, INTERVENTIONS, i.id));
  }
  await deleteDoc(doc(db, COLLECTIONS[type], id));
}

// ============================================
// IMPORT DEPUIS LA LISTE DU CHECK-UP
// ============================================
export async function importerDepuisCheckup() {
  const [checkup, parc] = await Promise.all([
    getDocs(collection(db, VEHICULES_CHECKUP)),
    listerObjets("vehicule")
  ]);
  const dejaLies = new Set(parc.map((p) => p.vehiculeCheckupId).filter(Boolean));
  let compteur = 0;

  for (const d of checkup.docs) {
    if (dejaLies.has(d.id)) continue;
    const v = d.data();
    const dispo = v.disponible !== false;
    await addDoc(collection(db, COLLECTIONS.vehicule), {
      nom: v.nom || "",
      immatriculation: v.immatriculation || "",
      numeroInventaire: v.numeroInventaire || "",
      type: v.type || "",
      vehiculeCheckupId: d.id,
      disponible: dispo,
      immobilisations: dispo ? [] : [{ debut: aujourdhuiISO(), fin: null }],
      dateAjout: serverTimestamp()
    });
    compteur++;
  }
  return compteur;
}

// Retrouve la fiche du parc liée à un véhicule du check-up
export async function trouverVehiculeParc(vehiculeCheckupId) {
  if (!vehiculeCheckupId) return null;
  const q = query(
    collection(db, COLLECTIONS.vehicule),
    where("vehiculeCheckupId", "==", vehiculeCheckupId)
  );
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;
  const d = snapshot.docs[0];
  return { id: d.id, ...d.data() };
}

// Crée la fiche du parc pour un seul véhicule du check-up
export async function importerUnVehicule(vehiculeCheckupId) {
  const snap = await getDoc(doc(db, VEHICULES_CHECKUP, vehiculeCheckupId));
  if (!snap.exists()) return null;

  const v     = snap.data();
  const dispo = v.disponible !== false;
  const ref   = await addDoc(collection(db, COLLECTIONS.vehicule), {
    nom: v.nom || "",
    immatriculation: v.immatriculation || "",
    numeroInventaire: v.numeroInventaire || "",
    type: v.type || "",
    vehiculeCheckupId,
    disponible: dispo,
    immobilisations: dispo ? [] : [{ debut: aujourdhuiISO(), fin: null }],
    dateAjout: serverTimestamp()
  });
  return { id: ref.id, nom: v.nom || "" };
}

// ============================================
// LIAISON PARC ↔ CHECK-UP
// ============================================

// Normalise un identifiant pour comparer : "Inv.1114", "INV 1114" et "1114" deviennent identiques
export function normaliser(s) {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .replace(/^inv/, "");
}

// Identifiants d'un véhicule : numéro d'inventaire et immatriculation (si renseignés)
function clesIdentification(o) {
  return [o.numeroInventaire, o.immatriculation].map(normaliser).filter(Boolean);
}

// Deux véhicules correspondent si l'un de leurs identifiants est commun
export function correspondent(a, b) {
  const clesB = new Set(clesIdentification(b));
  return clesIdentification(a).some((k) => clesB.has(k));
}

export async function listerVehiculesCheckup() {
  const snapshot = await getDocs(collection(db, VEHICULES_CHECKUP));
  return snapshot.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.nom || "").localeCompare(b.nom || ""));
}

// Véhicules du check-up qui ne sont liés à aucune fiche du parc
export async function listerVehiculesCheckupNonLies() {
  const [checkup, parc] = await Promise.all([listerVehiculesCheckup(), listerObjets("vehicule")]);
  const lies = new Set(parc.map((p) => p.vehiculeCheckupId).filter(Boolean));
  return checkup.filter((c) => !lies.has(c.id));
}

// Lie une fiche du parc à un véhicule du check-up.
// Le parc fait référence : sa disponibilité est répercutée sur le véhicule du check-up.
export async function lierVehicule(parcObjet, checkupId) {
  await updateDoc(doc(db, COLLECTIONS.vehicule, parcObjet.id), { vehiculeCheckupId: checkupId });
  parcObjet.vehiculeCheckupId = checkupId;
  try {
    await updateDoc(doc(db, VEHICULES_CHECKUP, checkupId), { disponible: estDisponible(parcObjet) });
    return true;
  } catch (e) {
    console.warn("Synchronisation de la disponibilité impossible :", e);
    return false;
  }
}

export async function delierVehicule(parcObjet) {
  await updateDoc(doc(db, COLLECTIONS.vehicule, parcObjet.id), { vehiculeCheckupId: null });
  parcObjet.vehiculeCheckupId = null;
}

// Rattrape les fiches existantes : lie celles qui ont un identifiant commun avec un véhicule
// du check-up (s'il n'y en a qu'un). Retourne le nombre de liaisons créées.
export async function lierAutomatiquement() {
  const [checkup, parc] = await Promise.all([listerVehiculesCheckup(), listerObjets("vehicule")]);
  const dejaLies = new Set(parc.map((p) => p.vehiculeCheckupId).filter(Boolean));
  const libres   = checkup.filter((c) => !dejaLies.has(c.id));
  let liaisons   = 0;

  for (const p of parc) {
    if (p.vehiculeCheckupId) continue;
    const candidats = libres.filter((c) => correspondent(p, c));
    if (candidats.length !== 1) continue; // aucune correspondance, ou ambiguë

    await lierVehicule(p, candidats[0].id);
    libres.splice(libres.indexOf(candidats[0]), 1);
    liaisons++;
  }
  return liaisons;
}

// Appelée quand on crée un véhicule dans la liste du check-up :
// vehicule = { numeroInventaire, immatriculation }. Retourne le nom de la fiche liée, ou null.
export async function lierSiCorrespondance(checkupId, vehicule) {
  const parc      = await listerObjets("vehicule");
  const candidats = parc.filter((p) => !p.vehiculeCheckupId && correspondent(p, vehicule));
  if (candidats.length !== 1) return null;

  await lierVehicule(candidats[0], checkupId);
  return candidats[0].nom;
}

// ============================================
// DISPONIBILITÉ ET IMMOBILISATION
// immobilisations = [{ debut: "2026-10-29", fin: "2026-11-03" | null }]
// fin = null → l'objet est encore immobilisé
// ============================================
export function estDisponible(objet) {
  if (objet.disponible !== undefined) return objet.disponible !== false;
  return objet.actif !== false; // anciennes cellules : seul "actif" existe
}

export function immobilisationEnCours(objet) {
  const p = (objet.immobilisations || []).find((p) => !p.fin);
  return p ? p.debut : null;
}

// Total de jours d'immobilisation (sur une année donnée si "annee" est renseignée)
export function joursImmobilises(objet, annee = null) {
  const aujourdhui = aujourdhuiISO();
  let total = 0;

  (objet.immobilisations || []).forEach((p) => {
    let debut = p.debut;
    let fin   = p.fin || aujourdhui;
    if (annee) {
      if (debut < `${annee}-01-01`) debut = `${annee}-01-01`;
      if (fin > `${annee}-12-31`) fin = `${annee}-12-31`;
    }
    if (debut <= fin) total += joursEntre(debut, fin);
  });

  return total;
}

// Passe un objet en disponible / indisponible et tient à jour les périodes
// Prévient l'admin si le statut n'a pas pu être répercuté côté check-up (agents)
export function avertirSiNonSynchronise(periodes) {
  if (periodes.synchro === "non-lie") {
    alert("Statut mis à jour dans le parc, mais ce véhicule n'est lié à aucun véhicule du check-up (numéro d'inventaire ou immatriculation introuvable). Les agents le voient donc encore comme avant.\n\nLie-le avec ✏️ dans la liste du parc.");
  } else if (periodes.synchro === "erreur") {
    alert("Statut mis à jour dans le parc, mais la synchronisation avec le check-up a échoué (voir la console). Réessaie ou préviens-moi.");
  }
}

export async function basculerDisponibilite(type, objet, disponible, dateISO = aujourdhuiISO()) {
  const periodes = (objet.immobilisations || []).map((p) => ({ ...p }));

  if (!disponible) {
    if (!periodes.some((p) => !p.fin)) periodes.push({ debut: dateISO, fin: null });
  } else {
    const ouverte = periodes.find((p) => !p.fin);
    if (ouverte) ouverte.fin = dateISO;
  }

  const champs = { disponible, immobilisations: periodes };
  // Cellules : "actif" est le champ lu par l'app agent
  if (type === "cellule") champs.actif = disponible;

  await updateDoc(doc(db, COLLECTIONS[type], objet.id), champs);

  // Synchronise avec le véhicule du check-up (grisé côté agent)
  // Résultat consultable par l'appelant : periodes.synchro = "ok" | "non-lie" | "erreur" | "sans-objet"
  let synchro = "sans-objet";
  if (type === "vehicule") {
    synchro = "ok";
    let checkupId = objet.vehiculeCheckupId;

    // Pas encore lié : on tente la liaison automatique (même numéro d'inventaire / immatriculation)
    if (!checkupId) {
      try {
        const candidats = (await listerVehiculesCheckup()).filter((c) => correspondent(objet, c));
        if (candidats.length === 1) {
          checkupId = candidats[0].id;
          await updateDoc(doc(db, COLLECTIONS.vehicule, objet.id), { vehiculeCheckupId: checkupId });
          objet.vehiculeCheckupId = checkupId;
        }
      } catch (e) {
        console.warn("Liaison automatique impossible :", e);
      }
    }

    if (!checkupId) {
      synchro = "non-lie";
    } else {
      try {
        await updateDoc(doc(db, VEHICULES_CHECKUP, checkupId), { disponible });
      } catch (e) {
        console.warn("Synchronisation avec le véhicule du check-up impossible :", e);
        synchro = "erreur";
      }
    }
  }
  periodes.synchro = synchro;

  return periodes;
}

// ============================================
// PANNES ET RÉPARATIONS
// nature : "panne" | "reparation"
// ============================================
export async function ajouterIntervention({ type, objetId, nature, date, description, extra = {} }) {
  const ref = await addDoc(collection(db, INTERVENTIONS), {
    typeObjet: type,
    objetId,
    nature,
    date,
    description: description || "",
    dateCreation: serverTimestamp(),
    ...extra
  });
  return ref.id;
}

export async function listerInterventions(objetId) {
  const q = query(collection(db, INTERVENTIONS), where("objetId", "==", objetId));
  const snapshot = await getDocs(q);
  return snapshot.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function listerToutesInterventions() {
  const snapshot = await getDocs(collection(db, INTERVENTIONS));
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function supprimerIntervention(id) {
  await deleteDoc(doc(db, INTERVENTIONS, id));
}

// Marque une panne comme réparée à une date donnée
export async function marquerReparee(id, dateReparation, noteReparation = "") {
  await updateDoc(doc(db, INTERVENTIONS, id), {
    reparee: true,
    dateReparation,
    noteReparation
  });
}

// Annule la réparation (la panne redevient "en cours")
export async function rouvrirPanne(id) {
  await updateDoc(doc(db, INTERVENTIONS, id), {
    reparee: false,
    dateReparation: null,
    noteReparation: ""
  });
}