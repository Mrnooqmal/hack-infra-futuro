import { describe, expect, it } from 'vitest';
import { checkCitations } from '../../src/services/case-file-agent/citation-validator';
import {
  createSourceRegistry,
  sourceIdFor,
} from '../../src/services/case-file-agent/source-registry';
import { checkContract } from '../../src/schemas/contracts';

const RETRIEVED_AT = '2026-12-05T22:00:00-03:00';

const dictamen = (excerpt: string | null) => ({
  id: sourceIdFor('contraloria_dictamen', 'E000001N26'),
  type: 'contraloria_dictamen' as const,
  title: 'Dictamen ficticio de prueba',
  excerpt,
  retrieved_at: RETRIEVED_AT,
});

describe('citation validator', () => {
  it('accepts a captured source with an excerpt', () => {
    const registry = createSourceRegistry();
    const source = registry.capture(dictamen('Texto ficticio del dictamen.'));
    expect(checkCitations([source.id], registry)).toEqual({ valid: true, problems: [] });
    expect(checkContract('source', source).valid).toBe(true);
  });

  it('rejects a source id the tools never captured', () => {
    const registry = createSourceRegistry();
    const invented = 'court_ruling:corte-suprema:9999-2026';
    expect(checkCitations([invented], registry).problems).toEqual([
      { source_id: invented, reason: 'not_captured' },
    ]);
  });

  it('rejects a legal source without excerpt', () => {
    const registry = createSourceRegistry();
    const source = registry.capture(dictamen(null));
    expect(checkCitations([source.id], registry).problems).toEqual([
      { source_id: source.id, reason: 'missing_excerpt' },
    ]);
  });

  it('keeps the excerpt when a later capture of the same source has none', () => {
    const registry = createSourceRegistry();
    registry.capture(dictamen('Texto ficticio del dictamen.'));
    const again = registry.capture(dictamen(null));
    expect(again.excerpt).toBe('Texto ficticio del dictamen.');
  });

  it('refuses an id that does not match its type', () => {
    const registry = createSourceRegistry();
    expect(() => registry.capture({ ...dictamen('x'), id: 'ley_chile:1:art1' })).toThrow();
  });
});
