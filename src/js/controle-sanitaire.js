// src/js/controle-sanitaire.js

import { db } from './firebase.js';
import { listerSitesActifs } from './sites-sanitaires.js';
import {
  collection,
  addDoc,
  serverTimestamp,
  getDocs,
  getDoc,
  setDoc,
  doc
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// ============================================
// CONFIGURATION CLOUDINARY
// ============================================
const CLOUDINARY_CONFIG = {
  cloudName: "dpyfeif48",
  uploadPreset: "ocgjzqqe"
};

// ============================================
// RÉFÉRENCES DOM
// ============================================
const stepSite         = document.getElementById('step-site');
const stepPhotoAvant    = document.getElementById('step-photo-avant');
const stepChecklist     = document.getElementById('step-checklist');
const stepPhotoApres    = document.getElementById('step-photo-apres');
const stepConfirmation  = document.getElementById('step-confirmation');

const listeSites        = document.getElementById('liste-sites');
const checklistListe     = document.getElementById('checklist-liste');
const checklistTitre     = document.getElementById('checklist-titre');
const headerTitle        = document.getElementById('header-title');

const inputPhotoAvant    = document.getElementById('input-photo-avant');
const previewPhotoAvant  = document.getElementById('preview-photo-avant');
const btnPhotoAvantSuivant = document.getElementById('btn-photo-avant-suivant');
const btnPhotoAvantRetour  = document.getElementById('btn-photo-avant-retour');

const inputPhotoApres     = document.getElementById('input-photo-apres');
const previewPhotoApres   = document.getElementById('preview-photo-apres');
const btnPhotoApresSuivant = document.getElementById('btn-photo-apres-suivant');
const btnPhotoApresRetour = document.getElementById('btn-photo-apres-retour');

const stepDysfonctionnements   = document.getElementById('step-dysfonctionnements');
const dysfonctionnementsListe  = document.getElementById('dysfonctionnements-liste');
const dysfonctionnementForm    = document.getElementById('dysfonctionnement-form');
const btnOuvrirDysfonctionnement = document.getElementById('btn-ouvrir-dysfonctionnement');
const btnAnnulerDysfonctionnement = document.getElementById('btn-annuler-dysfonctionnement');
const btnValiderDysfonctionnement = document.getElementById('btn-valider-dysfonctionnement');
const inputDysfonctionnementDesc  = document.getElementById('dysfonctionnement-description');
const inputDysfonctionnementPhoto = document.getElementById('dysfonctionnement-photo');
const previewDysfonctionnementPhoto = document.getElementById('dysfonctionnement-photo-preview');
const btnDysfonctionnementsRetour = document.getElementById('btn-dysfonctionnements-retour');
const btnEnvoyer          = document.getElementById('btn-envoyer');

const btnChecklistRetour  = document.getElementById('btn-checklist-retour');
const btnChecklistSuivant = document.getElementById('btn-checklist-suivant');

const btnRetour  = document.getElementById('btn-retour');
const btnNouveau = document.getElementById('btn-nouveau');
const recapSite  = document.getElementById('recap-site');
const recapHeure = document.getElementById('recap-heure');

// ============================================
// STATE
// ============================================
// Plus d'identification par adresse mail : on purge l'ancienne valeur restée sur les téléphones
try { localStorage.removeItem('agent-mail'); } catch (e) { /* ignoré */ }
const agentMail = null;
let siteSelectionne = null;
let photoAvantFile = null;
let photoApresFile = null;
let resultats = {}; // { itemId: { label, type, statut, detail, photo } }
let dysfonctionnements = []; // [{ description, photoFile, photoUrl }]
let dysfonctionnementPhotoEnCours = null;



// ============================================
// CELLULES « FAITES » (cycles 4h00 / 12h00)
// Collection "passages" : un document par cellule { dates: [Timestamp, …] }
// ============================================
let passagesParSite = {}; // { siteId: [Date, …] }
const NB_PASSAGES_GARDES = 8;

function debutCycle(maintenant = new Date()) {
  const d = new Date(maintenant);
  const h = d.getHours();
  if (h >= 12) d.setHours(12, 0, 0, 0);
  else if (h >= 4) d.setHours(4, 0, 0, 0);
  else { d.setDate(d.getDate() - 1); d.setHours(12, 0, 0, 0); }
  return d;
}

async function chargerPassages() {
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

async function enregistrerPassage(siteId) {
  try {
    const ref = doc(db, 'passages', siteId);
    const existant = await getDoc(ref);
    const dates = existant.exists() ? (existant.data().dates || []) : [];
    dates.push(new Date());
    await setDoc(ref, { dates: dates.slice(-NB_PASSAGES_GARDES) });
    passagesParSite[siteId] = dates.slice(-NB_PASSAGES_GARDES).map((t) => (t.toDate ? t.toDate() : t));
  } catch (e) { console.warn('Passage non enregistré', e); }
}

function formaterDernier(date) {
  const jour = date.toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' });
  const heure = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return `${jour} à ${heure}`;
}

function rendreSites() {
  if (!sitesCache.length) return;
  const debut = debutCycle();
  listeSites.innerHTML = '';
  sitesCache.forEach((site) => {
    const dates = (passagesParSite[site.id] || []).slice().sort((a, b) => a - b);
    const dernier = dates[dates.length - 1] || null;
    const nbCycle = dates.filter((d) => d >= debut).length;

    const card = document.createElement('div');
    card.className = 'vehicule-card' + (nbCycle ? ' site-faite' : '');
    const etat = nbCycle
      ? `<span class="site-badge">✓ Fait${nbCycle > 1 ? ` ${nbCycle} fois` : ''}</span>`
      : '';
    const dernierTxt = dernier
      ? `Dernier contrôle : ${formaterDernier(dernier)}`
      : 'Jamais contrôlée';
    card.innerHTML = `
      <div class="vehicule-icon">🚻</div>
      <div class="vehicule-info">
        <h3>${site.nom} ${etat}</h3>
        <p>${site.adresse || ''}</p>
        <p class="site-dernier">${dernierTxt}</p>
      </div>
    `;
    card.addEventListener('click', () => selectionnerSite(site));
    listeSites.appendChild(card);
  });
}

// Style local (déplaçable dans le CSS si tu préfères)
const styleSites = document.createElement('style');
styleSites.textContent = `
  .vehicule-card.site-faite { opacity: .55; background: #f1f1f1; }
  .site-badge { display:inline-block; margin-left:6px; padding:2px 8px; border-radius:10px;
    background:#e6f4ea; color:#1e7e34; font-size:.75rem; font-weight:600; vertical-align:middle; }
  .site-dernier { font-size:.8rem; color:#666; margin-top:2px; }
`;
document.head.appendChild(styleSites);

// Remise à jour : retour sur la page, et franchissement de 4h / 12h page ouverte
document.addEventListener('visibilitychange', async () => {
  if (!document.hidden && stepSite.classList.contains('active')) { await chargerPassages(); rendreSites(); }
});
window.addEventListener('pageshow', async (e) => {
  if (e.persisted) { await chargerPassages(); rendreSites(); }
});
setInterval(() => { if (stepSite.classList.contains('active')) rendreSites(); }, 60 * 1000);

// ============================================
// BROUILLON (survit au rechargement de la page)
// Si l'agent part prendre sa photo / nettoyer et que le navigateur recharge
// la page à son retour, il reprend exactement où il en était.
// ============================================
const BROUILLON_DB  = 'controle-brouillon';
const BROUILLON_KEY = 'courant';
const BROUILLON_VALIDITE_MS = 12 * 60 * 60 * 1000; // 12 h
let sitesCache = [];

// Photo : le téléphone propose appareil photo OU galerie
[inputPhotoAvant, inputPhotoApres, inputDysfonctionnementPhoto].forEach((i) => i.removeAttribute('capture'));

function ouvrirBrouillonDB() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(BROUILLON_DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('b');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function sauverBrouillon() {
  try {
    const etape = document.querySelector('.step.active')?.id;
    if (!siteSelectionne || !etape || etape === 'step-site' || etape === 'step-confirmation') return;
    const base = await ouvrirBrouillonDB();
    base.transaction('b', 'readwrite').objectStore('b').put({
      siteId: siteSelectionne.id,
      etape,
      checklistIndex,
      photoAvantFile,
      photoApresFile,
      resultats,
      dysfonctionnements: dysfonctionnements.map(({ description, photoFile }) => ({ description, photoFile })),
      ts: Date.now()
    }, BROUILLON_KEY);
  } catch (e) { console.warn('Brouillon non sauvegardé', e); }
}

async function effacerBrouillon() {
  try {
    const base = await ouvrirBrouillonDB();
    base.transaction('b', 'readwrite').objectStore('b').delete(BROUILLON_KEY);
  } catch (e) { /* sans importance */ }
}

async function lireBrouillon() {
  try {
    const base = await ouvrirBrouillonDB();
    return await new Promise((resolve) => {
      const r = base.transaction('b').objectStore('b').get(BROUILLON_KEY);
      r.onsuccess = () => resolve(r.result || null);
      r.onerror = () => resolve(null);
    });
  } catch (e) { return null; }
}

function montrerPreview(img, file) {
  img.src = URL.createObjectURL(file);
  img.classList.add('visible');
}

async function restaurerBrouillon() {
  const b = await lireBrouillon();
  if (!b) return;
  const site = sitesCache.find((x) => x.id === b.siteId);
  if (!site || Date.now() - b.ts > BROUILLON_VALIDITE_MS) { effacerBrouillon(); return; }

  siteSelectionne = site;
  photoAvantFile = b.photoAvantFile || null;
  photoApresFile = b.photoApresFile || null;
  resultats = b.resultats || {};
  dysfonctionnements = (b.dysfonctionnements || []).map((d) => ({
    ...d,
    previewUrl: d.photoFile ? URL.createObjectURL(d.photoFile) : null
  }));
  headerTitle.textContent = site.nom;
  if (photoAvantFile) montrerPreview(previewPhotoAvant, photoAvantFile);
  if (photoApresFile) montrerPreview(previewPhotoApres, photoApresFile);

  if (b.etape === 'step-checklist') {
    afficherChecklist();
    checklistIndex = b.checklistIndex || 0;
    afficherPointChecklist();
    showStep(stepChecklist);
  } else if (b.etape === 'step-photo-apres') {
    showStep(stepPhotoApres);
  } else if (b.etape === 'step-dysfonctionnements') {
    afficherDysfonctionnements();
    showStep(stepDysfonctionnements);
  } else {
    showStep(stepPhotoAvant);
  }
}

// Sauvegarde automatique : après chaque saisie, et aussitôt que l'app passe en arrière-plan
let minuteurBrouillon = null;
const planifierBrouillon = () => { clearTimeout(minuteurBrouillon); minuteurBrouillon = setTimeout(sauverBrouillon, 400); };
['change', 'input', 'click'].forEach((ev) => document.addEventListener(ev, planifierBrouillon));
document.addEventListener('visibilitychange', () => { if (document.hidden) sauverBrouillon(); });
window.addEventListener('pagehide', sauverBrouillon);

// ============================================
// NAVIGATION
// ============================================
function showStep(step) {
  document.querySelectorAll('.step').forEach(s => s.classList.remove('active'));
  step.classList.add('active');
  window.scrollTo(0, 0);
}

// ============================================
// CHARGEMENT DES CELLULES
// ============================================
async function chargerSites() {
  try {
    const sites = await listerSitesActifs();
    sitesCache = sites;

    if (sites.length === 0) {
      listeSites.innerHTML = `<p class="loading">Aucune cellule configurée.<br>Contacte l'administrateur.</p>`;
      return;
    }

    await chargerPassages();
    rendreSites();
  } catch (err) {
    console.error(err);
    listeSites.innerHTML = `<p class="loading">Erreur de chargement.<br>Vérifie ta connexion.</p>`;
  }
}

function selectionnerSite(site) {
  siteSelectionne = site;
  photoAvantFile = null;
  photoApresFile = null;
  resultats = {};
  dysfonctionnements = [];
  previewPhotoAvant.classList.remove('visible');
  previewPhotoApres.classList.remove('visible');
  headerTitle.textContent = site.nom;
  showStep(stepPhotoAvant);
}

// ============================================
// PHOTO AVANT / APRÈS
// ============================================
inputPhotoAvant.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  photoAvantFile = file;
  const reader = new FileReader();
  reader.onload = (ev) => {
    previewPhotoAvant.src = ev.target.result;
    previewPhotoAvant.classList.add('visible');
  };
  reader.readAsDataURL(file);
});

inputPhotoApres.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  photoApresFile = file;
  const reader = new FileReader();
  reader.onload = (ev) => {
    previewPhotoApres.src = ev.target.result;
    previewPhotoApres.classList.add('visible');
  };
  reader.readAsDataURL(file);
});

