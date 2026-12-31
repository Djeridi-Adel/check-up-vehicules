import { db } from '../firebase.js';
import { photosDe } from '../utils/photos.js';
import { trouverVehiculeParc, importerUnVehicule, ajouterIntervention, marquerReparee, dateVersISO, aujourdhuiISO } from '../parc.js';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  deleteDoc,
  updateDoc,
  doc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

export function ecouterSignalements(onMiseAJour) {
  const q = query(
    collection(db, 'signalements'),
    orderBy('date', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const signalements = [];
    snapshot.forEach(d => signalements.push({ id: d.id, ...d.data() }));
    onMiseAJour(signalements);
  });
}

// Suivi d'un signalement (même logique que les anomalies du check-up) :
// nouveau → pris en compte → demande atelier → réparé ; et « reporté sur la fiche » à part.
const STATUTS = {
  pris_en_compte: { label: '👀 Pris en compte',   classe: 'pris' },
  astech_demande: { label: '🔧 Demande atelier',  classe: 'atelier' },
  resolu:         { label: '✅ Réparé',           classe: 'resolu' }
};

const sigOuverts = new Set(); // cartes dépliées, conservées quand la liste se rafraîchit

export function afficherSignalements(signalements) {
  const liste = document.getElementById('signalements-liste');

  if (signalements.length === 0) {
    liste.innerHTML = '<p class="loading">Aucun signalement.</p>';
    return;
  }

  liste.innerHTML = '';

  signalements.forEach(s => {
    const date = s.date
      ? s.date.toDate().toLocaleString('fr-FR')
      : 'Date inconnue';

    const badgeClass = s.typeIncident || 'autre';
    const badgeLabel = {
      panne:    '🔧 Panne',
      accident: '💥 Accident',
      autre:    '❗ Autre'
    }[s.typeIncident] || '❗ Autre';

    const statut = STATUTS[s.statut];
    const resolu = s.statut === 'resolu';
    const card = document.createElement('div');
    card.className = 'signalement-card' + (resolu ? ' signalement-resolu' : '');
    card.innerHTML = `
      <div class="signalement-card-header">
        <div>
          <h3>${s.vehiculeNom} — ${s.immatriculation}</h3>
          <p class="checkup-meta">${date}${s.agentMail ? ' — ' + s.agentMail : ''}</p>
        </div>
        <div class="card-actions">
          ${statut ? `<span class="signalement-statut ${statut.classe}">${statut.label}</span>` : ''}
          <span class="signalement-badge ${badgeClass}">${badgeLabel}</span>
          <button class="btn-suppr-card" data-id="${s.id}" title="Supprimer ce signalement">🗑️</button>
        </div>
      </div>
      <div class="signalement-card-body" id="sbody-${s.id}">
        ${genererDetailSignalement(s)}
        ${genererActions(s)}
      </div>
    `;
    if (sigOuverts.has(s.id)) card.querySelector('.signalement-card-body').classList.add('visible');

    card.querySelector('.signalement-card-header').addEventListener('click', (e) => {
      if (e.target.closest('.btn-suppr-card')) return;
      const ouvert = document.getElementById(`sbody-${s.id}`).classList.toggle('visible');
      if (ouvert) sigOuverts.add(s.id); else sigOuverts.delete(s.id);
    });

    card.querySelectorAll('.btn-action-signalement').forEach(btn => {
      btn.addEventListener('click', (e) => { e.stopPropagation(); actionSignalement(s, btn); });
    });

    card.querySelector('.btn-suppr-card').addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!confirm('Supprimer ce signalement définitivement ?')) return;
      try {
        await deleteDoc(doc(db, 'signalements', s.id));
      } catch (error) {
        alert('Erreur lors de la suppression.');
        console.error(error);
      }
    });

    liste.appendChild(card);
  });
}

function genererDetailSignalement(s) {
  const rows = [];

  if (s.lieu) rows.push(`
    <div class="signalement-detail-row">
      <span class="signalement-detail-label">Lieu</span>
      <span>${s.lieu}</span>
    </div>
  `);

  if (s.description) rows.push(`
    <div class="signalement-detail-row">
      <span class="signalement-detail-label">Description</span>
      <span>${s.description}</span>
    </div>
  `);

  const photos = photosDe(s);
  if (photos.length > 0) rows.push(`
    <div class="signalement-detail-row">
      <span class="signalement-detail-label">Photo${photos.length > 1 ? 's' : ''}</span>
      <span style="display:flex;flex-wrap:wrap;gap:8px">
        ${photos.map((url, i) => `
          <a href="${url}" target="_blank" class="photo-link">
            <img src="${url}" class="photo-thumb" alt="Photo incident ${i + 1}">
          </a>`).join('')}
      </span>
    </div>
  `);

  if (rows.length === 0) {
    return '<p style="padding: 8px 0; color: var(--text-secondary); font-size: 0.85rem;">Aucun détail fourni.</p>';
  }

  return rows.join('');
}

