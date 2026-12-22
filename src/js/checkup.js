// ============================================
// IMPORTS
// ============================================
import { db } from './firebase.js';
import { creerAnomalies } from './anomalies.js';
import { verifierAnomaliesPersistantes } from './checkup/popup-anomalies.js';
import {
  collection,
  getDocs,
  addDoc,
  doc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { uploadImage } from './utils/cloudinary.js';
import { compresserImage } from './utils/photos.js';

const MAX_PHOTOS = 4; // Photo maximum par point en anomalie

// ============================================
// RÉFÉRENCES DOM
// ============================================
const stepAccueil         = document.getElementById('step-accueil');
const stepVehicule        = document.getElementById('step-vehicule');
const stepSection         = document.getElementById('step-section');
const stepConsignes       = document.getElementById('step-consignes');
const stepConfirmation    = document.getElementById('step-confirmation');
const listeVehicules      = document.getElementById('liste-vehicules');
const formSection         = document.getElementById('form-section');
const btnRetour           = document.getElementById('btn-retour');
const btnPrecedent        = document.getElementById('btn-precedent');
const btnSuivant          = document.getElementById('btn-suivant');
const btnNouveau          = document.getElementById('btn-nouveau');
const btnConsignesRetour  = document.getElementById('btn-consignes-retour');
const btnConsignesValider = document.getElementById('btn-consignes-valider');
const btnCheckup          = document.getElementById('btn-checkup');
const recapVehicule       = document.getElementById('recap-vehicule');
const recapHeure          = document.getElementById('recap-heure');
const headerTitle         = document.getElementById('header-title');
const progressBar         = document.getElementById('progress-bar');
const progressLabel       = document.getElementById('progress-label');
const progressContainer   = document.getElementById('progress-bar-container');

// ============================================
// STATE
// ============================================
let vehiculeSelectionne = null;
let sections            = [];
let sectionIndex        = 0;
let resultats           = {};
let photos              = {};
const agentMail           = null; // plus d'identification par adresse mail

// ============================================
// NAVIGATION
// ============================================
function showStep(step) {
  if (!step) return;
  document.querySelectorAll('.step').forEach(s => s.classList.remove('active'));
  step.classList.add('active');
  window.scrollTo(0, 0);
}

function showProgress() {
  if (progressContainer) progressContainer.classList.remove('hidden');
  if (btnRetour) btnRetour.textContent = 'X Annuler';
}

function hideProgress() {
  if (progressContainer) progressContainer.classList.add('hidden');
  if (btnRetour) btnRetour.textContent = '';
}

function mettreAJourProgress() {
  if (!progressBar || !progressLabel || !headerTitle) return;
  const total   = sections.length;
  const current = sectionIndex + 1;
  const pct     = Math.round((current / total) * 100);
  progressBar.style.setProperty('--progress', pct + '%');
  progressLabel.textContent = `${current} / ${total}`;
  headerTitle.textContent   = vehiculeSelectionne.nom;
}


// ============================================
// CHARGEMENT DES VÉHICULES
// ============================================
async function chargerVehicules() {
  if (!listeVehicules) return;
  try {
    const snapshot = await getDocs(collection(db, 'vehicules'));

    if (snapshot.empty) {
      listeVehicules.innerHTML = `
        <p class="loading">Aucun véhicule configuré.<br>
        Contacte l'administrateur.</p>
      `;
      return;
    }

    listeVehicules.innerHTML = '';

    snapshot.forEach(doc => {
      const v             = doc.data();
      const estDisponible = v.disponible !== false;
      const card          = document.createElement('div');
      card.className = `vehicule-card ${estDisponible ? '' : 'vehicule-card-indispo'}`;
      card.innerHTML = `
        <div class="vehicule-icon">${afficherIcone(v.icone)}</div>
        <div class="vehicule-info">
          <h3>${v.nom}</h3>
          <p>${[identifiantVehicule(v), v.type].filter(Boolean).join(' — ')}</p>
          ${estDisponible ? '' : '<p class="indispo-label">🔧 En maintenance</p>'}
        </div>
      `;
      if (estDisponible) {
        card.addEventListener('click', () => selectionnerVehicule(doc.id, v));
      }
      listeVehicules.appendChild(card);
    });

  } catch (error) {
    listeVehicules.innerHTML = `
      <p class="loading">Erreur de chargement.<br>Vérifie ta connexion.</p>
    `;
    console.error('Erreur chargement véhicules :', error);
  }
}

// ============================================
// SÉLECTION D'UN VÉHICULE
// ============================================
async function selectionnerVehicule(id, vehicule) {
  vehiculeSelectionne = { id, ...vehicule };
  sections            = Object.keys(vehicule.checkpoints).sort();
  sectionIndex        = 0;
  resultats           = {};
  photos              = {};

  // Vérifie les anomalies persistantes avant de continuer
  const continuer = await verifierAnomaliesPersistantes(id);
  if (!continuer) return;

  showProgress();
  mettreAJourProgress();
  afficherSection(sectionIndex);
  showStep(stepSection);
}

// ============================================
// AFFICHAGE D'UNE SECTION
// ============================================
function afficherSection(index) {
  if (!formSection) return;
  const categorie = sections[index];
  const points    = vehiculeSelectionne.checkpoints[categorie];

  mettreAJourProgress();

  if (btnPrecedent) btnPrecedent.style.display = index === 0 ? 'none' : 'flex';
  if (btnSuivant)   btnSuivant.textContent = 'Suivant →';

  formSection.innerHTML = `
    <div class="section-title">${categorie}</div>
    <div class="checkpoint-group">
      ${points.map(point => genererCheckpoint(point)).join('')}
    </div>
  `;

  restaurerReponses(points);
  attacherEvenements(points);
}

// ============================================
// GÉNÉRATION D'UN POINT DE CONTRÔLE
// ============================================
function genererCheckpoint(point) {
  const pointId = slugify(point);
  return `
    <div class="checkpoint-item-wrapper" data-point="${point}">
      <div class="checkpoint-item">
        <span class="checkpoint-label">${point}</span>
        <div class="toggle-group">
          <button type="button" class="toggle-btn ok" data-point="${point}">OK</button>
          <button type="button" class="toggle-btn anomalie" data-point="${point}">⚠️</button>
        </div>
      </div>
      <div class="anomalie-detail" id="detail-${pointId}">
        <textarea placeholder="Décris l'anomalie... (optionnel)"></textarea>
        <div class="photo-upload">
          <label class="btn-photo" id="label-${pointId}" for="photo-${pointId}">
            📷 Ajouter une photo
          </label>
          <input
            type="file"
            id="photo-${pointId}"
            accept="image/*"
            capture="environment"
            style="display:none"
          >
          <span class="photo-count" id="count-${pointId}"></span>
        </div>
        <div class="photo-thumbs" id="thumbs-${pointId}"></div>
      </div>
    </div>
  `;
}

// ============================================
// ATTACHER LES ÉVÉNEMENTS
// ============================================
function attacherEvenements(points) {
  points.forEach(point => {
    const wrapper    = formSection.querySelector(`[data-point="${point}"]`);
    const btnOk      = wrapper.querySelector('.toggle-btn.ok');
    const btnAno     = wrapper.querySelector('.toggle-btn.anomalie');
    const detail     = wrapper.querySelector('.anomalie-detail');
    const inputPhoto = document.getElementById(`photo-${slugify(point)}`);

    btnOk.addEventListener('click', () => {
      btnOk.classList.add('selected');
      btnAno.classList.remove('selected');
      detail.classList.remove('visible');
    });

    btnAno.addEventListener('click', () => {
      btnAno.classList.add('selected');
      btnOk.classList.remove('selected');
      detail.classList.add('visible');
    });

    inputPhoto.addEventListener('change', (e) => {
      const file = e.target.files[0];
      e.target.value = ''; // permet de reprendre une photo juste après
      if (!file) return;

      photos[point] = photos[point] || [];
      if (photos[point].length >= MAX_PHOTOS) {
        alert(`${MAX_PHOTOS} photos maximum par point.`);
        return;
      }
      photos[point].push(file);
      afficherPhotos(point);
    });

    // Réaffiche les photos déjà prises si on revient sur cette section
    afficherPhotos(point);
  });
}

// ============================================
// VIGNETTES DES PHOTOS D'UN POINT
// ============================================
function afficherPhotos(point) {
  const pointId = slugify(point);
  const liste   = photos[point] || [];
  const thumbs  = document.getElementById(`thumbs-${pointId}`);
  const count   = document.getElementById(`count-${pointId}`);
  const label   = document.getElementById(`label-${pointId}`);
  if (!thumbs) return;

  thumbs.innerHTML = '';
  liste.forEach((file, index) => {
    const url  = URL.createObjectURL(file);
    const item = document.createElement('div');
    item.className = 'photo-mini';
    item.innerHTML = `
      <img src="${url}" alt="Photo ${index + 1}">
      <button type="button" class="photo-mini-remove" title="Retirer cette photo">✕</button>
    `;
    item.querySelector('img').onload = () => URL.revokeObjectURL(url);
    item.querySelector('button').addEventListener('click', () => {
      photos[point].splice(index, 1);
      afficherPhotos(point);
    });
    thumbs.appendChild(item);
  });

  count.textContent = liste.length > 0 ? `${liste.length}/${MAX_PHOTOS}` : '';
  label.classList.toggle('complet', liste.length >= MAX_PHOTOS);
  label.textContent = liste.length === 0 ? '📷 Ajouter une photo' : '📷 Ajouter une autre photo';
}

// ============================================
// RESTAURER LES RÉPONSES
// ============================================
function restaurerReponses(points) {
  points.forEach(point => {
    const saved = resultats[point];
    if (!saved) return;

    const wrapper  = formSection.querySelector(`[data-point="${point}"]`);
    const btnOk    = wrapper.querySelector('.toggle-btn.ok');
    const btnAno   = wrapper.querySelector('.toggle-btn.anomalie');
    const detail   = wrapper.querySelector('.anomalie-detail');
    const textarea = wrapper.querySelector('textarea');

    if (saved.statut === 'ok') {
      btnOk.classList.add('selected');
    } else {
      btnAno.classList.add('selected');
      detail.classList.add('visible');
      textarea.value = saved.detail || '';
    }
  });
}

// ============================================
// SAUVEGARDER LA SECTION COURANTE
// ============================================
function sauvegarderSection() {
  const categorie = sections[sectionIndex];
  const points    = vehiculeSelectionne.checkpoints[categorie];
  let tousRemplis = true;

  points.forEach(point => {
    const wrapper = formSection.querySelector(`[data-point="${point}"]`);
    const okSel   = wrapper.querySelector('.toggle-btn.ok').classList.contains('selected');
    const anSel   = wrapper.querySelector('.toggle-btn.anomalie').classList.contains('selected');

    if (!okSel && !anSel) {
      tousRemplis                = false;
      wrapper.style.background   = '#fff3f3';
      wrapper.style.borderRadius = '8px';
      return;
    }

    wrapper.style.background = '';
    const textarea = wrapper.querySelector('textarea');
    resultats[point] = {
      statut: okSel ? 'ok' : 'anomalie',
      detail: anSel ? textarea.value : ''
    };
  });

  return tousRemplis;
}

// ============================================
// UPLOAD PHOTO VERS CLOUDINARY
// ============================================
function uploadPhoto(file, checkupId, point, categorie, indice) {
  const nomPhoto = slugify(
    `${vehiculeSelectionne.id}-${categorie}-${point}-${indice}`
  );
  return uploadImage(file, { folder: `checkups/${checkupId}`, publicId: nomPhoto });
}

// ============================================
// ENVOI DU CHECK-UP
// ============================================
async function envoyerCheckup(btnEnvoi) {
  btnEnvoi.disabled    = true;
  btnEnvoi.textContent = 'Envoi en cours...';

  try {
    const checkupId   = `${vehiculeSelectionne.id}-${Date.now()}`;
    const identifiant = identifiantVehicule(vehiculeSelectionne);

    // Seules les photos des points encore en anomalie sont envoyées
    const aEnvoyer = Object.entries(photos).filter(([point, liste]) =>
      liste.length > 0 && resultats[point]?.statut === 'anomalie'
    );
    const totalPhotos = aEnvoyer.reduce((n, [, liste]) => n + liste.length, 0);
    let envoyees = 0;

    for (const [point, liste] of aEnvoyer) {
      const categorie = Object.entries(vehiculeSelectionne.checkpoints)
        .find(([cat, pts]) => pts.includes(point))?.[0] || 'general';

      const urls = [];
      for (let n = 0; n < liste.length; n++) {
        envoyees++;
        btnEnvoi.textContent = `Upload photos (${envoyees}/${totalPhotos})...`;
        const fichier = await compresserImage(liste[n]);
        urls.push(await uploadPhoto(fichier, checkupId, point, categorie, n + 1));
      }

      resultats[point].photoUrls = urls;
      resultats[point].photoUrl  = urls[0]; // compatibilité : anomalies, export, anciens écrans
    }

    const checkupRef = await addDoc(collection(db, 'checkups'), {
      vehiculeId:      vehiculeSelectionne.id,
      vehiculeNom:     vehiculeSelectionne.nom,
      immatriculation: identifiant, // "n° d'inventaire · immatriculation" (la plaque est facultative)
      resultats,
      agentMail,
      date:            serverTimestamp()
    });

    // Crée les anomalies persistantes avec l'ID Firestore réel du check-up
    await creerAnomalies(
      checkupRef.id,
      vehiculeSelectionne.id,
      vehiculeSelectionne.nom,
      identifiant,
      resultats,
      agentMail
    );

    if (recapVehicule) recapVehicule.textContent =
      `Véhicule : ${vehiculeSelectionne.nom}${identifiant ? ' — ' + identifiant : ''}`;
    if (recapHeure) recapHeure.textContent =
      `Heure : ${new Date().toLocaleTimeString('fr-FR')}`;
    if (headerTitle) headerTitle.textContent = 'Check-up véhicule';
    showStep(stepConfirmation);

  } catch (error) {
    alert('Erreur lors de l\'envoi. Vérifie ta connexion.');
    console.error('Erreur envoi :', error);
  } finally {
    btnEnvoi.disabled    = false;
    btnEnvoi.textContent = 'J\'ai lu et compris ✓';
  }
}

// ============================================
// ÉVÉNEMENTS BOUTONS
// ============================================
if (btnSuivant) {
  btnSuivant.addEventListener('click', () => {
    if (!sauvegarderSection()) {
      alert('Tous les points doivent être vérifiés avant de continuer.');
      return;
    }

    const isLast = sectionIndex === sections.length - 1;

    if (!isLast) {
      sectionIndex++;
      afficherSection(sectionIndex);
      return;
    }

    hideProgress();
    if (headerTitle) headerTitle.textContent = 'Consignes de sécurité';
    showStep(stepConsignes);
  });
}

if (btnPrecedent) {
  btnPrecedent.addEventListener('click', () => {
    sauvegarderSection();
    sectionIndex--;
    afficherSection(sectionIndex);
  });
}

if (btnConsignesRetour) {
  btnConsignesRetour.addEventListener('click', () => {
    showProgress();
    if (headerTitle) headerTitle.textContent = vehiculeSelectionne.nom;
    afficherSection(sectionIndex);
    showStep(stepSection);
  });
}

if (btnConsignesValider) {
  btnConsignesValider.addEventListener('click', () => {
    envoyerCheckup(btnConsignesValider);
  });
}

if (btnRetour) {
  btnRetour.addEventListener('click', () => {
    if (confirm('Abandonner ce check-up ?')) {
      vehiculeSelectionne     = null;
      resultats               = {};
      photos                  = {};
      hideProgress();
      if (headerTitle) headerTitle.textContent = 'Check-up véhicule';
      showStep(stepAccueil);
    }
  });
}

if (btnNouveau) {
  btnNouveau.addEventListener('click', () => {
    vehiculeSelectionne = null;
    resultats           = {};
    photos              = {};
    showStep(stepAccueil);
  });
}

if (btnCheckup) {
  btnCheckup.addEventListener('click', () => {
    chargerVehicules();
    showStep(stepVehicule);
  });
}

// ============================================
// UTILITAIRES
// ============================================
function slugify(str) {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9-]/g, '');
}

function afficherIcone(icone) {
  if (!icone) return '🚗';
  if (icone.startsWith('http')) {
    return `<img src="${icone}" class="vehicule-icone-img" alt="icône véhicule">`;
  }
  return icone;
}
// "Inv.1114 · AB-123-CD", ou seulement le numéro quand il n'y a pas de plaque
function identifiantVehicule(v) {
  return [v.numeroInventaire, v.immatriculation].filter(Boolean).join(' · ');
}
// ============================================
// INITIALISATION
// ============================================
if (btnRetour) btnRetour.textContent = '';
showStep(stepAccueil);