btnPhotoApresSuivant.addEventListener('click', () => {
  if (!photoApresFile) {
    alert('Merci de prendre une photo avant de continuer.');
    return;
  }
  afficherDysfonctionnements();
  showStep(stepDysfonctionnements);
});

btnPhotoApresRetour.addEventListener('click', () => {
  showStep(stepChecklist);
});

// ============================================
// DYSFONCTIONNEMENTS
// ============================================
function afficherDysfonctionnements() {
  rendreListeDysfonctionnements();
}

function rendreListeDysfonctionnements() {
  if (dysfonctionnements.length === 0) {
    dysfonctionnementsListe.innerHTML = '';
    return;
  }
  dysfonctionnementsListe.innerHTML = dysfonctionnements.map((d, index) => `
    <div class="dysfonctionnement-card">
      ${d.previewUrl ? `<img src="${d.previewUrl}" class="dysfonctionnement-thumb" alt="Photo">` : ''}
      <p>${d.description}</p>
      <button type="button" class="btn-remove-photo visible" data-index="${index}">✕</button>
    </div>
  `).join('');

  dysfonctionnementsListe.querySelectorAll('.btn-remove-photo').forEach((btn) => {
    btn.addEventListener('click', () => {
      dysfonctionnements.splice(Number(btn.dataset.index), 1);
      rendreListeDysfonctionnements();
    });
  });
}

