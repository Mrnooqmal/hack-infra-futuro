export const CASE_ASSISTANT_LIMITS = {
  maxTokens: 600,
  timeoutMs: 15_000,
  maxRetries: 0,
  answerMaxChars: 1_200,
  sourceExcerptChars: 280,
  sourcesPerAnswer: 8,
} as const;

export const CASE_ASSISTANT_TEXTS = {
  noReport:
    'Todavía no hay una ficha terminada para este campamento. Genera la ficha y vuelve a preguntar.',
  outOfScope:
    'Solo puedo responder sobre la ficha de este campamento y no encontré esa información en ella.',
  unsupported:
    'No encontré una fuente en la ficha que respalde una respuesta. Revisa el detalle de los trámites o reformula la pregunta.',
} as const;
