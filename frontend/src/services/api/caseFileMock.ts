import type {
  AgentRun,
  CaseDocument,
  CaseDocumentList,
  DocumentUploadTicket,
  Report,
  ReportJob,
  Source,
  StepConfirmation,
} from '@hif/contracts';
import documentListExample from '../../../../docs/CONTRACTS/examples/api-case-document-list.example.json';
import uploadTicketExample from '../../../../docs/CONTRACTS/examples/api-document-upload-ticket.example.json';
import { MOCK_AGENT, STEP_CONFIRMATION_SOURCE_PREFIX } from '../../constants/caseFile';
import { TEXTS } from '../../constants/texts';
import { fillTemplate } from '../../components/map/format';
import { canonicalJson, sha256Hex } from '../../components/decision/contentHash';
import { applyDocumentVerdicts, type ReviewedDocument } from '../reportVerdicts';
import type { CaseFileApi } from './caseFile';
import { mockReviewFor } from './caseFileMockReviews';
import { isMissingQuestion, summarize } from '../caseFileAssistant';
import { getPregeneratedReport } from './staticData';

const MOCK_MODEL = 'modelo-simulado';
const MOCK_LIMITS = { max_tool_calls: 20, max_cost_usd: 1 };
const MOCK_COST_PER_STEP_USD = 0.02;
const MOCK_TOKENS_PER_STEP = { input: 2400, output: 320 };

type MockStep = Pick<AgentRun['steps'][number], 'kind' | 'summary' | 'tool' | 'source_ids'>;

const MOCK_SOURCES: Source[] = [
  {
    id: 'sii_mapas:ficticio-1',
    type: 'sii_mapas',
    title: 'SII Mapas, rol ficticio 0000-1',
    reference: '0000-1',
    excerpt: 'SITIO ERIAZO',
    retrieved_at: '2026-12-06T09:00:00-03:00',
  },
  {
    id: 'prc:ficticio:Z1',
    type: 'prc',
    title: 'Plan regulador, zona ficticia Z1',
    reference: 'Z1',
    excerpt: 'Usos permitidos: residencial, equipamiento.',
    retrieved_at: '2026-12-06T09:00:00-03:00',
  },
  {
    id: 'ley_chile:ficticio:art1',
    type: 'ley_chile',
    title: 'Norma ficticia, artículo 1',
    reference: 'art. 1',
    excerpt: 'Texto ficticio del artículo para la demostración.',
    retrieved_at: '2026-12-06T09:00:00-03:00',
  },
  {
    id: 'contraloria_dictamen:ficticio-1',
    type: 'contraloria_dictamen',
    title: 'Dictamen ficticio N 1',
    reference: 'N 1',
    excerpt: 'Materia ficticia sobre destinación de inmuebles fiscales.',
    retrieved_at: '2026-12-06T09:00:00-03:00',
  },
  {
    id: 'uploaded_document:ordenanza-ficticia',
    type: 'uploaded_document',
    title: 'Ordenanza del plan regulador (documento ficticio)',
    reference: 'art. 10',
    excerpt: 'Densidad máxima ficticia: 400 hab/ha.',
    retrieved_at: '2026-12-06T09:00:00-03:00',
  },
];

