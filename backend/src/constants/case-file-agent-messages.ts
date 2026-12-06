export const RUN_MESSAGES = {
  noDelivery: 'El agente terminó sin entregar la ficha.',
  apiFailure: 'No se pudo completar la consulta al modelo de lenguaje.',
  unexpectedFailure: 'La ejecución del agente falló por un error interno.',
  caseIntro: 'Caso a revisar, solo con identificadores internos y datos públicos:',
  maxTokens:
    'La respuesta del modelo se cortó por llegar al máximo de tokens. No se ejecutaron sus herramientas.',
  limitReached:
    'Se alcanzó el límite de llamadas o de gasto. El agente se detuvo antes de terminar.',
  toolLimitReached: 'Se alcanzó el límite de llamadas o de gasto de esta ejecución.',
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
      `No se pudo leer el artículo ${article} de la norma ${normId}.`,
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
  article: (normTitle: string, article: string): string => `${normTitle}, artículo ${article}`,
  articleReference: (article: string): string => `art. ${article}`,
  rulingReference: (court: string, rol: string): string => `${court} rol ${rol}`,
} as const;
