import { generateContext, readIndex, readModule } from "@token-manager/core";
import { NextResponse } from "next/server";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

// POST /api/analyze  { gitUrl: string }
//
// Vercel (serverless) n'a pas accès au disque de l'utilisateur : on clone le repo
// dans un dossier temporaire éphémère (/tmp, propre à l'invocation), on génère le
// contexte, on renvoie TOUT le contenu (index + modules) au navigateur, puis on
// supprime le dossier. Rien n'est persisté côté serveur — le résultat vit dans
// le state React du client le temps de la session.
export async function POST(request) {
  const { gitUrl } = await request.json();
  if (!gitUrl || !/^https:\/\/(github\.com|gitlab\.com)\//.test(gitUrl)) {
    return NextResponse.json(
      { error: "URL de repo invalide. Formats acceptés : https://github.com/... ou https://gitlab.com/..." },
      { status: 400 }
    );
  }

  const tmpDir = path.join(os.tmpdir(), `token-manager-${crypto.randomUUID()}`);

  try {
    execFileSync("git", ["clone", "--depth", "1", gitUrl, tmpDir], { stdio: "pipe", timeout: 45_000 });

    const result = await generateContext(tmpDir);
    const repoName = gitUrl.split("/").filter(Boolean).pop().replace(/\.git$/, "");
    const index = readIndex(tmpDir);

    // Récupère aussi chaque module pour que le navigateur puisse tout explorer
    // sans refaire d'appel serveur (et pour alimenter la recherche côté client).
    const manifestPath = path.join(tmpDir, ".token-manager/context/manifest.json");
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    const modules = Object.keys(manifest.modules).map((modulePath) => ({
      modulePath,
      content: readModule(tmpDir, modulePath),
    }));

    return NextResponse.json({ ...result, repoName, index, modules });
  } catch (err) {
    const message = err.status === "ETIMEDOUT" || err.signal === "SIGTERM"
      ? "Le clone a dépassé le délai autorisé (repo trop volumineux pour une analyse à la demande)."
      : "Impossible de cloner ou analyser ce repo. Vérifie qu'il est public et que l'URL est correcte.";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
