import type { Report } from '@hif/contracts';
import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { TEXTS } from '../../constants/texts';
import { Button, StatusPill } from '../ui';
import { draftPlainText, draftSegments } from './draftBody';
import { SourceRefs } from './SourceRefs';
import section from './section.module.css';
import styles from './Drafts.module.css';

type Draft = Report['drafts'][number];

const DraftItem = ({ draft }: { draft: Draft }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(draftPlainText(draft.body));
    setCopied(true);
  };
  return (
    <li className={section.item}>
      <div className={section.itemHead}>
        <h4 className={section.itemTitle}>{draft.title}</h4>
        <StatusPill tone="neutral" label={TEXTS.caseFile.draftStatus} />
      </div>
      <p className={styles.body}>
        {draftSegments(draft.body).map((segment, index) => (
          <span key={index}>
            {segment.text}
            {segment.sourceIds.length > 0 && (
              <>
                {' '}
                <SourceRefs ids={segment.sourceIds} />
              </>
            )}
          </span>
        ))}
      </p>
      <div className={styles.actions}>
        <span className={section.meta}>
          {TEXTS.caseFile.sourcesTitle} <SourceRefs ids={draft.source_ids} />
        </span>
        <Button
          size="sm"
          icon={copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          onClick={copy}
        >
          {copied ? TEXTS.caseFile.copied : TEXTS.caseFile.copy}
        </Button>
      </div>
    </li>
  );
};

export const Drafts = ({ drafts }: { drafts: Draft[] }) => (
  <section className={section.section}>
    <h3 className={section.heading}>{TEXTS.caseFile.draftsTitle}</h3>
    <p className={section.hint}>{TEXTS.caseFile.draftsHint}</p>
    {drafts.length === 0 ? (
      <p className={section.hint}>{TEXTS.caseFile.draftsEmpty}</p>
    ) : (
      <ul className={section.list}>
        {drafts.map((draft) => (
          <DraftItem key={draft.id} draft={draft} />
        ))}
      </ul>
    )}
  </section>
);