btnOuvrirDysfonctionnement.addEventListener('click', () => {
  dysfonctionnementForm.classList.remove('hidden');
  btnOuvrirDysfonctionnement.classList.add('hidden');
});

btnAnnulerDysfonctionnement.addEventListener('click', () => {
  inputDysfonctionnementDesc.value = '';
  inputDysfonctionnementPhoto.value = '';
  previewDysfonctionnementPhoto.classList.remove('visible');
  dysfonctionnementPhotoEnCours = null;
  dysfonctionnementForm.classList.add('hidden');
  btnOuvrirDysfonctionnement.classList.remove('hidden');
});

inputDysfonctionnementPhoto.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  dysfonctionnementPhotoEnCours = file;
  const reader = new FileReader();
  reader.onload = (ev) => {
    previewDysfonctionnementPhoto.src = ev.target.result;
    previewDysfonctionnementPhoto.classList.add('visible');
  };
  reader.readAsDataURL(file);
});

btnValiderDysfonctionnement.addEventListener('click', () => {
  const description = inputDysfonctionnementDesc.value.trim();
  if (!description) {
    alert('Merci de décrire le dysfonctionnement.');
    return;
  }

  dysfonctionnements.push({
    description,
    photoFile: dysfonctionnementPhotoEnCours,
    previewUrl: dysfonctionnementPhotoEnCours ? previewDysfonctionnementPhoto.src : null
  });

  inputDysfonctionnementDesc.value = '';
  inputDysfonctionnementPhoto.value = '';
  previewDysfonctionnementPhoto.classList.remove('visible');
  dysfonctionnementPhotoEnCours = null;
  dysfonctionnementForm.classList.add('hidden');
  btnOuvrirDysfonctionnement.classList.remove('hidden');

  rendreListeDysfonctionnements();
});

