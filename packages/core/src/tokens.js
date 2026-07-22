import { encode } from "gpt-tokenizer";

/** Estimation du nombre de tokens d'un texte donné. */
export function countTokens(text) {
  if (!text) return 0;
  try {
    return encode(text).length;
  } catch {
    // fallback grossier si le texte contient des caractères non gérés
    return Math.ceil(text.length / 4);
  }
}
