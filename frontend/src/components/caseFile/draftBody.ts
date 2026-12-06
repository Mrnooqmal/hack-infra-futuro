export type DraftSegment = { text: string; sourceIds: string[] };

const SOURCES_MARK = /\s*\[Fuentes:\s*([^\]]*)\]/g;

const idsOf = (list: string) =>
  list
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

export const draftSegments = (body: string): DraftSegment[] => {
  const segments: DraftSegment[] = [];
  let last = 0;
  for (const match of body.matchAll(SOURCES_MARK)) {
    const start = match.index ?? 0;
    segments.push({ text: body.slice(last, start), sourceIds: idsOf(match[1] ?? '') });
    last = start + match[0].length;
  }
  const rest = body.slice(last);
  if (rest || segments.length === 0) segments.push({ text: rest, sourceIds: [] });
  return segments;
};

export const draftPlainText = (body: string) => body.replace(SOURCES_MARK, '');