btnDysfonctionnementsRetour.addEventListener('click', () => {
  showStep(stepPhotoApres);
});

btnPhotoAvantSuivant.addEventListener('click', () => {
  if (!photoAvantFile) {
    alert('Merci de prendre une photo avant de continuer.');
    return;
  }
  afficherChecklist();
  showStep(stepChecklist);
});

btnPhotoAvantRetour.addEventListener('click', () => {
  showStep(stepSite);
});

// ============================================
// AFFICHAGE DE LA CHECKLIST (un point à la fois)
// ============================================
let checklistIndex = 0;

function slugify(str) {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9-]/g, '');
}

function afficherChecklist() {
  checklistTitre.textContent = `Checklist — ${siteSelectionne.nom}`;
  checklistIndex = 0;
  afficherPointChecklist();
}

function afficherPointChecklist() {
  const items = siteSelectionne.checklist || [];

  if (items.length === 0) {
    checklistListe.innerHTML = `<p class="loading">Aucun point de contrôle configuré pour cette cellule.</p>`;
    document.getElementById('checklist-progress').textContent = '';
    return;
  }

  const item = items[checklistIndex];
  const itemId = slugify(item.id || item.label);

  document.getElementById('checklist-progress').textContent =
    `Point ${checklistIndex + 1} / ${items.length}`;

  checklistListe.innerHTML = genererItemChecklist(item);
  attacherEvenementsPointChecklist(item, itemId);

  // Réaffiche la sélection déjà faite si l'agent revient en arrière
  const saved = resultats[itemId];
  if (saved && saved.statut) {
    const wrapper = checklistListe.querySelector(`[data-item="${itemId}"]`);
    const btn = wrapper.querySelector(`[data-statut="${saved.statut}"]`);
    if (btn) btn.classList.add('selected');
    if (item.type === 'tache' && saved.statut === 'anomalie') {
      const detail = document.getElementById(`detail-${itemId}`);
      detail.classList.add('visible');
      const textarea = wrapper.querySelector('textarea');
      if (textarea && saved.detail) textarea.value = saved.detail;
      if (saved.photoFile) {
        montrerPreview(document.getElementById(`preview-${itemId}`), saved.photoFile);
        document.getElementById(`remove-${itemId}`).classList.add('visible');
      }
    }
  }

  btnChecklistSuivant.textContent = checklistIndex === items.length - 1 ? 'Suivant →' : 'Point suivant →';
}

