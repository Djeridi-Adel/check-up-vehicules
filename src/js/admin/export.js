// src/js/admin/export.js
// Export Excel (.xlsx) des check-ups : filtres sur chaque colonne, vraies dates, photos cliquables.
import { photosDe } from '../utils/photos.js';

const FORMAT_DATE = 'dd/mm/yyyy hh:mm';

// L'identifiant enregistré mélange parfois « Inv.1041 · EB-991-RP » : on le sépare pour pouvoir filtrer
function separerIdentifiant(texte) {
  const brut = String(texte || '').trim();
  if (!brut) return { inventaire: '', immat: '' };
  const parts = brut.split(' · ').map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) return { inventaire: parts[0], immat: parts.slice(1).join(' · ') };
  return /^inv/i.test(parts[0]) ? { inventaire: parts[0], immat: '' } : { inventaire: '', immat: parts[0] };
}

const libelleStatut = (s) => (s === 'ok' ? 'OK' : s === 'anomalie' ? 'Anomalie' : (s || ''));

// Feuille avec filtre automatique, largeurs de colonnes, dates au format Excel et liens sur les colonnes « Photo n »
function creerFeuille(entetes, lignes, { largeurs = [], colonnesDate = [], colonnesLien = [] } = {}) {
  const ws = XLSX.utils.aoa_to_sheet([entetes, ...lignes], { cellDates: true });
  const nbLignes = lignes.length + 1;

  ws['!cols'] = entetes.map((_, i) => ({ wch: largeurs[i] || 16 }));
  ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: nbLignes - 1, c: entetes.length - 1 } }) };

  for (let r = 1; r < nbLignes; r++) {
    colonnesDate.forEach((c) => {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      if (cell && cell.t === 'd') cell.z = FORMAT_DATE;
    });
    colonnesLien.forEach((c) => {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      if (cell && cell.v) cell.l = { Target: String(cell.v), Tooltip: 'Ouvrir la photo' };
    });
  }
  return ws;
}

export function initExport(getTousLesCheckups) {
  document.getElementById('btn-export').addEventListener('click', () => {
    const checkups = getTousLesCheckups();

    if (checkups.length === 0) {
      alert('Aucune donnée à exporter.');
      return;
    }
    if (typeof XLSX === 'undefined') {
      alert("La bibliothèque d'export Excel n'a pas pu se charger. Vérifie ta connexion et réessaie.");
      return;
    }

    const synthese = [];
    const details  = [];
    let maxPhotos  = 0;

    [...checkups]
      .sort((a, b) => (b.date ? b.date.toMillis() : 0) - (a.date ? a.date.toMillis() : 0))
      .forEach((c) => {
        const date = c.date ? c.date.toDate() : null;
        const { inventaire, immat } = separerIdentifiant(c.immatriculation);
        const points = Object.entries(c.resultats || {});
        const anomalies = points.filter(([, d]) => d.statut === 'anomalie');

        synthese.push([
          date,
          c.vehiculeNom || '',
          inventaire,
          immat,
          points.length,
          anomalies.length,
          anomalies.map(([p]) => p).join(' ; '),
          anomalies.map(([p, d]) => (d.detail ? `${p} : ${d.detail}` : p)).join(' ; ')
        ]);

        points.forEach(([point, d]) => {
          const photos = photosDe(d);
          maxPhotos = Math.max(maxPhotos, photos.length);
          details.push([date, c.vehiculeNom || '', inventaire, immat, point, libelleStatut(d.statut), d.detail || '', ...photos]);
        });
      });

    const entetesPhotos = Array.from({ length: maxPhotos }, (_, i) => `Photo ${i + 1}`);

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, creerFeuille(
      ['Date', 'Véhicule', 'N° inventaire', 'Immatriculation', 'Points contrôlés', 'Anomalies', 'Points en anomalie', 'Détail des anomalies'],
      synthese,
      { largeurs: [18, 26, 14, 16, 10, 10, 40, 60], colonnesDate: [0] }
    ), 'Check-ups');

    const base = 7;
    XLSX.utils.book_append_sheet(wb, creerFeuille(
      ['Date', 'Véhicule', 'N° inventaire', 'Immatriculation', 'Point de contrôle', 'Statut', 'Détail', ...entetesPhotos],
      details.map((l) => { while (l.length < base + maxPhotos) l.push(''); return l; }),
      {
        largeurs: [18, 26, 14, 16, 34, 11, 50, ...entetesPhotos.map(() => 16)],
        colonnesDate: [0],
        colonnesLien: entetesPhotos.map((_, i) => base + i)
      }
    ), 'Détail des points');

    XLSX.writeFile(wb, `checkups-${new Date().toISOString().split('T')[0]}.xlsx`);
  });
}