const MOCK_STEPS: MockStep[] = [
  {
    kind: 'plan',
    summary: 'Datos ficticios. Terreno fiscal eriazo: busco destinación y requisitos de la ruta.',
    tool: null,
    source_ids: [],
  },
  {
    kind: 'tool_call',
    summary: 'Busco dictámenes sobre destinación de inmuebles fiscales a vivienda.',
    tool: 'croma_search_dictamenes',
    source_ids: ['contraloria_dictamen:ficticio-1'],
  },
  {
    kind: 'tool_call',
    summary: 'Busco artículos de la norma que regula la transferencia al SERVIU.',
    tool: 'croma_search_ley_chile',
    source_ids: ['ley_chile:ficticio:art1'],
  },
  {
    kind: 'read_document',
    summary: 'Leo la ordenanza cargada y extraigo la densidad máxima de la zona.',
    tool: 'read_document',
    source_ids: ['uploaded_document:ordenanza-ficticia'],
  },
  {
    kind: 'check_requirement',
    summary: 'Paso 1: el terreno figura como eriazo en el SII. Cumplido.',
    tool: null,
    source_ids: ['sii_mapas:ficticio-1'],
  },
  {
    kind: 'check_requirement',
    summary: 'Paso 2: no hay constancia de calificación de Bienes Nacionales. Falta.',
    tool: null,
    source_ids: [],
  },
  {
    kind: 'draft',
    summary: 'Preparo el borrador de solicitud de destinación a Bienes Nacionales.',
    tool: null,
    source_ids: ['ley_chile:ficticio:art1', 'sii_mapas:ficticio-1'],
  },
  {
    kind: 'validation',
    summary: 'Todas las afirmaciones tienen fuente con extracto. Ficha aceptada.',
    tool: null,
    source_ids: [],
  },
];

const buildReport = (settlementId: string, runId: string, at: string): Report => ({
  id: `report-${settlementId}`,
  settlement_id: settlementId,
  land_id: 'ficticio-1',
  recommendation: 'relocate',
  summary: {
    text: 'Datos ficticios. El terreno rol 0000-1 es eriazo y su zona permite vivienda. Falta la calificación de Bienes Nacionales para pedir la transferencia.',
    source_ids: ['sii_mapas:ficticio-1', 'prc:ficticio:Z1'],
  },
  criteria: [
    {
      key: 'residential_allowed',
      label: 'Uso residencial permitido en la zona',
      value: true,
      passes: true,
      source_ids: ['prc:ficticio:Z1'],
    },
    {
      key: 'vacant_land',
      label: 'Terreno eriazo',
      value: true,
      passes: true,
      source_ids: ['sii_mapas:ficticio-1'],
    },
    {
      key: 'fiscal_ownership',
      label: 'Dominio fiscal confirmado',
      value: null,
      passes: null,
      source_ids: [],
    },
  ],
  legal_layer: [
    {
      kind: 'norm',
      statement:
        'El MINVU puede pedir la transferencia de terrenos fiscales calificados como aptos.',
      source_ids: ['ley_chile:ficticio:art1'],
    },
    {
      kind: 'dictamen',
      statement: 'La destinación requiere acto administrativo de Bienes Nacionales.',
      source_ids: ['contraloria_dictamen:ficticio-1'],
    },
  ],
  procedure_route: {
    template_id: 'fiscal_residential',
    steps: [
      {
        step_id: 'confirm_fiscal_ownership',
        order: 1,
        title: 'Verificar condición del terreno',
        requirement: 'El terreno está eriazo y sin ocupación.',
        responsible: 'SERVIU',
        legal_term_days: null,
        legal_basis_source_ids: ['ley_chile:ficticio:art1'],
        status: 'met',
        evidence_source_ids: ['sii_mapas:ficticio-1'],
      },
      {
        step_id: 'request_serviu_transfer',
        order: 2,
        title: 'Calificación de Bienes Nacionales',
        requirement: 'Bienes Nacionales calificó el terreno como apto para vivienda social.',
        responsible: 'Bienes Nacionales',
        legal_term_days: 60,
        legal_basis_source_ids: ['ley_chile:ficticio:art1'],
        status: 'missing',
        evidence_source_ids: [],
      },
      {
        step_id: 'confirm_residential_use',
        order: 3,
        title: 'Certificado de informaciones previas',
        requirement: 'El CIP reconoce las áreas de riesgo vigentes.',
        responsible: 'DOM',
        legal_term_days: 7,
        legal_basis_source_ids: ['contraloria_dictamen:ficticio-1'],
        status: 'unknown',
        evidence_source_ids: [],
      },
    ],
  },
  missing_data: ['Dominio fiscal: la fuente de Bienes Nacionales no tiene texto citable.'],
  sources: MOCK_SOURCES,
  rules_version: '0.1.0',
  generated_at: at,
  generated_by: 'live',
  coverage: {
    households: 120,
    covered_households: 85,
    gap_households: 35,
    candidates_without_capacity: 0,
    status: 'partial',
  },
  drafts: [
    {
      id: `draft-${settlementId}`,
      kind: 'bbnn_destination_request',
      title: 'Solicitud de destinación a Bienes Nacionales (borrador ficticio)',
      body: 'Señor Secretario Regional Ministerial de Bienes Nacionales:\n\nTexto ficticio del borrador para la demostración. Se solicita la destinación del inmueble rol 0000-1 para un proyecto de vivienda social.\n\nSaluda atentamente,',
      source_ids: ['ley_chile:ficticio:art1', 'sii_mapas:ficticio-1'],
      status: 'draft',
    },
  ],
  agent_run_id: runId,
});

