import type { Report } from '@hif/contracts';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { TEXTS } from '../../constants/texts';
import {
  summarize,
  type AssistantSummary,
  type PendingStep,
} from '../../services/caseFileAssistant';
import { fillTemplate } from '../map/format';
import { Popover, StatusPill } from '../ui';
import { documentsOf } from './AssistantSummary';
import { ROUTE_TONES } from './tones';
import section from './section.module.css';
import styles from './AssistantSummaryBar.module.css';

const T = TEXTS.caseFile.assistant;
const F = TEXTS.caseFile.focus;
const PERCENT = 100;

const actionOf = (pending: PendingStep) =>
  pending.documents.length > 0
    ? fillTemplate(T.upload, { documents: documentsOf(pending) })
    : fillTemplate(T.noDocument, { who: pending.step.responsible });

const nextOf = (summary: AssistantSummary) =>
  summary.next
    ? fillTemplate(F.next, {
        action: fillTemplate(F.nextStep, {
          order: summary.next.step.order,
          title: summary.next.step.title,
        }),
      })
    : T.allMet;

const MissingList = ({ pending }: { pending: PendingStep[] }) => (
  <ul className={styles.list} aria-label={T.missingTitle}>
    {pending.map((item) => (
      <li key={item.step.order} className={styles.item}>
        <div className={styles.itemHead}>
          <span>
            {fillTemplate(T.missingStep, { order: item.step.order, title: item.step.title })}
          </span>
          <StatusPill
            tone={ROUTE_TONES[item.step.status]}
            label={TEXTS.caseFile.routeStatus[item.step.status]}
          />
        </div>
        <span className={section.meta}>{actionOf(item)}</span>
      </li>
    ))}
  </ul>
);

export const AssistantSummaryBar = ({ report }: { report: Report }) => {
  const [open, setOpen] = useState(false);
  const summary = summarize(report);
  if (summary.total === 0) return null;
  const percent = Math.round((summary.met / summary.total) * PERCENT);
  return (
    <div className={styles.slot}>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        align="end"
        size="lg"
        role="dialog"
        label={T.summaryTitle}
        trigger={
          <button
            type="button"
            className={styles.trigger}
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            <span className={styles.progressLabel}>
              {fillTemplate(T.progress, { met: summary.met, total: summary.total })}
            </span>
            <span className={styles.track} aria-hidden>
              <span className={styles.fill} style={{ width: `${percent}%` }} />
            </span>
            {open ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
          </button>
        }
      >
        <div className={styles.detail}>
          <p className={styles.next}>{nextOf(summary)}</p>
          {summary.pending.length > 0 && <MissingList pending={summary.pending} />}
        </div>
      </Popover>
    </div>
  );
};
