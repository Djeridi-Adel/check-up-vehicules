// src/js/checkup/popup-anomalies.js
// Pop-up « État du véhicule » : l'agent confirme ou infirme les anomalies déjà signalées
// avant de démarrer un check-up. Résout true (continuer) ou false (annulé).

import { db } from '../firebase.js';
import { getAnomaliesVehicule, confirmerAnomaliePresente, confirmerAnomalieReparee, infirmerReparation } from '../anomalies.js';
import { deleteDoc, doc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { esc } from '../utils/html.js';

// Supprime le check-up associé à une anomalie réparée
async function supprimerCheckup(checkupId) {
  try {
    await deleteDoc(doc(db, 'checkups', checkupId));
  } catch (error) {
    console.error('Erreur suppression check-up :', error);
  }
}

export async function verifierAnomaliesPersistantes(vehiculeId) {
  const anomalies = await getAnomaliesVehicule(vehiculeId);
  if (anomalies.length === 0) return true;

  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'popup-overlay';

    // Empêche les clics de bubble depuis la page
    overlay.addEventListener('click', (e) => {
      e.stopPropagation();
    });

    const enAttente = anomalies.filter(a =>
      ['en_attente', 'pris_en_compte', 'astech_demande', 're_signalee'].includes(a.statut)
    );
    const marqueeResolue = anomalies.filter(a => a.statut === 'marquee_resolue');

    let contenu = '';

    if (enAttente.length > 0) {
      contenu += `
        <div class="popup-section">
          <div class="popup-section-title">⚠️ Anomalies en cours</div>
          ${enAttente.map(a => `
            <div class="popup-anomalie" data-id="${a.id}" data-type="en_attente">
              <div class="popup-anomalie-point">🔧 ${esc(a.point)}</div>
              ${a.statut === 'pris_en_compte'
                ? '<div class="popup-statut-badge badge-pris-en-compte">👀 Pris en compte par l\'encadrement</div>'
                : ''}
              ${a.statut === 'astech_demande'
                ? '<div class="popup-statut-badge badge-astech">🔧 Demande atelier en cours</div>'
                : ''}
              ${a.description ? `<div class="popup-anomalie-desc">${esc(a.description)}</div>` : ''}
              <div class="popup-anomalie-date">Signalée le ${a.dateSignalement?.toDate().toLocaleDateString('fr-FR') || '—'}</div>
              <div class="popup-anomalie-actions">
                <button class="popup-btn popup-btn-danger" data-action="presente" data-id="${a.id}">
                  Toujours présente
                </button>
                <button class="popup-btn popup-btn-success" data-action="reparee" data-id="${a.id}">
                  C'est réparé ✓
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    if (marqueeResolue.length > 0) {
      contenu += `
        <div class="popup-section">
          <div class="popup-section-title">✅ Réparations à confirmer</div>
          ${marqueeResolue.map(a => `
            <div class="popup-anomalie popup-anomalie-resolue" data-id="${a.id}" data-type="marquee_resolue">
              <div class="popup-anomalie-point">✅ ${esc(a.point)}</div>
              <div class="popup-anomalie-desc">L'encadrement indique que c'est réparé. Confirmes-tu ?</div>
              <div class="popup-anomalie-actions">
                <button class="popup-btn popup-btn-success" data-action="confirmer" data-id="${a.id}">
                  Oui, ça fonctionne ✓
                </button>
                <button class="popup-btn popup-btn-danger" data-action="infirmer" data-id="${a.id}">
                  Non, toujours cassé
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    overlay.innerHTML = `
      <div class="popup">
        <div class="popup-header">
          <h3>État du véhicule</h3>
          <button id="popup-annuler" class="btn-fermer">✕</button>
        </div>
        <div class="popup-body">
          ${contenu}
        </div>
        <div class="popup-footer">
          <button id="popup-continuer" class="btn-primary" disabled>
            Continuer le check-up →
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Bouton annuler - ferme sans enregistrer
    document.getElementById('popup-annuler').addEventListener('click', (e) => {
      e.stopPropagation();
      document.body.removeChild(overlay);
      resolve(false);
    });

    // Gestion des réponses
    const reponses   = new Set();
    const totalItems = anomalies.length;

    overlay.querySelectorAll('.popup-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();

        const action     = btn.dataset.action;
        const anomalieId = btn.dataset.id;

        // Verrouille les boutons de cet item et met en avant le choix fait
        const itemBtns = btn.closest('.popup-anomalie').querySelectorAll('.popup-btn');
        itemBtns.forEach(b => { b.disabled = true; });
        btn.classList.add(action === 'presente' || action === 'infirmer' ? 'selected-danger' : 'selected-success');

        // Appelle la bonne fonction
        if (action === 'presente')  await confirmerAnomaliePresente(anomalieId);
        if (action === 'reparee') {
          await confirmerAnomalieReparee(anomalieId);
          // Récupère l'anomalie pour avoir le checkupId
          const anomalie = anomalies.find(a => a.id === anomalieId);
          if (anomalie?.checkupId) await supprimerCheckup(anomalie.checkupId);
        }
        if (action === 'confirmer') {
          await confirmerAnomalieReparee(anomalieId);
          const anomalie = anomalies.find(a => a.id === anomalieId);
          if (anomalie?.checkupId) await supprimerCheckup(anomalie.checkupId);
        }
        if (action === 'infirmer')  await infirmerReparation(anomalieId);

        reponses.add(anomalieId);

        // Active "Continuer" quand tout est répondu
        if (reponses.size === totalItems) {
          document.getElementById('popup-continuer').disabled = false;
        }
      });
    });

    document.getElementById('popup-continuer').addEventListener('click', (e) => {
      e.stopPropagation();
      document.body.removeChild(overlay);
      resolve(true);
    });
  });
}
