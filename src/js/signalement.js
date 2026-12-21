// ============================================
// IMPORTS
// ============================================
import { db } from './firebase.js';
import { uploadImage } from './utils/cloudinary.js';
import { compresserImage } from './utils/photos.js';
import {
  collection,
  getDocs,
  addDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// ============================================
// RÉFÉRENCES DOM
// ============================================
const stepSignalement  = document.getElementById('step-signalement');
const stepConfirmation = document.getElementById('step-confirmation');
const selectVehicule   = document.getElementById('select-vehicule');
const typeIncidentInput = document.getElementById('type-incident');
const groupeLieu       = document.getElementById('groupe-lieu');
const inputLieu        = document.getElementById('input-lieu');
const btnLocalisation  = document.getElementById('btn-localisation');
const inputDescription = document.getElementById('input-description');
const inputPhoto       = document.getElementById('input-photo');
const photosListe      = document.getElementById('photos-liste');
const photoCount       = document.getElementById('photo-count');
const labelPhoto       = document.getElementById('label-photo');
const MAX_PHOTOS       = 4;
const btnEnvoyer       = document.getElementById('btn-envoyer');
const signalementError = document.getElementById('signalement-error');
const recapSignalement = document.getElementById('recap-signalement');
const recapHeure       = document.getElementById('recap-heure');

// ============================================
// STATE
// ============================================
const agentMail = null;
let photoFiles  = [];

// ============================================
// NAVIGATION
// ============================================
function showStep(step) {
  document.querySelectorAll('.step').forEach(s => s.classList.remove('active'));
  step.classList.add('active');
  window.scrollTo(0, 0);
}

// ============================================
// CHARGEMENT VÉHICULES
// ============================================
async function chargerVehicules() {
  try {
    const snapshot = await getDocs(collection(db, 'vehicules'));
    selectVehicule.innerHTML = '<option value="">Sélectionne un véhicule</option>';
    snapshot.forEach(doc => {
      const v             = doc.data();
      const estDisponible = v.disponible !== false;
      const ident         = [v.numeroInventaire, v.immatriculation].filter(Boolean).join(' · ');
      const libelle       = `${v.nom}${ident ? ' — ' + ident : ''}`;
      const option        = document.createElement('option');
      option.value        = doc.id;
      option.setAttribute('data-nom', v.nom);
      option.setAttribute('data-immat', ident);
      option.textContent  = estDisponible ? libelle : `🔧 ${libelle} (En maintenance)`;
      if (!estDisponible) option.disabled = true;
      selectVehicule.appendChild(option);
    });
  } catch (error) {
    console.error('Erreur chargement véhicules :', error);
  }
}

// ============================================
// TYPES D'INCIDENT
// ============================================
document.querySelectorAll('.incident-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.incident-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    typeIncidentInput.value = btn.dataset.type;

    // Affiche le lieu uniquement si accident
    groupeLieu.style.display = btn.dataset.type === 'accident' ? 'block' : 'none';
  });
});

// ============================================
// GÉOLOCALISATION
// ============================================
btnLocalisation.addEventListener('click', () => {
  if (!navigator.geolocation) {
    alert('La géolocalisation n\'est pas disponible sur cet appareil.');
    return;
  }

  btnLocalisation.textContent = '📍 Localisation en cours...';
  btnLocalisation.disabled    = true;

  navigator.geolocation.getCurrentPosition(
    (position) => {
      const { latitude, longitude } = position.coords;
      inputLieu.value = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
      btnLocalisation.textContent = '✓ Position récupérée';
      btnLocalisation.disabled    = false;
    },
    () => {
      alert('Impossible de récupérer ta position. Saisis-la manuellement.');
      btnLocalisation.textContent = '📍 Utiliser ma position GPS';
      btnLocalisation.disabled    = false;
    }
  );
});

