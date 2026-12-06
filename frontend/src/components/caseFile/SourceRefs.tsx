import { TEXTS } from '../../constants/texts';
import { fillTemplate } from '../map/format';
import { useSources } from './sources';
import styles from './SourceRefs.module.css';

type SourceRefsProps = {
  ids: string[];
};

export const SourceRefs = ({ ids }: SourceRefsProps) => {
  const sources = useSources();
  const entries = ids.flatMap((id) => {
    const entry = sources.get(id);
    return entry ? [{ id, ...entry }] : [];
  });
  if (entries.length === 0) return null;
  return (
    <span className={styles.refs}>
      {entries.map(({ id, n, source }) => {
        const label = fillTemplate(TEXTS.caseFile.sourceRef, { n, title: source.title });
        return (
          <button
            key={id}
            type="button"
            className={styles.ref}
            aria-label={label}
            title={label}
            onClick={() => sources.show(id)}
          >
            {n}
          </button>
        );
      })}
    </span>
  );
};
