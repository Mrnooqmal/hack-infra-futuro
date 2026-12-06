export const REPORT_MESSAGES = {
  agentIncompleteSummary:
    'La revisión del expediente no terminó, por lo que esta ficha solo incluye la evaluación del motor de reglas.',
  agentFailedMissing:
    'La revisión del agente falló antes de entregar resultados: la capa legal y la ruta de trámites no se revisaron.',
  agentLimitMissing:
    'La revisión del agente se detuvo al alcanzar el límite de llamadas o de gasto: la capa legal y la ruta de trámites no se revisaron.',
  omittedSources: (count: number, where: string): string =>
    `Se omitieron ${count} ${count === 1 ? 'fuente citada' : 'fuentes citadas'} en ${where} porque no están en los datos publicados.`,
  omittedItems: (count: number, where: string): string =>
    `Se omitieron ${count} ${count === 1 ? 'elemento' : 'elementos'} de ${where} que quedaron sin fuente.`,
  stepDowngraded: (order: number): string =>
    `El paso ${order} de la ruta quedó como desconocido porque su evidencia no está en los datos publicados.`,
} as const;

export const REPORT_SECTIONS = {
  summary: 'el resumen',
  criteria: 'los criterios',
  legalLayer: 'la capa legal',
  route: 'la ruta de trámites',
  drafts: 'los borradores',
} as const;
