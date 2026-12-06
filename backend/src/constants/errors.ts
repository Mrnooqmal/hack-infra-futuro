import { HTTP_STATUS } from './http';

export interface ErrorDefinition {
  code: string;
  message: string;
  status: number;
}

export const ERRORS = {
  serviceUnavailable: {
    code: 'service_unavailable',
    message: 'El servicio todavía no está disponible.',
    status: HTTP_STATUS.serviceUnavailable,
  },
  internal: {
    code: 'internal_error',
    message: 'No pudimos procesar la solicitud. Intenta de nuevo en unos minutos.',
    status: HTTP_STATUS.internalError,
  },
  invalidRequest: {
    code: 'invalid_request',
    message: 'La solicitud no es válida. Revisa los datos enviados.',
    status: HTTP_STATUS.badRequest,
  },
  invalidResourceId: {
    code: 'invalid_resource_id',
    message: 'El identificador indicado no es válido.',
    status: HTTP_STATUS.badRequest,
  },
  idempotencyKeyRequired: {
    code: 'idempotency_key_required',
    message: 'Falta el encabezado Idempotency-Key o su valor no es válido.',
    status: HTTP_STATUS.badRequest,
  },
  idempotencyConflict: {
    code: 'idempotency_key_conflict',
    message: 'La llave de idempotencia ya se usó con otra solicitud.',
    status: HTTP_STATUS.conflict,
  },
  reportNotAllowed: {
    code: 'report_not_allowed',
    message: 'Por ahora solo se pueden generar fichas de los campamentos de la demostración.',
    status: HTTP_STATUS.forbidden,
  },
  reportNotFound: {
    code: 'report_not_found',
    message: 'No hay ficha para este campamento.',
    status: HTTP_STATUS.notFound,
  },
  agentRunNotFound: {
    code: 'agent_run_not_found',
    message: 'No hay registro del agente con este identificador.',
    status: HTTP_STATUS.notFound,
  },
  decisionNotFound: {
    code: 'decision_not_found',
    message: 'No hay un acta de decisión con este identificador.',
    status: HTTP_STATUS.notFound,
  },
  enqueueFailed: {
    code: 'report_enqueue_failed',
    message: 'No pudimos poner en cola la ficha. Intenta de nuevo con una nueva solicitud.',
    status: HTTP_STATUS.internalError,
  },
  caseNotFound: {
    code: 'case_not_found',
    message: 'El campamento o el terreno indicado no está en los datos publicados.',
    status: HTTP_STATUS.notFound,
  },
  reportTimeout: {
    code: 'report_timeout',
    message: 'La ficha no terminó a tiempo. Intenta de nuevo con una nueva solicitud.',
    status: HTTP_STATUS.internalError,
  },
  reportInconsistent: {
    code: 'report_integrity_failed',
    message:
      'La ficha generada citaba fuentes inexistentes y no se guardó. Intenta de nuevo con una nueva solicitud.',
    status: HTTP_STATUS.internalError,
  },
  reportFailed: {
    code: 'report_generation_failed',
    message: 'No pudimos generar la ficha. Intenta de nuevo con una nueva solicitud.',
    status: HTTP_STATUS.internalError,
  },
  documentNotAllowed: {
    code: 'document_not_allowed',
    message: 'Por ahora solo se pueden subir documentos a los campamentos de la demostración.',
    status: HTTP_STATUS.forbidden,
  },
  documentLimitReached: {
    code: 'document_limit_reached',
    message: 'Este campamento ya tiene el máximo de documentos permitidos.',
    status: HTTP_STATUS.conflict,
  },
  documentNotFound: {
    code: 'document_not_found',
    message: 'El documento indicado no existe en este campamento.',
    status: HTTP_STATUS.notFound,
  },
  documentNotReplaceable: {
    code: 'document_not_replaceable',
    message: 'Este documento ya no está vigente, así que no se puede reemplazar.',
    status: HTTP_STATUS.conflict,
  },
  replacementInProgress: {
    code: 'replacement_in_progress',
    message: 'Este documento ya tiene una versión nueva en proceso. Espera a que termine.',
    status: HTTP_STATUS.conflict,
  },
  documentAlreadyReplaced: {
    code: 'document_already_replaced',
    message: 'Este documento ya fue reemplazado por una versión más reciente.',
    status: HTTP_STATUS.conflict,
  },
  stepNotFound: {
    code: 'step_not_found',
    message: 'La ficha no tiene un paso con este identificador.',
    status: HTTP_STATUS.notFound,
  },
  reportChanged: {
    code: 'report_changed',
    message: 'La ficha cambió mientras la revisabas. Recárgala y vuelve a intentar.',
    status: HTTP_STATUS.conflict,
  },
  riskLocked: {
    code: 'risk_locked',
    message:
      'Este paso está fijado por la regla de riesgo y no se puede confirmar. Se resuelve con evidencia nueva sobre el riesgo.',
    status: HTTP_STATUS.conflict,
  },
  uploadExpired: {
    code: 'upload_expired',
    message: 'El archivo no llegó a tiempo. Vuelve a subirlo.',
    status: HTTP_STATUS.badRequest,
  },
} as const satisfies Record<string, ErrorDefinition>;

export const documentTooLarge = (maxMegabytes: number): ErrorDefinition => ({
  code: 'document_too_large',
  message: `El archivo supera el tamaño máximo de ${maxMegabytes} MB.`,
  status: HTTP_STATUS.badRequest,
});