function genererItemChecklist(item) {
  const itemId = slugify(item.id || item.label);

  if (item.type === 'consommable') {
    return `
      <div class="checkpoint-item-wrapper" data-item="${itemId}" data-type="consommable">
        <div class="checkpoint-item">
          <span class="checkpoint-label">🧴 ${item.label}</span>
          <div class="toggle-group toggle-group-3">
            <button type="button" class="toggle-btn ok" data-statut="suffisant">Stock OK</button>
            <button type="button" class="toggle-btn recharge" data-statut="recharge">Rechargé</button>
            <button type="button" class="toggle-btn anomalie" data-statut="manquant">Manquant</button>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="checkpoint-item-wrapper" data-item="${itemId}" data-type="tache">
      <div class="checkpoint-item">
        <span class="checkpoint-label">✅ ${item.label}</span>
        <div class="toggle-group">
          <button type="button" class="toggle-btn ok" data-statut="ok">OK</button>
          <button type="button" class="toggle-btn anomalie" data-statut="anomalie">⚠️</button>
        </div>
      </div>
      <div class="anomalie-detail" id="detail-${itemId}">
        <textarea placeholder="Décris le problème... (optionnel)"></textarea>
        <div class="photo-upload">
          <label class="btn-photo" for="photo-${itemId}">📷 Ajouter une photo</label>
          <input type="file" id="photo-${itemId}" accept="image/*" style="display:none">
          <img class="photo-preview" id="preview-${itemId}" alt="Photo anomalie">
          <button type="button" class="btn-remove-photo" id="remove-${itemId}">✕</button>
        </div>
      </div>
    </div>
  `;
}

function attacherEvenementsPointChecklist(item, itemId) {
  const wrapper = checklistListe.querySelector(`[data-item="${itemId}"]`);
  const boutons = wrapper.querySelectorAll('.toggle-btn');

  boutons.forEach((btn) => {
    btn.addEventListener('click', () => {
      boutons.forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');

      const statut = btn.dataset.statut;
      resultats[itemId] = resultats[itemId] || { label: item.label, type: item.type };
      resultats[itemId].statut = statut;

      if (item.type === 'tache') {
        const detail = document.getElementById(`detail-${itemId}`);
        if (statut === 'anomalie') {
          detail.classList.add('visible');
        } else {
          detail.classList.remove('visible');
        }
      }
    });
  });

  if (item.type === 'tache') {
    const inputPhoto = document.getElementById(`photo-${itemId}`);
    const preview = document.getElementById(`preview-${itemId}`);
    const btnRemove = document.getElementById(`remove-${itemId}`);
    const textarea = wrapper.querySelector('textarea');

    textarea.addEventListener('input', () => {
      resultats[itemId] = resultats[itemId] || { label: item.label, type: item.type };
      resultats[itemId].detail = textarea.value;
    });

    inputPhoto.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      resultats[itemId] = resultats[itemId] || { label: item.label, type: item.type };
      resultats[itemId].photoFile = file;
      const reader = new FileReader();
      reader.onload = (ev) => {
        preview.src = ev.target.result;
        preview.classList.add('visible');
        btnRemove.classList.add('visible');
      };
      reader.readAsDataURL(file);
    });

    btnRemove.addEventListener('click', () => {
      if (resultats[itemId]) delete resultats[itemId].photoFile;
      inputPhoto.value = '';
      preview.src = '';
      preview.classList.remove('visible');
      btnRemove.classList.remove('visible');
    });
  }
}

btnChecklistSuivant.addEventListener('click', () => {
  const items = siteSelectionne.checklist || [];
  const item = items[checklistIndex];
  const itemId = slugify(item.id || item.label);

  if (!resultats[itemId] || !resultats[itemId].statut) {
    alert('Merci de répondre à ce point avant de continuer.');
    return;
  }

  if (checklistIndex < items.length - 1) {
    checklistIndex++;
    afficherPointChecklist();
  } else {
    showStep(stepPhotoApres);
  }
});

