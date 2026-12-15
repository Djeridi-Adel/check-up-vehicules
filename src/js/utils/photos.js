// src/js/utils/photos.js
// Outils photo : liste des photos d'une entrée et compression avant envoi.

// Toutes les photos d'une entrée : anciens enregistrements (photoUrl seule) ou nouveaux (photoUrls)
export function photosDe(objet) {
  if (Array.isArray(objet.photoUrls) && objet.photoUrls.length > 0) return objet.photoUrls;
  return objet.photoUrl ? [objet.photoUrl] : [];
}

// Réduit une photo (1600 px max, JPEG 80 %) pour un envoi plus rapide en 4G.
// En cas de problème ou si le résultat n'est pas plus léger, on garde l'originale.
export function compresserImage(file, maxCote = 1600, qualite = 0.8) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(url);
      const ratio  = Math.min(1, maxCote / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width  = Math.round(img.width * ratio);
      canvas.height = Math.round(img.height * ratio);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => resolve(blob && blob.size < file.size ? blob : file),
        'image/jpeg',
        qualite
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };

    img.src = url;
  });
}
