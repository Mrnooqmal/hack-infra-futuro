export const RUN_MESSAGES = {
  noDelivery: 'El agente terminó sin entregar la ficha.',
  apiFailure: 'No se pudo completar la consulta al modelo de lenguaje.',
  unexpectedFailure: 'La ejecución del agente falló por un error interno.',
  researchBudget: (maxToolCalls: number): string =>
    `Tienes ${maxToolCalls} búsquedas o lecturas en total para este caso; entregar_ficha no cuenta. Elige las que más aporten y entrega la ficha antes de agotarlas.`,
  availableNorms: (norms: ReadonlyArray<{ norm_id: string; title: string }>): string =>
    norms.length > 0
      ? `leer_articulo solo tiene estas normas (id_norma: nombre): ${norms.map((norm) => `${norm.norm_id}: ${norm.title}`).join('; ')}. Otras normas no están disponibles; no las pidas.`
      : 'leer_articulo no tiene normas disponibles para este caso; no lo uses.',
  availableDocuments: (documents: ReadonlyArray<{ slug: string; title: string }>): string =>
    documents.length > 0
      ? `leer_documento solo tiene estos documentos (slug: título): ${documents.map((doc) => `${doc.slug}: ${doc.title}`).join('; ')}. Otras rutas no están disponibles; no las pidas.`
      : 'leer_documento no tiene documentos disponibles para este caso; no lo uses.',
  caseIntro: 'Caso a revisar, solo con identificadores internos y datos públicos:',
  knownSourcesIntro:
    'Fuentes que el caso ya cita, con su extracto. Puedes citarlas por su source_id sin volver a buscarlas:',
  maxTokens:
    'La respuesta del modelo se cortó por llegar al máximo de tokens. No se ejecutaron sus herramientas.',
  limitReached:
    'Se alcanzó el límite de llamadas o de gasto. El agente se detuvo antes de terminar.',
  toolLimitReached: 'Se alcanzó el límite de llamadas o de gasto de esta ejecución.',
  toolLimitForModel:
    'Se alcanzó el límite de búsquedas. No hagas más búsquedas: entrega la ficha con entregar_ficha usando las fuentes que ya tienes y marca lo que falta en missing_data.',
  refusal: (category: string | null): string =>
    `El modelo rechazó continuar${category ? ` (categoría ${category})` : ''}. La ficha queda sin capa legal del agente.`,
} as const;

export const EXTERNAL_CONTENT_MESSAGES = {
  removedTag: '[etiqueta removida]',
  noText: 'Sin texto disponible: esta fuente no se puede citar.',
  noResults: 'Sin resultados.',
} as const;

export const TOOL_STEP_MESSAGES = {
  searchDictamenes: {
    done: (query: string, found: number): string =>
      `Buscó dictámenes sobre "${query}": ${found} resultados.`,
    failed: (query: string): string => `No se pudo buscar dictámenes sobre "${query}".`,
  },
  searchRulings: {
    done: (query: string, found: number): string =>
      `Buscó fallos sobre "${query}": ${found} resultados.`,
    failed: (query: string): string => `No se pudo buscar fallos sobre "${query}".`,
  },
  readArticle: {
    done: (normId: string, article: string): string =>
      `Leyó el artículo ${article} de la norma ${normId}.`,
    failed: (normId: string, article: string): string =>
      `El artículo ${article} de la norma ${normId} no está disponible. Usa solo las normas de la lista y no repitas esta lectura.`,
    notCached: (normId: string, article: string): string =>
      `El artículo ${article} de la norma ${normId} no está disponible en la caché de Ley Chile. No repitas esta lectura: déjalo en missing_data y sigue con el caso.`,
  },
  readDocument: {
    done: (slug: string, query: string, found: number): string =>
      found > 0
        ? `Leyó el documento ${slug} buscando "${query}" y encontró pasajes.`
        : `Leyó el documento ${slug} buscando "${query}" y no encontró pasajes.`,
    failed: (slug: string): string => `No se pudo leer el documento ${slug}.`,
  },
} as const;

