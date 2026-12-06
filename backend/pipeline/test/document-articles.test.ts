import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dataPath } from '../src/constants/paths.ts';
import { SOURCES_OUTPUT } from '../src/constants/sources.ts';
import { articleExcerpt, articleText } from '../src/services/document-articles.ts';
import { procedureTemplates } from '../src/sources/procedure-templates.ts';

const fictionalLaw = [
  'TITULO I',
  'Artículo 1°- Primera regla ficticia. Ley 99999 Art. 1 N° 2 D.O. 01.01.2020 Sigue el texto.',
  'Artículo 10.- Décima regla ficticia.',
  'Artículo 2.1.17. Regla con numeración de ordenanza. 1. Requisito uno. 2. Certificado de ejemplo emitido por la empresa.',
  'Artículo 2.1.18. Otra regla.',
].join('\n');

describe('articleText', () => {
  it('cuts an article at the next article heading', () => {
    expect(articleText(fictionalLaw, '1')).toContain('Primera regla ficticia');
    expect(articleText(fictionalLaw, '1')).not.toContain('Décima regla');
  });

  it('does not confuse article 1 with article 10', () => {
    expect(articleText(fictionalLaw, '10')).toContain('Décima regla ficticia');
  });

  it('reads dotted article numbers', () => {
    expect(articleText(fictionalLaw, '2.1.17')).toContain('Requisito uno');
    expect(articleText(fictionalLaw, '2.1.17')).not.toContain('Otra regla');
  });

  it('fails when the article does not exist', () => {
    expect(() => articleText(fictionalLaw, '99')).toThrow();
  });
});

describe('articleExcerpt', () => {
  it('removes amendment notes from the excerpt', () => {
    expect(articleExcerpt(fictionalLaw, '1')).toBe(
      'Artículo 1°- Primera regla ficticia. Sigue el texto.',
    );
  });

  it('starts at a fragment and keeps the article heading', () => {
    expect(articleExcerpt(fictionalLaw, '2.1.17', 'Certificado de ejemplo')).toBe(
      'Artículo 2.1.17. [...] Certificado de ejemplo emitido por la empresa.',
    );
  });
});

const sourcesFile = dataPath(...SOURCES_OUTPUT);

describe.runIf(existsSync(sourcesFile))('cited procedure sources in sources.json', () => {
  const stored = new Map(
    (
      JSON.parse(readFileSync(sourcesFile, 'utf-8')) as { id: string; excerpt?: string | null }[]
    ).map((source) => [source.id, source]),
  );
  const cited = [
    ...new Set(
      Object.values(procedureTemplates.steps).flatMap((step) => step.legal_basis_source_ids),
    ),
  ];

  it.each(cited)('%s exists with a non-empty excerpt', (id) => {
    expect(stored.get(id)?.excerpt).toBeTruthy();
  });
});
