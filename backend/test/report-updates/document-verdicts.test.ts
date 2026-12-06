import { describe, expect, it } from 'vitest';
import { loadDocumentChecklists } from '../../src/config/document-checklists';
import { checkContract } from '../../src/schemas/contracts';
import { reviewedDocuments } from '../../src/services/report-updates/document-verdicts';
import { refreshReport } from '../../src/services/report-updates/finalize-report';
import { unresolvedSourceIds } from '../../src/services/report-worker/report-assembler';
import {
  baseReport,
  CIP_STEP,
  knownSources,
  LATER,
  OWNERSHIP_STEP,
  PERMIT_STEP,
  reviewed,
  stepById,
} from './fixtures';

const refresh = (documents: ReturnType<typeof reviewed>[], report = baseReport()) =>
  refreshReport({ report, documents, knownSources: knownSources(), now: LATER });

describe('document verdicts on the route', () => {
  it('marks the step met when the document meets every point, citing it', () => {
    const { report, changes } = refresh([reviewed('cip-1', 'meets', [CIP_STEP])]);
    const step = stepById(report, CIP_STEP);
    expect(step.status).toBe('met');
    expect(step.evidence_source_ids).toContain(`uploaded_document:cnc2022-510994-cip-1`);
    expect(step.status_note).toMatchObject({ origin: 'document_review', document_id: 'cip-1' });
    expect(changes).toHaveLength(1);
    expect(report.revision).toBe(2);
    expect(checkContract('report', report).valid).toBe(true);
    expect(unresolvedSourceIds(report)).toEqual([]);
  });

  it('leaves the step at risk and names what is missing when there are observations', () => {
    const { report } = refresh([reviewed('cip-1', 'meets_with_observations', [CIP_STEP])]);
    const step = stepById(report, CIP_STEP);
    expect(step.status).toBe('at_risk');
    expect(step.status_note?.text).toContain('Áreas de riesgo del plan regulador');
  });

  it('marks a step without evidence as missing when the document does not match the case', () => {
    const { report } = refresh([reviewed('ajeno', 'does_not_meet', [CIP_STEP])]);
    const step = stepById(report, CIP_STEP);
    expect(step.status).toBe('missing');
    expect(step.status_note?.text).toContain('2223-21');
    expect(step.status_note?.text).toContain('1500-3');
  });

  it('never lowers a met step because of a document that does not match', () => {
    expect(stepById(baseReport(), OWNERSHIP_STEP).status).toBe('met');
    const { report } = refresh([reviewed('ajeno', 'does_not_meet', [OWNERSHIP_STEP])]);
    expect(stepById(report, OWNERSHIP_STEP).status).toBe('met');
  });

  it('keeps a met step met when a document has observations, and records them', () => {
    expect(stepById(baseReport(), OWNERSHIP_STEP).status).toBe('met');
    const { report } = refresh([reviewed('dominio', 'meets_with_observations', [OWNERSHIP_STEP])]);
    const step = stepById(report, OWNERSHIP_STEP);
    expect(step.status).toBe('met');
    expect(step.status_note?.document_id).toBe('dominio');
    expect(step.status_note?.text).toContain('Áreas de riesgo del plan regulador');
    expect(step.status_note?.text).toContain('sigue cumplido');
  });

  it('keeps a step fixed by the risk rule at risk even when the document meets', () => {
    expect(stepById(baseReport(), PERMIT_STEP).status_note?.origin).toBe('risk_rule');
    const { report } = refresh([reviewed('permiso', 'meets', [PERMIT_STEP])]);
    const step = stepById(report, PERMIT_STEP);
    expect(step.status).toBe('at_risk');
    expect(step.status_note?.origin).toBe('risk_rule');
    expect(step.status_note?.document_id).toBe('permiso');
  });

  it('is idempotent: applying the same verdicts twice changes nothing the second time', () => {
    const documents = [reviewed('cip-1', 'meets', [CIP_STEP])];
    const first = refresh(documents);
    const second = refresh(documents, first.report);
    expect(second.changes).toEqual([]);
    expect(second.report).toBe(first.report);
  });

  it('gives the same route whatever the order in which verdicts arrive', () => {
    const weak = reviewed('cip-1', 'meets_with_observations', [CIP_STEP]);
    const strong = reviewed('cip-2', 'meets', [CIP_STEP], LATER.toISOString());
    const oneWay = refresh([weak]);
    const thenBoth = refresh([weak, strong], oneWay.report);
    const otherWay = refresh([strong, weak]);
    expect(stepById(thenBoth.report, CIP_STEP).status).toBe('met');
    expect(stepById(otherWay.report, CIP_STEP).status).toBe('met');
    expect(stepById(thenBoth.report, CIP_STEP).status_note?.document_id).toBe('cip-2');
  });

  it('leaves out unidentified documents and those still being processed', () => {
    const ready = { status: 'ready' as const, document_id: 'x', source_id: 'uploaded_document:x' };
    const unidentified = reviewed('otro', 'unidentified', [CIP_STEP]);
    expect(
      reviewedDocuments([
        { ...ready, review: unidentified.review } as never,
        {
          ...ready,
          status: 'processing',
          review: reviewed('y', 'meets', [CIP_STEP]).review,
        } as never,
      ]),
    ).toEqual([]);
  });
});

describe('document checklists on the route', () => {
  const checklists = loadDocumentChecklists();

  it('never closes the SERVIU transfer with a Bienes Nacionales document', () => {
    const stepIds = checklists.bienes_nacionales?.step_ids ?? [];
    const { report } = refresh([reviewed('bbnn', 'meets', stepIds)]);
    expect(stepById(report, 'request_serviu_transfer').status).toBe('unknown');
    expect(stepById(report, OWNERSHIP_STEP).status_note?.document_id).toBe('bbnn');
  });

  it('moves the Miraflores CIP step with the CIP checklist links', () => {
    const stepIds = checklists.cip?.step_ids ?? [];
    const { report } = refresh([reviewed('cip-1', 'meets_with_observations', stepIds)]);
    expect(stepById(report, CIP_STEP).status).toBe('at_risk');
  });
});