export const SOURCE_TITLES = {
  dictamen: (number: string, year: number): string =>
    `Dictamen ${number}/${year} de la Contraloría`,
  dictamenReference: (number: string, year: number): string => `${number}/${year}`,
  ruling: (court: string, rol: string | null): string =>
    rol ? `Fallo de ${court}, rol ${rol}` : `Fallo de ${court}`,
  article: (normTitle: string, article: string): string => `${normTitle}, artículo ${article}`,
  articleReference: (article: string): string => `art. ${article}`,
  rulingReference: (court: string, rol: string): string => `${court} rol ${rol}`,
  rulingOutcome: (outcome: string): string => `Resultado: ${outcome}.`,
  rulingAppealType: (appealType: string): string => `Recurso: ${appealType}.`,
  rulingMatters: (matters: string[]): string => `Materias: ${matters.join('; ')}.`,
  rulingDescriptors: (descriptors: string[]): string => `Descriptores: ${descriptors.join('; ')}.`,
  rulingCitedNorms: (norms: string[]): string => `Normas citadas: ${norms.join('; ')}.`,
} as const;

const RECOMMENDATION_LABELS: Record<string, string> = {
  stay: 'radicar',
  relocate: 'trasladar',
  insufficient_information: 'información insuficiente',
};

const COVERAGE_STATUS_LABELS: Record<string, string> = {
  covered: 'completa',
  partial: 'parcial',
  none: 'sin candidatos elegibles',
  unknown: 'sin capacidad calculable',
};

export const RULES_ENGINE_SOURCE_TEXTS = {
  title: (rulesVersion: string): string =>
    `Motor de reglas, versión ${rulesVersion}: evaluación del campamento`,
  recommendation: (recommendation: string): string =>
    `Recomendación del motor: ${RECOMMENDATION_LABELS[recommendation] ?? recommendation}.`,
  coverage: (covered: number, households: number, missing: number, status: string): string =>
    `Los terrenos elegibles cubren ${covered} de ${households} hogares; faltan ${missing}. Cobertura ${COVERAGE_STATUS_LABELS[status] ?? status}.`,
  eligible: (count: number): string => `Candidatos elegibles: ${count}.`,
} as const;

export const DRAFT_FACT_VALUES = {
  landFiscal: 'sí, en el registro de inmuebles fiscales del Ministerio de Bienes Nacionales',
} as const;

export const DRAFT_MESSAGES = {
  notice: (title: string): string =>
    `Con tu entrega el sistema prepara el borrador "${title}". Los datos del caso los pone el sistema; tú entregas en draft_grounds los fundamentos que lo respaldan, cada uno con sus fuentes.`,
  noDraft: 'Este caso no tiene borrador: deja draft_grounds vacío.',
  prepared: (title: string, grounds: number): string =>
    `Preparó el borrador "${title}" con ${grounds} ${grounds === 1 ? 'fundamento' : 'fundamentos'} del agente, todos con fuentes. Queda como borrador hasta que una persona lo revise y firme.`,
} as const;

const STATUS_LABELS: Record<string, string> = {
  met: 'cumplido',
  missing: 'falta',
  at_risk: 'en riesgo',
  unknown: 'desconocido',
};

const CITATION_REASONS: Record<string, string> = {
  not_captured: 'no fue devuelta por ninguna herramienta en esta ejecución',
  missing_excerpt: 'no tiene texto que respalde la afirmación',
  out_of_contract: 'no cumple el formato de fuente',
};

export const DELIVERY_MESSAGES = {
  citation: (sourceId: string, reason: string): string =>
    `La fuente ${sourceId} ${CITATION_REASONS[reason] ?? reason}.`,
  routeOrders: (expected: number[]): string =>
    expected.length > 0
      ? `route_review debe revisar exactamente una vez los pasos ${expected.join(', ')}.`
      : 'route_review debe ir vacío porque este caso no tiene ruta de trámites.',
  statusWithoutEvidence: (order: number, status: string): string =>
    `El paso ${order} quedó como ${status} sin evidence_source_ids.`,
  rejected: (count: number): string =>
    `Rechazó la entrega de la ficha: ${count} ${count === 1 ? 'problema' : 'problemas'} de citas o de ruta.`,
  rejectionForModel: (problems: string[]): string =>
    ['La ficha no se aceptó. Corrige esto y vuelve a entregar:', ...problems].join('\n- '),
  accepted: (statements: number, steps: number): string =>
    `Validó la ficha: ${statements} afirmaciones legales y ${steps} pasos revisados, todos con fuentes capturadas.`,
  acceptedForModel: 'Ficha recibida y validada. Termina sin llamar más herramientas.',
  stepReviewed: (order: number, title: string, status: string): string =>
    `Paso ${order}, ${title}: ${STATUS_LABELS[status] ?? status}.`,
} as const;
