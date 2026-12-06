import type { Report } from '@hif/contracts';
import { TEXTS } from '../../constants/texts';
import { fillTemplate } from '../map/format';
import { StatusPill } from '../ui';
import { buildRouteBrief } from './routeBrief';
import { SourceRefs } from './SourceRefs';
import { ROUTE_TONES, RECOMMENDATION_TONES } from './tones';
import section from './section.module.css';
import styles from './AgentBrief.module.css';

type Briefing = NonNullable<Report['briefing']>;
type BriefingLine = Briefing['lines'][number];

const LINE_ORDER: BriefingLine['kind'][] = [
  'next_action',
  'coverage',
  'ready',
  'observation',
  'pending',
];

const focusStep = (order: number) => {
  const target = document.getElementById(`route-step-${order}`);
  target?.scrollIntoView({ block: 'center' });
  target?.focus({ preventScroll: true });
};

const StepLinks = ({ orders }: { orders: number[] }) =>
  orders.length > 0 ? (
    <span className={styles.stepLinks}>
      {orders.map((order) => (
        <button
          key={order}
          type="button"
          className={styles.stepLink}
          onClick={() => focusStep(order)}
        >
          {fillTemplate(TEXTS.caseFile.brief.stepLink, { order })}
        </button>
      ))}
    </span>
  ) : null;

const ServerBrief = ({ report, briefing }: { report: Report; briefing: Briefing }) => {
  const lines = [...briefing.lines].sort(
    (a, b) => LINE_ORDER.indexOf(a.kind) - LINE_ORDER.indexOf(b.kind),
  );
  const texts = TEXTS.caseFile.brief;
  return (
    <section className={styles.brief} aria-labelledby="agent-brief-title">
      <div className={section.itemHead}>
        <h3 id="agent-brief-title" className={section.itemTitle}>
          {texts.title}
        </h3>
        <StatusPill
          tone={RECOMMENDATION_TONES[report.recommendation]}
          label={TEXTS.map.recs[report.recommendation]}
        />
      </div>
      {briefing.progress.total > 0 && (
        <p className={styles.label}>
          {fillTemplate(texts.ready, {
            done: briefing.progress.met,
            total: briefing.progress.total,
          })}
        </p>
      )}
      <ul className={styles.lines}>
        {lines.map((line) => (
          <li
            key={`${line.kind}-${line.text}`}
            className={line.kind === 'next_action' ? styles.nextLine : styles.line}
          >
            <span>
              {line.text} <SourceRefs ids={line.source_ids} />
            </span>
            <StepLinks orders={line.step_orders} />
          </li>
        ))}
      </ul>
    </section>
  );
};

type AgentBriefProps = { report: Report; useBriefing?: boolean };

export const AgentBrief = ({ report, useBriefing = true }: AgentBriefProps) =>
  useBriefing && report.briefing && report.briefing.lines.length > 0 ? (
    <ServerBrief report={report} briefing={report.briefing} />
  ) : (
    <LocalBrief report={report} />
  );

const LocalBrief = ({ report }: { report: Report }) => {
  const brief = buildRouteBrief(report);
  const total = brief.done.length + brief.pending.length;
  const texts = TEXTS.caseFile.brief;
  return (
    <section className={styles.brief} aria-labelledby="agent-brief-title">
      <div className={section.itemHead}>
        <h3 id="agent-brief-title" className={section.itemTitle}>
          {texts.title}
        </h3>
        <StatusPill
          tone={RECOMMENDATION_TONES[report.recommendation]}
          label={TEXTS.map.recs[report.recommendation]}
        />
      </div>

      <div className={styles.next}>
        <h4 className={styles.label}>{texts.next}</h4>
        {brief.next ? (
          <>
            <p className={section.text}>
              {fillTemplate(texts.nextStep, { order: brief.next.order, title: brief.next.title })}
            </p>
            <p className={section.meta}>{brief.next.requirement}</p>
            <p className={section.meta}>
              {fillTemplate(TEXTS.caseFile.routeResponsible, { who: brief.next.responsible })}
            </p>
          </>
        ) : (
          <p className={section.text}>{total > 0 ? texts.allMet : texts.noRoute}</p>
        )}
      </div>

      {total > 0 && (
        <div className={styles.block}>
          <h4 className={styles.label}>
            {fillTemplate(texts.ready, { done: brief.done.length, total })}
          </h4>
          {brief.done.length > 0 ? (
            <ul className={styles.list}>
              {brief.done.map((step) => (
                <li key={step.order}>{step.title}</li>
              ))}
            </ul>
          ) : (
            <p className={section.meta}>{texts.readyNone}</p>
          )}
        </div>
      )}

      {(brief.pending.length > 0 || brief.missingData.length > 0) && (
        <div className={styles.block}>
          <h4 className={styles.label}>{texts.pending}</h4>
          <ul className={styles.list}>
            {brief.pending.map((step) => (
              <li key={step.order} className={styles.pendingItem}>
                <span>{step.title}</span>
                <StatusPill
                  tone={ROUTE_TONES[step.status]}
                  label={TEXTS.caseFile.routeStatus[step.status]}
                />
              </li>
            ))}
            {brief.missingData.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
