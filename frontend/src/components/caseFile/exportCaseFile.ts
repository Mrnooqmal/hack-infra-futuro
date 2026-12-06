import type { Report } from '@hif/contracts';
import { TEXTS } from '../../constants/texts';
import { LOCALE, fillTemplate, formatNumber } from '../map/format';
import { draftPlainText } from './draftBody';
import type { DocumentEntry } from './documentModel';
import { buildDocumentObservations } from './documentObservations';

const T = TEXTS.caseFile.print;

const dateFormat = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'long', timeStyle: 'short' });

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const cell = (text: string) => `<td>${escapeHtml(text)}</td>`;

const table = (head: string[], rows: string[][]) =>
  `<table><thead><tr>${head.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows
    .map((row) => `<tr>${row.map(cell).join('')}</tr>`)
    .join('')}</tbody></table>`;

const token = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const printStyles = () => {
  const [font, text, muted, border, gap, space] = [
    '--font-sans',
    '--color-text',
    '--color-text-muted',
    '--color-border-strong',
    '--space-2',
    '--space-6',
  ].map(token);
  return [
    `body{font-family:${font};margin:${space};color:${text}}`,
    `table{border-collapse:collapse;width:100%;margin:${gap} 0}`,
    `th,td{text-align:left;padding:${gap};border-bottom:1px solid ${border};vertical-align:top}`,
    `.muted{color:${muted}}`,
    `pre{white-space:pre-wrap;font-family:${font}}`,
  ].join('');
};

const routeRows = (report: Report) =>
  (report.procedure_route?.steps ?? []).map((step) => [
    `${step.order}. ${step.title}`,
    TEXTS.caseFile.routeStatus[step.status],
    step.status_note?.text ?? '',
  ]);

const documentRows = (documents: DocumentEntry[], report: Report) =>
  documents.map((doc) => {
    const model = buildDocumentObservations(doc, report);
    const details = [
      ...model.issues.map((issue) => `${issue.requirement}: ${issue.expected} / ${issue.found}`),
      model.personCheck ?? '',
      model.agent ?? '',
      ...model.route,
    ].filter(Boolean);
    return [doc.fileName ?? TEXTS.caseFile.documentUnnamed, model.verdict, details.join(' · ')];
  });

export const buildCaseFileHtml = (
  report: Report,
  settlementName: string,
  documents: DocumentEntry[],
  now: Date,
) => {
  const coverage = report.coverage
    ? fillTemplate(T.coverageValue, {
        covered: formatNumber(report.coverage.covered_households),
        households: formatNumber(report.coverage.households),
        gap: formatNumber(report.coverage.gap_households),
      })
    : '';
  const summary = table(
    [T.settlement, T.recommendation, T.coverage],
    [[settlementName, TEXTS.map.recs[report.recommendation], coverage]],
  );
  const docs =
    documents.length === 0
      ? `<p class="muted">${escapeHtml(T.documentsEmpty)}</p>`
      : table([T.document, T.verdict, T.observations], documentRows(documents, report));
  const drafts = report.drafts
    .map(
      (draft) =>
        `<h3>${escapeHtml(draft.title)}</h3><pre>${escapeHtml(draftPlainText(draft.body))}</pre>`,
    )
    .join('');
  const sources = report.sources
    .map(
      (source, index) =>
        `<li>[${index + 1}] ${escapeHtml(source.title)}${source.url ? ` — ${escapeHtml(source.url)}` : ''}</li>`,
    )
    .join('');
  const title = `${T.title}: ${settlementName}`;
  return `<!DOCTYPE html><html lang="es-CL"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${printStyles()}</style></head><body><h1>${escapeHtml(title)}</h1><p class="muted">${escapeHtml(fillTemplate(T.generatedAt, { date: dateFormat.format(now) }))} · ${escapeHtml(T.notice)}</p>${summary}<p>${escapeHtml(report.summary.text)}</p><h2>${escapeHtml(T.route)}</h2>${table([T.step, T.status, T.note], routeRows(report))}<h2>${escapeHtml(T.documents)}</h2>${docs}${report.drafts.length > 0 ? `<h2>${escapeHtml(T.drafts)}</h2>${drafts}` : ''}<h2>${escapeHtml(T.sources)}</h2><ol class="muted">${sources}</ol></body></html>`;
};

export const printCaseFile = (
  report: Report,
  settlementName: string,
  documents: DocumentEntry[],
) => {
  const view = window.open('', '_blank');
  if (!view) return;
  view.document.write(buildCaseFileHtml(report, settlementName, documents, new Date()));
  view.document.close();
  view.focus();
  view.print();
};