// ============================================
// ACTIONS ADMIN SUR UN SIGNALEMENT
// ============================================
function genererActions(s) {
  const fait = (statut) => s.statut === statut;
  const resolu = s.statut === 'resolu';
  const reporte = s.ficheVehiculeId
    ? `<a class="btn-reporter reporte" href="admin-parc-fiche.html?type=vehicule&id=${s.ficheVehiculeId}">✅ Reporté — ouvrir la fiche</a>`
    : `<button type="button" class="btn-reporter btn-action-signalement" data-action="reporter">➡️ Reporter sur la fiche</button>`;
  return `
    <div class="btn-actions-anomalie btn-actions-signalement">
      <button type="button" class="btn-action-anomalie btn-pris-en-compte btn-action-signalement ${fait('pris_en_compte') ? 'fait' : ''}" data-action="pris_en_compte" ${resolu ? 'disabled' : ''}>
        👀 Pris en compte${fait('pris_en_compte') ? ' ✓' : ''}
      </button>
      <button type="button" class="btn-action-anomalie btn-astech btn-action-signalement ${fait('astech_demande') ? 'fait' : ''}" data-action="astech_demande" ${resolu ? 'disabled' : ''}>
        🔧 Demande atelier${fait('astech_demande') ? ' ✓' : ''}
      </button>
      ${resolu
        ? `<button type="button" class="btn-action-anomalie btn-resoudre btn-action-signalement fait" data-action="rouvrir">↩️ Réparé${s.dateResolution ? ' le ' + s.dateResolution.toDate().toLocaleDateString('fr-FR') : ''} — rouvrir</button>`
        : `<button type="button" class="btn-action-anomalie btn-resoudre btn-action-signalement" data-action="resolu">✅ Réparé</button>`}
      ${reporte}
    </div>`;
}

async function actionSignalement(s, btn) {
  const action = btn.dataset.action;
  const ref = doc(db, 'signalements', s.id);
  btn.disabled = true;
  try {
    if (action === 'pris_en_compte' || action === 'astech_demande') {
      // un second clic sur le statut actif l'annule (retour à « nouveau »)
      await updateDoc(ref, { statut: s.statut === action ? null : action });
    } else if (action === 'resolu') {
      await updateDoc(ref, { statut: 'resolu', dateResolution: serverTimestamp() });
      // si la panne a été reportée sur la fiche, elle y est aussi marquée réparée
      if (s.interventionId) await marquerReparee(s.interventionId, aujourdhuiISO(), 'Signalement marqué réparé');
    } else if (action === 'rouvrir') {
      await updateDoc(ref, { statut: null, dateResolution: null });
    } else if (action === 'reporter') {
      await reporterSurFiche(s);
    }
  } catch (err) {
    console.error(err);
    alert("Erreur lors de la mise à jour.");
    btn.disabled = false;
  }
}

async function reporterSurFiche(s) {
  let fiche = await trouverVehiculeParc(s.vehiculeId);
  if (!fiche) {
    if (!confirm(`« ${s.vehiculeNom} » n'a pas encore de fiche dans le parc.\nL'ajouter maintenant ?`)) return;
    fiche = await importerUnVehicule(s.vehiculeId);
    if (!fiche) { alert('Véhicule introuvable.'); return; }
  }
  const type = { panne: 'Panne', accident: 'Accident', autre: 'Incident' }[s.typeIncident] || 'Incident';
  const defaut = [type, s.lieu ? `(${s.lieu})` : '', s.description ? '— ' + s.description : ''].filter(Boolean).join(' ');
  const description = prompt(`Description à reporter sur la fiche de « ${fiche.nom} » (modifiable) :`, defaut);
  if (description === null) return;
  if (!description.trim()) { alert('La description ne peut pas être vide.'); return; }

  const date = s.date ? s.date.toDate() : new Date();
  const interventionId = await ajouterIntervention({
    type: 'vehicule',
    objetId: fiche.id,
    nature: 'panne',
    date: dateVersISO(date),
    description: description.trim(),
    extra: {
      sourceSignalementId: s.id,
      heure: date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      photoUrls: photosDe(s)
    }
  });
  await updateDoc(doc(db, 'signalements', s.id), { ficheVehiculeId: fiche.id, interventionId });
}
