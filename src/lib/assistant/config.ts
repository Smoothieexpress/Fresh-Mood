import "server-only";

/** L'assistant n'apparaît que si une clé API est configurée côté serveur. */
export function assistantConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

/** Modèle utilisé : Haiku (le moins cher) par défaut, modifiable via ASSISTANT_MODEL sans toucher au code. */
export function assistantModel(): string {
  return process.env.ASSISTANT_MODEL || "claude-haiku-5-5";
}
