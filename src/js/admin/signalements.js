import { db } from '../firebase.js';
import { photosDe } from '../utils/photos.js';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  deleteDoc,
  doc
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

    const card = document.createElement('div');
    card.className = 'signalement-card';
    card.innerHTML = `
      <div class="signalement-card-header">
        <div>
          <h3>${s.vehiculeNom} — ${s.immatriculation}</h3>
          <p class="checkup-meta">${date}${s.agentMail ? ' — ' + s.agentMail : ''}</p>
        </div>
        <div class="card-actions">
          <span class="signalement-badge ${badgeClass}">${badgeLabel}</span>
          <button class="btn-suppr-card" data-id="${s.id}" title="Supprimer ce signalement">🗑️</button>
        </div>
      </div>
      <div class="signalement-card-body" id="sbody-${s.id}">
        ${genererDetailSignalement(s)}
      </div>
    `;

    card.querySelector('.signalement-card-header').addEventListener('click', (e) => {
      if (e.target.closest('.btn-suppr-card')) return;
      document.getElementById(`sbody-${s.id}`).classList.toggle('visible');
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