type MockRun = { runId: string; startedAt: number };

type MockDocument = CaseDocument & { uploadedAt: number | null };

const exampleDocuments = documentListExample as CaseDocumentList;

const mockDocuments = new Map<string, MockDocument[]>([
  [
    exampleDocuments.settlement_id,
    exampleDocuments.documents.map((doc) => ({ ...doc, uploadedAt: null })),
  ],
]);

const mockRetired = new Map<string, MockDocument>();

const withProgress = ({ uploadedAt, ...doc }: MockDocument): CaseDocument => {
  if (uploadedAt === null) return doc;
  const readyAt = uploadedAt + MOCK_AGENT.documentProcessingMs;
  if (Date.now() < readyAt) return { ...doc, status: 'processing', updated_at: toIso(uploadedAt) };
  return {
    ...doc,
    status: 'ready',
    extraction: 'text',
    updated_at: toIso(readyAt),
    review: mockReviewFor(doc.file_name, toIso(readyAt)),
  };
};

const runs = new Map<string, MockRun>();

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const stepCount = (run: MockRun) =>
  Math.min(
    MOCK_STEPS.length,
    Math.floor((Date.now() - run.startedAt) / MOCK_AGENT.stepIntervalMs) + 1,
  );

const isDone = (run: MockRun) => stepCount(run) >= MOCK_STEPS.length;

const toIso = (ms: number) => new Date(ms).toISOString();

const buildRun = (settlementId: string, run: MockRun): AgentRun => {
  const count = stepCount(run);
  const steps = MOCK_STEPS.slice(0, count).map((step, index) => ({
    ...step,
    order: index + 1,
    at: toIso(run.startedAt + index * MOCK_AGENT.stepIntervalMs),
    input: null,
    result: 'ok' as const,
  }));
  const toolCalls = steps.filter((step) => step.tool !== null).length;
  return {
    id: run.runId,
    report_id: `report-${settlementId}`,
    settlement_id: settlementId,
    land_id: 'ficticio-1',
    model: MOCK_MODEL,
    status: isDone(run) ? 'completed' : 'running',
    limits: MOCK_LIMITS,
    usage: {
      tool_calls: toolCalls,
      input_tokens: count * MOCK_TOKENS_PER_STEP.input,
      output_tokens: count * MOCK_TOKENS_PER_STEP.output,
      cost_usd: count * MOCK_COST_PER_STEP_USD,
    },
    steps,
    started_at: toIso(run.startedAt),
    finished_at: isDone(run) ? toIso(run.startedAt + count * MOCK_AGENT.stepIntervalMs) : null,
  };
};

