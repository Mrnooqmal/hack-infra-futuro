import type { Report } from '@hif/contracts';
import { TEXTS } from '../../constants/texts';
import { LOCALE, fillTemplate } from '../map/format';
import type { DocumentEntry } from './documentModel';
import { buildDocumentObservations } from './documentObservations';
import section from './section.module.css';
import styles from './DocumentObservations.module.css';

const T = TEXTS.caseFile.observations;
const dateFormat = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeStyle: 'short' });

export const DocumentObservations = ({
  doc,
  report,
}: {
  doc: DocumentEntry;
  report: Report | null;
}) => {
  if (!doc.review) return null;
  const model = buildDocumentObservations(doc, report);
  return (
    <details className={styles.observations}>
      <summary className={styles.summary}>{T.title}</summary>
      <div className={styles.body}>
        <p className={section.text}>{model.verdict}</p>
        {model.issues.length > 0 && (
          <ul className={styles.list}>
            {model.issues.map((issue) => (
              <li key={issue.requirement}>
                {fillTemplate(T.issue, {
                  requirement: issue.requirement,
                  expected: issue.expected,
                  found: issue.found,
                })}
              </li>
            ))}
          </ul>
        )}
        {model.personCheck && <p className={section.meta}>{model.personCheck}</p>}
        {model.agent && <p className={section.meta}>{model.agent}</p>}
        {model.route.map((line) => (
          <p key={line} className={section.meta}>
            {line}
          </p>
        ))}
        <p className={section.meta}>
          {model.reviewedAt &&
            fillTemplate(T.reviewedAt, { date: dateFormat.format(new Date(model.reviewedAt)) })}
          {model.version !== null && ` · ${fillTemplate(T.version, { n: model.version })}`}
        </p>
      </div>
    </details>
  );
};
