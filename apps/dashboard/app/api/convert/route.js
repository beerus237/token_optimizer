import { convertDocument, compressText } from "@token-manager/core";
import { NextResponse } from "next/server";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

const ALLOWED_EXT = new Set([".pdf", ".docx", ".json"]);
const MAX_SIZE = 15 * 1024 * 1024; // 15 Mo

export async function POST(request) {
  const formData = await request.formData();
  const file = formData.get("file");
  if (!file) return NextResponse.json({ error: "Aucun fichier reçu" }, { status: 400 });

  const ext = path.extname(file.name).toLowerCase();
  if (!ALLOWED_EXT.has(ext)) {
    return NextResponse.json({ error: `Format non supporté: ${ext}. Formats acceptés: .pdf, .docx, .json` }, { status: 400 });
  }
  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: "Fichier trop volumineux (15 Mo max)." }, { status: 400 });
  }

  const tmpPath = path.join(os.tmpdir(), `${crypto.randomUUID()}${ext}`);
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(tmpPath, buffer);
    const markdown = await convertDocument(tmpPath, file.name);

    // Si le résultat reste volumineux, on propose directement une version compressée
    // (TextRank) à côté de la version complète, plutôt que de forcer un second appel.
    const { compressed, originalTokens, compressedTokens } = compressText(markdown, 0.4);
    const needsCompression = originalTokens > 1500;

    return NextResponse.json({
      filename: file.name,
      markdown,
      compressed: needsCompression ? compressed : null,
      tokens: { original: originalTokens, compressed: needsCompression ? compressedTokens : originalTokens },
    });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Échec de la conversion" }, { status: 500 });
  } finally {
    fs.rmSync(tmpPath, { force: true });
  }
}
