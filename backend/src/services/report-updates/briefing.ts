import type { Report } from '@hif/contracts';
import { BRIEFING_LIMITS, BRIEFING_TEXTS, STEP_REFERENCE } from '../../constants/report-briefing';

type Briefing = NonNullable<Report['briefing']>;
type Line = Briefing['lines'][number];
type Step = NonNullable<Report['procedure_route']>['steps'][number];
type BriefingInput = Pick<
  Report,
  'procedure_route' | 'coverage' | 'land_id' | 'sources' | 'missing_data'
>;

const RULES_ENGINE_PREFIX = 'rules_engine:';
const PENDING: Step['status'][] = ['missing', 'unknown'];

const capped = (ids: string[]): string[] =>
  [...new Set(ids)].slice(0, BRIEFING_LIMITS.sourcesPerLine);

const line = (kind: Line['kind'], text: string, sourceIds: string[], steps: Step[]): Line => ({
  kind,
  text,
  source_ids: capped(sourceIds),
  step_orders: steps.map((step) => step.order),
});

const progress = (steps: Step[]): Briefing['progress'] => ({
  met: steps.filter((step) => step.status === 'met').length,
  at_risk: steps.filter((step) => step.status === 'at_risk').length,
  missing: steps.filter((step) => step.status === 'missing').length,
  unknown: steps.filter((step) => step.status === 'unknown').length,
  total: steps.length,
});

const coverageLine = (input: BriefingInput): Line[] => {
  const coverage = input.coverage;
  if (!coverage || !input.land_id) {
    return [];
  }
  const engine = input.sources.filter((source) => source.id.startsWith(RULES_ENGINE_PREFIX));
  const text = BRIEFING_TEXTS.coverage(
    coverage.covered_households,
    coverage.households,
    coverage.gap_households,
  );
  return engine.length > 0
    ? [
        line(
          'coverage',
          text,
          engine.map((source) => source.id),
          [],
        ),
      ]
    : [];
};

const evidenceOf = (steps: Step[]): string[] =>
  steps.flatMap((step) => [...(step.status_note?.source_ids ?? []), ...step.evidence_source_ids]);

const titles = (steps: Step[]): string[] => steps.map((step) => step.title);

const observationText = (observed: Step[]): string => {
  const [only] = observed;
  return observed.length === 1 && only?.status_note
    ? BRIEFING_TEXTS.singleObservation(only.title, only.status_note.text)
    : BRIEFING_TEXTS.observation(titles(observed));
};

const observationLine = (observed: Step[]): Line[] =>
  observed.length > 0
    ? [line('observation', observationText(observed), evidenceOf(observed), observed)]
    : [];

const stateLines = (steps: Step[]): Line[] => {
  const ready = steps.filter((step) => step.status === 'met');
  const observed = steps.filter((step) => step.status === 'at_risk');
  const pending = steps.filter((step) => PENDING.includes(step.status));
  return [
    ...(ready.length > 0
      ? [line('ready', BRIEFING_TEXTS.ready(titles(ready)), evidenceOf(ready), ready)]
      : []),
    ...observationLine(observed),
    ...(pending.length > 0
      ? [
          line(
            'pending',
            BRIEFING_TEXTS.pending(pending.length, titles(pending)),
            pending.flatMap((step) => step.legal_basis_source_ids),
            pending,
          ),
        ]
      : []),
  ];
};

const requestFor = (step: Step, missingData: string[]): string | null =>
  missingData.find((item) => STEP_REFERENCE(step.order).test(item)) ?? null;

const nextActionLine = (steps: Step[], missingData: string[]): Line[] => {
  const next = [...steps].sort((a, b) => a.order - b.order).find((step) => step.status !== 'met');
  if (!next) {
    return [];
  }
  if (next.status === 'at_risk' && next.status_note) {
    return [
      line(
        'next_action',
        BRIEFING_TEXTS.nextResolve(next.title, next.status_note.text),
        next.status_note.source_ids,
        [next],
      ),
    ];
  }
  const request = requestFor(next, missingData);
  const text = request
    ? BRIEFING_TEXTS.nextStepWithRequest(next.title, next.responsible, request)
    : BRIEFING_TEXTS.nextStep(next.title, next.responsible);
  return [line('next_action', text, next.legal_basis_source_ids, [next])];
};

export const buildBriefing = (input: BriefingInput): Briefing | null => {
  const steps = input.procedure_route?.steps ?? [];
  if (steps.length === 0 && !input.coverage) {
    return null;
  }
  return {
    progress: progress(steps),
    lines: [
      ...coverageLine(input),
      ...stateLines(steps),
      ...nextActionLine(steps, input.missing_data),
    ],
  };
};
