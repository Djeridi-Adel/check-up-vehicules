// src/js/admin/formulaires/envoi.js
// Impression, téléchargement Word et envoi par mail. Rien n'est conservé après l'action.

import { rendreHTML, styleImpression } from "./rendu-html.js";
import { genererDocx } from "./rendu-docx.js";
import { LOGO_URL } from "./config.js";

const nomSur = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");

export const nomFichierDoc = (def, v, ext) => `${def.fichier}${nomSur(def.nomFichier(v)) ? "_" + nomSur(def.nomFichier(v)) : ""}.${ext}`;

// Logo : chargé s'il existe, sinon null (le document se génère sans)
export async function chargerLogo() {
  try {
    const rep = await fetch(LOGO_URL, { cache: "no-cache" });
    if (!rep.ok) return null;
    const type = (rep.headers.get("content-type") || "").includes("jp") ? "jpg" : "png";
    const data = new Uint8Array(await rep.arrayBuffer());
    const dims = await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ largeur: img.naturalWidth, hauteur: img.naturalHeight });
      img.onerror = () => resolve(null);
      img.src = URL.createObjectURL(new Blob([data]));
    });
    return dims ? { data, type, ...dims } : null;
  } catch (e) { return null; }
}

export async function logoUrlSiPresent() {
  try { const rep = await fetch(LOGO_URL, { method: "HEAD", cache: "no-cache" }); return rep.ok ? LOGO_URL : null; } catch (e) { return null; }
}

export async function htmlDocument(doc) {
  return rendreHTML(doc, { logoUrl: await logoUrlSiPresent() });
}

// Si le document dépasse une page A4, il est légèrement réduit (jusqu'à 70 %) pour tenir sur une seule page.
// La mesure se fait hors écran, à la largeur utile de la feuille (210 − 2 × 15 mm).
const MM = 96 / 25.4;
function ajusterUnePage(zone) {
  const doc = zone.querySelector(".doc");
  if (!doc) return;
  const mesure = document.createElement("div");
  mesure.style.cssText = `position:fixed;left:-10000px;top:0;width:${180 * MM}px;visibility:hidden`;
  mesure.innerHTML = doc.outerHTML;
  document.body.appendChild(mesure);
  const cible = mesure.firstElementChild;
  const dispo = (297 - 18 - 16) * MM - 6; // hauteur utile (marges @page) avec une petite réserve
  const hauteurA = (z) => { cible.style.zoom = String(z); return cible.getBoundingClientRect().height; };
  let zoom = 1;
  if (hauteurA(1) > dispo) {
    // le texte se re-découpe à chaque échelle : recherche du plus grand zoom qui tient (dichotomie)
    let bas = 0.7, haut = 1;
    for (let i = 0; i < 8; i++) { const m = (bas + haut) / 2; if (hauteurA(m) <= dispo) bas = m; else haut = m; }
    zoom = bas;
  }
  mesure.remove();
  if (zoom < 1) doc.style.zoom = String(zoom);
}

// Impression / PDF : la boîte d'impression du navigateur propose « Enregistrer au format PDF »
export async function imprimer(doc) {
  let zone = document.getElementById("doc-print-area");
  if (!zone) { zone = document.createElement("div"); zone.id = "doc-print-area"; document.body.appendChild(zone); }
  const pd = document.getElementById("pd-print-area"); if (pd) pd.innerHTML = "";
  zone.innerHTML = styleImpression(doc) + await htmlDocument(doc);
  ajusterUnePage(zone);
  document.body.classList.add("impression-doc");
  const nettoyer = () => { document.body.classList.remove("impression-doc"); zone.innerHTML = ""; window.removeEventListener("afterprint", nettoyer); };
  window.addEventListener("afterprint", nettoyer);
  // laisse le logo se charger avant d'ouvrir la boîte d'impression
  const imgs = [...zone.querySelectorAll("img")];
  await Promise.all(imgs.map((im) => (im.complete ? null : new Promise((r) => { im.onload = im.onerror = r; }))));
  window.print();
}

export async function fabriquerWord(doc) {
  return genererDocx(doc, { logo: await chargerLogo() });
}

function telecharger(blob, nom) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = nom;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export async function telechargerWord(doc, nom) {
  telecharger(await fabriquerWord(doc), nom);
}

// Mail : sur téléphone, le fichier Word est partagé directement vers l'appli mail ;
// sur ordinateur, il est téléchargé et un mail pré-rempli s'ouvre (pièce jointe à glisser).
// Retourne "partage" ou "mailto" selon ce qui s'est passé.
export async function envoyerParMail(doc, { nom, sujet, destinataire }) {
  const blob = await fabriquerWord(doc);
  const fichier = new File([blob], nom, { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  const corps = "Bonjour,\n\nVeuillez trouver ci-joint le document.\n\nCordialement,";
  if (navigator.canShare && navigator.canShare({ files: [fichier] })) {
    try { await navigator.share({ files: [fichier], title: sujet, text: corps }); return "partage"; }
    catch (e) { if (e && e.name === "AbortError") return "annule"; }
  }
  telecharger(blob, nom);
  const adresse = (destinataire || "").trim();
  const lien = `mailto:${encodeURIComponent(adresse)}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(corps + "\n\n(Joindre le fichier « " + nom + " » qui vient d'être téléchargé.)")}`;
  window.location.href = lien;
  return "mailto";
}
