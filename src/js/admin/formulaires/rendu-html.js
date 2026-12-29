// src/js/admin/formulaires/rendu-html.js
// Rend un document (modèle neutre) en HTML : aperçu à l'écran et impression / PDF.

import { esc } from "../../utils/html.js";

const norm = (runs) => (runs || []).map((r) => (typeof r === "string" ? { t: r } : r));

function htmlRuns(runs) {
  return norm(runs).map((r) => {
    let s = esc(r.t).replace(/\n/g, "<br>");
    if (r.b) s = `<strong>${s}</strong>`;
    if (r.i) s = `<em>${s}</em>`;
    if (r.u) s = `<u>${s}</u>`;
    return s;
  }).join("");
}

const glyphe = (cochee) => `<span class="doc-case">${cochee ? "☒" : "☐"}</span>`;

function htmlBlocCellule(b) {
  if (b.type === "puce") return `<p class="doc-puce">${htmlRuns(b.runs)}</p>`;
  if (b.type === "case") return `<p class="doc-ligne doc-case-ligne">${glyphe(b.cochee)} ${htmlRuns(b.runs)}</p>`;
  if (b.type === "espace") return `<p class="doc-espace">&nbsp;</p>`;
  return `<p class="doc-ligne">${htmlRuns(b.runs).trim() || "&nbsp;"}</p>`;
}

function htmlBloc(b, logo = "") {
  switch (b.type) {
    case "banniere": return `<div class="doc-banniere">${logo}<span>${esc(b.texte)}</span></div>`;
    case "infos":
      return `<table class="doc-infos">${b.lignes.map(([label, runs]) =>
        `<tr><th>${esc(label)}</th><td>${htmlRuns(runs)}</td></tr>`).join("")}</table>`;
    case "titre": return `<h2 class="doc-titre">${esc(b.texte)}</h2>`;
    case "sousTitre": return `<h3 class="doc-sous-titre">${esc(b.texte)}</h3>`;
    case "ligne": return `<p class="doc-ligne">${htmlRuns(b.runs)}</p>`;
    case "puce": return `<p class="doc-puce">${htmlRuns(b.runs)}</p>`;
    case "case": return `<p class="doc-ligne doc-case-ligne">${glyphe(b.cochee)} ${htmlRuns(b.runs)}</p>`;
    case "casesInline":
      return `<p class="doc-ligne doc-cases-inline">${b.items.map((it) =>
        `<span>${glyphe(it.cochee)} ${htmlRuns(it.runs)}</span>`).join("")}</p>`;
    case "boite": {
      const lignes = String(b.texte).split(/\r?\n/);
      const vide = !String(b.texte).trim();
      const contenu = vide ? "" : lignes.map((l) => esc(l) || "&nbsp;").join("<br>");
      return `<div class="doc-boite" style="min-height:${b.minLignes * 6.5}mm">${contenu}</div>`;
    }
    case "colonnes":
      return `<div class="doc-colonnes">${b.cols.map((c) => `<div>${c.map(htmlBloc).join("")}</div>`).join("")}</div>`;
    case "espace": return `<div class="doc-espace"></div>`;
    case "tableau": {
      const cols = b.colonnes.map((w) => `<col style="width:${w}%">`).join("");
      const tete = b.entete
        ? `<thead><tr>${b.entete.map((c) => `<th style="text-align:${c.align || "left"}">${htmlRuns(c.runs || [c.t || ""])}</th>`).join("")}</tr></thead>`
        : "";
      const corps = b.lignes.map((row) => `<tr>${row.map((c) =>
        `<td style="text-align:${c.align || "left"};${c.fill ? `background:#${c.fill};` : ""}">${c.blocs.map(htmlBlocCellule).join("")}</td>`).join("")}</tr>`).join("");
      return `<table class="doc-tableau"><colgroup>${cols}</colgroup>${tete}<tbody>${corps}</tbody></table>`;
    }
    case "cadre":
      return `<div class="doc-cadre"><div class="doc-cadre-titre">${esc(b.titre)}</div>${b.blocs.map(htmlBlocCellule).join("")}</div>`;
    default: return "";
  }
}

// doc = { enTete, blocs } ; options.logoUrl (facultatif) : image du logo de la Ville.
// Les bandeaux d'en-tête et de pied de page sont visibles dans l'aperçu à l'écran ; à l'impression, ce sont
// les marges de la page qui les portent (voir styleImpression).
export function rendreHTML(doc, { logoUrl = null } = {}) {
  const logo = logoUrl ? `<img class="doc-logo" src="${esc(logoUrl)}" alt="Ville de Valence" onerror="this.remove()">` : "";
  return `<div class="doc">
    <div class="doc-entete-page">${esc(doc.enTete || "")}</div>
    ${doc.blocs.map((b) => htmlBloc(b, logo)).join("")}
    <div class="doc-pied-page">Document interne – Ville de Valence</div>
  </div>`;
}

// Style d'impression propre au document (sans toucher aux autres impressions) : en-tête et pied de page
// A4 placés dans les marges de la feuille et répétés sur chaque page, avec « Page x / y » (Chrome, Edge).
export function styleImpression(doc) {
  const enTete = String((doc && doc.enTete) || "").replace(/["\\]/g, "");
  return `<style>@page { size: A4; margin: 18mm 15mm 16mm 15mm;
    @top-left { content: "${enTete}"; font: 8pt "Arial Narrow", Arial, sans-serif; color: #5B2D8E; }
    @bottom-center { content: "Document interne – Ville de Valence   |   Page " counter(page) " / " counter(pages); font: 8pt "Arial Narrow", Arial, sans-serif; color: #5B2D8E; } }</style>`;
}
