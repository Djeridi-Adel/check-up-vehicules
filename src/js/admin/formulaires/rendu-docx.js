// src/js/admin/formulaires/rendu-docx.js
// Rend un document (modèle neutre) en fichier Word (.docx) avec la bibliothèque « docx »
// (chargée en global `docx` par la page). Même charte que le rendu HTML.

const VIOLET = "5B2D8E";
const CLAIR = "F3EEF9";
const BORD = "B9A5D6";
const POLICE = "Arial Narrow";
const LARGEUR = 10206; // largeur utile en twips (A4 − marges 1,5 cm)

const norm = (runs) => (runs || []).map((r) => (typeof r === "string" ? { t: r } : r));

function textRuns(runs, base = {}) {
  const { TextRun } = globalThis.docx;
  const out = [];
  norm(runs).forEach((r) => {
    String(r.t).split("\n").forEach((segment, idx) => {
      out.push(new TextRun({
        text: segment, break: idx > 0 ? 1 : undefined,
        bold: r.b || base.b, italics: r.i || base.i, underline: r.u ? {} : undefined,
        color: r.c || base.color, size: base.size || 18, font: POLICE
      }));
    });
  });
  return out;
}

const glyphe = (cochee) => {
  const { TextRun } = globalThis.docx;
  return new TextRun({ text: cochee ? "☒" : "☐", font: "Segoe UI Symbol", size: 20 });
};

function paragrapheBloc(b) {
  const { Paragraph, TextRun, TabStopType } = globalThis.docx;
  if (b.type === "puce") {
    return new Paragraph({
      tabStops: [{ type: TabStopType.LEFT, position: 360 }], indent: { left: 360, hanging: 360 }, spacing: { after: 40 },
      children: [new TextRun({ text: "•\t", font: POLICE, size: 19 }), ...textRuns(b.runs)]
    });
  }
  if (b.type === "case") {
    return new Paragraph({
      tabStops: [{ type: TabStopType.LEFT, position: 360 }], indent: { left: 360, hanging: 360 }, spacing: { after: 20 },
      children: [glyphe(b.cochee), new TextRun({ text: "\t", font: POLICE }), ...textRuns(b.runs)]
    });
  }
  if (b.type === "espace") return new Paragraph({ children: [new TextRun({ text: "", size: 20 })], spacing: { after: 120 } });
  return new Paragraph({ spacing: { after: 50 }, children: textRuns(b.runs) });
}

// paragraphe vide de 1 pt servant d'espacement entre deux tableaux (ne déborde pas inutilement sur une 2e page)
const spacer = (apres = 0) => new globalThis.docx.Paragraph({ spacing: { after: apres, line: 20, lineRule: "exact" }, run: { size: 2 }, children: [] });

const bordures = (couleur = BORD, taille = 4) => {
  const { BorderStyle } = globalThis.docx;
  const l = { style: BorderStyle.SINGLE, size: taille, color: couleur };
  return { top: l, bottom: l, left: l, right: l };
};

const aucuneBordure = () => {
  const { BorderStyle } = globalThis.docx;
  const l = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  return { top: l, bottom: l, left: l, right: l };
};

function celluleDocx(contenu, largeur, { fill, valign, marges, sansBord } = {}) {
  const { TableCell, WidthType, ShadingType, VerticalAlign } = globalThis.docx;
  return new TableCell({
    width: { size: largeur, type: WidthType.DXA },
    borders: sansBord ? aucuneBordure() : bordures(),
    shading: fill ? { type: ShadingType.CLEAR, fill, color: "auto" } : undefined,
    verticalAlign: valign || VerticalAlign.TOP,
    margins: marges || { top: 45, bottom: 45, left: 110, right: 110 },
    children: contenu
  });
}

function tableDocx(colonnes, rows) {
  const { Table, WidthType } = globalThis.docx;
  return new Table({ width: { size: LARGEUR, type: WidthType.DXA }, columnWidths: colonnes, rows });
}

