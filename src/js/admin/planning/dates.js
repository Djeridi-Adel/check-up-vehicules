// src/js/admin/planning/dates.js
// Fonctions de dates du planning (pures, sans état).

export function parseISO(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); }
export function toISO(d) { const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, "0"), day = String(d.getDate()).padStart(2, "0"); return `${y}-${m}-${day}`; }
export function addDays(iso, n) { const d = parseISO(iso); d.setDate(d.getDate() + n); return toISO(d); }
export function fmtLong(iso) { if (!iso) return ""; return parseISO(iso).toLocaleDateString("fr-FR", { weekday: "short", day: "2-digit", month: "short", year: "numeric" }); }
export function fmtShort(iso) { if (!iso) return ""; return parseISO(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }); }
export function getSundaysInRange(startIso, endIso) {
  if (!startIso || !endIso) return [];
  const out = []; let cur = parseISO(startIso); const end = parseISO(endIso);
  while (cur <= end) { if (cur.getDay() === 0) out.push(toISO(cur)); cur.setDate(cur.getDate() + 1); }
  return out;
}
