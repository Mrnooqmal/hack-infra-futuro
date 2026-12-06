import type { Report } from '@hif/contracts';
import { TEXTS } from '../../constants/texts';
import { fillTemplate } from '../map/format';
import { StatusPill } from '../ui';
import { AgentBrief } from './AgentBrief';
import type { DocumentEntry } from './documentModel';
import { Drafts } from './Drafts';
import { SourceRefs } from './SourceRefs';
import { isRiskLocked } from '../../services/reportVerdicts';
import { evidenceForStep } from './stepEvidence';
import { StepConfirm, type ConfirmStep } from './StepConfirm';
import { StepEvidenceLine, StepUpload } from './StepEvidenceLine';
import { ROUTE_TONES } from './tones';
import section from './section.module.css';
import styles from './ProcedureRoute.module.css';

type RouteStep = NonNullable<Report['procedure_route']>['steps'][number];

export type StepUploadHandler = (files: FileList, stepId: string) => void;

export const routeStepAnchor = (order: number) => `route-step-${order}`;

type StepItemProps = {
  step: RouteStep;
  documents: DocumentEntry[];
  onUpload: StepUploadHandler | null;
  onConfirm: ConfirmStep | null;
};

const StatusNote = ({ note }: { note: NonNullable<RouteStep['status_note']> }) => (
  <div className={styles.note}>
    <span className={styles.noteOrigin}>{TEXTS.caseFile.statusNote[note.origin]}</span>
    <p className={section.text}>
      {note.text} <SourceRefs ids={note.source_ids} />
    </p>
  </div>
);

const StepItem = ({ step, documents, onUpload, onConfirm }: StepItemProps) => {
  const evidence = evidenceForStep(documents, step.step_id);
  const stepId = step.step_id;
  const canUpload = onUpload !== null && stepId !== undefined && step.status !== 'met';
  const note = step.status_note ?? null;
  const evidenceInNote =
    evidence !== null &&
    evidence.kind !== 'reviewing' &&
    note?.document_id !== null &&
    note?.document_id === evidence.doc.documentId;
  return (
    <li id={routeStepAnchor(step.order)} className={section.item} tabIndex={-1}>
      <div className={section.itemHead}>
        <span className={styles.order}>{step.order}</span>
        <h4 className={section.itemTitle}>{step.title}</h4>
        <StatusPill
          tone={ROUTE_TONES[step.status]}
          label={TEXTS.caseFile.routeStatus[step.status]}
        />
      </div>
      <p className={section.text}>{step.requirement}</p>
      <p className={section.meta}>
        {fillTemplate(TEXTS.caseFile.routeResponsible, { who: step.responsible })}
        {step.legal_term_days != null &&
          ` · ${fillTemplate(TEXTS.caseFile.routeTerm, { days: step.legal_term_days })}`}
      </p>
      <div className={styles.refs}>
        {step.legal_basis_source_ids.length > 0 && (
          <span className={section.meta}>
            {TEXTS.caseFile.routeLegalBasis} <SourceRefs ids={step.legal_basis_source_ids} />
          </span>
        )}
        {step.evidence_source_ids.length > 0 && (
          <span className={section.meta}>
            {TEXTS.caseFile.routeEvidence} <SourceRefs ids={step.evidence_source_ids} />
          </span>
        )}
      </div>
      {note && <StatusNote note={note} />}
      {evidence && !evidenceInNote && (
        <StepEvidenceLine evidence={evidence} riskLocked={isRiskLocked(step)} />
      )}
      {canUpload && (
        <StepUpload
          label={fillTemplate(TEXTS.caseFile.evidence.uploadFor, {
            order: step.order,
            title: step.title,
          })}
          disabled={evidence?.kind === 'reviewing'}
          onFiles={(files) => onUpload(files, stepId)}
        />
      )}
      {onConfirm && stepId && (
        <StepConfirm
          stepId={stepId}
          recorded={note?.origin === 'person'}
          riskLocked={isRiskLocked(step)}
          label={fillTemplate(TEXTS.caseFile.confirm.openFor, {
            order: step.order,
            title: step.title,
          })}
          onConfirm={onConfirm}
        />
      )}
    </li>
  );
};

type ProcedureRouteProps = {
  report: Report;
  briefingStale?: boolean;
  documents?: DocumentEntry[];
  onUpload?: StepUploadHandler;
  onConfirm?: ConfirmStep;
};

export const ProcedureRoute = ({
  report,
  briefingStale = false,
  documents = [],
  onUpload,
  onConfirm,
}: ProcedureRouteProps) => (
  <div className={styles.route}>
    <AgentBrief report={report} useBriefing={!briefingStale} />
    <section className={section.section}>
      <h3 className={section.heading}>{TEXTS.caseFile.routeTitle}</h3>
      {report.procedure_route ? (
        <>
          <p className={section.hint}>{TEXTS.caseFile.routeHint}</p>
          <ol className={section.list}>
            {report.procedure_route.steps.map((step) => (
              <StepItem
                key={step.order}
                step={step}
                documents={documents}
                onUpload={onUpload ?? null}
                onConfirm={onConfirm ?? null}
              />
            ))}
          </ol>
        </>
      ) : (
        <p className={section.hint}>{TEXTS.caseFile.routeEmpty}</p>
      )}
    </section>
    <Drafts drafts={report.drafts} />
  </div>
);