const buildJob = (settlementId: string, run: MockRun): ReportJob => {
  const done = isDone(run);
  const at = toIso(run.startedAt);
  return {
    report_id: `report-${settlementId}`,
    settlement_id: settlementId,
    status: done ? 'done' : 'running',
    report: done ? buildReport(settlementId, run.runId, at) : undefined,
    created_at: at,
    updated_at: toIso(Date.now()),
    agent_run_id: run.runId,
  };
};

type RouteStep = NonNullable<Report['procedure_route']>['steps'][number];

const mockConfirmations = new Map<string, StepConfirmation[]>();
const mockConfirmationsByKey = new Map<string, StepConfirmation>();

const NOTES = TEXTS.caseFile.mockNotes;

const reviewedMockDocuments = (settlementId: string): ReviewedDocument[] =>
  (mockDocuments.get(settlementId) ?? [])
    .map(withProgress)
    .flatMap((doc) =>
      doc.status === 'ready' && doc.review
        ? [{ documentId: doc.document_id, sourceId: doc.source_id, review: doc.review }]
        : [],
    );

const verdictNote = (
  step: RouteStep,
  document: ReviewedDocument,
): NonNullable<RouteStep['status_note']> => ({
  text: NOTES[document.review.verdict].replace(
    '{document}',
    document.review.title ?? TEXTS.caseFile.documentUnnamed,
  ),
  source_ids: document.sourceId ? [document.sourceId] : step.legal_basis_source_ids.slice(0, 1),
  origin: step.status_note?.origin === 'risk_rule' ? 'risk_rule' : 'document_review',
  document_id: document.documentId,
  updated_at: document.review.reviewed_at,
});

const documentSource = (document: ReviewedDocument): Source[] =>
  document.sourceId
    ? [
        {
          id: document.sourceId,
          type: 'uploaded_document',
          title: document.review.title ?? TEXTS.caseFile.documentUnnamed,
          url: null,
          reference: document.documentId,
          excerpt: document.review.items
            .flatMap((item) =>
              item.found === null || item.found === undefined
                ? []
                : [`${item.requirement}: ${String(item.found)}`],
            )
            .join('. '),
          data_date: null,
          retrieved_at: document.review.reviewed_at,
        },
      ]
    : [];

const withSources = (report: Report, added: Source[]): Report => {
  const known = new Set(report.sources.map((source) => source.id));
  return {
    ...report,
    sources: [...report.sources, ...added.filter((source) => !known.has(source.id))],
  };
};

const confirmationSource = (confirmation: StepConfirmation): Source => ({
  id: `${STEP_CONFIRMATION_SOURCE_PREFIX}${confirmation.id}`,
  type: 'manual',
  title: NOTES.confirmationTitle,
  url: null,
  reference: confirmation.id,
  excerpt: NOTES[confirmation.decision]
    .replace('{role}', confirmation.confirmed_by_role)
    .concat(` ${confirmation.confirmed_at} · ${confirmation.content_hash.slice(0, 12)}`),
  data_date: null,
  retrieved_at: confirmation.confirmed_at,
});

const applyConfirmations = (report: Report, confirmations: StepConfirmation[]): Report => {
  const route = report.procedure_route;
  if (!route || confirmations.length === 0) return report;
  const latest = new Map(confirmations.map((item) => [item.step_id, item]));
  const steps = route.steps.map((step) => {
    const confirmation = step.step_id ? latest.get(step.step_id) : undefined;
    if (!confirmation) return step;
    return {
      ...step,
      status: confirmation.status_after,
      status_note: {
        text: NOTES[confirmation.decision].replace('{role}', confirmation.confirmed_by_role),
        source_ids: [`${STEP_CONFIRMATION_SOURCE_PREFIX}${confirmation.id}`],
        origin: 'person' as const,
        document_id: null,
        updated_at: confirmation.confirmed_at,
      },
    };
  });
  return withSources(
    { ...report, procedure_route: { ...route, steps } },
    confirmations.map(confirmationSource),
  );
};

const latestAt = (dates: string[], fallback: string) =>
  dates.reduce((latest, date) => (date > latest ? date : latest), fallback);