btnChecklistRetour.addEventListener('click', () => {
  if (checklistIndex > 0) {
    checklistIndex--;
    afficherPointChecklist();
  } else {
    showStep(stepPhotoAvant);
  }
});

// ============================================
// UPLOAD PHOTO VERS CLOUDINARY
// ============================================
async function uploadPhoto(file, dossier, nomFichier) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_CONFIG.uploadPreset);
  formData.append('folder', dossier);
  formData.append('public_id', nomFichier);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CONFIG.cloudName}/image/upload`,
    { method: 'POST', body: formData }
  );

  if (!response.ok) throw new Error('Échec upload photo');
  const data = await response.json();
  return data.secure_url;
}

// ============================================
// ENVOI DU CONTRÔLE
// ============================================
btnEnvoyer.addEventListener('click', async () => {
  if (!photoApresFile) {
    alert('Merci de prendre une photo avant d\'envoyer le contrôle.');
    return;
  }

  btnEnvoyer.disabled = true;
  btnEnvoyer.textContent = 'Envoi en cours...';

  try {
    const controleId = `${siteSelectionne.id}-${Date.now()}`;
    const dossier = `sanitaires/${controleId}`;

    btnEnvoyer.textContent = 'Upload photo avant...';
    const photoAvantUrl = await uploadPhoto(photoAvantFile, dossier, 'avant');

    btnEnvoyer.textContent = 'Upload photo après...';
    const photoApresUrl = await uploadPhoto(photoApresFile, dossier, 'apres');

    const itemsAvecPhoto = Object.entries(resultats).filter(([, r]) => r.photoFile);
    for (let i = 0; i < itemsAvecPhoto.length; i++) {
      const [itemId, r] = itemsAvecPhoto[i];
      btnEnvoyer.textContent = `Upload photos anomalies (${i + 1}/${itemsAvecPhoto.length})...`;
      r.photoUrl = await uploadPhoto(r.photoFile, dossier, `anomalie-${itemId}`);
      delete r.photoFile;
    }

    const dysfonctionnementsFinaux = [];
    for (let i = 0; i < dysfonctionnements.length; i++) {
      const d = dysfonctionnements[i];
      let photoUrl = null;
      if (d.photoFile) {
        btnEnvoyer.textContent = `Upload dysfonctionnements (${i + 1}/${dysfonctionnements.length})...`;
        photoUrl = await uploadPhoto(d.photoFile, dossier, `dysfonctionnement-${i}`);
      }
      dysfonctionnementsFinaux.push({ description: d.description, photoUrl });
    }

    await addDoc(collection(db, 'controles'), {
      siteId: siteSelectionne.id,
      siteNom: siteSelectionne.nom,
      agentMail,
      photoAvantUrl,
      photoApresUrl,
      resultats,
      dysfonctionnements: dysfonctionnementsFinaux,
      date: serverTimestamp()
    });

    for (const d of dysfonctionnementsFinaux) {
      await addDoc(collection(db, 'pannes'), {
        siteId: siteSelectionne.id,
        siteNom: siteSelectionne.nom,
        description: d.description,
        photoUrl: d.photoUrl,
        statut: 'signale',
        agentMail,
        dateSignalement: serverTimestamp()
      });
    }

    await enregistrerPassage(siteSelectionne.id);
    await effacerBrouillon();
    recapSite.textContent = `Cellule : ${siteSelectionne.nom}`;
    recapHeure.textContent = `Heure : ${new Date().toLocaleTimeString('fr-FR')}`;
    headerTitle.textContent = 'Contrôle sanitaire';
    showStep(stepConfirmation);

  } catch (err) {
    console.error(err);
    alert("Erreur lors de l'envoi. Vérifie ta connexion.");
  } finally {
    btnEnvoyer.disabled = false;
    btnEnvoyer.textContent = 'Envoyer le contrôle ✓';
  }
});

// ============================================
// ANNULER / NOUVEAU
// ============================================
btnRetour.addEventListener('click', () => {
  if (confirm('Abandonner ce contrôle ?')) {
    effacerBrouillon();
    window.location.href = 'sanitaires.html';
  }
});

btnNouveau.addEventListener('click', () => {
  window.location.href = 'sanitaires.html';
});

// ============================================
// INITIALISATION
// ============================================
chargerSites().then(restaurerBrouillon);