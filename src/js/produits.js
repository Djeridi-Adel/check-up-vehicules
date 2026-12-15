// src/js/produits.js
// Module partagé pour la gestion des fiches produits (fiches techniques + FDS)
// Utilisé par sanitaires-produits-admin.html (CRUD) et sanitaires-fds.html (consultation agent)

import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDocs,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

import { db } from "./firebase.js";
import { uploadFichier } from "./utils/cloudinary.js";

// --- Listes de référence (menu déroulant / checkboxes) ---
export const NATURES_PRODUIT = [
  "Détergent",
  "Désinfectant",
  "Détartrant",
  "Savon",
  "Dégraissant",
  "Autre"
];

export const EPI_DISPONIBLES = [
  "Gants nitrile",
  "Lunettes de protection",
  "Masque",
  "Autre"
];

const PRODUITS_COLLECTION = "produits";

/**
 * Upload un fichier (PDF fiche technique ou FDS) vers Cloudinary
 * @param {File} file
 * @returns {Promise<string>} URL sécurisée du fichier hébergé
 */
export const uploadFichierProduit = uploadFichier;

/**
 * Crée une nouvelle fiche produit
 * @param {Object} produit { nom, nature, epiRecommandes: string[], ficheTechniqueUrl, fdsUrl }
 */
export async function creerProduit(produit) {
  const docRef = await addDoc(collection(db, PRODUITS_COLLECTION), {
    ...produit,
    dateAjout: serverTimestamp(),
    dateMiseAJour: serverTimestamp()
  });
  return docRef.id;
}

/**
 * Met à jour une fiche produit existante
 */
export async function modifierProduit(produitId, champsMisAJour) {
  const produitRef = doc(db, PRODUITS_COLLECTION, produitId);
  await updateDoc(produitRef, {
    ...champsMisAJour,
    dateMiseAJour: serverTimestamp()
  });
}

/**
 * Supprime une fiche produit
 * (Note : ne supprime pas automatiquement les fichiers sur Cloudinary)
 */
export async function supprimerProduit(produitId) {
  await deleteDoc(doc(db, PRODUITS_COLLECTION, produitId));
}

/**
 * Récupère tous les produits, triés par nom
 */
export async function listerProduits() {
  const q = query(collection(db, PRODUITS_COLLECTION), orderBy("nom", "asc"));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}