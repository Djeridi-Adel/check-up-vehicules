import { db } from "../firebase.js";
import {
  collection, getDocs, doc, updateDoc, deleteDoc, query, orderBy, limit
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { ajouterIntervention, dateVersISO } from "../parc.js";

const STATUTS = {
  signale:  { label: "🔴 À traiter",        couleur: "#c0392b", fond: "#fdecea" },
  pris:     { label: "🟠 Pris en compte",   couleur: "#b9770e", fond: "#fff4e0" },
  atelier:  { label: "🔧 Demande atelier",  couleur: "#1f6fb2", fond: "#e8f1fb" },
  resolu:   { label: "🟢 Résolu",           couleur: "#1e7e34", fond: "#e6f4ea" }
};

let controles = [];

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const dateDe = (c) => (c.date && c.date.toDate) ? c.date.toDate() : null;
const fmt = (d) => d ? d.toLocaleDateString("fr-FR") + " " +
  d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "—";

// Liste des points « à suivre » d'un contrôle : cases ⚠️ + dysfonctionnements libres
function anomaliesDe(c) {
  const liste = [];
  Object.entries(c.resultats || {}).forEach(([itemId, r]) => {
    if (r && (r.statut === "anomalie" || r.statut === "manquant")) {
      liste.push({
        cle: itemId,
        titre: r.label || itemId,
        etat: r.statut,
        detail: r.detail || "",
        photoUrl: r.photoUrl || null
      });
    }
  });
  (c.dysfonctionnements || []).forEach((d, i) => {
    liste.push({
      cle: "dys-" + i,
      titre: "Dysfonctionnement",
      detail: d.description || "",
      photoUrl: d.photoUrl || null
    });
  });
  return liste.map(a => ({ ...a, suivi: (c.suivi && c.suivi[a.cle]) || { statut: "signale" } }));
}

async function charger() {
  const snap = await getDocs(query(collection(db, "controles"), orderBy("date", "desc"), limit(150)));
  controles = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  remplirFiltre();
  afficher();
}

function remplirFiltre() {
  const sel = document.getElementById("filtre-controle-site");
  if (!sel) return;
  const courant = sel.value;
  const noms = [...new Set(controles.map(c => c.siteNom).filter(Boolean))].sort();
  sel.innerHTML = `<option value="">Toutes les cellules</option>
    <option value="__a_traiter">⚠️ Anomalies à traiter</option>` +
    noms.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join("");
  sel.value = courant;
  sel.onchange = afficher;
}

function afficher() {
  const zone = document.getElementById("controles-liste");
  if (!zone) return;
  const filtre = document.getElementById("filtre-controle-site")?.value || "";

  let vue = controles;
  if (filtre === "__a_traiter") {
    vue = controles.filter(c => anomaliesDe(c).some(a => a.suivi.statut !== "resolu"));
  } else if (filtre) {
    vue = controles.filter(c => c.siteNom === filtre);
  }

  if (!vue.length) {
    zone.innerHTML = `<p class="loading">Aucun contrôle.</p>`;
    return;
  }
  zone.innerHTML = vue.map(carte).join("");
}

function carte(c) {
  const anos = anomaliesDe(c);
  const ouvertes = anos.filter(a => a.suivi.statut !== "resolu").length;
  const badge = !anos.length
    ? `<span class="tag-ras" style="background:#e6f4ea;color:#1e7e34;padding:3px 8px;border-radius:6px;font-size:.8rem">✅ RAS</span>`
    : ouvertes
      ? `<span style="background:#fdecea;color:#c0392b;padding:3px 8px;border-radius:6px;font-size:.8rem">⚠️ ${ouvertes} point(s) à traiter</span>`
      : `<span style="background:#e6f4ea;color:#1e7e34;padding:3px 8px;border-radius:6px;font-size:.8rem">🟢 Tout résolu</span>`;

  const photos = [
    c.photoAvantUrl ? `<a href="${esc(c.photoAvantUrl)}" target="_blank">📷 Avant</a>` : "",
    c.photoApresUrl ? `<a href="${esc(c.photoApresUrl)}" target="_blank">📷 Après</a>` : ""
  ].filter(Boolean).join(" &nbsp; ");

  const recharges = Object.values(c.resultats || {})
    .filter(r => r && r.statut === "recharge").map(r => r.label).filter(Boolean);
  const blocRecharge = recharges.length
    ? `<div style="background:#fff4e0;border-left:4px solid #e08a00;border-radius:8px;padding:8px 10px;margin:8px 0;font-size:.9rem">🔄 <strong>Réapprovisionné par l'agent :</strong> ${recharges.map(esc).join(", ")}</div>`
    : "";
  const bloc = blocRecharge + anos.map(a => ligneAnomalie(c, a)).join("");

  return `
  <div class="controle-card" style="background:#fff;border-radius:12px;padding:14px 16px;margin-bottom:12px;box-shadow:0 1px 4px rgba(0,0,0,.08)">
    <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
      <strong style="color:#5B2D8E">${esc(c.siteNom)}</strong>${badge}
    </div>
    <div style="color:#666;font-size:.85rem;margin:4px 0">${fmt(dateDe(c))} — ${esc(c.agentMail || "agent inconnu")}</div>
    <div style="font-size:.85rem;margin-bottom:6px">${photos}</div>
    ${bloc}
    <button type="button" data-act="suppr-controle" data-id="${c.id}"
      style="margin-top:8px;background:#fff;border:1px solid #c0392b;color:#c0392b;border-radius:6px;padding:6px 10px;cursor:pointer">🗑️ Supprimer</button>
  </div>`;
}

function ligneAnomalie(c, a) {
  const s = STATUTS[a.suivi.statut] || STATUTS.signale;
  const photo = a.photoUrl ? ` <a href="${esc(a.photoUrl)}" target="_blank">📷</a>` : "";
  const reporte = a.suivi.reporte
    ? `<span style="font-size:.8rem;color:#5B2D8E">✔ reporté sur la fiche</span>`
    : `<button type="button" data-act="reporter" data-id="${c.id}" data-cle="${esc(a.cle)}" style="${btn("#5B2D8E")}">➡️ Reporter sur la fiche</button>`;

  const b = (statut, txt) => a.suivi.statut === statut ? "" :
    `<button type="button" data-act="statut" data-statut="${statut}" data-id="${c.id}" data-cle="${esc(a.cle)}" style="${btn(STATUTS[statut].couleur)}">${txt}</button>`;

  return `
  <div style="background:${s.fond};border-left:4px solid ${s.couleur};border-radius:8px;padding:10px;margin:8px 0">
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
      <strong>${esc(a.titre)}${etatTag(a.etat)}${photo}</strong>
      <span style="color:${s.couleur};font-size:.85rem;font-weight:600">${s.label}</span>
    </div>
    ${a.detail ? `<div style="font-size:.9rem;margin:4px 0">${esc(a.detail)}</div>` : ""}
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">
      ${b("pris", "Pris en compte")}${b("atelier", "Demande atelier")}${b("resolu", "Résolu")}${reporte}
    </div>
  </div>`;
}

const etatTag = (etat) => etat === "manquant"
  ? ` <span style="background:#fff;border:1px solid #c0392b;color:#c0392b;border-radius:10px;padding:1px 8px;font-size:.75rem;font-weight:600;margin-left:6px">📦 Manquant</span>`
  : ` <span style="background:#fff;border:1px solid #b9770e;color:#b9770e;border-radius:10px;padding:1px 8px;font-size:.75rem;font-weight:600;margin-left:6px">⚠️ Anomalie</span>`;

const btn = (col) =>
  `background:#fff;border:1px solid ${col};color:${col};border-radius:6px;padding:5px 9px;font-size:.8rem;cursor:pointer`;

async function majSuivi(controleId, cle, patch) {
  const c = controles.find(x => x.id === controleId);
  const suivi = { ...(c.suivi || {}) };
  suivi[cle] = { ...(suivi[cle] || { statut: "signale" }), ...patch, maj: new Date().toISOString() };
  await updateDoc(doc(db, "controles", controleId), { suivi });
  c.suivi = suivi;
}

async function reporter(controleId, cle) {
  const c = controles.find(x => x.id === controleId);
  const a = anomaliesDe(c).find(x => x.cle === cle);
  if (!a || !c.siteId) return;

  const description = prompt("Description de la panne sur la fiche :",
    a.detail ? `${a.titre} — ${a.detail}` : a.titre);
  if (description === null) return;

  const d = dateDe(c) || new Date();
  await ajouterIntervention({
    type: "cellule",
    objetId: c.siteId,
    nature: "panne",
    date: dateVersISO(d),
    description: description.trim() || a.titre,
    extra: {
      source: "controle",
      controleId,
      heure: d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
      photoUrls: a.photoUrl ? [a.photoUrl] : [],
      photoUrl: a.photoUrl || null
    }
  });
  await majSuivi(controleId, cle, { reporte: true });
}

document.addEventListener("click", async (e) => {
  const el = e.target.closest("#controles-liste [data-act]");
  if (!el) return;
  const { act, id, cle, statut } = el.dataset;
  el.disabled = true;
  try {
    if (act === "statut") await majSuivi(id, cle, { statut });
    else if (act === "reporter") await reporter(id, cle);
    else if (act === "suppr-controle") {
      if (!confirm("Supprimer ce contrôle ?")) { el.disabled = false; return; }
      await deleteDoc(doc(db, "controles", id));
      controles = controles.filter(c => c.id !== id);
    }
    afficher();
  } catch (err) {
    console.error(err);
    alert("Erreur : " + err.message);
    el.disabled = false;
  }
});

export async function chargerControlesSanitaires() {
  try { await charger(); }
  catch (err) {
    console.error(err);
    document.getElementById("controles-liste").innerHTML =
      `<p class="loading">Erreur de chargement : ${esc(err.message)}</p>`;
  }
}