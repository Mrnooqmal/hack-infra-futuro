import type { Source } from '@hif/contracts';
import { ExternalLink } from 'lucide-react';
import { TEXTS } from '../../constants/texts';
import { sourceAnchorId } from './sources';
import section from './section.module.css';
import styles from './SourcesList.module.css';

export const SourcesList = ({ sources }: { sources: Source[] }) => (
  <section className={section.section}>
    <h3 className={section.heading}>{TEXTS.caseFile.sourcesTitle}</h3>
    <ol className={section.list}>
      {sources.map((source, index) => (
        <li key={source.id} id={sourceAnchorId(source.id)} className={styles.source} tabIndex={-1}>
          <span className={styles.number}>{index + 1}</span>
          <div className={styles.body}>
            <p className={styles.title}>
              {source.title}
              {source.reference && <span className={section.meta}> · {source.reference}</span>}
            </p>
            {source.excerpt && <blockquote className={styles.excerpt}>{source.excerpt}</blockquote>}
            {source.url && (
              <a className={styles.link} href={source.url} target="_blank" rel="noreferrer">
                {TEXTS.caseFile.sourceOpen}
                <ExternalLink aria-hidden className={styles.linkIcon} />
              </a>
            )}
          </div>
        </li>
      ))}
    </ol>
  </section>
);
