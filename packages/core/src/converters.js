import fs from "node:fs";
import path from "node:path";

/**
 * Convertit un PDF en markdown condensé (texte extrait, tronqué si volumineux).
 * Ne garde pas le PDF brut — l'idée est d'en sortir l'essentiel lisible par un modèle.
 */
async function pdfToMarkdown(absolutePath, displayName) {
  const { PDFParse } = await import("pdf-parse");
  const buffer = fs.readFileSync(absolutePath);
  const parser = new PDFParse({ data: buffer });
  try {
    const info = await parser.getInfo();
    const { text } = await parser.getText();
    const cleanText = text
      .replace(/--\s*\d+\s*of\s*\d+\s*--/g, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    return [
      `# ${displayName || path.basename(absolutePath)}`,
      "",
      `- pages: ${info.total ?? info.numpages ?? "?"}`,
      "",
      "## Contenu extrait",
      "",
      cleanText.slice(0, 8000), // garde-fou : au-delà, préférer compress_text sur le résultat
    ].join("\n");
  } finally {
    await parser.destroy();
  }
}

/** Convertit un DOCX en markdown (texte brut, structure simplifiée). */
async function docxToMarkdown(absolutePath, displayName) {
  const mammoth = (await import("mammoth")).default;
  const { value: text } = await mammoth.extractRawText({ path: absolutePath });
  return [
    `# ${displayName || path.basename(absolutePath)}`,
    "",
    text.trim().slice(0, 8000),
  ].join("\n");
}

/**
 * Convertit un JSON en résumé de structure (clés, types, tailles) plutôt qu'un dump brut —
 * c'est la structure qui compte pour un modèle, pas chaque valeur.
 */
function describeValue(value, depth = 0, maxDepth = 3) {
  if (depth > maxDepth) return "…";
  if (Array.isArray(value)) {
    if (value.length === 0) return "[] (vide)";
    return `array[${value.length}] d'éléments type ${typeof value[0]}${
      typeof value[0] === "object" && value[0] !== null
        ? " { " + Object.keys(value[0]).join(", ") + " }"
        : ""
    }`;
  }
  if (value !== null && typeof value === "object") {
    const keys = Object.keys(value);
    return `objet { ${keys.join(", ")} }`;
  }
  return `${typeof value}${typeof value === "string" ? ` ("${value.slice(0, 40)}")` : ` (${value})`}`;
}

function jsonToMarkdown(absolutePath, displayName) {
  const raw = fs.readFileSync(absolutePath, "utf-8");
  const data = JSON.parse(raw);
  const lines = [`# ${displayName || path.basename(absolutePath)}`, "", "## Structure"];

  function walk(obj, depth = 0) {
    if (depth > 3) return;
    if (Array.isArray(obj)) {
      if (obj.length && typeof obj[0] === "object" && obj[0] !== null) {
        walk(obj[0], depth);
      }
      return;
    }
    if (obj !== null && typeof obj === "object") {
      for (const [key, value] of Object.entries(obj)) {
        lines.push(`${"  ".repeat(depth)}- **${key}**: ${describeValue(value)}`);
        if (value !== null && typeof value === "object") {
          walk(value, depth + 1);
        }
      }
    }
  }
  walk(data);
  return lines.join("\n");
}

const CONVERTERS = {
  ".pdf": pdfToMarkdown,
  ".docx": docxToMarkdown,
  ".json": (p, name) => Promise.resolve(jsonToMarkdown(p, name)),
};

/**
 * Convertit un document (pdf/docx/json) en markdown condensé.
 * displayName (optionnel) : nom à afficher dans le markdown si absolutePath est un
 * fichier temporaire (ex: upload) dont le nom ne doit pas apparaître à l'utilisateur.
 */
export async function convertDocument(absolutePath, displayName) {
  const ext = path.extname(absolutePath).toLowerCase();
  const converter = CONVERTERS[ext];
  if (!converter) {
    throw new Error(`Format non supporté: ${ext}. Formats gérés: ${Object.keys(CONVERTERS).join(", ")}`);
  }
  return converter(absolutePath, displayName);
}

export const SUPPORTED_DOCUMENT_EXTENSIONS = Object.keys(CONVERTERS);
