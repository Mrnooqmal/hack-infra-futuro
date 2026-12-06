export const DOCUMENT_MESSAGES = {
  unknownTypeLabel: 'documento',
  title: (typeLabel: string, uploadedOn: string): string =>
    `Documento del caso (${typeLabel}) subido el ${uploadedOn}`,
} as const;
