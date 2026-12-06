import type { DocumentReview, DocumentReviewItem } from '@hif/contracts';
import { TEXTS } from '../../constants/texts';
import { fillTemplate, formatNumber } from '../map/format';
import { StatusPill } from '../ui';
import { agentNote } from './agentNote';
import { REVIEW_RESULT_TONES, VERDICT_TONES } from './tones';
import section from './section.module.css';
import styles from './DocumentVerdict.module.css';

const T = TEXTS.caseFile.verdict;

export type StepLabel = (stepId: string) => string | null;

const formatValue = (value: DocumentReviewItem['expected']) => {
  if (value === null || value === undefined || value === '') return T.empty;
  if (typeof value === 'boolean') return value ? T.yes : T.no;
  if (typeof value === 'number') return formatNumber(value);
  return value;
};

const ReviewItem = ({ item }: { item: DocumentReviewItem }) => (
  <li className={styles.item}>
    <div className={section.itemHead}>
      <span className={styles.requirement}>{item.requirement}</span>
      <StatusPill tone={REVIEW_RESULT_TONES[item.result]} label={T.results[item.result]} />
    </div>
    <dl className={styles.values}>
      <div>
        <dt>{T.expected}</dt>
        <dd>{formatValue(item.expected)}</dd>
      </div>
      <div>
        <dt>{T.found}</dt>
        <dd>{formatValue(item.found)}</dd>
      </div>
    </dl>
  </li>
);

export const DocumentVerdict = ({
  review,
  stepLabel,
}: {
  review: DocumentReview;
  stepLabel: StepLabel;
}) => {
  const steps = review.step_ids.flatMap((id) => stepLabel(id) ?? []);
  return (
    <div className={styles.verdict}>
      <div className={section.itemHead}>
        <span className={styles.label}>{T.title}</span>
        <StatusPill tone={VERDICT_TONES[review.verdict]} label={T.verdicts[review.verdict]} />
      </div>
      {review.verdict === 'unidentified' ? (
        <p className={section.meta}>{T.unidentified}</p>
      ) : (
        <>
          {review.title && (
            <p className={section.meta}>{fillTemplate(T.type, { type: review.title })}</p>
          )}
          {review.identified_by === 'agent' && (
            <p className={section.meta}>{agentNote(review.identification_note)}</p>
          )}
          {steps.length > 0 && (
            <p className={section.meta}>{fillTemplate(T.steps, { steps: steps.join(' · ') })}</p>
          )}
        </>
      )}
      {review.items.length > 0 && (
        <details className={styles.details}>
          <summary className={styles.summary}>{T.details}</summary>
          <ul className={styles.items}>
            {review.items.map((item) => (
              <ReviewItem key={item.id} item={item} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
};
