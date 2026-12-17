// Import des fonctions Firebase
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { initializeFirestore } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

// Configuration Firebase
const firebaseConfig = {
  apiKey: "AIzaSyBeyfOGwXQaGITQPpLwm0V082VosZ3-850",
  authDomain: "check-up-vehicule.firebaseapp.com",
  projectId: "check-up-vehicule",
  storageBucket: "check-up-vehicule.firebasestorage.app",
  messagingSenderId: "1052982752267",
  appId: "1:1052982752267:web:d8f87e2a7849d72a70830e"
};

// Initialisation de Firebase
const app = initializeApp(firebaseConfig);

// On exporte les services dont les autres fichiers auront besoin
// Détection automatique du « long polling » : évite les coupures QUIC / WebChannel
// rencontrées sur certains réseaux d'entreprise (ERR_QUIC_PROTOCOL_ERROR).
export const db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
export const auth = getAuth(app);
