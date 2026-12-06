import type { Report } from '@hif/contracts';
import { TEXTS } from '../../constants/texts';
import { fillTemplate } from '../map/format';
import { StatusPill } from '../ui';
import { AgentBrief } from './AgentBrief';
import { Drafts } from './Drafts';
import { SourceRefs } from './SourceRefs';
import { ROUTE_TONES } from './tones';
import section from './section.module.css';
import styles from './ProcedureRoute.module.css';

type RouteStep = NonNullable<Report['procedure_route']>['steps'][number];

const StepItem = ({ step }: { step: RouteStep }) => (
  <li className={section.item}>
    <div className={section.itemHead}>
      <span className={styles.order}>{step.order}</span>
      <h4 className={section.itemTitle}>{step.title}</h4>
      <StatusPill tone={ROUTE_TONES[step.status]} label={TEXTS.caseFile.routeStatus[step.status]} />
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
  </li>
);

export const ProcedureRoute = ({ report }: { report: Report }) => (
  <div className={styles.route}>
    <AgentBrief report={report} />
    <section className={section.section}>
      <h3 className={section.heading}>{TEXTS.caseFile.routeTitle}</h3>
      {report.procedure_route ? (
        <>
          <p className={section.hint}>{TEXTS.caseFile.routeHint}</p>
          <ol className={section.list}>
            {report.procedure_route.steps.map((step) => (
              <StepItem key={step.order} step={step} />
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
