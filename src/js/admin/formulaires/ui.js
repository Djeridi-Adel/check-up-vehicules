// src/js/admin/formulaires/ui.js
// Petits composants de saisie. Les valeurs vivent uniquement dans l'objet `v` en mémoire :
// rien n'est enregistré (ni base de données, ni stockage du navigateur).

export function el(tag, attrs = {}, ...enfants) {
  const n = document.createElement(tag);
  Object.entries(attrs).forEach(([k, val]) => {
    if (val === false || val == null) return;
    if (k === "class") n.className = val;
    else if (k === "text") n.textContent = val;
    else n.setAttribute(k, val === true ? "" : val);
  });
  enfants.flat().forEach((c) => { if (c != null) n.append(c); });
  return n;
}

export const section = (titre, ...contenus) => el("section", { class: "fm-section" }, el("h3", { class: "fm-section-titre", text: titre }), ...contenus);

// Champ texte / date / heure / nombre
export function champ(v, cle, label, { type = "text", placeholder = "", aide = "" } = {}) {
  const input = el("input", { type, value: v[cle] ?? "", placeholder, autocomplete: "off" });
  input.addEventListener("input", () => { v[cle] = input.value; });
  return el("label", { class: "fm-champ" }, el("span", { class: "fm-label", text: label }), input, aide ? el("small", { text: aide }) : null);
}

export function zone(v, cle, label, { rows = 4, placeholder = "", aide = "" } = {}) {
  const ta = el("textarea", { rows, placeholder });
  ta.value = v[cle] ?? "";
  ta.addEventListener("input", () => { v[cle] = ta.value; });
  return el("label", { class: "fm-champ" }, el("span", { class: "fm-label", text: label }), ta, aide ? el("small", { text: aide }) : null);
}

export function civilite(v, cle, label = "Civilité") {
  const sel = el("select", {}, el("option", { value: "M.", text: "M." }), el("option", { value: "Mme", text: "Mme" }));
  sel.value = v[cle] || "M.";
  sel.addEventListener("change", () => { v[cle] = sel.value; });
  return el("label", { class: "fm-champ fm-court" }, el("span", { class: "fm-label", text: label }), sel);
}

// Cases à cocher multiples : v[cle] = tableau d'identifiants ; options = [{ id, label }]
export function cases(v, cle, options) {
  v[cle] = v[cle] || [];
  return el("div", { class: "fm-cases" }, options.map((o) => {
    const cb = el("input", { type: "checkbox" });
    cb.checked = v[cle].includes(o.id);
    cb.addEventListener("change", () => {
      v[cle] = cb.checked ? [...new Set([...v[cle], o.id])] : v[cle].filter((x) => x !== o.id);
    });
    return el("label", { class: "fm-case" }, cb, el("span", { text: o.label }), o.extra || null);
  }));
}

// Case unique booléenne : v[cle] = true/false
export function caseSimple(v, cle, label) {
  const cb = el("input", { type: "checkbox" });
  cb.checked = !!v[cle];
  cb.addEventListener("change", () => { v[cle] = cb.checked; });
  return el("label", { class: "fm-case" }, cb, el("span", { text: label }));
}

// Choix unique : v[cle] = valeur ; options = [{ valeur, label }] ; recliquer décoche
export function choix(v, cle, options, nom) {
  return el("div", { class: "fm-choix" }, options.map((o) => {
    const r = el("input", { type: "radio", name: nom });
    r.checked = v[cle] === o.valeur;
    r.addEventListener("click", () => {
      if (v[cle] === o.valeur) { v[cle] = ""; r.checked = false; } else { v[cle] = o.valeur; }
    });
    return el("label", { class: "fm-case" }, r, el("span", { text: o.label }));
  }));
}

// Liste dynamique : v[cle] = tableau d'éléments ; rendreItem(item, rafraichir) -> noeud
export function liste(v, cle, { modele, rendreItem, ajout = "+ Ajouter", min = 1 }) {
  const conteneur = el("div", { class: "fm-liste" });
  const dessiner = () => {
    conteneur.replaceChildren();
    v[cle].forEach((item, idx) => {
      const retirer = el("button", { type: "button", class: "fm-btn-retirer", title: "Retirer", text: "✕" });
      retirer.disabled = v[cle].length <= min;
      retirer.addEventListener("click", () => { v[cle].splice(idx, 1); dessiner(); });
      conteneur.append(el("div", { class: "fm-liste-item" }, rendreItem(item, idx), retirer));
    });
    const btn = el("button", { type: "button", class: "fm-btn fm-btn-ajout", text: ajout });
    btn.addEventListener("click", () => { v[cle].push(modele()); dessiner(); });
    conteneur.append(btn);
  };
  dessiner();
  return conteneur;
}

// Champ lié à une propriété d'un objet (pour les éléments d'une liste dynamique)
export const champItem = (item, cle, label, opts) => champ(item, cle, label, opts);
export const zoneItem = (item, cle, label, opts) => zone(item, cle, label, opts);
