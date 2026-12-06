import type { Report } from '@hif/contracts';
import { TEXTS } from '../../constants/texts';
import { summarize, type PendingStep } from '../../services/caseFileAssistant';
import { fillTemplate } from '../map/format';
import { StatusPill } from '../ui';
import { ROUTE_TONES } from './tones';
import section from './section.module.css';
import styles from './AssistantSummary.module.css';

const T = TEXTS.caseFile.assistant;

export const documentsOf = (pending: PendingStep) =>
  pending.documents.map((doc) => doc.title).join(T.documentsJoin);

const actionOf = (pending: PendingStep) =>
  pending.documents.length > 0
    ? fillTemplate(T.upload, { documents: documentsOf(pending) })
    : fillTemplate(T.noDocument, { who: pending.step.responsible });

export const AssistantSummary = ({ report }: { report: Report }) => {
  const summary = summarize(report);
  const percent = summary.total > 0 ? Math.round((summary.met / summary.total) * 100) : 0;
  return (
    <section className={styles.summary} aria-labelledby="assistant-summary-title">
      <div className={section.itemHead}>
        <h3 id="assistant-summary-title" className={section.itemTitle}>
          {T.summaryTitle}
        </h3>
        <StatusPill tone="neutral" label={TEXTS.map.recs[report.recommendation]} />
      </div>
      {summary.total > 0 ? (
        <>
          <div className={styles.progress}>
            <span className={styles.progressLabel}>
              {fillTemplate(T.progress, { met: summary.met, total: summary.total })}
            </span>
            <span className={styles.bar} aria-hidden>
              <span className={styles.fill} style={{ width: `${percent}%` }} />
            </span>
          </div>
          <div className={styles.block}>
            <h4 className={styles.label}>{T.nextTitle}</h4>
            {summary.next ? (
              <>
                <p className={section.text}>
                  {fillTemplate(T.nextStep, {
                    order: summary.next.step.order,
                    title: summary.next.step.title,
                  })}
                </p>
                <p className={section.meta}>{actionOf(summary.next)}</p>
              </>
            ) : (
              <p className={section.text}>{T.allMet}</p>
            )}
          </div>
          {summary.pending.length > 1 && (
            <div className={styles.block}>
              <h4 className={styles.label}>{T.missingTitle}</h4>
              <ul className={styles.list}>
                {summary.pending.slice(1).map((pending) => (
                  <li key={pending.step.order} className={styles.item}>
                    <div className={styles.itemHead}>
                      <span>
                        {fillTemplate(T.missingStep, {
                          order: pending.step.order,
                          title: pending.step.title,
                        })}
                      </span>
                      <StatusPill
                        tone={ROUTE_TONES[pending.step.status]}
                        label={TEXTS.caseFile.routeStatus[pending.step.status]}
                      />
                    </div>
                    <span className={section.meta}>{actionOf(pending)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      ) : (
        <p className={section.text}>{T.noRoute}</p>
      )}
    </section>
  );
};