function blocsDocx(b, logo) {
  const D = globalThis.docx;
  const { Paragraph, TextRun, TableRow, AlignmentType, BorderStyle, VerticalAlign } = D;
  switch (b.type) {
    case "banniere": {
      const { ImageRun } = D;
      const titre = new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: b.texte, bold: true, color: "FFFFFF", size: 28, font: POLICE })]
      });
      const marges = { top: 70, bottom: 70, left: 110, right: 110 };
      let ligne;
      if (logo && logo.data) {
        // logo dans le bandeau, à gauche, titre centré (comme le modèle Word d'origine)
        const h = 44, w = Math.round(h * (logo.largeur / logo.hauteur));
        const wLogo = 1500, wTitre = LARGEUR - wLogo;
        const cLogo = celluleDocx([new Paragraph({ children: [new ImageRun({ data: logo.data, type: logo.type || "png", transformation: { width: w, height: h } })] })],
          wLogo, { fill: VIOLET, valign: VerticalAlign.CENTER, marges, sansBord: true });
        const titreDecale = new Paragraph({ alignment: AlignmentType.CENTER, indent: { right: wLogo }, // marge à droite = largeur du logo : le titre reste centré
          children: [new TextRun({ text: b.texte, bold: true, color: "FFFFFF", size: 28, font: POLICE })] });
        const cTitre = celluleDocx([titreDecale], wTitre, { fill: VIOLET, valign: VerticalAlign.CENTER, marges, sansBord: true });
        const cVide = celluleDocx([spacer(0)], wLogo, { fill: VIOLET, marges, sansBord: true });
        ligne = tableDocx([wLogo, wTitre, wLogo], [new TableRow({ children: [cLogo, cTitre, cVide] })]);
      } else {
        const cell = celluleDocx([titre], LARGEUR, { fill: VIOLET, valign: VerticalAlign.CENTER, marges: { top: 120, bottom: 120, left: 110, right: 110 } });
        ligne = tableDocx([LARGEUR], [new TableRow({ children: [cell] })]);
      }
      return [ligne, spacer(60)];
    }
    case "infos": {
      const w1 = Math.round(LARGEUR * 0.3), w2 = LARGEUR - w1;
      const rows = b.lignes.map(([label, runs]) => new TableRow({ children: [
        celluleDocx([new Paragraph({ children: textRuns([{ t: label, b: true, c: VIOLET }], { size: 18 }) })], w1, { fill: CLAIR }),
        celluleDocx(String(norm(runs).map((r) => r.t).join("")).split("\n").map((seg, idx, arr) =>
          new Paragraph({ children: textRuns(idx === 0 && arr.length === 1 ? runs : [seg]) })), w2)
      ] }));
      return [tableDocx([w1, w2], rows), spacer(60)];
    }
    case "titre":
      return [new Paragraph({
        keepNext: true, spacing: { before: 120, after: 60 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: VIOLET, space: 2 } },
        children: [new TextRun({ text: b.texte, bold: true, color: VIOLET, size: 24, font: POLICE })]
      })];
    case "sousTitre":
      return [new Paragraph({ keepNext: true, spacing: { before: 90, after: 50 },
        children: [new TextRun({ text: b.texte, bold: true, color: "7A4FB0", size: 20, font: POLICE })] })];
    case "ligne": case "puce": case "case": case "espace": return [paragrapheBloc(b)];
    case "casesInline": {
      const children = [];
      b.items.forEach((it) => { children.push(glyphe(it.cochee), new TextRun({ text: " ", font: POLICE }), ...textRuns(it.runs), new TextRun({ text: "          ", font: POLICE })); });
      return [new Paragraph({ spacing: { after: 80 }, children })];
    }
    case "boite": {
      const lignes = String(b.texte).split(/\r?\n/);
      const vide = !String(b.texte).trim();
      const paras = vide
        ? Array.from({ length: b.minLignes }, () => new Paragraph({ children: [new TextRun({ text: " ", size: 18 })] }))
        : lignes.map((l) => new Paragraph({ children: textRuns([l || " "]) }));
      return [tableDocx([LARGEUR], [new TableRow({ children: [celluleDocx(paras, LARGEUR)] })]), spacer(80)];
    }
    case "tableau": {
      const w = b.colonnes.map((p) => Math.round(LARGEUR * p / 100));
      const rows = [];
      if (b.entete) {
        rows.push(new TableRow({ tableHeader: true, children: b.entete.map((c, idx) => celluleDocx([
          new Paragraph({ alignment: c.align === "center" ? AlignmentType.CENTER : AlignmentType.LEFT,
            children: textRuns([{ t: c.t || "", b: true, c: VIOLET }], { size: 18 }) })
        ], w[idx], { fill: CLAIR, valign: VerticalAlign.CENTER })) }));
      }
      b.lignes.forEach((row) => rows.push(new TableRow({ cantSplit: true, children: row.map((c, idx) => celluleDocx(
        c.blocs.map((bb) => {
          const p = paragrapheBloc(bb);
          return c.align === "center" ? new Paragraph({ alignment: AlignmentType.CENTER, children: textRuns(bb.runs || []) }) : p;
        }), w[idx], { fill: c.fill, valign: c.align === "center" ? VerticalAlign.CENTER : VerticalAlign.TOP })) })));
      return [tableDocx(w, rows), spacer(80)];
    }
    case "colonnes": {
      const n = b.cols.length, w = Math.floor(LARGEUR / n);
      const cells = b.cols.map((c) => celluleDocx(c.flatMap((bb) => blocsDocx(bb, logo)), w, { sansBord: true, marges: { top: 0, bottom: 0, left: 60, right: 100 } }));
      return [tableDocx(b.cols.map(() => w), [new TableRow({ children: cells })]), spacer(40)];
    }
    case "cadre": {
      const tete = celluleDocx([new Paragraph({ children: textRuns([{ t: b.titre, b: true, c: VIOLET }], { size: 18 }) })], LARGEUR, { fill: CLAIR });
      const corps = celluleDocx(b.blocs.map(paragrapheBloc), LARGEUR);
      return [tableDocx([LARGEUR], [new TableRow({ children: [tete] }), new TableRow({ cantSplit: true, children: [corps] })]), spacer(0)];
    }
    default: return [];
  }
}