export const withMockUpdates = (job: ReportJob): ReportJob => {
  if (!job.report) return job;
  const documents = reviewedMockDocuments(job.settlement_id);
  const confirmations = mockConfirmations.get(job.settlement_id) ?? [];
  const confirmed = applyConfirmations(job.report, confirmations);
  const applied = applyDocumentVerdicts(confirmed, documents, verdictNote);
  const changed = applied.changed;
  const report = changed
    ? withSources(applied.report, documents.flatMap(documentSource))
    : applied.report;
  const updates = (changed ? documents.length : 0) + confirmations.length;
  if (updates === 0) return job;
  const base = job.report.updated_at ?? job.report.generated_at;
  return {
    ...job,
    report: {
      ...report,
      briefing: null,
      revision: (job.report.revision ?? 1) + updates,
      updated_at: latestAt(
        [
          ...documents.map((doc) => doc.review.reviewed_at),
          ...confirmations.map((item) => item.confirmed_at),
        ],
        base,
      ),
    },
  };
};

const A = TEXTS.caseFile.assistant;

const currentMockReport = async (settlementId: string): Promise<Report | null> => {
  const run = runs.get(settlementId);
  const report = run
    ? (buildJob(settlementId, run).report ?? null)
    : await getPregeneratedReport(settlementId).catch(() => null);
  if (!report) return null;
  const job: ReportJob = {
    report_id: report.id,
    settlement_id: settlementId,
    status: 'done',
    report,
    created_at: report.generated_at,
    updated_at: report.generated_at,
    agent_run_id: report.agent_run_id,
  };
  return withMockUpdates(job).report ?? report;
};

const missingAnswer = (report: Report) => {
  const summary = summarize(report);
  if (summary.pending.length === 0) {
    return { answer: A.answerAllMet, source_ids: report.summary.source_ids };
  }
  const items = summary.pending
    .map((pending) =>
      fillTemplate(A.answerMissingItem, {
        order: pending.step.order,
        title: pending.step.title,
        action:
          pending.documents.length > 0
            ? fillTemplate(A.answerUpload, {
                documents: pending.documents.map((doc) => doc.title).join(A.documentsJoin),
              })
            : fillTemplate(A.answerManaged, { who: pending.step.responsible }),
      }),
    )
    .join('. ');
  return {
    answer: fillTemplate(A.answerMissing, {
      n: summary.pending.length,
      total: summary.total,
      items: `${items}.`,
    }),
    source_ids: [
      ...new Set(summary.pending.flatMap((pending) => pending.step.legal_basis_source_ids)),
    ],
  };
};

const mockAnswer = async (settlementId: string, question: string) => {
  const report = await currentMockReport(settlementId);
  if (!report) return { answer: NOTES.noReportAnswer, source_ids: [] };
  if (isMissingQuestion(question)) return missingAnswer(report);
  const summary = summarize(report);
  return {
    answer: fillTemplate(A.answerSummary, {
      summary: report.summary.text,
      met: summary.met,
      total: summary.total,
    }),
    source_ids: report.summary.source_ids,
  };
};

