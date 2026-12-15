// src/js/utils/cloudinary.js
// Envoi de fichiers vers Cloudinary (une seule configuration pour tout le projet).

export const CLOUDINARY_CONFIG = {
  cloudName: "dpyfeif48",
  uploadPreset: "ocgjzqqe"
};

const urlUpload = (type) =>
  `https://api.cloudinary.com/v1_1/${CLOUDINARY_CONFIG.cloudName}/${type}/upload`;

/**
 * Envoie une image et renvoie son URL sécurisée.
 * @param {File|Blob} file
 * @param {{folder?: string, publicId?: string}} options
 */
export async function uploadImage(file, { folder, publicId } = {}) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", CLOUDINARY_CONFIG.uploadPreset);
  if (folder) formData.append("folder", folder);
  if (publicId) formData.append("public_id", publicId);

  const response = await fetch(urlUpload("image"), { method: "POST", body: formData });
  if (!response.ok) throw new Error("Échec upload photo");
  const data = await response.json();
  return data.secure_url;
}

/**
 * Envoie un fichier quelconque (PDF de fiche technique / FDS…) et renvoie son URL.
 * @param {File} file
 */
export async function uploadFichier(file) {
  if (!file) return null;
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", CLOUDINARY_CONFIG.uploadPreset);

  const response = await fetch(urlUpload("auto"), { method: "POST", body: formData });
  if (!response.ok) throw new Error("Échec de l'upload vers Cloudinary");
  const data = await response.json();
  return data.secure_url;
}
