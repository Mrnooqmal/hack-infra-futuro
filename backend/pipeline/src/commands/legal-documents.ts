import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import {
  personNameCandidates,
  redactSignatories,
  remainingSignatories,
} from '../services/document-redaction.ts';
import {
  cachedExtract,
  cleanDocumentPath,
  legalDocuments,
  type LegalDocument,
} from '../sources/legal-documents.ts';

const { values } = parseArgs({ options: { review: { type: 'boolean', default: false } } });

const publish = (document: LegalDocument): void => {
  const clean = redactSignatories(cachedExtract(document));
  const leftovers = remainingSignatories(clean);
  if (leftovers.length > 0) {
    throw new Error(`${document.slug}: ${leftovers.length} signatory names left after redaction`);
  }
  if (values.review) {
    personNameCandidates(clean).forEach((candidate) =>
      console.log(`review ${document.slug}: ${candidate}`),
    );
  }
  const output = cleanDocumentPath(document.slug);
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, clean.endsWith('\n') ? clean : `${clean}\n`);
  console.log(`document ${document.slug}: ${clean.length} characters written`);
};

legalDocuments().forEach(publish);
