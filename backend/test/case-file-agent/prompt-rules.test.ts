import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SYSTEM_PROMPT = readFileSync(
  resolve(import.meta.dirname, '../../prompts/case-file-agent/system.md'),
  'utf-8',
);

describe('system prompt rules', () => {
  it('asks for pertinence of citations and for the step each legal element supports', () => {
    expect(SYSTEM_PROMPT).toContain('solo si respalda o pone en riesgo un paso concreto');
    expect(SYSTEM_PROMPT).toContain('a qué paso de la ruta');
  });

  it('asks for missing_data to name the document, its issuer and the step it serves', () => {
    expect(SYSTEM_PROMPT).toContain('missing_data es el entregable más valioso');
    expect(SYSTEM_PROMPT).toContain('quién lo emite y para qué paso sirve');
  });

  it('asks to verify the PRC density in the uploaded ordinance', () => {
    expect(SYSTEM_PROMPT).toContain('leer_documento con esa ordenanza');
    expect(SYSTEM_PROMPT).toContain('densidad neta máxima');
    expect(SYSTEM_PROMPT).toContain('uploaded_document');
  });

  it('asks to review uploaded documents item by item against their checklist', () => {
    expect(SYSTEM_PROMPT).toContain('identify_by');
    expect(SYSTEM_PROMPT).toContain('el source_id del item');
    expect(SYSTEM_PROMPT).toContain('queda at_risk si falta un item obligatorio');
    expect(SYSTEM_PROMPT).toContain('reference_only no confirma el item');
    expect(SYSTEM_PROMPT).toContain('Un documento ficticio nunca deja un paso en met');
    expect(SYSTEM_PROMPT).toContain('Un item con cross_checks present o match está informado');
    expect(SYSTEM_PROMPT).toContain('solo falta lo que sale not_declared');
  });
});
