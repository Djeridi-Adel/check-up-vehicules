// src/js/sanitaire/passages.js
// Passages par cellule sanitaire et cycles de remise à zéro (4h00 / 12h00).
// Collection "passages" : un document par cellule { dates: [Timestamp, …] }

import { db } from '../firebase.js';
import { collection, getDocs, getDoc, setDoc, doc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

let passagesParSite = {}; // { siteId: [Date, …] }
const NB_PASSAGES_GARDES = 8;

export function debutCycle(maintenant = new Date()) {
  const d = new Date(maintenant);
  const h = d.getHours();
  if (h >= 12) d.setHours(12, 0, 0, 0);
  else if (h >= 4) d.setHours(4, 0, 0, 0);
  else { d.setDate(d.getDate() - 1); d.setHours(12, 0, 0, 0); }
  return d;
}

export async function chargerPassages() {
  try {
    const snap = await getDocs(collection(db, 'passages'));
    passagesParSite = {};
    snap.forEach((d) => {
      passagesParSite[d.id] = (d.data().dates || []).map((t) => (t.toDate ? t.toDate() : new Date(t)));
    });
  } catch (e) {
    console.warn('Passages non chargés', e);
    passagesParSite = {};
  }
}

export async function enregistrerPassage(siteId) {
  try {
    const ref = doc(db, 'passages', siteId);
    const existant = await getDoc(ref);
    const dates = existant.exists() ? (existant.data().dates || []) : [];
    dates.push(new Date());
    await setDoc(ref, { dates: dates.slice(-NB_PASSAGES_GARDES) });
    passagesParSite[siteId] = dates.slice(-NB_PASSAGES_GARDES).map((t) => (t.toDate ? t.toDate() : t));
  } catch (e) { console.warn('Passage non enregistré', e); }
}

export function formaterDernier(date) {
  const jour = date.toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' });
  const heure = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return `${jour} à ${heure}`;
}

// Dates de passage connues pour une cellule (les plus anciennes d'abord n'est pas garanti : trier côté appelant)
export function passagesDe(siteId) { return passagesParSite[siteId] || []; }
