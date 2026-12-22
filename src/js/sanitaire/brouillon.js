// src/js/sanitaire/brouillon.js
// Brouillon d'un contrôle en cours (IndexedDB) : survit au rechargement de la page.
// Si l'agent part prendre sa photo / nettoyer et que le navigateur recharge la page
// à son retour, il reprend exactement où il en était.

const BROUILLON_DB  = 'controle-brouillon';
const BROUILLON_KEY = 'courant';
export const BROUILLON_VALIDITE_MS = 12 * 60 * 60 * 1000; // 12 h

function ouvrirBrouillonDB() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(BROUILLON_DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('b');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export async function ecrireBrouillon(donnees) {
  try {
    const base = await ouvrirBrouillonDB();
    base.transaction('b', 'readwrite').objectStore('b').put({ ...donnees, ts: Date.now() }, BROUILLON_KEY);
  } catch (e) { console.warn('Brouillon non sauvegardé', e); }
}

export async function effacerBrouillon() {
  try {
    const base = await ouvrirBrouillonDB();
    base.transaction('b', 'readwrite').objectStore('b').delete(BROUILLON_KEY);
  } catch (e) { /* sans importance */ }
}

export async function lireBrouillon() {
  try {
    const base = await ouvrirBrouillonDB();
    return await new Promise((resolve) => {
      const r = base.transaction('b').objectStore('b').get(BROUILLON_KEY);
      r.onsuccess = () => resolve(r.result || null);
      r.onerror = () => resolve(null);
    });
  } catch (e) { return null; }
}

