import "server-only";

/** L'assistant n'apparaît que si une clé API est configurée côté serveur. */
export function assistantConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

/** Modèle utilisé (modifiable sans toucher au code via ASSISTANT_MODEL). */
export function assistantModel(): string {
  return process.env.ASSISTANT_MODEL || "claude-opus-5-5";
}