// ============================================
// PHOTO
// ============================================
inputPhoto.addEventListener('change', (e) => {
  const file = e.target.files[0];
  inputPhoto.value = ''; // permet de rechoisir la même photo
  if (!file) return;
  if (photoFiles.length >= MAX_PHOTOS) {
    alert(`${MAX_PHOTOS} photos maximum.`);
    return;
  }
  photoFiles.push(file);
  rendrePhotos();
});

function rendrePhotos() {
  photosListe.innerHTML = '';
  photoFiles.forEach((file, index) => {
    const vignette = document.createElement('div');
    vignette.className = 'photo-vignette';

    const img = document.createElement('img');
    img.alt = `Photo ${index + 1}`;
    img.src = URL.createObjectURL(file);

    const retirer = document.createElement('button');
    retirer.type = 'button';
    retirer.textContent = '✕';
    retirer.setAttribute('aria-label', `Retirer la photo ${index + 1}`);
    retirer.addEventListener('click', () => {
      photoFiles.splice(index, 1);
      rendrePhotos();
    });

    vignette.appendChild(img);
    vignette.appendChild(retirer);
    photosListe.appendChild(vignette);
  });
  photoCount.textContent = photoFiles.length > 0 ? `${photoFiles.length}/${MAX_PHOTOS}` : '';
  labelPhoto.classList.toggle('complet', photoFiles.length >= MAX_PHOTOS);
}

// ============================================
// UPLOAD PHOTO CLOUDINARY
// ============================================
const uploadPhoto = (file) => uploadImage(file, { folder: 'signalements' });

// ============================================
// ENVOI DU SIGNALEMENT
// ============================================
btnEnvoyer.addEventListener('click', async () => {
  signalementError.textContent = '';

  // Validation
  const vehiculeId = selectVehicule.value;
  const typeIncident = typeIncidentInput.value;

  if (!vehiculeId) {
    signalementError.textContent = 'Sélectionne un véhicule.';
    return;
  }

  if (!typeIncident) {
    signalementError.textContent = 'Sélectionne un type d\'incident.';
    return;
  }

  if (typeIncident === 'accident' && !inputLieu.value.trim()) {
    signalementError.textContent = 'Indique le lieu de l\'accident.';
    return;
  }

  btnEnvoyer.disabled    = true;
  btnEnvoyer.textContent = 'Envoi en cours...';

  try {
    // Upload photo si présente
    const photoUrls = [];
    for (let i = 0; i < photoFiles.length; i++) {
      btnEnvoyer.textContent = `Upload photo ${i + 1}/${photoFiles.length}...`;
      photoUrls.push(await uploadPhoto(await compresserImage(photoFiles[i])));
    }

    // Récupère les infos du véhicule sélectionné
    const optionSelected = selectVehicule.options[selectVehicule.selectedIndex];
    const vehiculeNom    = optionSelected.getAttribute('data-nom');
    const immatriculation = optionSelected.getAttribute('data-immat');

    // Enregistre dans Firestore
    await addDoc(collection(db, 'signalements'), {
      type:          'signalement',
      vehiculeId,
      vehiculeNom,
      immatriculation,
      typeIncident,
      lieu:          inputLieu.value.trim() || null,
      description:   inputDescription.value.trim() || null,
      photoUrls,
      photoUrl: photoUrls[0] || null, // compatibilité avec les anciens signalements
      agentMail,
      date:          serverTimestamp()
    });

    // Confirmation
    recapSignalement.textContent = `${vehiculeNom} — ${immatriculation} (${typeIncident})`;
    recapHeure.textContent       = `Heure : ${new Date().toLocaleTimeString('fr-FR')}`;
    showStep(stepConfirmation);

  } catch (error) {
    signalementError.textContent = 'Erreur lors de l\'envoi. Vérifie ta connexion.';
    console.error('Erreur envoi signalement :', error);
  } finally {
    btnEnvoyer.disabled    = false;
    btnEnvoyer.textContent = '⚠️ Envoyer le signalement';
  }
});

// ============================================
// INITIALISATION
// ============================================
chargerVehicules();
