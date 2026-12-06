import type Anthropic from '@anthropic-ai/sdk';
import prompt from '../../../prompts/case-documents/scanned-pdf.json' with { type: 'json' };
import {
  CASE_DOCUMENT_CONTENT_TYPES,
  SCANNED_PDF_MAX_TOKENS,
  SCANNED_PDF_TIMEOUT_MS,
} from '../../constants/case-documents';

export interface ScannedPdfReaderOptions {
  client: Pick<Anthropic, 'messages'>;
  model: string;
}

export type ScannedPdfReader = (bytes: Uint8Array) => Promise<string>;

export const createScannedPdfReader =
  ({ client, model }: ScannedPdfReaderOptions): ScannedPdfReader =>
  async (bytes) => {
    const message = await client.messages.create(
      {
        model,
        max_tokens: SCANNED_PDF_MAX_TOKENS,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'document',
                source: {
                  type: 'base64',
                  media_type: CASE_DOCUMENT_CONTENT_TYPES.pdf,
                  data: Buffer.from(bytes).toString('base64'),
                },
              },
              { type: 'text', text: prompt.instruction },
            ],
          },
        ],
      },
      { timeout: SCANNED_PDF_TIMEOUT_MS },
    );
    return message.content
      .flatMap((block) => (block.type === 'text' ? [block.text] : []))
      .join('\n')
      .trim();
  };
