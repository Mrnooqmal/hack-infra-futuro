import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CROMA_LEGAL_ROUTES } from '../../src/constants/croma-legal';
import { createCromaLegalResearch } from '../../src/integrations/croma/legal-research';
import { createFileCorpusStore } from '../../src/integrations/legal-corpus/file-store';
import { emptyCorpus } from '../../src/schemas/legal-corpus';
import { createCorpusBackedLegalResearch } from '../../src/services/legal-corpus/corpus-backed-research';
import { createLiveQuota } from '../../src/services/legal-corpus/live-quota';
import { testConfig } from './fixtures';

const FREE_TEXT =
  'Recurso deducido por Perengano Tal, RUT 12.345.678-9, domiciliado en calle Falsa 123.';

const rawRuling = {
  id: '1000001',
  case_number: '1234-2025',
  ruling_date: '2025-06-01',
  court: 'C.A. de Valparaíso',
  case_title: 'PERENGANO TAL CON FISCO DE CHILE',
  outcome: 'RECHAZA RECURSO',
  appeal_type: '(CIVIL) APELACIÓN PROTECCIÓN',
  matters: ['PROTECCION'],
  descriptors: ['Desalojo', 'Perengano Tal'],
  cited_norms: ['DECRETO LEY 1939 ART. 19'],
  judges: ['Mengana Ficticia Ruiz'],
  signatories: ['Zutano Inventado'],
  drafting_judge: null,
  rapporteur: null,
  excerpt: FREE_TEXT,
};

const rawDictamen = {
  id: 'E000001N26',
  number: 'E1',
  year: 2026,
  issued_date: '2026-01-15',
  subject: 'Sobre destinación de inmueble fiscal a solicitud de Sutana Ejemplo.',
  legal_sources: 'DL 1939',
  recipients: 'Sutana Ejemplo',
  attorneys: 'ABC',
  official_url: null,
};

const replies: Record<string, unknown> = {
  [CROMA_LEGAL_ROUTES.dictamenesSearch]: { data: { results: [rawDictamen] } },
  [CROMA_LEGAL_ROUTES.supremeCourtSearch]: { data: { results: [] } },
  [CROMA_LEGAL_ROUTES.appealsCourtSearch]: { data: { results: [rawRuling] } },
};

describe('what the corpus persists', () => {
  it('never stores free text of rulings or unredacted names', async () => {
    const path = join(mkdtempSync(join(tmpdir(), 'hif-corpus-')), 'legal-corpus.json');
    const store = createFileCorpusStore(path);
    const research = createCorpusBackedLegalResearch({
      corpus: emptyCorpus(),
      live: createCromaLegalResearch({
        query: async (route) => ({
          status: 200,
          cuerpo: replies[route] as Record<string, unknown>,
        }),
        perPage: 5,
        leyChileCacheDir: tmpdir(),
      }),
      store,
      quota: createLiveQuota(testConfig.quota),
      config: testConfig,
    });
    await research.searchRulings('desalojo protección');
    await research.searchDictamenes('destinación inmueble fiscal');
    const persisted = readFileSync(path, 'utf-8');
    expect(JSON.parse(persisted).rulings).toHaveLength(1);
    expect(JSON.parse(persisted).dictamenes).toHaveLength(1);
    ['Perengano', 'Mengana', 'Zutano', 'Sutana', '12.345.678', 'Falsa', 'excerpt'].forEach((leak) =>
      expect(persisted).not.toContain(leak),
    );
    expect(persisted).toContain('[destinatario]');
  });
});
