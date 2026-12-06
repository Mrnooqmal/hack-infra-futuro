export const BRIEFING_LIMITS = {
  titlesPerLine: 3,
  sourcesPerLine: 6,
} as const;

const joinTitles = (titles: string[]): string => {
  const shown = titles.slice(0, BRIEFING_LIMITS.titlesPerLine);
  const rest = titles.length - shown.length;
  return rest > 0 ? `${shown.join('; ')} y ${rest} más` : shown.join('; ');
};

const lowerFirst = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

const joinAlternatives = (documents: string[]): string =>
  documents.map((document) => `«${document}»`).join(' o ');

export const BRIEFING_TEXTS = {
  coverage: (covered: number, households: number, gap: number): string =>
    gap > 0
      ? `El terreno cubre ${covered} de ${households} hogares; ${gap} quedan sin solución.`
      : `El terreno cubre los ${households} hogares del campamento.`,
  ready: (titles: string[]): string => `Cumplido: ${joinTitles(titles)}.`,
  observation: (titles: string[]): string => `Con observaciones: ${joinTitles(titles)}.`,
  singleObservation: (title: string, note: string): string =>
    `Con observaciones: ${lowerFirst(title)}. ${note}`,
  pending: (count: number, titles: string[]): string =>
    `${count === 1 ? 'Falta 1 trámite' : `Faltan ${count} trámites`}: ${joinTitles(titles)}.`,
  nextResolve: (title: string, note: string): string =>
    `Ahora: resolver la observación de «${title}». ${note}`,
  nextStep: (title: string, responsible: string): string =>
    `Ahora: ${lowerFirst(title)} (${responsible}).`,
  pendingItem: (title: string, documents: string[]): string =>
    documents.length > 0 ? `${title} (subir ${joinAlternatives(documents)})` : title,
  nextStepWithDocuments: (title: string, responsible: string, documents: string[]): string =>
    `Ahora: ${lowerFirst(title)} (${responsible}). Sube ${joinAlternatives(documents)}.`,
  nextStepWithRequest: (title: string, responsible: string, request: string): string =>
    `Ahora: ${lowerFirst(title)} (${responsible}). Pedir: ${lowerFirst(request)}`,
} as const;

export const STEP_REFERENCE = (order: number): RegExp => new RegExp(`\\bpaso ${order}\\b`, 'i');

export const STEP_NOTE_TEXTS = {
  riskRule:
    'El terreno tiene riesgo medio o alto según las capas de riesgo; el paso exige un estudio fundado antes de darlo por cumplido.',
  meets: (document: string, count: number): string =>
    `${document} cumple los ${count} puntos revisados.`,
  meetsWithObservations: (document: string, missing: string[]): string =>
    `${document} sirve, pero no informa: ${joinTitles(missing)}.`,
  doesNotMeet: (document: string, mismatches: string[]): string =>
    `${document} no corresponde al caso: ${joinTitles(mismatches)}.`,
  mismatch: (requirement: string, expected: string, found: string): string =>
    `${lowerFirst(requirement)} esperado ${expected}, el documento dice ${found}`,
  keptByRiskRule: (riskNote: string, documentNote: string): string => `${documentNote} ${riskNote}`,
  keptMet: (documentNote: string): string =>
    `${documentNote} El paso sigue cumplido por la evidencia anterior.`,
} as const;

export const DOCUMENT_SOURCE_TEXTS = {
  fallbackTitle: 'Documento del caso',
  excerptItem: (requirement: string, found: string): string => `${requirement}: ${found}`,
} as const;
