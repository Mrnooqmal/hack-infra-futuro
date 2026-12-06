import type { AgentRun } from '@hif/contracts';
import { TEXTS } from '../../constants/texts';
import { LOCALE, fillTemplate } from '../map/format';
import { Spinner } from '../ui';
import { SourceRefs } from './SourceRefs';
import styles from './AgentSteps.module.css';

const timeFormat = new Intl.DateTimeFormat(LOCALE, { timeStyle: 'medium' });

type AgentStepsProps = {
  steps: AgentRun['steps'];
  working: boolean;
};

export const AgentSteps = ({ steps, working }: AgentStepsProps) => (
  <ol className={styles.steps} aria-live="polite">
    {steps.map((step) => (
      <li key={step.order} className={[styles.step, styles[step.result]].join(' ')}>
        <span className={styles.dot} aria-hidden />
        <div className={styles.body}>
          <p className={styles.head}>
            <span className={styles.kind}>{TEXTS.caseFile.stepKinds[step.kind]}</span>
            <time dateTime={step.at}>{timeFormat.format(new Date(step.at))}</time>
            {step.result !== 'ok' && (
              <span className={styles.result}>{TEXTS.caseFile.stepResults[step.result]}</span>
            )}
          </p>
          <p className={styles.summary}>
            {step.summary} <SourceRefs ids={step.source_ids} />
          </p>
          {step.tool && (
            <p className={styles.tool}>
              {fillTemplate(TEXTS.caseFile.stepTool, { tool: step.tool })}
            </p>
          )}
        </div>
      </li>
    ))}
    {working && (
      <li className={[styles.step, styles.working].join(' ')}>
        <Spinner size="sm" />
        <p className={styles.summary}>
          {steps.length === 0 ? TEXTS.caseFile.activityEmpty : TEXTS.caseFile.working}
        </p>
      </li>
    )}
  </ol>
);