export const mockCaseFileApi: CaseFileApi = {
  getReportJob: async (settlementId) => {
    const run = runs.get(settlementId);
    return run ? buildJob(settlementId, run) : null;
  },
  createReport: async ({ settlement_id }) => {
    const run = { runId: `run-${settlement_id}-${Date.now()}`, startedAt: Date.now() };
    runs.set(settlement_id, run);
    return buildJob(settlement_id, run);
  },
  getAgentRun: async (runId) => {
    const entry = [...runs.entries()].find(([, run]) => run.runId === runId);
    if (!entry) throw new Error(`Unknown run ${runId}`);
    return buildRun(entry[0], entry[1]);
  },
  askAgent: async ({ settlement_id, question }) => {
    await delay(MOCK_AGENT.answerDelayMs);
    return mockAnswer(settlement_id, question);
  },
  listDocuments: async (settlementId) => (mockDocuments.get(settlementId) ?? []).map(withProgress),
  registerDocument: async (settlementId, body) => {
    const now = Date.now();
    const documentId = crypto.randomUUID();
    const replaced = body.replaces_document_id
      ? (mockDocuments.get(settlementId) ?? []).find(
          (item) => item.document_id === body.replaces_document_id,
        )
      : undefined;
    if (replaced) {
      mockRetired.set(replaced.document_id, { ...replaced, retired_reason: 'replaced' });
      mockDocuments.set(
        settlementId,
        (mockDocuments.get(settlementId) ?? []).filter((item) => item !== replaced),
      );
    }
    const doc: MockDocument = {
      ...body,
      document_id: documentId,
      series_id: replaced?.series_id ?? documentId,
      version: (replaced?.version ?? 0) + 1,
      settlement_id: settlementId,
      status: 'pending_upload',
      extraction: null,
      pages: null,
      source_id: `uploaded_document:${settlementId}-${documentId}`,
      created_at: toIso(now),
      updated_at: toIso(now),
      uploadedAt: null,
    };
    mockDocuments.set(settlementId, [...(mockDocuments.get(settlementId) ?? []), doc]);
    return {
      ...(uploadTicketExample as DocumentUploadTicket),
      document_id: documentId,
      upload_headers: { 'Content-Type': body.content_type },
      expires_at: toIso(now + MOCK_AGENT.uploadTicketTtlMs),
    };
  },
  putDocument: async (ticket) => {
    await delay(MOCK_AGENT.uploadDelayMs);
    const doc = [...mockDocuments.values()]
      .flat()
      .find((item) => item.document_id === ticket.document_id);
    if (!doc) throw new Error(`Unknown document ${ticket.document_id}`);
    doc.uploadedAt = Date.now();
  },
  retireDocument: async (settlementId, documentId) => {
    await delay(MOCK_AGENT.uploadDelayMs);
    const list = mockDocuments.get(settlementId) ?? [];
    const target = list.find((item) => item.document_id === documentId);
    if (target) mockRetired.set(documentId, { ...target, retired_reason: 'removed' });
    mockDocuments.set(
      settlementId,
      list.filter((item) => item.document_id !== documentId),
    );
  },
  listDocumentVersions: async (settlementId, documentId) => {
    const all = [...(mockDocuments.get(settlementId) ?? []), ...mockRetired.values()];
    const series = all.find((item) => item.document_id === documentId)?.series_id ?? documentId;
    return all
      .filter((item) => item.series_id === series)
      .sort((a, b) => a.version - b.version)
      .map(withProgress);
  },
  confirmStep: async (settlementId, stepId, body, idempotencyKey) => {
    const existing = mockConfirmationsByKey.get(idempotencyKey);
    if (existing) return existing;
    await delay(MOCK_AGENT.uploadDelayMs);
    const list = mockConfirmations.get(settlementId) ?? [];
    const record = {
      settlement_id: settlementId,
      report_id: `report-${settlementId}`,
      step_id: stepId,
      step_order: 0,
      decision: body.decision,
      confirmed_by_role: body.confirmed_by_role,
      note: body.note ?? null,
      status_before: 'unknown' as const,
      status_after: body.decision === 'confirm' ? ('met' as const) : ('missing' as const),
      report_revision: (body.report_revision ?? 1) + 1,
      confirmed_at: toIso(Date.now()),
    };
    const confirmation: StepConfirmation = {
      ...record,
      id: `step-confirmation-${crypto.randomUUID()}`,
      content_hash: await sha256Hex(canonicalJson(record)),
    };
    mockConfirmations.set(settlementId, [...list, confirmation]);
    mockConfirmationsByKey.set(idempotencyKey, confirmation);
    return confirmation;
  },
};
