// src/js/admin/formulaires/modele.js
// Modèle de document neutre : chaque formulaire produit une liste de « blocs », rendue ensuite
// en HTML (aperçu / impression PDF) et en Word (.docx) par rendu-html.js et rendu-docx.js.
// Un « run » est soit une chaîne, soit { t, b, i, u, c } (gras, italique, souligné, couleur).

// ---------- mise en forme des valeurs ----------
export const fmtDate = (iso) => (iso ? iso.split("-").reverse().join("/") : "");
export const fmtHeure = (hhmm) => { if (!hhmm) return ""; const [h, m] = hhmm.split(":"); return `${h} h ${m}`; };
export const pointilles = (n = 28) => "…".repeat(Math.ceil(n / 2));
export const valeur = (s, n = 28) => (s && String(s).trim() ? String(s).trim() : pointilles(n));
export const accord = (civilite) => (civilite === "Mme" ? "e" : "");
export const aujourdhui = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// ---------- runs ----------
export const g = (t) => ({ t, b: true });
export const i = (t) => ({ t, i: true });
export const u = (t) => ({ t, u: true });

// ---------- blocs ----------
export const banniere = (texte) => ({ type: "banniere", texte });
export const infos = (lignes) => ({ type: "infos", lignes }); // [[label, runs[]]]
export const titre = (texte) => ({ type: "titre", texte });
export const sousTitre = (texte) => ({ type: "sousTitre", texte });
export const ligne = (...runs) => ({ type: "ligne", runs });
export const puce = (...runs) => ({ type: "puce", runs });
export const caseLigne = (cochee, ...runs) => ({ type: "case", cochee: !!cochee, runs });
export const casesInline = (...items) => ({ type: "casesInline", items }); // [{ cochee, runs }]
export const boite = (texte, minLignes = 4) => ({ type: "boite", texte: texte || "", minLignes });
export const espace = () => ({ type: "espace" });
// tableau : colonnes en % ; lignes = [[cellule…]] ; cellule = { blocs:[ligne|caseLigne|puce…], align?, fill?, gras? }
export const tableau = ({ colonnes, entete = null, lignes }) => ({ type: "tableau", colonnes, entete, lignes });
export const cadre = (titreCadre, blocs) => ({ type: "cadre", titre: titreCadre, blocs });
export const cellule = (blocs, opts = {}) => ({ blocs, ...opts });

// Découpe un texte multi-lignes en paragraphes (lignes vides ignorées)
export const paragraphes = (texte) => String(texte || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

// Blocs rangés en colonnes côte à côte : colonnes = [[bloc, bloc…], [bloc…]] (sous-titres et cases à cocher)
export const colonnes = (...cols) => ({ type: "colonnes", cols });