// logo = { data: Uint8Array, largeur, hauteur, type: 'png' | 'jpg' } (facultatif)
export async function genererDocx(doc, { logo = null } = {}) {
  const D = globalThis.docx;
  if (!D) throw new Error("La bibliothèque Word n'a pas pu se charger.");
  const { Document, Packer, Paragraph, TextRun, Header, Footer, AlignmentType, BorderStyle, PageNumber, ImageRun } = D;

  const enfants = [];
  doc.blocs.forEach((b) => enfants.push(...blocsDocx(b, logo)));

  const petit = { size: 16, color: VIOLET, font: POLICE };
  const document = new Document({
    creator: "Ville de Valence — Propreté Urbaine",
    title: doc.enTete || "Document",
    styles: {
      default: { document: { run: { font: POLICE, size: 18 } } },
      paragraphStyles: [{ id: "PiedPage", name: "Pied de page Valence", basedOn: "Normal", run: { font: POLICE, size: 16, color: VIOLET } }]
    },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 840, right: 850, bottom: 700, left: 850, header: 420, footer: 340 } } },
      headers: { default: new Header({ children: [new Paragraph({
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: VIOLET, space: 2 } },
        children: [new TextRun({ text: doc.enTete || "", ...petit })]
      })] }) },
      footers: { default: new Footer({ children: [new Paragraph({
        style: "PiedPage", alignment: AlignmentType.CENTER,
        children: [
          new TextRun({ text: "Document interne – Ville de Valence   |   Page ", ...petit }),
          new TextRun({ children: [PageNumber.CURRENT], ...petit }),
          new TextRun({ text: " / ", ...petit }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], ...petit })
        ]
      })] }) },
      children: enfants
    }]
  });
  return Packer.toBlob(document);
}
