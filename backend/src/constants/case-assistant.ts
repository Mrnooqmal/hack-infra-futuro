export const CASE_ASSISTANT_LIMITS = {
  maxTokens: 600,
  timeoutMs: 15_000,
  maxRetries: 0,
  answerMaxChars: 1_200,
  sourceExcerptChars: 600,
  criterionValueChars: 80,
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

export const CASE_ASSISTANT_SECTION_ALIASES = [
  { kind: 'next_action', aliases: ['next_action', 'next', 'siguiente', 'ahora'] },
  { kind: 'pending', aliases: ['pending', 'pendiente', 'falta', 'missing'] },
  { kind: 'observation', aliases: ['observation', 'observacion', 'riesgo', 'risk'] },
  { kind: 'ready', aliases: ['ready', 'cumplido', 'listo'] },
  { kind: 'coverage', aliases: ['coverage', 'cobertura', 'gap', 'hogares'] },
] as const;
