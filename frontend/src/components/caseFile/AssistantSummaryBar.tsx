import type { Report } from '@hif/contracts';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { TEXTS } from '../../constants/texts';
import { summarize, type PendingStep } from '../../services/caseFileAssistant';
import { fillTemplate } from '../map/format';
import { StatusPill } from '../ui';
import { documentsOf } from './AssistantSummary';
import { ROUTE_TONES } from './tones';
import section from './section.module.css';
import styles from './AssistantSummaryBar.module.css';

const T = TEXTS.caseFile.assistant;
const F = TEXTS.caseFile.focus;

const actionOf = (pending: PendingStep) =>
  pending.documents.length > 0
    ? fillTemplate(T.upload, { documents: documentsOf(pending) })
    : fillTemplate(T.noDocument, { who: pending.step.responsible });

export const AssistantSummaryBar = ({ report }: { report: Report }) => {
  const [open, setOpen] = useState(false);
  const summary = summarize(report);
  const percent = summary.total > 0 ? Math.round((summary.met / summary.total) * 100) : 0;
  const next = summary.next;
  return (
    <section className={styles.bar} aria-label={T.summaryTitle}>
      {summary.total > 0 ? (
        <>
          <div className={styles.row}>
            <span className={styles.progressLabel}>
              {fillTemplate(T.progress, { met: summary.met, total: summary.total })}
            </span>
            <span className={styles.track} aria-hidden>
              <span className={styles.fill} style={{ width: `${percent}%` }} />
            </span>
            <StatusPill tone="neutral" label={TEXTS.map.recs[report.recommendation]} />
          </div>
          <p className={styles.next}>
            {next
              ? fillTemplate(F.next, {
                  action: fillTemplate(F.nextStep, {
                    order: next.step.order,
                    title: next.step.title,
                  }),
                })
              : T.allMet}
          </p>
          {next && <p className={section.meta}>{actionOf(next)}</p>}
          {summary.pending.length > 0 && (
            <button
              type="button"
              className={styles.toggle}
              aria-expanded={open}
              aria-controls="assistant-missing"
              onClick={() => setOpen((value) => !value)}
            >
              {open ? F.hideMissing : fillTemplate(F.showMissing, { n: summary.pending.length })}
              {open ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
            </button>
          )}
          {open && (
            <ul id="assistant-missing" className={styles.list}>
              {summary.pending.map((pending) => (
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
          )}
        </>
      ) : (
        <p className={styles.next}>{T.noRoute}</p>
      )}
    </section>
  );
};
