import type { Report } from '@hif/contracts';
import { TEXTS } from '../../constants/texts';
import { LOCALE, fillTemplate, formatNumber } from '../map/format';
import { StatusPill } from '../ui';
import { SourceRefs } from './SourceRefs';
import { SourcesList } from './SourcesList';
import { RECOMMENDATION_TONES, criterionTone } from './tones';
import section from './section.module.css';
import styles from './ReportSummary.module.css';

const dateFormat = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeStyle: 'short' });

const criterionLabel = (passes: boolean | null) =>
  passes === null
    ? TEXTS.caseFile.criterionUnknown
    : passes
      ? TEXTS.caseFile.criterionPasses
      : TEXTS.caseFile.criterionFails;

const Coverage = ({ coverage }: { coverage: NonNullable<Report['coverage']> }) => (
  <section className={section.section}>
    <div className={section.itemHead}>
      <h3 className={section.itemTitle}>{TEXTS.caseFile.coverageTitle}</h3>
      <StatusPill tone="neutral" label={TEXTS.caseFile.coverageStatus[coverage.status]} />
    </div>
    <dl className={styles.stats}>
      <div>
        <dt>{TEXTS.caseFile.coverageHouseholds}</dt>
        <dd>{formatNumber(coverage.households)}</dd>
      </div>
      <div>
        <dt>{TEXTS.caseFile.coverageCovered}</dt>
        <dd>{formatNumber(coverage.covered_households)}</dd>
      </div>
      <div className={styles.gap}>
        <dt>{TEXTS.caseFile.coverageGap}</dt>
        <dd>{formatNumber(coverage.gap_households)}</dd>
      </div>
    </dl>
  </section>
);

export const ReportSummary = ({ report }: { report: Report }) => (
  <div className={styles.report}>
    <section className={section.section}>
      <div className={section.itemHead}>
        <h3 className={section.itemTitle}>{TEXTS.caseFile.summaryTitle}</h3>
        <StatusPill
          tone={RECOMMENDATION_TONES[report.recommendation]}
          label={TEXTS.map.recs[report.recommendation]}
        />
      </div>
      <p className={section.text}>
        {report.summary.text} <SourceRefs ids={report.summary.source_ids} />
      </p>
      <p className={section.meta}>
        {TEXTS.caseFile.generatedBy[report.generated_by]}.{' '}
        {fillTemplate(TEXTS.caseFile.generatedAt, {
          date: dateFormat.format(new Date(report.generated_at)),
          version: report.rules_version,
        })}
      </p>
    </section>

    {report.coverage && <Coverage coverage={report.coverage} />}

    <section className={section.section}>
      <h3 className={section.heading}>{TEXTS.caseFile.criteriaTitle}</h3>
      <ul className={section.list}>
        {report.criteria.map((criterion) => (
          <li key={criterion.key} className={styles.row}>
            <span className={styles.rowLabel}>
              {criterion.label} <SourceRefs ids={criterion.source_ids} />
            </span>
            <StatusPill
              tone={criterionTone(criterion.passes)}
              label={criterionLabel(criterion.passes)}
            />
          </li>
        ))}
      </ul>
    </section>

    <section className={section.section}>
      <h3 className={section.heading}>{TEXTS.caseFile.legalTitle}</h3>
      <ul className={section.list}>
        {report.legal_layer.map((item) => (
          <li key={item.statement} className={section.item}>
            <span className={section.meta}>{TEXTS.caseFile.legalKinds[item.kind]}</span>
            <p className={section.text}>
              {item.statement} <SourceRefs ids={item.source_ids} />
            </p>
          </li>
        ))}
      </ul>
    </section>

    {report.missing_data.length > 0 && (
      <section className={section.section}>
        <h3 className={section.heading}>{TEXTS.caseFile.missingTitle}</h3>
        <ul className={styles.missing}>
          {report.missing_data.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    )}

    <SourcesList sources={report.sources} />
  </div>
);
