"use client";

/** Liste déroulante qui applique le filtre dès qu'on change de valeur (sans bouton « Filtrer »). */
export function AutoSubmitSelect(props: React.ComponentProps<"select">) {
  return <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}
