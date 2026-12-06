import type { Report } from '@hif/contracts';
import { TEXTS } from '../../constants/texts';
import { fillTemplate } from '../map/format';
import { StatusPill } from '../ui';
import { buildRouteBrief } from './routeBrief';
import { ROUTE_TONES, RECOMMENDATION_TONES } from './tones';
import section from './section.module.css';
import styles from './AgentBrief.module.css';

export const AgentBrief = ({ report }: { report: Report }) => {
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
