import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

interface Section {
  heading: string | null;
  lines: string[];
}

interface DocumentSpec {
  watermark: string;
  title: string;
  sections: Section[];
}

type Output = 'pdf' | 'docx' | 'scanned';

interface Fixture {
  name: string;
  outputs: Output[];
}

interface Tool {
  command: string;
  versionArg: string;
  purpose: string;
}

const FIXTURES_DIR = resolve(import.meta.dirname, '../test/case-documents/fixtures');
const SCAN_DPI = '150';
const DOCX_FILTER = 'docx:MS Word 2007 XML';

const FIXTURES: Fixture[] = [
  { name: 'cip-ficticio', outputs: ['pdf', 'docx', 'scanned'] },
  { name: 'dominio-vigente-ficticio', outputs: ['pdf'] },
  { name: 'bienes-nacionales-ficticio', outputs: ['pdf'] },
  { name: 'cip-otro-rol-ficticio', outputs: ['pdf'] },
];

const OFFICE_TOOL: Tool = {
  command: 'soffice',
  versionArg: '--version',
  purpose: 'LibreOffice, para el PDF con texto y el .docx',
};

const SCAN_TOOLS: Tool[] = [
  { command: 'pdftoppm', versionArg: '-v', purpose: 'poppler-utils, para rasterizar el PDF' },
  {
    command: 'convert',
    versionArg: '--version',
    purpose: 'ImageMagick, para armar el PDF escaneado',
  },
];

const requiredTools = (fixtures: Fixture[]): Tool[] =>
  fixtures.some((fixture) => fixture.outputs.includes('scanned'))
    ? [OFFICE_TOOL, ...SCAN_TOOLS]
    : [OFFICE_TOOL];

const assertTools = (tools: Tool[]): void => {
  const missing = tools.filter(
    (tool) => spawnSync(tool.command, [tool.versionArg], { stdio: 'ignore' }).status !== 0,
  );
  if (missing.length > 0) {
    throw new Error(
      `Faltan herramientas para generar los documentos de prueba: ${missing
        .map((tool) => `${tool.command} (${tool.purpose})`)
        .join('; ')}`,
    );
  }
};

const run = (command: string, args: string[]): void => {
  const result = spawnSync(command, args, { encoding: 'utf-8' });
  if (result.status !== 0) {
    throw new Error(`${command} falló: ${result.stderr || result.stdout}`);
  }
};

const escapeXml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const paragraph = (style: string, text: string): string =>
  `<text:p text:style-name="${style}">${escapeXml(text)}</text:p>`;

const sectionXml = (section: Section): string =>
  [
    ...(section.heading ? [paragraph('Heading', section.heading)] : []),
    ...section.lines.map((line) => paragraph('Body', line)),
  ].join('\n');

const flatOdt = (spec: DocumentSpec): string => `<?xml version="1.0" encoding="UTF-8"?>
<office:document xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
  xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
  xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"
  office:version="1.3" office:mimetype="application/vnd.oasis.opendocument.text">
  <office:styles>
    <style:style style:name="Body" style:family="paragraph">
      <style:paragraph-properties fo:margin-bottom="0.18cm"/>
      <style:text-properties fo:font-size="11pt"/>
    </style:style>
    <style:style style:name="Heading" style:family="paragraph">
      <style:paragraph-properties fo:margin-top="0.35cm" fo:margin-bottom="0.15cm"/>
      <style:text-properties fo:font-size="11pt" fo:font-weight="bold"/>
    </style:style>
    <style:style style:name="Title" style:family="paragraph">
      <style:paragraph-properties fo:text-align="center" fo:margin-bottom="0.4cm"/>
      <style:text-properties fo:font-size="13pt" fo:font-weight="bold"/>
    </style:style>
    <style:style style:name="Watermark" style:family="paragraph">
      <style:paragraph-properties fo:text-align="center"/>
      <style:text-properties fo:font-size="12pt" fo:font-weight="bold"/>
    </style:style>
  </office:styles>
  <office:automatic-styles>
    <style:page-layout style:name="Page">
      <style:page-layout-properties fo:page-width="21.59cm" fo:page-height="27.94cm"
        fo:margin-top="1.5cm" fo:margin-bottom="2cm" fo:margin-left="2.5cm" fo:margin-right="2.5cm"/>
    </style:page-layout>
  </office:automatic-styles>
  <office:master-styles>
    <style:master-page style:name="Standard" style:page-layout-name="Page">
      <style:header>${paragraph('Watermark', spec.watermark)}</style:header>
      <style:footer>${paragraph('Watermark', spec.watermark)}</style:footer>
    </style:master-page>
  </office:master-styles>
  <office:body>
    <office:text>
${paragraph('Watermark', spec.watermark)}
${paragraph('Title', spec.title)}
${spec.sections.map(sectionXml).join('\n')}
    </office:text>
  </office:body>
</office:document>
`;

const convertWithOffice = (source: string, target: string, outDir: string): void =>
  run('soffice', ['--headless', '--convert-to', target, '--outdir', outDir, source]);

const scannedPdf = (pdf: string, workDir: string, output: string): void => {
  const prefix = join(workDir, 'page');
  run('pdftoppm', ['-r', SCAN_DPI, '-gray', '-png', pdf, prefix]);
  const pages = readdirSync(workDir)
    .filter((file) => file.startsWith('page') && file.endsWith('.png'))
    .sort()
    .map((file) => join(workDir, file));
  run('convert', [...pages, output]);
};

const selectFixtures = (names: string[]): Fixture[] => {
  const unknown = names.filter((name) => !FIXTURES.some((fixture) => fixture.name === name));
  if (unknown.length > 0) {
    throw new Error(
      `Documentos desconocidos: ${unknown.join(', ')}. Disponibles: ${FIXTURES.map((fixture) => fixture.name).join(', ')}`,
    );
  }
  return names.length === 0 ? FIXTURES : FIXTURES.filter((fixture) => names.includes(fixture.name));
};

const outputFile = (name: string, output: Output): string =>
  output === 'scanned' ? `${name}-escaneado.pdf` : `${name}.${output}`;

const generate = (fixture: Fixture): void => {
  const spec = JSON.parse(
    readFileSync(join(FIXTURES_DIR, `${fixture.name}.json`), 'utf-8'),
  ) as DocumentSpec;
  const workDir = mkdtempSync(join(tmpdir(), 'hif-case-documents-'));
  const source = join(workDir, `${fixture.name}.fodt`);
  writeFileSync(source, flatOdt(spec));
  convertWithOffice(source, 'pdf', workDir);
  if (fixture.outputs.includes('docx')) {
    convertWithOffice(source, DOCX_FILTER, workDir);
  }
  if (fixture.outputs.includes('scanned')) {
    scannedPdf(
      join(workDir, outputFile(fixture.name, 'pdf')),
      workDir,
      join(workDir, outputFile(fixture.name, 'scanned')),
    );
  }
  fixture.outputs
    .map((output) => outputFile(fixture.name, output))
    .forEach((file) => copyFileSync(join(workDir, file), join(FIXTURES_DIR, file)));
};

const main = (): void => {
  const fixtures = selectFixtures(process.argv.slice(2));
  assertTools(requiredTools(fixtures));
  fixtures.forEach(generate);
  console.log(
    JSON.stringify({
      event: 'fixtures_written',
      dir: FIXTURES_DIR,
      fixtures: fixtures.map((fixture) => fixture.name),
    }),
  );
};

main();
